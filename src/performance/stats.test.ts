import { describe, expect, it } from 'vitest';
import { amdahl, binning, bootstrap, efficiency, histogram, karpFlatt, median, medianInterval, MIN_ROUNDS, outliers, pairedSpeedup, quantile, reduction, summarize, tailQuality, throughput, unpairedSpeedup } from './stats';
import { rng } from '../workbenches/shared/rng';

/** Valores calculados fora daqui, com o módulo `statistics` do Python (quantiles method='inclusive' = tipo 7). */
const SAMPLE = [12.1, 9.8, 10.4, 15.0, 10.0, 11.2, 9.9, 10.7, 30.5, 10.1];

describe('resumo', () => {
  it('confere com valores calculados de forma independente', () => {
    const s = summarize(SAMPLE);
    expect(s).toMatchObject({ n: 10, min: 9.8, max: 30.5 });
    expect(s.mean).toBeCloseTo(12.97, 12);
    expect(s.median).toBeCloseTo(10.55, 12);
    expect(s.variance).toBeCloseTo(40.400111111111116, 10);
    expect(s.sd).toBeCloseTo(6.356108173333043, 10);
    expect([s.q1, s.q3, s.p90, s.p95, s.p99].map((x) => Number(x.toFixed(9)))).toEqual([10.025, 11.875, 16.55, 23.525, 29.105]);
    expect(s.iqr).toBeCloseTo(1.85, 12);
    expect(s.mad).toBeCloseTo(0.65, 12);
    expect(s.cv).toBeCloseTo(0.49006231097402025, 12);
  });
  it('à mão: 1..5', () => {
    const s = summarize([5, 1, 4, 2, 3]);
    // variância amostral: (4+1+0+1+4)/4; MAD: mediana de {2,1,0,1,2}.
    expect([s.mean, s.median, s.variance, s.mad, s.q1, s.q3, s.p90]).toEqual([3, 3, 2.5, 1, 2, 4, 4.6]);
  });
  it('variância estável com valores grandes e próximos', () => {
    expect(summarize([1e9 + 4, 1e9 + 7, 1e9 + 13, 1e9 + 16]).variance).toBeCloseTo(30, 9);
  });
  it('uma amostra não tem desvio; lista vazia é erro; a entrada não é alterada', () => {
    expect(summarize([7])).toMatchObject({ variance: null, sd: null, cv: null, median: 7, p99: 7, iqr: 0, mad: 0 });
    expect(() => summarize([])).toThrow();
    const xs = [3, 1, 2];
    summarize(xs);
    expect(xs).toEqual([3, 1, 2]);
  });
  it('percentil interpola linearmente entre as estatísticas de ordem', () => {
    expect([quantile([10, 20], 0.5), quantile([10, 20, 30, 40], 0.25), quantile([1, 2], 0), quantile([1, 2], 1), median([4, 1, 3])]).toEqual([15, 17.5, 1, 2, 3]);
  });
  it('diz o que a cauda vale com poucas amostras', () => {
    expect([tailQuality(10, 0.95), tailQuality(20, 0.95), tailQuality(99, 0.95), tailQuality(100, 0.95), tailQuality(99, 0.99), tailQuality(100, 0.99), tailQuality(500, 0.99)]).toEqual(['insufficient', 'weak', 'weak', 'ok', 'insufficient', 'weak', 'ok']);
  });
  it('destaca valores extremos sem removê-los', () => {
    // Q1=10,025; Q3=11,875; cercas em 7,25 e 14,65.
    const o = outliers(SAMPLE);
    expect(o.low).toBeCloseTo(7.25, 9);
    expect(o.high).toBeCloseTo(14.65, 9);
    expect(o.indexes).toEqual([3, 8]);
  });
  it('o histograma conta todas as amostras, uma vez cada', () => {
    const scale = binning([SAMPLE]);
    const h = histogram(SAMPLE, scale);
    expect(h.counts.reduce((a, b) => a + b, 0)).toBe(10);
    expect(h.counts[h.counts.length - 1]).toBeGreaterThan(0);
    expect(histogram([5, 5, 5], binning([[5, 5, 5]])).counts).toEqual([3]);
  });
  it('a distância entre os grupos não alarga as faixas: cada distribuição continua visível', () => {
    const a = Array.from({ length: 40 }, (_, i) => 100 + i);
    const b = a.map((x) => x + 400);
    const scale = binning([a, b]);
    expect(scale.width).toBeLessThan(12);
    expect(histogram(a, scale).counts.filter((n) => n > 0).length).toBeGreaterThan(3);
    expect(binning([[0, 1, 2, 3], [1e9]]).bins).toBeLessThanOrEqual(60);
  });
});

