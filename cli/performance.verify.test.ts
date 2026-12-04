import { readdir, readFile, rm } from 'node:fs/promises';
import { homedir, hostname, tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comparePoint, derive, perCall } from '../src/performance/analysis.ts';
import { BENCH_LIMITS, BENCH_PROTOCOL, DEFAULT_BENCH_LIMITS, DEFAULT_VARIANT_BUILD, type BenchConfig, type BenchModality, type BenchRequest, type BenchResult, type Family, type RunEvent, type RunStatus, type VariantSpec } from '../src/performance/contract.ts';
import { experiments, getExperiment } from '../src/performance/experiments/index.ts';
import { configFor, initialChoices } from '../src/performance/experiments/request.ts';
import { checkResult, parseRequestDocument, parseResult, requestDocument, serializeResult } from '../src/performance/validate.ts';
import { CancelledError, UnsupportedError } from '../src/runtime/contract.ts';
import { DEBUG_PROTOCOL } from '../src/debug/contract.ts';
import { smokeConfig } from './bench/allExperiments.ts';
import { runBenchmark, type EngineEvents } from './bench/engine.ts';
import { levelsOf } from './bench/flags.ts';
import { NATIVE_OFF, opener, trustDigest } from './bench/open.ts';
import { canSampleStacks } from './bench/profiler.ts';
import { call, ORIGIN, type Target } from './debugger/testClient.ts';
import { startService, type DebugService, type ServiceOptions } from './debugger/server.ts';
import { EXIT, main } from './main.ts';
import type { SandboxEnv } from './sandbox/container.ts';
import { listOwned, prepareEnvironment } from './sandbox/environment.ts';
import { LIMITS } from './sandbox/profile.ts';
import { findToolchains } from './toolchains.ts';

/**
 * Verificação REAL do Performance Lab: compiladores, processos e containers de verdade, em qualquer plataforma.
 * Nada aqui exige um ganho ou um tempo absoluto: as máquinas e os compiladores são diferentes.
 *
 *   npm run verify:performance
 */
const enabled = process.env.VERIFY_PERFORMANCE === '1';
const withSandbox = enabled && process.env.VERIFY_NO_SANDBOX !== '1';
const local = enabled ? await findToolchains() : [];
let env: SandboxEnv | null = null;
let blocked = '';
if (withSandbox) {
  try {
    env = await prepareEnvironment();
  } catch (err) {
    blocked = (err as Error).message;
  }
}

interface Place {
  modality: BenchModality;
  toolchain: Family;
  name: string;
  maxThreads: number;
}
const nativeFamilies = [...new Set(local.map((t) => t.family))];
const native: Place[] = nativeFamilies.map((toolchain) => ({ modality: 'native', toolchain, name: `Native · ${local.find((t) => t.family === toolchain)!.name}`, maxThreads: Math.min(8, navigator.hardwareConcurrency) }));
const sandbox: Place[] = env ? (['gcc', 'clang'] as const).map((toolchain) => ({ modality: 'sandbox', toolchain, name: `Sandbox · ${toolchain}`, maxThreads: LIMITS.bench.cpus })) : [];
const places = [...native, ...sandbox];

it.skipIf(!enabled)('há ao menos um lugar para medir', () => expect(places.length).toBeGreaterThan(0));
it.skipIf(!withSandbox)('o Sandbox está utilizável', () => expect(blocked).toBe(''));

/* ------------------------- programas de verificação ------------------------- */

/** Um mundo de n valores; a conferência compara a soma com a referência da mesma seed. */
const world = (members = '', construct = '') => ({
  path: 'world.hpp',
  content: `#pragma once
#include "bench.hpp"
struct World {
    std::vector<std::uint64_t> input;
    std::uint64_t sum = 0;
    ${members}
    explicit World(const cerne::Params& p) : input(p.n) {
        cerne::Random random(p.seed);
        for (auto& x : input) x = random.below(1000);
        ${construct}
    }
    void check(cerne::Check& out) const { out.add(sum); }
    static void expect(const cerne::Params& p, int, cerne::Check& out) {
        World world(p);
        std::uint64_t total = 0;
        for (const auto x : world.input) total += x;
        out.add(total);
    }
    std::uint64_t items() const { return input.size(); }
    std::uint64_t bytes() const { return input.size() * sizeof(std::uint64_t); }
};
`,
});
const SUM = 'world.sum = 0;\n    for (const auto x : world.input) world.sum += x;';
const kernel = (body: string, includes = '') => `#include "world.hpp"\n${includes}\nvoid kernel(World& world) {\n    ${body}\n}\n`;
const spin = (us: string) => `const auto until = cerne::Clock::now() + std::chrono::microseconds(${us});\n    while (cerne::Clock::now() < until) {}`;

