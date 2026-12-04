/**
 * Estatística do Performance Lab. Funções puras, com resultados conferidos em `stats.test.ts` contra valores calculados
 * de forma independente (à mão e por outra implementação).
 *
 * Definições adotadas:
 *  - percentil: interpolação linear entre as estatísticas de ordem, h = (n − 1)·p (tipo 7 de Hyndman e Fan; o padrão do
 *    NumPy e do R). Há outros métodos, e com poucas amostras eles divergem;
 *  - variância e desvio-padrão: amostrais (divisor n − 1);
 *  - MAD: mediana de |x − mediana|, sem o fator 1,4826 que o tornaria comparável ao desvio de uma normal;
 *  - coeficiente de variação: desvio ÷ média, só para médias positivas;
 *  - intervalo de confiança: bootstrap percentílico de 95% reamostrando RODADAS inteiras (processos), não amostras:
 *    lotes do mesmo processo compartilham posição de memória e momento, e não são independentes.
 */
import { rng } from '../workbenches/shared/rng.ts';

const ascending = (xs: readonly number[]): number[] => [...xs].sort((a, b) => a - b);

/** Percentil por interpolação linear (tipo 7), com a lista já ordenada. */
export function quantileSorted(sorted: readonly number[], p: number): number {
  if (!sorted.length) return Number.NaN;
  const h = (sorted.length - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.min(lo + 1, sorted.length - 1);
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
}
export const quantile = (xs: readonly number[], p: number): number => quantileSorted(ascending(xs), p);
export const median = (xs: readonly number[]): number => quantile(xs, 0.5);

export interface Summary {
  n: number;
  min: number;
  max: number;
  mean: number;
  median: number;
  /** Null com uma só amostra. */
  variance: number | null;
  sd: number | null;
  p50: number;
  p90: number;
  p95: number;
  p99: number;
  q1: number;
  q3: number;
  iqr: number;
  mad: number;
  /** Null quando a média não é positiva ou não há desvio. */
  cv: number | null;
}

export function summarize(xs: readonly number[]): Summary {
  if (!xs.length) throw new Error('sem amostras');
  const s = ascending(xs);
  const n = s.length;
  // Welford: estável mesmo com valores grandes e próximos.
  let mean = 0;
  let m2 = 0;
  s.forEach((x, i) => {
    const d = x - mean;
    mean += d / (i + 1);
    m2 += d * (x - mean);
  });
  const med = quantileSorted(s, 0.5);
  const variance = n > 1 ? m2 / (n - 1) : null;
  const sd = variance === null ? null : Math.sqrt(variance);
  const q1 = quantileSorted(s, 0.25);
  const q3 = quantileSorted(s, 0.75);
  return {
    n,
    min: s[0],
    max: s[n - 1],
    mean,
    median: med,
    variance,
    sd,
    p50: med,
    p90: quantileSorted(s, 0.9),
    p95: quantileSorted(s, 0.95),
    p99: quantileSorted(s, 0.99),
    q1,
    q3,
    iqr: q3 - q1,
    mad: median(s.map((x) => Math.abs(x - med))),
    cv: sd !== null && mean > 0 ? sd / mean : null,
  };
}

/**
 * O que um percentil de cauda vale com n amostras: espera-se n·(1 − p) observações além dele.
 * Menos de uma: o número é só uma interpolação perto do máximo. Menos de cinco: muito instável.
 */
export type TailQuality = 'ok' | 'weak' | 'insufficient';
export function tailQuality(n: number, p: number): TailQuality {
  const beyond = n * (1 - p) + 1e-9;
  return beyond < 1 ? 'insufficient' : beyond < 5 ? 'weak' : 'ok';
}

/** Cercas de Tukey (1,5 × IQR). Um valor fora delas é destacado, nunca removido. */
export function outliers(xs: readonly number[]): { low: number; high: number; indexes: number[] } {
  const s = ascending(xs);
  const q1 = quantileSorted(s, 0.25);
  const q3 = quantileSorted(s, 0.75);
  const low = q1 - 1.5 * (q3 - q1);
  const high = q3 + 1.5 * (q3 - q1);
  return { low, high, indexes: xs.flatMap((x, i) => (x < low || x > high ? [i] : [])) };
}

export interface Histogram {
  from: number;
  width: number;
  counts: number[];
}
export const MAX_BINS = 60;
/**
 * Faixas comuns a vários grupos: largura de Freedman–Diaconis de cada grupo (a mediana delas), porque a regra sobre o
 * conjunto mediria a distância entre os grupos, e não a dispersão de cada um. No máximo `MAX_BINS` faixas.
 */
export function binning(groups: readonly (readonly number[])[]): { from: number; width: number; bins: number } {
  const all = ascending(groups.flat());
  const from = all[0];
  const span = all[all.length - 1] - from;
  if (span <= 0) return { from, width: Math.max(Math.abs(from) * 1e-3, 1e-9), bins: 1 };
  const ideals = groups
    .map(ascending)
    .map((s) => (s.length ? (2 * (quantileSorted(s, 0.75) - quantileSorted(s, 0.25))) / Math.cbrt(s.length) : 0))
    .filter((w) => w > 0)
    .sort((a, b) => a - b);
  const ideal = ideals.length ? ideals[Math.floor(ideals.length / 2)] : span / Math.ceil(Math.sqrt(all.length));
  const bins = Math.min(MAX_BINS, Math.max(4, Math.ceil(span / ideal)));
  return { from, width: span / bins, bins };
}
export function histogram(xs: readonly number[], scale: ReturnType<typeof binning>): Histogram {
  const counts = new Array<number>(scale.bins).fill(0);
  for (const x of xs) counts[Math.min(scale.bins - 1, Math.max(0, Math.floor((x - scale.from) / scale.width)))]++;
  return { from: scale.from, width: scale.width, counts };
}

export interface Interval {
  low: number;
  high: number;
}
export const CONFIDENCE = 0.95;
export const RESAMPLES = 2_000;
/** Abaixo disto o bootstrap percentílico é enganosamente estreito: o intervalo não é calculado. */
export const MIN_ROUNDS = 6;

/** Bootstrap percentílico. `statistic` recebe os índices sorteados (com reposição). Determinístico para a mesma seed. */
export function bootstrap(n: number, statistic: (indexes: number[]) => number, seed: number, resamples = RESAMPLES): Interval | null {
  if (n < MIN_ROUNDS) return null;
  const random = rng(seed);
  const values: number[] = [];
  const indexes = new Array<number>(n);
  for (let b = 0; b < resamples; b++) {
    for (let i = 0; i < n; i++) indexes[i] = Math.floor(random() * n);
    values.push(statistic(indexes));
  }
  values.sort((a, b) => a - b);
  return { low: quantileSorted(values, (1 - CONFIDENCE) / 2), high: quantileSorted(values, (1 + CONFIDENCE) / 2) };
}

/** Intervalo da mediana das rodadas. */
export const medianInterval = (rounds: readonly number[], seed: number): Interval | null => bootstrap(rounds.length, (ix) => median(ix.map((i) => rounds[i])), seed);

export interface Ratio extends Interval {
  value: number;
}
/** Speedup = mediana(base) ÷ mediana(variante). Pareado: a mesma rodada é sorteada para as duas, porque compartilham o momento. */
export function pairedSpeedup(base: readonly number[], variant: readonly number[], seed: number): Ratio | null {
  if (base.length !== variant.length) throw new Error('rodadas não pareadas');
  const ratio = (ix: number[]) => median(ix.map((i) => base[i])) / median(ix.map((i) => variant[i]));
  const ci = bootstrap(base.length, ratio, seed);
  return ci && { value: median(base) / median(variant), ...ci };
}
/** Duas execuções em momentos diferentes: sem pareamento, cada lado é reamostrado por conta própria. */
export function unpairedSpeedup(base: readonly number[], variant: readonly number[], seed: number): Ratio | null {
  const n = Math.min(base.length, variant.length);
  if (n < MIN_ROUNDS) return null;
  const random = rng(seed);
  const draw = (xs: readonly number[]) => median(Array.from(xs, () => xs[Math.floor(random() * xs.length)]));
  const values = Array.from({ length: RESAMPLES }, () => draw(base) / draw(variant)).sort((a, b) => a - b);
  return { value: median(base) / median(variant), low: quantileSorted(values, (1 - CONFIDENCE) / 2), high: quantileSorted(values, (1 + CONFIDENCE) / 2) };
}

/** Redução percentual de tempo que corresponde a um speedup. Negativa quando ficou mais lento. */
export const reduction = (speedup: number): number => (1 - 1 / speedup) * 100;
/** Unidades por segundo, para um custo em ns por chamada. */
export const throughput = (perCall: number, nsPerCall: number): number => (perCall / nsPerCall) * 1e9;
export const efficiency = (speedup: number, threads: number): number => speedup / threads;

/** Lei de Amdahl: speedup máximo com fração serial `serial` em p executores equivalentes. É um modelo, não uma medição. */
export const amdahl = (serial: number, p: number): number => 1 / (serial + (1 - serial) / p);
/** Fração serial aparente (Karp–Flatt), derivada de um speedup observado. Resume tudo o que impediu o ideal; não diz a causa. */
export const karpFlatt = (speedup: number, p: number): number | null => (p > 1 ? (1 / speedup - 1 / p) / (1 - 1 / p) : null);
