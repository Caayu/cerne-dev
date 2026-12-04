/**
 * O motor de uma execução: compila cada variante, calibra e confere, mede em processos independentes intercalados, e só
 * então gera Assembly. Uma coisa por vez: nada mais deste serviço compila ou executa enquanto mede.
 */
import { createHash, randomUUID } from 'node:crypto';
import { CancelledError, CEILING, InfrastructureError, UnsupportedError, type Diagnostic, type SourceFile } from '../../src/runtime/contract.ts';
import { parseDiagnostics } from '../../src/runtime/diagnostics.ts';
import { isTranslationUnit, pathProblem } from '../../src/runtime/manifest.ts';
import { derive } from '../../src/performance/analysis.ts';
import { clangRemarks, gccRemarks, msvcRemarks, parseGnu, parseMsvc } from '../../src/performance/assembly.ts';
import {
  BENCH_LIMITS,
  RESULT_FORMAT,
  RESULT_VERSION,
  SIMD_FEATURES,
  type BenchConfig,
  type BenchResult,
  type Environment,
  type Failure,
  type Inspection,
  type PointResult,
  type RunStatus,
  type Series,
  type SimdFeature,
  type VariantResult,
  type VariantSpec,
} from '../../src/performance/contract.ts';
import { HARNESS_FILES, harnessInput, parseHarness, parseProbe, PROBE_FILES, type HarnessOutput, type ProbeOutput } from '../../src/performance/harness.ts';
import { diagnose, schedule } from '../../src/performance/plan.ts';
import { assemblyName, compileArgs, isX86Target, linkArgs, objectName } from '../toolchains.ts';
import { benchFlags, inspectArgs, profileFlags } from './flags.ts';
import type { BenchHost, ProgramRun } from './host.ts';
import { conditions, detectMachine } from './machine.ts';
import { codeBytes } from './objectSize.ts';
import { recordStacks } from './profiler.ts';

export interface EngineEvents {
  status?: (status: RunStatus) => void;
  variant?: (variant: VariantResult) => void;
  samples?: (point: number, variant: string, samples: number[]) => void;
}
export interface EngineOptions {
  config: BenchConfig;
  /** Abre o lugar da execução; é fechado aqui em qualquer desfecho. */
  open: (signal: AbortSignal) => Promise<BenchHost>;
  signal: AbortSignal;
  events?: EngineEvents;
}

const sha256 = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex');
export const hashFiles = (files: SourceFile[]): string => sha256(files.map((f) => `${f.path}\0${f.content.replace(/\r\n/g, '\n')}\0`).join(''));

const MESSAGES: Partial<Record<Failure, string>> = {
  crash: 'O programa terminou de forma anormal.',
  timeout: 'O processo passou do prazo.',
  'output-limit': 'O programa escreveu mais do que o aceito.',
  'memory-limit': 'O programa passou do limite de memória e foi encerrado.',
  incorrect: 'O resultado difere da referência do experimento. Uma variante incorreta não é medida.',
  nondeterministic: 'O programa passou na conferência antes e errou depois: o resultado depende da execução. As medições foram descartadas.',
};

/** Reserva de iterações: o piloto mede uma máquina que ainda está variando. */
const roundIterations = (n: number): number => {
  if (n <= 10) return n;
  const scale = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return Math.ceil(n / scale) * scale;
};

