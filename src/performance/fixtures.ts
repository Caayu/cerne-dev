/** Resultado sintético para os testes da análise, do formato e da interface. Os tempos são inventados e só existem em testes. */
import { derive } from './analysis.ts';
import { DEFAULT_BENCH_LIMITS, DEFAULT_PLAN, DEFAULT_VARIANT_BUILD, RESULT_FORMAT, RESULT_VERSION, type BenchConfig, type BenchResult, type Point, type Series, type VariantSpec } from './contract.ts';

export const HASH = (c: string): string => c.repeat(64);

export function testVariant(id: string, more: Partial<VariantSpec> = {}): VariantSpec {
  return { id, label: `Variante ${id}`, files: [{ path: 'variant.cpp', content: `#include "world.hpp"\nvoid kernel(World&) { /* ${id} */ }\n` }], build: DEFAULT_VARIANT_BUILD, requires: [], control: false, ...more };
}

export function testConfig(more: Partial<BenchConfig> = {}): BenchConfig {
  return {
    kind: 'measure',
    subject: { id: 'performance/teste', title: 'Teste' },
    modality: 'native',
    toolchain: 'clang',
    shared: [{ path: 'world.hpp', content: '#pragma once\nstruct World {};\n' }],
    variants: [testVariant('base'), testVariant('outra')],
    baseline: 'base',
    points: [{ n: 1000, threads: 1, arg: 0 }],
    axis: null,
    seed: 1,
    plan: { ...DEFAULT_PLAN, rounds: 8, samples: 3 },
    tolerance: 0,
    inspect: false,
    limits: DEFAULT_BENCH_LIMITS,
    ...more,
  };
}

/** `ns(round, index)`: duração por chamada. */
export function testSeries(config: BenchConfig, variant: string, ns: (round: number, index: number) => number, iterations = 10): Series {
  const { rounds, samples } = config.plan;
  return {
    variant,
    iterations,
    samples: Array.from({ length: rounds * samples }, (_, i) => {
      const [round, index] = [Math.floor(i / samples), i % samples];
      return { round, position: 0, index, ns: Math.round(ns(round, index) * iterations), iterations, cpuNs: null, instructions: null, cycles: null, pCycles: null, switches: null, faults: null };
    }),
    warmup: [100, 90],
    processes: Array.from({ length: rounds }, (_, round) => ({ round, position: 0, wallMs: 20, mainMs: 15, prepareMs: 1, warmupMs: 5, measuredMs: 8, verifyMs: 1, peakRssBytes: 1 << 20 })),
    anatomy: null,
  };
}

export function testResult(times: Record<string, (point: Point, round: number, index: number) => number>, more: { config?: Partial<BenchConfig>; result?: Partial<BenchResult> } = {}): BenchResult {
  const ids = Object.keys(times);
  const config = testConfig({ variants: ids.map((id) => testVariant(id)), baseline: ids[0], ...more.config });
  const result: BenchResult = {
    format: RESULT_FORMAT,
    version: RESULT_VERSION,
    id: 'teste-1',
    producedAt: '2026-12-03T12:00:00.000Z',
    outcome: 'complete',
    config,
    hashes: { harness: HASH('a'), shared: HASH('b'), variants: Object.fromEntries(ids.map((id) => [id, HASH('c')])) },
    environment: {
      os: { platform: 'darwin', release: '27.2.0', name: 'macOS 27.2.1' },
      machine: { cpu: 'Processador de teste', arch: 'arm64', physicalCores: 8, logicalCores: 8, groups: [], memoryBytes: 16 * 2 ** 30, cacheLineBytes: 128, fingerprint: 'f'.repeat(16) },
      modality: config.modality,
      toolchain: { family: config.toolchain, name: 'clang de teste', target: 'arm64-apple-darwin' },
      simd: ['neon'],
      conditions: [],
    },
    clock: { source: 'std::chrono::steady_clock', tickNs: 41, overheadNs: 20 },
    counters: null,
    variants: config.variants.map((v) => ({ id: v.id, label: v.label, control: v.control, build: v.build, status: 'ok', compile: { durationMs: 100, warnings: 0, diagnostics: [], output: '', flags: { compile: ['-std=c++20', '-O2'], link: [] } }, inspection: null })),
    points: config.points.map((p) => ({ ...p, items: p.n, bytes: p.n * 8, series: ids.map((id) => testSeries(config, id, (r, i) => times[id](p, r, i))) })),
    derived: [],
    timings: { environmentMs: 1, compileMs: 2, pilotMs: 3, measuredMs: 4, prepareMs: 5, warmupMs: 6, verifyMs: 7, processMs: 8, collectMs: 9, inspectMs: 0, totalMs: 100 },
    notes: [],
    profile: null,
    ...more.result,
  };
  return { ...result, derived: derive(result) };
}
