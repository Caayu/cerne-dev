import { describe, expect, it } from 'vitest';
import { callTimes, comparePoint, compatibility, countersOf, derive, isBatch, judge, roundMedians } from './analysis';
import { diagnose, schedule } from './plan';
import { testConfig, testResult, testSeries, testVariant } from './fixtures';

describe('observações', () => {
  it('o tempo por chamada divide o lote pelas iterações, e cada rodada vale uma observação', () => {
    const s = testSeries(testConfig(), 'base', (round, index) => 100 + round + [0, 5, 100][index], 10);
    expect(callTimes(s).slice(0, 3)).toEqual([100, 105, 200]);
    expect(roundMedians(s).slice(0, 2)).toEqual([{ round: 0, ns: 105 }, { round: 1, ns: 106 }]);
    expect(isBatch(s)).toBe(true);
    expect(isBatch(testSeries(testConfig(), 'base', () => 10, 1))).toBe(false);
  });
  it('contador ausente em qualquer amostra não vira número', () => {
    const s = testSeries(testConfig(), 'base', () => 100, 10);
    expect(countersOf(s)).toEqual({ ipc: null, instructionsPerCall: null, cyclesPerCall: null, pShare: null, cpuShare: null });
    s.samples.forEach((x) => Object.assign(x, { instructions: 2000, cycles: 1000, pCycles: 900, cpuNs: 990 }));
    expect(countersOf(s)).toEqual({ ipc: 2, instructionsPerCall: 200, cyclesPerCall: 100, pShare: 0.9, cpuShare: 0.99 });
    s.samples[3].cycles = null;
    expect(countersOf(s)).toMatchObject({ ipc: null, cyclesPerCall: null, instructionsPerCall: 200 });
  });
});

describe('vereditos', () => {
  const jitter = (round: number, index: number) => 1 + ((round * 7 + index * 3) % 5) / 1000;
  it('separa mais rápida, mais lenta e igual', () => {
    const r = testResult({ base: (_, a, b) => 100_000 * jitter(a, b), rapida: (_, a, b) => 50_000 * jitter(a + 1, b), lenta: (_, a, b) => 200_000 * jitter(a + 2, b), quase: (_, a, b) => 99_000 * jitter(a, b) });
    const v = Object.fromEntries(comparePoint(r, 0).map((c) => [c.variant, c.verdict]));
    expect(v).toEqual({ base: 'baseline', rapida: 'faster', lenta: 'slower', quase: 'negligible' });
    expect(comparePoint(r, 0)[1].speedup!.value).toBeCloseTo(2, 2);
  });
  it('variabilidade maior que a diferença é inconclusiva', () => {
    const noise = [1, 1.4, 0.8, 1.2, 0.7, 1.5, 0.9, 1.1];
    const r = testResult({ base: (_, a) => 100_000 * noise[a], outra: (_, a) => 95_000 * noise[(a + 3) % 8] });
    expect(comparePoint(r, 0)[1].verdict).toBe('inconclusive');
  });
  it('poucas rodadas não sustentam intervalo nem veredito', () => {
    const r = testResult({ base: () => 100_000, outra: () => 50_000 }, { config: { plan: { ...testConfig().plan, rounds: 5 } } });
    expect(comparePoint(r, 0)[1]).toMatchObject({ verdict: 'insufficient', speedup: null, interval: null });
  });
  it('uma variante que falhou não é comparada, e uma linha de base inválida invalida a comparação', () => {
    const r = testResult({ base: () => 100_000, outra: () => 50_000 });
    r.variants[1].status = 'incorrect';
    expect(comparePoint(r, 0)[1]).toMatchObject({ verdict: 'invalid', medianNs: null, failure: 'incorrect' });
    r.variants[1].status = 'ok';
    r.variants[0].status = 'timeout';
    expect(comparePoint(r, 0)[1]).toMatchObject({ verdict: 'invalid', speedup: null });
  });
  it('o controle A/A rebaixa uma diferença do mesmo porte', () => {
    const variants = [testVariant('a'), testVariant('aa', { control: true }), testVariant('b'), testVariant('c')];
    const r = testResult({ a: () => 100_000, aa: () => 92_000, b: () => 90_000, c: () => 40_000 }, { config: { variants } });
    expect(comparePoint(r, 0).map((c) => c.verdict)).toEqual(['baseline', 'faster', 'inconclusive', 'faster']);
  });
  it('limites de decisão', () => {
    expect([judge(null), judge({ value: 1.5, low: 0.9, high: 2 }), judge({ value: 1.02, low: 1.01, high: 1.03 }), judge({ value: 1.1, low: 1.05, high: 1.2 }), judge({ value: 0.9, low: 0.8, high: 0.95 })]).toEqual(['insufficient', 'inconclusive', 'negligible', 'faster', 'slower']);
  });
  it('a derivação é reprodutível', () => {
    const r = testResult({ base: (_, a) => 100_000 + a * 10, outra: (_, a) => 70_000 + a * 9 });
    expect(derive(r)).toEqual(r.derived);
  });
});