const variant = (id: string, content: string, more: Partial<VariantSpec> = {}): VariantSpec => ({ id, label: `Variante ${id}`, files: [{ path: 'variant.cpp', content }], build: DEFAULT_VARIANT_BUILD, requires: [], control: false, ...more });
const good = variant('boa', kernel(SUM));

/** Uma comparação tem ao menos duas variantes: quem pede uma só ganha a cópia dela. */
const pair = (list: VariantSpec[]): VariantSpec[] => (list.length > 1 ? list : [...list, { ...list[0], id: `${list[0].id}-b` }]);
const config = (at: Place, { variants, ...change }: Partial<BenchConfig> = {}): BenchConfig => ({
  kind: 'measure',
  subject: { id: 'performance/verificacao', title: 'Verificação' },
  modality: at.modality,
  toolchain: at.toolchain,
  shared: [world()],
  variants: change.kind && change.kind !== 'measure' ? (variants ?? [good]) : pair(variants ?? [good]),
  baseline: variants?.[0]?.id ?? 'boa',
  points: [{ n: 4096, threads: 1, arg: 0 }],
  axis: null,
  seed: 1,
  plan: { rounds: 2, samples: 2, iterations: 0, warmupMs: 5, minRegionMs: 1, order: 'random', orderSeed: 1 },
  tolerance: 0,
  inspect: false,
  limits: { ...DEFAULT_BENCH_LIMITS, processTimeoutMs: 5_000, totalTimeoutMs: 120_000 },
  ...change,
});
const run = async (c: BenchConfig, signal = new AbortController().signal, events: EngineEvents = {}): Promise<BenchResult> => {
  const request: BenchRequest = { protocol: BENCH_PROTOCOL, trust: c.modality === 'native' ? trustDigest(c) : null, ...c };
  const result = await runBenchmark({ config: c, open: opener(request, { allowNative: true, toolchains: async () => local }), signal, events });
  // Todo resultado produzido tem de ser aceito, sem mudar, pelo que importa arquivos.
  expect(parseResult(serializeResult(result))).toEqual(result);
  return result;
};
/** Quem falhou não tem amostra, e quem ficou tem todas. */
const coherent = (r: BenchResult) => {
  for (const p of r.points) {
    for (const s of p.series) {
      expect(r.variants.find((v) => v.id === s.variant)!.status).toBe('ok');
      expect(s.samples).toHaveLength(r.config.plan.rounds * r.config.plan.samples);
      expect(s.samples.every((x) => Number.isSafeInteger(x.ns) && x.ns > 0)).toBe(true);
    }
  }
};
const statusOf = (r: BenchResult, id: string) => r.variants.find((v) => v.id === id)!;
const perCallOf = (r: BenchResult, id: string, point = 0) => r.points[point].series.find((s) => s.variant === id)!.samples.map(perCall);
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/* ----------------------------- nada abandonado ------------------------------ */

const leftovers = async () => ({
  folders: (await readdir(tmpdir())).filter((f) => f.startsWith('cerne-bench-')),
  containers: env ? (await listOwned(env.docker)).filter((c) => c.name.includes('-bench-') && c.pid === process.pid).map((c) => c.name) : [],
});
let before: string[] = [];
beforeAll(async () => {
  if (enabled) before = (await leftovers()).folders;
});
const clean = async () => {
  const now = await leftovers();
  expect(now.folders.filter((f) => !before.includes(f))).toEqual([]);
  expect(now.containers).toEqual([]);
};
afterAll(async () => {
  if (enabled) await clean();
});

/* --------------------------------- o motor ---------------------------------- */

