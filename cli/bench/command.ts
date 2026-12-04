/** Performance Lab no terminal: o mesmo motor da interface, em qualquer plataforma. */
import { readFileSync } from 'node:fs';
import { open, stat, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';
import { UnsupportedError } from '../../src/runtime/contract.ts';
import { comparePoint, VERDICT_LABEL } from '../../src/performance/analysis.ts';
import { AVAILABILITY_LABEL, BENCH_LIMITS, BENCH_PROTOCOL, FAILURE_LABEL, MODALITY_LABEL, RUN_STATE_LABEL, type BenchConfig, type BenchResult, type Family } from '../../src/performance/contract.ts';
import { getExperiment, labs } from '../../src/performance/experiments/index.ts';
import { configFor, initialChoices } from '../../src/performance/experiments/request.ts';
import { checkResult, parseRequestDocument, parseResult, serializeResult } from '../../src/performance/validate.ts';
import { LIMITS } from '../sandbox/profile.ts';
import { findToolchains } from '../toolchains.ts';
import { capabilities } from './capabilities.ts';
import { runBenchmark } from './engine.ts';
import { detectMachine } from './machine.ts';
import { opener, trustDigest } from './open.ts';

interface Io {
  out: (line: string) => void;
  err: (line: string) => void;
}

export async function benchCapabilities(io: Io): Promise<void> {
  const { os, machine } = await detectMachine();
  io.out(`${machine.cpu} · ${machine.arch} · ${os.name} (${os.release})`);
  io.out(`núcleos lógicos ${machine.logicalCores}${machine.groups.length ? ` · ${machine.groups.map((g) => `${g.physical} ${g.name}`).join(' + ')}` : ''}${machine.cacheLineBytes ? ` · linha de cache declarada ${machine.cacheLineBytes} B` : ''}\n`);
  for (const c of await capabilities()) io.out(`${AVAILABILITY_LABEL[c.status].padEnd(15)} ${c.label}${c.source ? ` [${c.source}]` : ''}\n                ${c.detail}`);
}

export function benchList(io: Io): void {
  for (const lab of labs) {
    io.out(`\n${lab.title}`);
    for (const e of lab.experiments) io.out(`  ${e.id.padEnd(22)} ${e.title} (${e.variants.map((v) => v.id).join(', ')})`);
  }
}

const time = (ns: number): string => (ns < 1e3 ? `${ns.toFixed(1)} ns` : ns < 1e6 ? `${(ns / 1e3).toFixed(2)} µs` : `${(ns / 1e6).toFixed(2)} ms`);

export function summaryLines(r: BenchResult): string[] {
  const e = r.environment;
  const lines = [
    `${r.config.subject.id} — ${r.config.subject.title}`,
    `ambiente    ${e.machine.cpu} (${e.machine.arch}) · ${e.os.name} · ${MODALITY_LABEL[e.modality]}`,
    `compilador  ${e.toolchain.name}`,
    `plano       ${r.config.plan.rounds} rodadas × ${r.config.plan.samples} amostras · aquecimento ${r.config.plan.warmupMs} ms · região ≥ ${r.config.plan.minRegionMs} ms · ordem ${r.config.plan.order} (seed ${r.config.plan.orderSeed}) · seed da entrada ${r.config.seed}`,
  ];
  for (const v of r.variants) if (v.status !== 'ok') lines.push(`  ${v.label}: ${FAILURE_LABEL[v.status]} — ${v.message ?? ''}`);
  r.points.forEach((p, i) => {
    lines.push(`n=${p.n} threads=${p.threads} parâmetro=${p.arg}`);
    for (const c of comparePoint(r, i)) {
      const label = r.variants.find((v) => v.id === c.variant)!.label;
      if (c.medianNs === null) continue;
      lines.push(`  ${label.padEnd(34)} ${time(c.medianNs).padStart(10)}/chamada${c.interval ? ` [${time(c.interval.low)} – ${time(c.interval.high)}]` : ''}${c.speedup ? `  speedup ${c.speedup.value.toFixed(3)} [${c.speedup.low.toFixed(3)} – ${c.speedup.high.toFixed(3)}]` : ''}  ${VERDICT_LABEL[c.verdict]}`);
    }
  });
  const t = r.timings;
  lines.push(`tempos      compilação ${(t.compileMs / 1000).toFixed(1)} s · calibração ${(t.pilotMs / 1000).toFixed(1)} s · regiões medidas ${(t.measuredMs / 1000).toFixed(2)} s · preparo ${(t.prepareMs / 1000).toFixed(2)} s · processos ${(t.processMs / 1000).toFixed(2)} s · total ${(t.totalMs / 1000).toFixed(1)} s`);
  for (const n of r.notes) lines.push(`aviso       ${n.message}`);
  return lines;
}

export interface BenchOptions {
  sandbox: boolean;
  native: boolean;
  toolchain?: string;
  quick: boolean;
  out?: string;
}

export async function benchRun(target: string, options: BenchOptions, io: Io, signal: AbortSignal): Promise<number> {
  if (options.sandbox === options.native) {
    io.err('Escolha onde executar: --sandbox (container) ou --trust-host-code (sem isolamento, com as suas permissões).');
    return 4;
  }
  const modality = options.native ? 'native' : 'sandbox';
  const { machine } = await detectMachine();
  const local = options.native ? await findToolchains(signal) : [];
  const family = (options.toolchain ?? (options.native ? local[0]?.family : 'gcc')) as Family | undefined;
  if (!family) throw new UnsupportedError('Nenhum compilador C++ foi encontrado nesta máquina.');
  const maxThreads = options.native ? availableParallelism() : LIMITS.bench.cpus;
  const fast = options.native && machine.groups.length > 1 ? machine.groups[0].physical : null;
  let config: BenchConfig;
  if (target.endsWith('.json')) {
    if ((await stat(target)).size > BENCH_LIMITS.requestBytes) throw new UnsupportedError('O pedido é grande demais.');
    config = { ...parseRequestDocument(readFileSync(target, 'utf8')), modality, toolchain: family };
  } else {
    const e = getExperiment(target);
    if (!e) throw new UnsupportedError(`Experimento desconhecido: ${target}. Veja: node cli/cerne.mjs bench list`);
    const choices = initialChoices(e, { modality, toolchain: family, maxThreads });
    config = configFor(e, { ...choices, variants: e.variants.map((v) => v.id) }, { maxThreads, fastCores: fast });
  }
  if (options.quick) config = { ...config, plan: { ...config.plan, rounds: 6, samples: 3, warmupMs: 60, minRegionMs: 2 } };
  // Reservado antes de medir: um destino impossível não pode custar a medição inteira.
  const out = resolve(options.out ?? `${config.subject.id.replace('/', '-')}.cerne-benchmark.json`);
  await (await open(out, 'a')).close();
  if (options.native) io.err('AVISO: executando sem isolamento, com as suas permissões, porque você declarou confiar neste código.');
  const request = { protocol: BENCH_PROTOCOL, trust: options.native ? trustDigest(config) : null, ...config } as const;
  let last = '';
  const result = await runBenchmark({
    config,
    open: opener(request, { allowNative: options.native }),
    signal,
    events: {
      status: (s) => {
        const line = `${RUN_STATE_LABEL[s.state]}${s.total ? ` ${s.done}/${s.total}` : ''}`;
        if (RUN_STATE_LABEL[s.state] !== last) io.err(line);
        last = RUN_STATE_LABEL[s.state];
      },
    },
  });
  checkResult(JSON.parse(JSON.stringify(result)));
  await writeFile(out, serializeResult(result));
  for (const l of summaryLines(result)) io.out(l);
  io.out(`resultado   ${out}`);
  return result.outcome === 'complete' ? 0 : 1;
}

export async function benchShow(file: string, io: Io): Promise<void> {
  if ((await stat(file)).size > BENCH_LIMITS.resultBytes) throw new UnsupportedError('O resultado é grande demais.');
  for (const l of summaryLines(parseResult(readFileSync(file, 'utf8')))) io.out(l);
}