export async function runBenchmark({ config, open, signal, events = {} }: EngineOptions): Promise<BenchResult> {
  const began = performance.now();
  const deadline = began + config.limits.totalTimeoutMs;
  const timings = { environmentMs: 0, compileMs: 0, pilotMs: 0, measuredMs: 0, prepareMs: 0, warmupMs: 0, verifyMs: 0, processMs: 0, collectMs: 0, inspectMs: 0, totalMs: 0 };
  let total: number | null = null;
  let done = 0;
  let estimatedMs: number | null = null;
  let state: RunStatus['state'] = 'preparing';
  const tell = (next: RunStatus['state'] = state, message?: string) => {
    state = next;
    events.status?.({ state, done, total, estimatedMs, ...(message ? { message } : {}) });
  };
  const stopIfCancelled = () => {
    if (signal.aborted) throw new CancelledError('Cancelado.');
  };
  for (const f of [...config.shared, ...config.variants.flatMap((v) => v.files)]) {
    const problem = pathProblem(f.path);
    if (problem) throw new UnsupportedError(`${f.path}: ${problem}`);
  }
  tell();

  const variants: VariantResult[] = config.variants.map((v) => ({ id: v.id, label: v.label, control: v.control, build: v.build, status: 'ok', compile: null, inspection: null }));
  const points: PointResult[] = config.points.map((p) => ({ ...p, items: 0, bytes: 0, series: [] }));
  const of = (id: string) => variants.find((v) => v.id === id)!;
  const fail = (id: string, status: Failure, message?: string) => {
    const v = of(id);
    if (v.status !== 'ok') return;
    v.status = status;
    const text = message ?? MESSAGES[status];
    if (text) v.message = text;
    // Uma variante inválida não tem tempo: nem o que já tinha sido medido.
    for (const p of points) p.series = p.series.filter((s) => s.variant !== id);
    events.variant?.(v);
  };

  /** Objetos iguais (mesmas fontes, mesmas flags) são compilados uma vez só. */
  const units = new Map<string, string>();
  const programs = new Map<string, string>();
  const budget = (max: number) => Math.max(0, Math.floor(Math.min(max, deadline - performance.now())));

  const host = await open(signal).catch((err: unknown) => {
    if (signal.aborted) throw new CancelledError('Cancelado.');
    throw err;
  });
  let result: BenchResult | null = null;
  try {
    const { os, machine } = await detectMachine();
    const env: Environment = {
      os,
      machine,
      modality: host.modality,
      toolchain: { family: host.compiler.family, name: host.compiler.name.slice(0, 240), target: host.compiler.target },
      simd: [],
      conditions: await conditions(),
      ...(host.container ? { container: host.container } : {}),
    };
    const over = config.points.find((p) => p.threads > host.maxThreads);
    if (over) throw new UnsupportedError(`O ponto pede ${over.threads} threads e aqui cabem ${host.maxThreads} sem dividir processador. Um resultado com threads disputando o mesmo núcleo mediria a disputa, não o programa.`);

    /* ------------------------------ sonda ------------------------------ */
    const probeBuild = await build('probe', PROBE_FILES, { optimization: 'O1', isa: 'baseline', vectorize: true });
    if (probeBuild.status !== 'ok') {
      stopIfCancelled();
      throw new InfrastructureError(`A moldura de medição não compilou com ${host.compiler.name}:\n${probeBuild.output.slice(0, 2000)}`);
    }
    const probeRun = await host.run(probeBuild.program, harnessInput({ mode: 'probe', n: 1, threads: 1, arg: 0, seed: 1, samples: 1, iterations: 1, warmupMs: 0, minRegionMs: 1, deadlineMs: 5_000, memoryBytes: 0, tolerance: 0 }), 10_000);
    stopIfCancelled();
    const probe: ProbeOutput | null = parseProbe(probeRun.stdout);
    if (!probe) throw new InfrastructureError('A sonda do ambiente não respondeu: o relógio e o processador não puderam ser lidos.');
    env.simd = probe.simd.filter((f): f is SimdFeature => (SIMD_FEATURES as readonly string[]).includes(f));
    timings.environmentMs = performance.now() - began;

    /* ---------------------------- compilação --------------------------- */
    stopIfCancelled();
    tell('compiling');
    const compileBegan = performance.now();
    for (const spec of config.variants) {
      stopIfCancelled();
      const missing = [...new Set<SimdFeature>([...spec.requires, ...(spec.build.isa === 'avx2' ? (['avx2'] as const) : [])])].filter((f) => !env.simd.includes(f));
      if (missing.length) {
        fail(spec.id, 'unsupported', `Precisa de ${missing.join(', ')}; o processador e o sistema daqui oferecem ${env.simd.join(', ') || 'nenhum conjunto SIMD detectado'}. Nada foi compilado.`);
        continue;
      }
      try {
        benchFlags(host.compiler, spec.build, host.windows);
      } catch (err) {
        if (!(err instanceof UnsupportedError)) throw err;
        fail(spec.id, 'unsupported', err.message);
        continue;
      }
      const files = [...HARNESS_FILES, ...config.shared, ...spec.files];
      const built = await build(`v-${spec.id}`, files, spec.build, config.kind === 'profile' ? profileFlags(host.compiler) : []);
      if (built.status === 'cancelled') throw new CancelledError('Cancelado.');
      of(spec.id).compile = { durationMs: built.durationMs, warnings: built.warnings, diagnostics: built.diagnostics, output: built.output, flags: built.flags };
      if (built.status === 'ok') {
        programs.set(spec.id, built.program);
        events.variant?.(of(spec.id));
      } else fail(spec.id, built.status, { 'compile-error': 'Não compilou.', 'link-error': 'Compilou, mas não linkou.', 'build-timeout': 'A compilação passou do prazo.', 'build-error': 'O compilador falhou ou escreveu mais do que o aceito.' }[built.status]);
    }
    timings.compileMs = performance.now() - compileBegan;

    /* ---------------------------- calibração --------------------------- */
    const ok = () => config.variants.filter((v) => of(v.id).status === 'ok');
    const iterations = new Map<string, number>();
    const costs: number[] = [];
    const pilot = new Map<string, number>();
    if (config.kind !== 'inspect') {
      const pilotBegan = performance.now();
      tell('calibrating');
      total = config.points.length * ok().length;
      for (const [i, p] of config.points.entries()) {
        for (const spec of ok()) {
          stopIfCancelled();
          const r = await once(spec, i, 'pilot', 0);
          done++;
          tell();
          if (!r) continue;
          const n = config.plan.iterations || Math.min(BENCH_LIMITS.iterations, roundIterations(r.output.iterations));
          const region = (r.output.samples[0].ns / r.output.iterations) * n;
          iterations.set(`${i}/${spec.id}`, n);
          points[i].items = r.output.items;
          points[i].bytes = r.output.bytes;
          const cost = r.overheadMs + (r.output.time.prepare + r.output.time.verify) / 1e6 + Math.max(config.plan.warmupMs, region / 1e6) + (config.plan.samples * region) / 1e6;
          costs.push(cost);
          pilot.set(`${i}/${spec.id}`, cost);
          if (cost > config.limits.processTimeoutMs) fail(spec.id, 'timeout', `Com ${n} iteração(ões) e ${config.plan.samples} amostras, cada processo levaria cerca de ${(cost / 1000).toFixed(1).replace('.', ',')} s no ponto ${p.n}/${p.threads}/${p.arg}; o prazo por processo é ${config.limits.processTimeoutMs / 1000} s. Reduza a entrada, a região ou as amostras.`);
        }
      }
      timings.pilotMs = performance.now() - pilotBegan;
    }

    /* ----------------------------- medição ----------------------------- */
    let outcome: BenchResult['outcome'] = 'complete';
    if (config.kind === 'measure') {
      if (of(config.baseline).status !== 'ok') outcome = 'failed';
      else {
        const slots = schedule(config.plan, config.points.length, ok().map((v) => v.id));
        estimatedMs = slots.reduce((sum, s) => sum + (pilot.get(`${s.point}/${s.variant}`) ?? 0), 0);
        const left = deadline - performance.now();
        if (estimatedMs > left) throw new UnsupportedError(`A medição levaria cerca de ${Math.ceil(estimatedMs / 1000)} s e restam ${Math.max(0, Math.floor(left / 1000))} s do prazo total. Reduza pontos, variantes, rodadas ou a região mínima, ou aumente o prazo.`);
        total = slots.length;
        done = 0;
        tell('measuring');
        for (const slot of slots) {
          stopIfCancelled();
          const spec = config.variants.find((v) => v.id === slot.variant)!;
          if (of(spec.id).status === 'ok') {
            if (performance.now() > deadline) throw new InfrastructureError('O prazo total acabou no meio da medição: a máquina ficou mais lenta do que na calibração. Nada foi registrado.');
            const n = iterations.get(`${slot.point}/${spec.id}`)!;
            const r = await once(spec, slot.point, 'measure', n, slot.round);
            if (r) record(slot.point, spec.id, slot.round, slot.position, n, r.output, r.run);
          }
          done++;
          tell();
        }
        if (!ok().some((v) => v.id === config.baseline) || ok().length === 0) outcome = 'failed';
      }
    } else if (ok().length === 0) outcome = 'failed';

    /* ------------------------- amostragem de pilha ---------------------- */
    let profile: BenchResult['profile'] = null;
    if (config.kind === 'profile' && ok().length) {
      tell('profiling');
      const spec = ok()[0];
      const p = config.points[0];
      const n = iterations.get(`0/${spec.id}`)!;
      const durationMs = Math.min(BENCH_LIMITS.profileMs, 3_000);
      const input = harnessInput({ mode: 'profile', n: p.n, threads: p.threads, arg: p.arg, seed: config.seed, samples: 1, iterations: n, warmupMs: config.plan.warmupMs, minRegionMs: durationMs + 2_500, deadlineMs: BENCH_LIMITS.processTimeoutMs, memoryBytes: config.limits.memoryBytes, tolerance: config.tolerance });
      profile = await recordStacks(host, programs.get(spec.id)!, input, spec.id, durationMs, config.plan.warmupMs);
      stopIfCancelled();
    }

    /* ----------------------------- inspeção ---------------------------- */
    if (config.inspect && outcome !== 'failed') {
      tell('inspecting');
      const inspectBegan = performance.now();
      for (const spec of config.variants) {
        stopIfCancelled();
        if (!programs.has(spec.id)) continue;
        of(spec.id).inspection = await inspect(spec);
        events.variant?.(of(spec.id));
      }
      timings.inspectMs = performance.now() - inspectBegan;
    }
    stopIfCancelled();

    for (const p of points) {
      for (const s of p.series) {
        for (const r of s.processes) {
          timings.measuredMs += r.measuredMs;
          timings.prepareMs += r.prepareMs;
          timings.warmupMs += r.warmupMs;
          timings.verifyMs += r.verifyMs;
          timings.processMs += Math.max(0, r.wallMs - r.mainMs);
        }
      }
    }
    timings.totalMs = performance.now() - began;
    result = {
      format: RESULT_FORMAT,
      version: RESULT_VERSION,
      id: randomUUID(),
      producedAt: new Date().toISOString(),
      outcome,
      config,
      hashes: { harness: hashFiles(HARNESS_FILES), shared: hashFiles(config.shared), variants: Object.fromEntries(config.variants.map((v) => [v.id, hashFiles(v.files)])) },
      environment: env,
      clock: { source: 'std::chrono::steady_clock', tickNs: probe.tickNs, overheadNs: probe.overheadNs },
      counters: probe.counters === 'proc_pid_rusage' ? { source: 'proc_pid_rusage (macOS)', what: 'instruções e ciclos do processo inteiro, com a parcela nos núcleos de desempenho; lidos fora da região medida' } : null,
      variants,
      // Os pontos seguem a ordem da configuração; sem medição completa, não há ponto.
      points: config.kind === 'measure' && outcome === 'complete' ? points : [],
      derived: [],
      timings,
      notes: [],
      profile,
    };
    result.derived = derive(result);
    result.notes = [...diagnose(result), ...host.problems.map((message) => ({ code: 'leftover', severity: 'warning' as const, message }))];
    return result;
  } catch (err) {
    // O Sandbox relata um cancelamento no meio de uma operação do Docker como falha dela.
    if (signal.aborted && !(err instanceof CancelledError)) throw new CancelledError('Cancelado.');
    throw err;
  } finally {
    await host.dispose();
    if (result && host.problems.length && !result.notes.some((n) => n.code === 'leftover')) result.notes.push(...host.problems.map((message) => ({ code: 'leftover', severity: 'warning' as const, message })));
  }

  /* ------------------------------------------------------------------ */

  type Built = { status: 'ok' | 'compile-error' | 'link-error' | 'build-timeout' | 'build-error' | 'cancelled'; program: string; durationMs: number; warnings: number; diagnostics: Diagnostic[]; output: string; flags: { compile: string[]; link: string[] } };

  async function build(dir: string, files: SourceFile[], config_: VariantSpec['build'], extra: string[] = []): Promise<Built> {
    const t = { family: host.compiler.family };
    const base = benchFlags(host.compiler, config_, host.windows);
    const flags = { compile: [...base.compile, ...extra], link: base.link };
    const began = performance.now();
    const stop = began + config.limits.buildTimeoutMs;
    const left = () => Math.floor(Math.min(stop, deadline) - performance.now());
    await host.write(dir, files);
    const diagnostics: Diagnostic[] = [];
    const output: string[] = [];
    const finish = (status: Built['status']): Built => ({
      status,
      program: `${dir}/${host.exe}`,
      durationMs: performance.now() - began,
      warnings: diagnostics.filter((d) => d.severity === 'warning').length,
      diagnostics: diagnostics.slice(0, 100),
      output: output.join('\n').slice(0, 64 * 1024),
      flags,
    });
    const step = async (stage: 'compile' | 'link', args: string[], echo: string | null): Promise<Built['status']> => {
      const r = await host.tool(stage === 'compile' ? 'compiler' : 'linker', args, dir, left());
      const text = r.text
        .replaceAll(`${dir}/`, '')
        .replaceAll(`${dir}\\`, '')
        .split(/\r?\n/)
        .filter((l) => l.trim() && l.trim() !== echo)
        .join('\n');
      if (text) output.push(text);
      diagnostics.push(...parseDiagnostics(text).map((d) => ({ ...d, stage, ...(d.file ? { file: d.file.replace(/\\/g, '/') } : {}) })));
      if (r.cancelled) return 'cancelled';
      if (r.timedOut) return 'build-timeout';
      if (r.overflow) return 'build-error';
      return r.exitCode === 0 ? 'ok' : stage === 'compile' ? 'compile-error' : 'link-error';
    };
    const objects: string[] = [];
    // O que não é a unidade da variante pode ser reaproveitado se as fontes que ela vê forem as mesmas.
    const visible = hashFiles(files.filter((f) => f.path !== 'variant.cpp'));
    for (const [i, f] of files.filter((x) => isTranslationUnit(x.path)).entries()) {
      const key = f.path === 'variant.cpp' ? null : `${visible}|${f.path}|${flags.compile.join(' ')}`;
      const known = key && units.get(key);
      if (known) {
        objects.push(`../${known}`);
        continue;
      }
      const object = objectName(t, i);
      const status = await step('compile', compileArgs(t, flags.compile, f.path, object), f.path.split('/').at(-1) ?? null);
      if (status !== 'ok') return finish(status);
      if (key) units.set(key, `${dir}/${object}`);
      objects.push(object);
    }
    return finish(await step('link', linkArgs(t, flags.link, objects, host.exe), null));
  }

  /** Um processo. `null` quando falhou — e a variante já foi marcada. */
  async function once(spec: VariantSpec, pointIndex: number, mode: 'pilot' | 'measure', n: number, round = 0): Promise<{ output: HarnessOutput; run: ProgramRun; overheadMs: number } | null> {
    const p = config.points[pointIndex];
    const timeoutMs = budget(config.limits.processTimeoutMs);
    const samples = mode === 'pilot' ? 1 : config.plan.samples;
    const input = harnessInput({ mode, n: p.n, threads: p.threads, arg: p.arg, seed: config.seed, samples, iterations: n, warmupMs: config.plan.warmupMs, minRegionMs: config.plan.minRegionMs, deadlineMs: timeoutMs, memoryBytes: config.limits.memoryBytes, tolerance: config.tolerance });
    const run = await host.run(programs.get(spec.id)!, input, timeoutMs + 500);
    if (run.cancelled) throw new CancelledError('Cancelado.');
    const collect = performance.now();
    const where = config.points.length > 1 ? ` (n=${p.n}, threads=${p.threads}, parâmetro=${p.arg})` : '';
    const reply = parseHarness(run.stdout, samples);
    timings.collectMs += performance.now() - collect;
    if (run.timedOut || (reply.kind === 'limit' && reply.what === 'time')) return (fail(spec.id, 'timeout', `O processo passou do prazo de ${config.limits.processTimeoutMs / 1000} s${where}.`), null);
    if (run.memoryLimited || (reply.kind === 'limit' && reply.what === 'memory')) return (fail(spec.id, 'memory-limit', `O programa passou de ${Math.round(config.limits.memoryBytes / 1048576)} MiB${where} e foi encerrado.`), null);
    if (run.outputLimited) return (fail(spec.id, 'output-limit'), null);
    if (reply.kind === 'incorrect') {
      of(spec.id).mismatch = reply.mismatch;
      // No piloto a conferência vem antes de tudo; errar depois de já ter acertado é outra coisa.
      return (fail(spec.id, mode === 'pilot' && round === 0 ? 'incorrect' : 'nondeterministic', `${MESSAGES[mode === 'pilot' ? 'incorrect' : 'nondeterministic']}${where}`), null);
    }
    if (run.signal || (run.exitCode !== 0 && run.exitCode !== null && run.exitCode < 0)) return (fail(spec.id, 'crash', `O programa terminou por ${run.signal ?? `código ${run.exitCode}`}${where}.${run.stderr ? `\n${run.stderr.slice(0, 1500)}` : ''}`), null);
    if (run.exitCode !== 0) return (fail(spec.id, 'nonzero-exit', `O programa terminou com código ${run.exitCode}${where}.${run.stderr ? `\n${run.stderr.slice(0, 1500)}` : ''}`), null);
    if (reply.kind !== 'ok') return (fail(spec.id, 'protocol', `A moldura não recebeu uma medição válida: ${reply.kind === 'protocol' ? reply.message : reply.kind}${where}.`), null);
    if (reply.output.samples.some((s) => s.ns <= 0)) return (fail(spec.id, 'protocol', `Uma amostra durou menos que um passo do relógio${where}: aumente as iterações ou a região mínima.`), null);
    return { output: reply.output, run, overheadMs: Math.max(0, run.wallMs - reply.output.time.main / 1e6) };
  }

  function record(point: number, variant: string, round: number, position: number, n: number, o: HarnessOutput, run: ProgramRun): void {
    const list = points[point].series;
    let series = list.find((s) => s.variant === variant);
    if (!series) {
      series = { variant, iterations: n, samples: [], warmup: o.warmup, processes: [], anatomy: null } satisfies Series;
      list.push(series);
      list.sort((a, b) => config.variants.findIndex((v) => v.id === a.variant) - config.variants.findIndex((v) => v.id === b.variant));
    }
    if (o.anatomy) series.anatomy = { workers: o.anatomy.busyNs.length, ...o.anatomy };
    o.samples.forEach((s, index) => series.samples.push({ round, position, index, iterations: n, ...s }));
    series.processes.push({ round, position, wallMs: run.wallMs, mainMs: o.time.main / 1e6, prepareMs: o.time.prepare / 1e6, warmupMs: o.time.warmup / 1e6, measuredMs: o.time.measured / 1e6, verifyMs: o.time.verify / 1e6, peakRssBytes: o.peakRssBytes });
    events.samples?.(point, variant, o.samples.map((s) => s.ns / n));
  }

  async function inspect(spec: VariantSpec): Promise<Inspection | null> {
    const dir = `v-${spec.id}`;
    const t = { family: host.compiler.family };
    const flags = benchFlags(host.compiler, spec.build, host.windows).compile;
    const assembly = `inspect-${assemblyName(t, 0)}`;
    const object = `inspect-${objectName(t, 0)}`;
    const { args, remarks: source } = inspectArgs(host.compiler, flags, 'variant.cpp', assembly, object);
    const r = await host.tool('compiler', args, dir, budget(config.limits.buildTimeoutMs));
    if (r.cancelled) throw new CancelledError('Cancelado.');
    if (r.exitCode !== 0 || r.timedOut || r.overflow) return null;
    const text = (await host.read(`${dir}/${assembly}`, CEILING.artifactBytes))?.toString('utf8');
    if (!text) return null;
    // O tamanho do código é o do objeto que foi medido, sem `-g1`.
    const measured = await host.read(`${dir}/${objectName(t, [...HARNESS_FILES, ...config.shared, ...spec.files].filter((f) => isTranslationUnit(f.path)).findIndex((f) => f.path === 'variant.cpp'))}`, CEILING.artifactBytes);
    const x86 = host.compiler.family === 'msvc' || isX86Target(host.compiler.target ?? undefined);
    const arch = x86 ? 'x86' : 'aarch64';
    const parsed = host.compiler.family === 'msvc' ? parseMsvc(text, BENCH_LIMITS.assemblyBytes) : parseGnu(text, arch, 'variant.cpp', BENCH_LIMITS.assemblyBytes);
    const remarks = host.compiler.family === 'msvc' ? msvcRemarks(r.text) : host.compiler.family === 'gcc' ? gccRemarks(r.text) : clangRemarks(r.text);
    return {
      functions: parsed.functions.slice(0, 120),
      truncated: parsed.truncated || parsed.functions.length > 120,
      syntax: host.compiler.family === 'msvc' ? 'x86-64 msvc' : x86 ? 'x86-64 intel' : /aarch64|arm64/.test(host.compiler.target ?? '') ? 'aarch64' : 'outra',
      flags: args.filter((a) => a !== 'variant.cpp' && !a.includes('inspect-') && a !== '-o'),
      codeBytes: measured ? codeBytes(measured) : null,
      remarks: remarks.slice(0, BENCH_LIMITS.remarks),
      remarksSource: source,
    };
  }
}