describe.skipIf(!enabled).each(places)('$name', (at) => {
  it('mede, guarda cada amostra e leva o ambiente inteiro no resultado', async () => {
    const statuses: RunStatus[] = [];
    const seen: Record<string, number> = {};
    const r = await run(config(at, { variants: [good, variant('outra', kernel(SUM))], plan: { ...config(at).plan, rounds: 6, samples: 3 }, inspect: true }), undefined, { status: (s) => statuses.push(s), samples: (_, v, xs) => (seen[v] = (seen[v] ?? 0) + xs.length) });
    expect(r.outcome).toBe('complete');
    coherent(r);
    expect(seen).toEqual({ boa: 18, outra: 18 });
    const series = r.points[0].series[0];
    expect(new Set(series.processes.map((p) => p.round)).size).toBe(6);
    expect(r.points[0]).toMatchObject({ items: 4096, bytes: 4096 * 8 });
    expect(r.environment).toMatchObject({ modality: at.modality, toolchain: { family: at.toolchain } });
    expect(r.environment.machine.cpu.length).toBeGreaterThan(2);
    expect(r.environment.machine.logicalCores).toBeGreaterThan(0);
    expect(r.environment.simd.length).toBeGreaterThan(0);
    expect(r.clock).toMatchObject({ source: 'std::chrono::steady_clock' });
    expect(r.clock!.tickNs).toBeGreaterThan(0);
    expect(Object.values(r.hashes.variants).every((h) => /^[0-9a-f]{64}$/.test(h))).toBe(true);
    expect(r.derived).toEqual(derive(r));
    expect(comparePoint(r, 0).map((c) => c.verdict)[0]).toBe('baseline');
    expect(statuses.map((s) => s.state)).toEqual(expect.arrayContaining(['preparing', 'compiling', 'calibrating', 'measuring', 'inspecting']));
    expect(statuses.filter((s) => s.state === 'measuring').at(-1)).toMatchObject({ done: 12, total: 12 });
    for (const v of r.variants) {
      expect(v.compile!.warnings).toBe(0);
      expect(v.compile!.flags.compile.join(' ')).not.toMatch(/sanitize|-flto|\/GL/);
    }
    if (at.modality === 'sandbox') expect(r.environment.container).toMatchObject({ cpus: LIMITS.bench.cpus });
  });

  it('nenhum caminho, usuário ou nome da máquina vai no resultado', async () => {
    const text = serializeResult(await run(config(at, { variants: [good, variant('errada', 'int main(')], inspect: true })));
    for (const secret of [homedir(), tmpdir(), hostname(), process.cwd()].filter((x) => x.length > 3)) expect(text).not.toContain(JSON.stringify(secret).slice(1, -1));
    if (userInfo().username.length > 3) expect(text).not.toContain(userInfo().username);
    expect(text).not.toMatch(/cerne-bench-[A-Za-z0-9]{6}/);
  });

  it('preparação, inicialização e conferência ficam fora da região medida', async () => {
    const r = await run(config(at, { shared: [world('', spin('60000'))], variants: [variant('v', kernel(`${SUM}\n    ${spin('1000')}`))], plan: { ...config(at).plan, warmupMs: 0, iterations: 2 } }));
    coherent(r);
    const s = r.points[0].series[0];
    for (const p of s.processes) {
      // A preparação existe e foi contada à parte…
      expect(p.prepareMs).toBeGreaterThanOrEqual(60);
      expect(p.mainMs).toBeGreaterThanOrEqual(p.prepareMs + p.measuredMs + p.verifyMs + p.warmupMs - 1);
      expect(p.wallMs).toBeGreaterThanOrEqual(p.mainMs - 1);
    }
    // … e nenhuma amostra a inclui: cada uma são 2 chamadas de 1 ms.
    for (const x of s.samples) {
      expect(x.iterations).toBe(2);
      expect(x.ns).toBeGreaterThanOrEqual(2_000_000);
    }
    expect(median(s.samples.map((x) => x.ns))).toBeLessThan(30_000_000);
  });

  it('o aquecimento é descartado: as primeiras chamadas, lentas, não entram nas amostras', async () => {
    const slow = variant('fria', kernel(`${SUM}\n    ${spin('world.calls++ < 4 ? 20000 : 500')}`));
    const at_ = { shared: [world('int calls = 0;')], variants: [slow] };
    const warm = await run(config(at, { ...at_, plan: { ...config(at).plan, rounds: 1, samples: 4, iterations: 1, warmupMs: 150 } }));
    const s = warm.points[0].series[0];
    expect(s.warmup[0]).toBeGreaterThanOrEqual(20_000_000);
    expect(median(s.samples.map((x) => x.ns))).toBeLessThan(10_000_000);
    // Sem aquecimento, as mesmas chamadas aparecem: o programa é mesmo lento no começo.
    const cold = await run(config(at, { ...at_, plan: { ...config(at).plan, rounds: 1, samples: 4, iterations: 1, warmupMs: 0 } }));
    expect(cold.points[0].series[0].samples[0].ns).toBeGreaterThanOrEqual(20_000_000);
  });

  it('a entrada vem da seed: igual na mesma seed, outra em outra', async () => {
    // A resposta da seed 1, escrita no código: correta para ela, errada para qualquer outra.
    const r = await run(config(at, { variants: [variant('v', kernel('world.sum = 0;'))] }));
    const expected = statusOf(r, 'v').mismatch!;
    expect(statusOf(r, 'v').status).toBe('incorrect');
    const hard = variant('fixa', kernel(`world.sum = ${expected.at(-1)!.expected}ull;`));
    const c = (seed: number) => config(at, { variants: [good, hard], seed });
    const one = await run(c(1));
    expect(one.variants.map((v) => v.status)).toEqual(['ok', 'ok']);
    const again = await run(c(1));
    expect(again.hashes).toEqual(one.hashes);
    expect(again.points[0].series.map((s) => s.processes.map((p) => [p.round, p.position]))).toEqual(one.points[0].series.map((s) => s.processes.map((p) => [p.round, p.position])));
    const two = await run(c(2));
    expect(two.variants.map((v) => v.status)).toEqual(['ok', 'incorrect']);
  });

  it('equivalência: a variante errada não é medida nem comparada, e a inconstante perde o que mediu', async () => {
    const wrong = variant('errada', kernel('world.sum = 0;\n    for (std::size_t i = 1; i < world.input.size(); ++i) world.sum += world.input[i];'));
    // Certa nas primeiras chamadas, errada depois: passa na conferência inicial.
    const flaky = variant('instavel', kernel(`${SUM}\n    static int calls = 0;\n    if (++calls > 40) world.sum += 1;`));
    const r = await run(config(at, { variants: [good, wrong, flaky], plan: { ...config(at).plan, iterations: 100 } }));
    expect(r.outcome).toBe('complete');
    expect(statusOf(r, 'errada').status).toBe('incorrect');
    expect(statusOf(r, 'errada').mismatch!.length).toBeGreaterThan(0);
    expect(['nondeterministic', 'incorrect']).toContain(statusOf(r, 'instavel').status);
    expect(r.points[0].series.map((s) => s.variant)).toEqual(['boa']);
    expect(comparePoint(r, 0).filter((c) => c.variant !== 'boa').every((c) => c.verdict === 'invalid' && c.speedup === null)).toBe(true);
    const none = await run(config(at, { variants: [wrong, good], baseline: 'errada' }));
    expect(none).toMatchObject({ outcome: 'failed', points: [] });
  });

  it('o trabalho não é eliminado: o tempo acompanha a entrada, e o laço existe no Assembly', async () => {
    const body = 'std::uint64_t h = 1469598103934665603ull;\n    for (const auto x : world.input) h = (h ^ x) * 1099511628211ull;\n    world.sum = h;';
    const shared = [{ path: 'world.hpp', content: world().content.replace('std::uint64_t total = 0;', 'std::uint64_t total = 1469598103934665603ull;').replace('total += x;', 'total = (total ^ x) * 1099511628211ull;') }];
    const r = await run(config(at, { shared, variants: [variant('hash', kernel(body))], points: [2_048, 65_536].map((n) => ({ n, threads: 1, arg: 0 })), axis: 'n', inspect: true }));
    coherent(r);
    expect(r.points.map((p) => p.items)).toEqual([2_048, 65_536]);
    // 32 vezes mais elementos encadeados; 8 é folga, não expectativa.
    expect(median(perCallOf(r, 'hash', 1))).toBeGreaterThan(8 * median(perCallOf(r, 'hash', 0)));
    const f = statusOf(r, 'hash').inspection!.functions.find((x) => /kernel/.test(x.name))!;
    expect(f.branches).toBeGreaterThan(0);
  });

  it('níveis de otimização: os do compilador, com as flags reais; O0 e O2 geram códigos diferentes', async () => {
    const levels = levelsOf(at.toolchain);
    const r = await run(config(at, { kind: 'inspect', inspect: true, variants: levels.map(({ level }) => variant(level.toLowerCase(), kernel(SUM), { build: { ...DEFAULT_VARIANT_BUILD, optimization: level } })) }));
    for (const { level, flag } of levels) {
      const v = statusOf(r, level.toLowerCase());
      expect(v.status).toBe('ok');
      expect(v.compile!.flags.compile).toContain(flag);
      expect(v.inspection!.flags).toContain(flag);
      expect(v.inspection!.codeBytes ?? 1).toBeGreaterThan(0);
    }
    const text = (id: string) => statusOf(r, id).inspection!.functions.flatMap((f) => f.body.map((i) => i.text)).join('\n');
    expect(text('o0')).not.toBe(text('o2'));
    if (at.toolchain === 'msvc') expect(statusOf(await run(config(at, { variants: [good, variant('o3', kernel(SUM), { build: { ...DEFAULT_VARIANT_BUILD, optimization: 'O3' } })] })), 'o3').status).toBe('unsupported');
  });

  it('Assembly da arquitetura do alvo, com linhas do código e relatório do compilador', async () => {
    const r = await run(config(at, { kind: 'inspect', inspect: true }));
    expect(r.points).toEqual([]);
    const i = statusOf(r, 'boa').inspection!;
    const target = r.environment.toolchain.target ?? '';
    const arm = /arm64|aarch64/.test(target);
    expect(i.syntax).toBe(at.toolchain === 'msvc' ? 'x86-64 msvc' : arm ? 'aarch64' : 'x86-64 intel');
    const body = i.functions.flatMap((f) => f.body);
    const registers = arm ? /\b[xw]\d+\b/ : /\b[re][a-d]x\b|\br\d+\b|\bxmm\d/;
    expect(body.some((x) => registers.test(x.text))).toBe(true);
    expect(body.some((x) => x.line !== null && x.line >= 3)).toBe(true);
    expect(i.functions.every((f) => f.instructions <= f.body.filter((x) => !x.label).length)).toBe(true);
    expect(i.remarksSource).toBeTruthy();
  });

  it('SIMD: só executa o que o processador e o sistema oferecem; o resto é recusado sem compilar', async () => {
    const e = getExperiment('simd')!;
    const choices = { ...initialChoices(e, { modality: at.modality, toolchain: at.toolchain, maxThreads: 1 }), variants: e.variants.map((v) => v.id) };
    const base = configFor(e, choices, { maxThreads: 1, fastCores: null });
    const r = await run({ ...base, plan: config(at).plan, points: [{ ...base.points[0], n: e.n.options[0].value }], axis: null });
    coherent(r);
    for (const v of r.variants) {
      const requires = e.variants.find((x) => x.id === v.id)!.requires ?? [];
      const missing = requires.filter((f) => !r.environment.simd.includes(f));
      expect([v.id, v.status]).toEqual([v.id, missing.length ? 'unsupported' : 'ok']);
      if (missing.length) expect(v.compile).toBeNull();
      else if (requires.length) expect(v.inspection!.functions.reduce((n, f) => n + f.vector, 0)).toBeGreaterThan(0);
    }
    expect(r.variants.filter((v) => v.status === 'ok').length).toBeGreaterThanOrEqual(2);
  });

  it('threads: o ponto pedido é o executado, com a divisão do trabalho; acima do que cabe é recusa', async () => {
    const e = getExperiment('escala')!;
    const base = configFor(e, { ...initialChoices(e, { modality: at.modality, toolchain: at.toolchain, maxThreads: at.maxThreads }), axis: 'threads' }, { maxThreads: 2, fastCores: null });
    const r = await run({ ...base, plan: config(at).plan, inspect: false });
    coherent(r);
    expect(r.points.map((p) => p.threads)).toEqual([1, 2]);
    const anatomy = r.points[1].series.find((s) => s.anatomy)!.anatomy!;
    expect(anatomy.workers).toBe(2);
    expect(anatomy.busyNs).toHaveLength(2);
    expect(anatomy.busyNs.every((x) => x > 0)).toBe(true);
    await expect(run({ ...base, points: [{ ...base.points[0], threads: BENCH_LIMITS.threads + 1 }], axis: null })).rejects.toThrow(UnsupportedError);
  });

  it('falhas: cada uma com a própria classe, sem derrubar as outras variantes', async () => {
    const r = await run(
      config(at, {
        variants: [
          good,
          variant('sintaxe', 'int main('),
          variant('sem-kernel', '#include "world.hpp"\nvoid outra(World&) {}\n'),
          variant('queda', kernel('*reinterpret_cast<volatile int*>(world.input.size() - 4096 + 16) = 1;\n    world.sum = 0;')),
          variant('sai', kernel('std::exit(7);\n    world.sum = 0;', '#include <cstdlib>')),
          variant('cala', kernel('std::_Exit(0);\n    world.sum = 0;', '#include <cstdlib>')),
        ],
      }),
    );
    expect(Object.fromEntries(r.variants.map((v) => [v.id, v.status]))).toEqual({ boa: 'ok', sintaxe: 'compile-error', 'sem-kernel': 'link-error', queda: 'crash', sai: 'nonzero-exit', cala: 'protocol' });
    expect(statusOf(r, 'sintaxe').compile!.diagnostics.some((d) => d.severity === 'error' && d.file === 'variant.cpp')).toBe(true);
    coherent(r);
  });

  it('limites: prazo, saída e memória encerram o processo e dizem qual foi', async () => {
    const r = await run(
      config(at, {
        variants: [
          good,
          variant('eterna', kernel('for (;;) cerne::clobber();\n    world.sum = 0;')),
          variant('falante', kernel(`for (int i = 0; i < 200000; ++i) std::puts("texto do programa, sem fim");\n    ${SUM}`, '#include <cstdio>')),
          variant('gulosa', kernel(`std::vector<char> block(std::size_t{700} << 20, 'x');\n    cerne::keep(block[block.size() - 1]);\n    ${spin('3000000')}\n    ${SUM}`)),
        ],
        limits: { ...config(at).limits, processTimeoutMs: 2_000, memoryBytes: 256 * 1024 * 1024 },
      }),
    );
    expect(Object.fromEntries(r.variants.map((v) => [v.id, v.status]))).toEqual({ boa: 'ok', eterna: 'timeout', falante: 'output-limit', gulosa: 'memory-limit' });
  });

  it('cancelamento: responde logo, em qualquer fase, e não deixa processo, pasta nem container', async () => {
    for (const phase of ['compiling', 'measuring'] as const) {
      const controller = new AbortController();
      let abortedAt = 0;
      const c = config(at, { variants: [good, variant('lenta', kernel(`${SUM}\n    ${spin('50000')}`))], plan: { ...config(at).plan, rounds: 30, samples: 10 } });
      await expect(
        run(c, controller.signal, {
          status: (s) => {
            if (s.state === phase && !abortedAt) {
              abortedAt = performance.now();
              setTimeout(() => controller.abort(), 150);
            }
          },
        }),
      ).rejects.toThrow(CancelledError);
      expect(performance.now() - abortedAt).toBeLessThan(8_000);
      await clean();
    }
  });

  it('um plano que não cabe no prazo é recusado antes de medir', async () => {
    await expect(run(config(at, { variants: [variant('lenta', kernel(`${SUM}\n    ${spin('20000')}`))], plan: { ...config(at).plan, rounds: 60, samples: 20 }, limits: { ...config(at).limits, totalTimeoutMs: 20_000 } }))).rejects.toThrow(/Reduza/);
  });

  it('contadores: o que o sistema oferece, ou nada — nunca um número inventado', async () => {
    const r = await run(config(at));
    const s = r.points[0].series[0].samples;
    if (at.modality === 'native' && process.platform === 'darwin' && process.arch === 'arm64') {
      expect(r.counters!.source).toContain('proc_pid_rusage');
      expect(s.every((x) => x.instructions! > 0 && x.cycles! > 0)).toBe(true);
    } else {
      expect(r.counters).toBeNull();
      expect(s.every((x) => x.instructions === null && x.cycles === null && x.pCycles === null)).toBe(true);
    }
  });

  it('amostragem de pilha: real onde há ferramenta sem privilégio, recusa explicada onde não há', async () => {
    const c = config(at, { kind: 'profile', plan: { ...config(at).plan, warmupMs: 200 }, points: [{ n: 400_000, threads: 1, arg: 0 }] });
    if (at.modality === 'native' && canSampleStacks()) {
      const { profile } = await run(c);
      expect(profile!.samples).toBeGreaterThan(200);
      expect(profile!.functions.some((f) => /kernel/.test(f.name))).toBe(true);
      expect(profile!.raw).not.toContain(homedir());
    } else await expect(run(c)).rejects.toThrow(UnsupportedError);
  });

  it('os experimentos: toda variante compila sem warnings, executa e confere, na menor entrada e na padrão', async () => {
    const problems: string[] = [];
    for (const e of experiments) {
      const r = await run(smokeConfig(e, { modality: at.modality, toolchain: at.toolchain, maxThreads: at.maxThreads }));
      if (r.outcome !== 'complete') problems.push(`${e.id}: ${r.outcome}`);
      for (const v of r.variants) {
        const expected = e.variants.find((x) => x.id === v.id);
        const missing = (expected?.requires ?? []).filter((f) => !r.environment.simd.includes(f));
        const refused = v.status === 'unsupported' && (missing.length > 0 || at.toolchain === 'msvc');
        if (v.status !== 'ok' && !refused) problems.push(`${e.id}/${v.id}: ${v.status} ${v.message ?? ''} ${v.compile?.output.slice(0, 400) ?? ''}`);
        if (v.status === 'ok' && v.compile!.warnings) problems.push(`${e.id}/${v.id}: ${v.compile!.warnings} warning(s) ${v.compile!.output.slice(0, 400)}`);
        if (v.status === 'ok' && !v.inspection?.functions.length) problems.push(`${e.id}/${v.id}: sem Assembly`);
      }
      coherent(r);
    }
    expect(problems).toEqual([]);
  }, 1_200_000);
});

