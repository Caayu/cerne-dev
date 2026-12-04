import { describe, expect, it } from 'vitest';
import { BENCH_PROTOCOL, type BenchStatus } from '@/performance/contract';
import { configFor, MINE, starterFiles } from '@/performance/experiments/request';
import { getExperiment } from '@/performance/experiments';
import { blocker, estimate, firstChoices, moveTo, placeOf } from './setup';

const tool = (family: 'clang' | 'gcc' | 'msvc') => ({ family, name: family, target: null, optimizations: [], canDisableVectorizer: true });
export const status = (more: Partial<BenchStatus> = {}): BenchStatus => ({
  protocol: BENCH_PROTOCOL,
  os: { platform: 'darwin', release: '', name: 'macOS' },
  machine: { cpu: 'x', arch: 'arm64', physicalCores: 10, logicalCores: 10, groups: [{ name: 'Super', physical: 4, logical: 4 }, { name: 'Efficiency', physical: 6, logical: 6 }], memoryBytes: 1, cacheLineBytes: 128, fingerprint: '' },
  native: { allowed: true, problem: null, toolchains: [tool('clang')], maxThreads: 10 },
  sandbox: { ready: true, problem: null, toolchains: [tool('gcc'), tool('clang')], maxThreads: 4, image: 'i', engine: 'e' },
  capabilities: [],
  busy: false,
  debugSessions: 0,
  ...more,
});
const e = getExperiment('escala')!;
const off = (): BenchStatus => status({ native: { ...status().native, allowed: false, problem: 'desligado' } });

describe('onde medir', () => {
  it('Native quando foi permitido; senão Sandbox; threads e compilador cabem no lugar', () => {
    expect(firstChoices(e, status())).toMatchObject({ modality: 'native', toolchain: 'clang' });
    expect(firstChoices(e, off())).toMatchObject({ modality: 'sandbox', toolchain: 'gcc' });
    const moved = moveTo({ ...firstChoices(e, status()), threads: 10 }, status(), 'sandbox');
    expect(moved).toMatchObject({ modality: 'sandbox', toolchain: 'clang', threads: 4 });
    expect([placeOf(status(), 'native').fastCores, placeOf(status(), 'sandbox').fastCores]).toEqual([4, null]);
  });
});

describe('impedimentos', () => {
  const choices = () => ({ ...firstChoices(e, status()), variants: [...e.variants.map((v) => v.id), MINE] });
  const config = (c = choices()) => configFor(e, c, { maxThreads: 10, fastCores: 4, mine: starterFiles(e) });
  it('nenhum no caso comum', () => expect(blocker(choices(), config(), status())).toBeNull());
  it('cada um diz o que fazer', () => {
    expect(blocker(choices(), config(), off())).toBe('desligado');
    expect(blocker(choices(), config(), status({ debugSessions: 1 }))).toContain('debugging');
    expect(blocker(choices(), config(), status({ busy: true }))).toContain('andamento');
    const one = { ...choices(), variants: [e.baseline] };
    expect(blocker(one, config(one), status())).toContain('duas variantes');
    const long = { ...choices(), plan: { ...choices().plan, rounds: 60, warmupMs: 2000, samples: 50 }, axis: 'n' as const };
    expect(blocker(long, config(long), status())).toMatch(/prazo|processos/);
  });
  it('a estimativa é um piso proporcional ao plano', () => {
    const a = estimate(config());
    const b = estimate(config({ ...choices(), plan: { ...choices().plan, rounds: choices().plan.rounds * 2 + 1 } }));
    expect(b.seconds / a.seconds).toBeCloseTo(2, 1);
  });
});