describe('compatibilidade entre execuções', () => {
  const base = () => testResult({ base: () => 100_000, outra: () => 50_000 });
  it('iguais, código mudado, ambiente diferente e incompatíveis', () => {
    expect(compatibility(base(), base())).toEqual({ level: 'same', differences: [] });
    const code = base();
    code.hashes.variants.outra = 'd'.repeat(64);
    expect(compatibility(base(), code).level).toBe('changed-code');
    const other = structuredClone(base());
    other.environment.machine = { ...other.environment.machine, cpu: 'Outro', arch: 'x64', fingerprint: '0'.repeat(16) };
    other.environment.toolchain = { family: 'msvc', name: 'cl', target: 'x64' };
    const c = compatibility(base(), other);
    expect(c.level).toBe('different-environment');
    expect(c.differences.join('\n')).toMatch(/processador.*\n.*arquitetura.*\n.*compilador/s);
    const seed = base();
    seed.config.seed = 2;
    expect(compatibility(base(), seed).level).toBe('incompatible');
  });
  it('flags, modalidade e plano contam; mesmo processador em outra máquina é dito', () => {
    const flags = structuredClone(base());
    flags.variants[0].compile!.flags.compile = ['-O3'];
    expect(compatibility(base(), flags).level).toBe('different-environment');
    const twin = structuredClone(base());
    twin.environment.machine.fingerprint = '1'.repeat(16);
    expect(compatibility(base(), twin).differences[0]).toContain('outra máquina');
    const plan = structuredClone(base());
    plan.config.plan.warmupMs = 0;
    expect(compatibility(base(), plan).level).toBe('different-environment');
  });
});

describe('ordem de execução', () => {
  const plan = { rounds: 6, order: 'random', orderSeed: 9 } as const;
  it('cada rodada executa cada variante uma vez em cada ponto, e a seed reproduz a ordem', () => {
    const s = schedule(plan, 2, ['a', 'b', 'c']);
    expect(s).toHaveLength(36);
    expect(new Set(s.map((x) => `${x.round}/${x.point}/${x.variant}`)).size).toBe(36);
    expect(schedule(plan, 2, ['a', 'b', 'c'])).toEqual(s);
    expect(schedule({ ...plan, orderSeed: 10 }, 2, ['a', 'b', 'c'])).not.toEqual(s);
    // As variantes de um ponto são vizinhas no tempo: é o que o pareamento pressupõe.
    for (let i = 0; i < s.length; i += 3) expect(new Set(s.slice(i, i + 3).map((x) => `${x.round}/${x.point}`)).size).toBe(1);
    // Nenhuma variante fica presa à primeira posição.
    expect(new Set(s.filter((x) => x.position === 0).map((x) => x.variant)).size).toBeGreaterThan(1);
  });
  it('alternada: A B, B A', () => {
    const s = schedule({ ...plan, order: 'alternate' }, 1, ['a', 'b']);
    expect(s.slice(0, 4).map((x) => x.variant).join('')).toBe('abba');
  });
});

describe('avisos tirados dos dados', () => {
  const codes = (r: ReturnType<typeof testResult>) => diagnose(r).map((n) => n.code);
  it('uma medição limpa não gera aviso', () => {
    expect(codes(testResult({ base: () => 1_000_000, outra: () => 900_000 }))).toEqual([]);
  });
  it('variabilidade, aquecimento curto, deriva, região perdida e poucas rodadas', () => {
    expect(codes(testResult({ base: (_, a) => 1_000_000 * (a % 2 ? 1 : 2), outra: () => 900_000 }))).toContain('noisy');
    expect(codes(testResult({ base: (_, __, i) => (i === 0 ? 1_200_000 : 1_000_000), outra: () => 900_000 }))).toContain('warming');
    expect(codes(testResult({ base: (_, a) => 1_000_000 + a * 40_000, outra: () => 900_000 }, { config: { plan: { ...testConfig().plan, rounds: 9 } } }))).toContain('drift');
    expect(codes(testResult({ base: () => 1_000, outra: () => 900 }))).toContain('region-missed');
    expect(codes(testResult({ base: () => 1_000_000, outra: () => 900_000 }, { config: { plan: { ...testConfig().plan, rounds: 3, warmupMs: 0 } } }))).toEqual(expect.arrayContaining(['few-rounds', 'warmup-short']));
  });
  it('núcleos heterogêneos e Sandbox são ditos; núcleos lentos e CPU dividida aparecem quando há contadores', () => {
    const r = testResult({ base: () => 1_000_000, outra: () => 900_000 }, { config: { points: [{ n: 10, threads: 6, arg: 0 }] } });
    r.environment.machine.groups = [{ name: 'Super', physical: 4, logical: 4 }, { name: 'Efficiency', physical: 6, logical: 6 }];
    expect(codes(r)).toEqual(expect.arrayContaining(['heterogeneous', 'mixed-cores']));
    const one = testResult({ base: () => 1_000_000, outra: () => 900_000 });
    one.points[0].series[0].samples.forEach((s) => Object.assign(s, { cycles: 100, pCycles: 10, cpuNs: s.ns / 2 }));
    expect(codes(one)).toEqual(expect.arrayContaining(['slow-cores', 'descheduled']));
  });
});