/* --------------------------------- serviço ---------------------------------- */

describe.skipIf(!enabled)('serviço local', () => {
  const services: DebugService[] = [];
  const serve = async (bench: ServiceOptions['bench']): Promise<DebugService> => {
    const s = await startService({ port: 0, origins: [ORIGIN], bench });
    services.push(s);
    return s;
  };
  afterAll(async () => {
    for (const s of services) await s.close();
  });
  const at = (): Place => places[0];
  const request = (c: BenchConfig, trust: string | null = c.modality === 'native' ? trustDigest(c) : null): BenchRequest => ({ protocol: BENCH_PROTOCOL, trust, ...c });
  const slow = () => config(at(), { variants: [variant('lenta', kernel(`${SUM}\n    ${spin('30000')}`))], plan: { ...config(at()).plan, rounds: 40, samples: 5 } });
  /** Lê o fluxo até o predicado aceitar um evento; devolve tudo o que chegou. */
  const follow = async (target: Target, id: string, until: (e: RunEvent) => boolean): Promise<RunEvent[]> => {
    const res = await fetch(`http://127.0.0.1:${target.port}/v1/bench/runs/${id}/events`, { headers: { origin: ORIGIN, authorization: `Bearer ${target.token}` } });
    expect(res.status).toBe(200);
    const events: RunEvent[] = [];
    let rest = '';
    const decoder = new TextDecoder();
    const reader = res.body!.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return events;
      rest += decoder.decode(value, { stream: true });
      for (let end = rest.indexOf('\n'); end >= 0; end = rest.indexOf('\n')) {
        events.push(JSON.parse(rest.slice(0, end)) as RunEvent);
        rest = rest.slice(end + 1);
        if (until(events.at(-1)!)) {
          await reader.cancel();
          return events;
        }
      }
    }
  };
  const ended = (e: RunEvent) => e.type === 'status' && ['done', 'failed', 'cancelled'].includes(e.status.state);

  it('sem a chave, ou de outra origem, nada responde', async () => {
    const s = await serve({});
    const url = `http://127.0.0.1:${s.port}/v1/bench/status`;
    expect((await fetch(url, { headers: { origin: ORIGIN } })).status).toBe(401);
    expect((await fetch(url, { headers: { origin: 'http://exemplo.test', authorization: `Bearer ${s.token}` } })).status).toBe(403);
    expect((await fetch(`http://127.0.0.1:${s.port}/v1/bench/runs`, { method: 'POST', body: '{}', headers: { origin: ORIGIN, 'content-type': 'application/json' } })).status).toBe(401);
  });

  it('o Cerne Native é recusado sem a permissão de quem iniciou o serviço, e com fontes diferentes das autorizadas', async () => {
    const c = config({ ...at(), modality: 'native', toolchain: native[0]?.toolchain ?? 'clang' });
    const off = await serve({});
    const r = await call(off, 'POST', '/v1/bench/runs', request(c));
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(r.data.error).toBe(NATIVE_OFF);
    expect(await call(off, 'GET', '/v1/bench/status')).toMatchObject({ status: 200, data: { native: { allowed: false }, busy: false } });
    const on = await serve({ allowNative: true });
    for (const trust of [null, 'a'.repeat(64), trustDigest({ ...c, shared: [world('int extra = 0;')] })]) {
      const refused = await call(on, 'POST', '/v1/bench/runs', request(c, trust));
      expect(refused.status).toBeGreaterThanOrEqual(400);
    }
  });

  it('um pedido com campo, caminho ou comando a mais é recusado', async () => {
    const s = await serve({ allowNative: true });
    for (const bad of [{ ...request(config(at())), flags: ['-fplugin=x'] }, { ...request(config(at())), shared: [{ path: '../fora.hpp', content: '' }] }, { ...request(config(at())), toolchain: 'sh' }, { ...request(config(at())), points: [{ n: 1e12, threads: 1, arg: 0 }] }])
      expect((await call(s, 'POST', '/v1/bench/runs', bad)).status).toBe(400);
  });

  it('executa, conta o progresso, e o resultado do fluxo é o mesmo que a plataforma aceita', async () => {
    const s = await serve({ allowNative: true });
    const c = config(at(), { variants: [good, variant('outra', kernel(SUM))] });
    const { status, data } = await call(s, 'POST', '/v1/bench/runs', request(c));
    expect(status).toBe(201);
    const events = await follow(s, data.id as string, ended);
    expect(events[0].type).toBe('sync');
    expect(events.at(-1)).toMatchObject({ type: 'status', status: { state: 'done' } });
    const result = events.find((e) => e.type === 'result');
    expect(result && checkResult(result.result).outcome).toBe('complete');
    expect(events.filter((e) => e.type === 'samples').length).toBe(4);
    // Quem chega depois recebe o retrato com o resultado.
    const late = await follow(s, data.id as string, (e) => e.type === 'sync');
    expect(late[0]).toMatchObject({ type: 'sync', sync: { result: { outcome: 'complete' } } });
  });

  it('um benchmark por vez, e nunca ao lado de uma sessão de debugging', async () => {
    const s = await serve({ allowNative: true });
    const { data } = await call(s, 'POST', '/v1/bench/runs', request(slow()));
    const id = data.id as string;
    await follow(s, id, (e) => e.type === 'status' && e.status.state === 'measuring');
    expect((await call(s, 'POST', '/v1/bench/runs', request(config(at())))).status).toBe(409);
    const launch = { protocol: DEBUG_PROTOCOL, subject: { id: 'verificacao', title: 'Verificação' }, files: [{ path: 'main.cpp', content: 'int main() {}\n' }], toolchain: 'gcc', optimization: 'O0', stdin: '', breakpoints: [] };
    expect((await call(s, 'POST', '/v1/sessions', launch)).status).toBe(409);
    expect((await call(s, 'GET', '/v1/bench/status')).data).toMatchObject({ busy: true });
    const began = performance.now();
    expect((await call(s, 'DELETE', `/v1/bench/runs/${id}`)).status).toBe(200);
    expect(performance.now() - began).toBeLessThan(8_000);
    expect((await call(s, 'GET', '/v1/bench/status')).data).toMatchObject({ busy: false });
    const events = await follow(s, id, (e) => e.type === 'sync');
    expect(events[0]).toMatchObject({ sync: { status: { state: 'cancelled' }, result: null } });
    await clean();
  });

  it('sem ninguém ouvindo, a execução é encerrada', async () => {
    const s = await serve({ allowNative: true, disconnectedMs: 600 });
    const { data } = await call(s, 'POST', '/v1/bench/runs', request(slow()));
    await new Promise((resolve) => setTimeout(resolve, 2_500));
    for (let i = 0; i < 40 && (await call(s, 'GET', '/v1/bench/status')).data.busy; i++) await new Promise((resolve) => setTimeout(resolve, 250));
    expect((await follow(s, data.id as string, (e) => e.type === 'sync'))[0]).toMatchObject({ sync: { status: { state: 'cancelled' } } });
    await clean();
  });

  it('encerrar o serviço no meio de uma medição encerra os processos', async () => {
    const s = await serve({ allowNative: true });
    const { data } = await call(s, 'POST', '/v1/bench/runs', request(slow()));
    await follow(s, data.id as string, (e) => e.type === 'status' && e.status.state === 'measuring');
    await s.close();
    await clean();
  });
});