describe('intervalos', () => {
  it('é determinístico, e exige rodadas suficientes', () => {
    const xs = [10, 11, 10.5, 10.2, 10.8, 10.4, 10.6];
    expect(medianInterval(xs, 7)).toEqual(medianInterval(xs, 7));
    expect(medianInterval(xs.slice(0, MIN_ROUNDS - 1), 7)).toBeNull();
    const ci = medianInterval(xs, 7)!;
    expect(ci.low).toBeLessThanOrEqual(median(xs));
    expect(ci.high).toBeGreaterThanOrEqual(median(xs));
    expect([...xs].sort((a, b) => a - b)[0]).toBeLessThanOrEqual(ci.low);
  });
  it('cobre a mediana verdadeira perto da frequência nominal', () => {
    // 400 conjuntos de 21 observações uniformes em [0, 1): a mediana verdadeira é 0,5.
    const random = rng(5);
    let covered = 0;
    for (let i = 0; i < 400; i++) {
      const ci = bootstrap(21, (xs => (ix: number[]) => median(ix.map((k) => xs[k])))(Array.from({ length: 21 }, random)), i, 400)!;
      if (ci.low <= 0.5 && ci.high >= 0.5) covered++;
    }
    expect(covered / 400).toBeGreaterThan(0.88);
    expect(covered / 400).toBeLessThan(0.99);
  });
  it('preserva o pareamento: um ruído comum às duas variantes se cancela', () => {
    const random = rng(3);
    // A máquina fica até 4× mais lenta por rodada, para as duas; a variante é sempre 2× mais rápida.
    const base = Array.from({ length: 15 }, () => 100 * (1 + 3 * random()));
    const variant = base.map((x) => x / 2);
    const paired = pairedSpeedup(base, variant, 1)!;
    expect(paired.value).toBeCloseTo(2, 9);
    expect(paired.low).toBeCloseTo(2, 9);
    expect(paired.high).toBeCloseTo(2, 9);
    // Sem parear, o mesmo dado deixa um intervalo largo.
    const loose = unpairedSpeedup(base, variant, 1)!;
    expect(loose.high - loose.low).toBeGreaterThan(0.5);
    expect(() => pairedSpeedup(base, variant.slice(1), 1)).toThrow();
  });
  it('speedup é base ÷ variante, com redução e vazão coerentes', () => {
    const s = pairedSpeedup([10, 10, 10, 10, 10, 10], [4, 4, 4, 4, 4, 4], 1)!;
    expect(s).toMatchObject({ value: 2.5, low: 2.5, high: 2.5 });
    expect(reduction(2.5)).toBeCloseTo(60, 12);
    expect(reduction(0.5)).toBeCloseTo(-100, 12);
    expect(throughput(1000, 500)).toBe(2e9);
  });
});

describe('paralelismo', () => {
  it('Amdahl e Karp–Flatt são inversos; eficiência', () => {
    expect(amdahl(0, 8)).toBe(8);
    expect(amdahl(1, 8)).toBe(1);
    expect(amdahl(0.1, 4)).toBeCloseTo(1 / 0.325, 12);
    expect(karpFlatt(amdahl(0.1, 4), 4)).toBeCloseTo(0.1, 12);
    expect(karpFlatt(1, 1)).toBeNull();
    expect(efficiency(3, 4)).toBe(0.75);
  });
});