/* ----------------------------------- CLI ------------------------------------ */

describe.skipIf(!enabled)('terminal e arquivos', () => {
  const lines: string[] = [];
  const io = { out: (l: string) => lines.push(l), err: () => {} };
  it('bench run grava um resultado que volta inteiro, e um pedido exportado repete a execução', async () => {
    const at = places[0];
    const e = getExperiment('busca-entidade')!;
    const request = join(tmpdir(), `cerne-verify-${process.pid}.cerne-request.json`);
    const out = join(tmpdir(), `cerne-verify-${process.pid}.cerne-benchmark.json`);
    const base = configFor(e, initialChoices(e, { modality: at.modality, toolchain: at.toolchain, maxThreads: 1 }), { maxThreads: 1, fastCores: null });
    const text = JSON.stringify(requestDocument({ ...base, plan: config(at).plan }));
    expect(text).not.toContain('trust');
    expect(parseRequestDocument(text).variants).toEqual(base.variants);
    try {
      const { writeFile } = await import('node:fs/promises');
      await writeFile(request, text);
      const flag = at.modality === 'native' ? '--trust-host-code' : '--sandbox';
      const code = await main(['bench', 'run', request, flag, '--toolchain', at.toolchain, '--out', out], io, new AbortController().signal);
      expect(code).toBe(EXIT.ok);
      const r = parseResult(await readFile(out, 'utf8'));
      expect(r.config.variants.map((v) => v.id)).toEqual(base.variants.map((v) => v.id));
      expect(await main(['bench', 'show', out], io, new AbortController().signal)).toBe(EXIT.ok);
      expect(lines.join('\n')).toContain('performance/busca-entidade');
    } finally {
      await rm(request, { force: true });
      await rm(out, { force: true });
    }
  });
  it('sem escolher onde executar, o CLI não executa', async () => {
    expect(await main(['bench', 'run', 'livre'], io, new AbortController().signal)).not.toBe(EXIT.ok);
  });
  it('um arquivo adulterado é recusado', async () => {
    const r = await run(config(places[0]));
    const tampered = JSON.parse(serializeResult(r)) as BenchResult;
    tampered.derived[0].medianNs *= 0.5;
    expect(() => checkResult(tampered)).toThrow();
    const fewer = JSON.parse(serializeResult(r)) as BenchResult;
    fewer.points[0].series[0].samples.pop();
    expect(() => checkResult(fewer)).toThrow();
  });
});
