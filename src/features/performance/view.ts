/** Do resultado para o que as telas desenham. Puro e testado: nenhum número é calculado dentro de um componente. */
import { comparePoint, callTimes, countersOf, isBatch, VERDICT_LABEL, type Comparison } from '@/performance/analysis';
import { AXES, type Axis, type BenchResult, type PointResult, type Series as Measured } from '@/performance/contract';
import { binning, efficiency, histogram, karpFlatt, median, outliers, reduction, summarize, tailQuality, throughput, type Summary, type TailQuality } from '@/performance/stats';
import type { Bins, BoxRow, Curve, Dots, Forest, Series } from './charts';
import { colorOf, duration, integer, ratio } from './format';

export const AXIS_LABEL: Record<Axis, string> = { n: 'Tamanho da entrada (n)', threads: 'Threads', arg: 'Parâmetro' };

/** Cor e ordem pertencem à variante na configuração: não mudam com o que está visível. */
export function seriesOf(result: BenchResult): Series[] {
  return result.config.variants.map((v, order) => ({ id: v.id, label: v.label, color: colorOf(order), order }));
}

export interface Row {
  series: Series;
  comparison: Comparison;
  measured: Measured | null;
  summary: Summary | null;
  tails: { p95: TailQuality; p99: TailQuality } | null;
  extremes: number;
  batch: boolean;
  perItemNs: number | null;
  itemsPerSecond: number | null;
  bytesPerSecond: number | null;
  reductionPercent: number | null;
  counters: ReturnType<typeof countersOf> | null;
  peakRssBytes: number | null;
}
export function rowsFor(result: BenchResult, pointIndex: number): Row[] {
  const point = result.points[pointIndex];
  const compared = comparePoint(result, pointIndex);
  return seriesOf(result).map((series, i): Row => {
    const comparison = compared[i];
    const measured = point.series.find((s) => s.variant === series.id) ?? null;
    const times = measured ? callTimes(measured) : [];
    const ns = comparison.medianNs;
    const peaks = measured?.processes.map((p) => p.peakRssBytes).filter((b): b is number => b !== null) ?? [];
    return {
      series,
      comparison,
      measured,
      summary: times.length ? summarize(times) : null,
      tails: times.length ? { p95: tailQuality(times.length, 0.95), p99: tailQuality(times.length, 0.99) } : null,
      extremes: times.length ? outliers(times).indexes.length : 0,
      batch: measured ? isBatch(measured) : false,
      perItemNs: ns !== null && point.items > 0 ? ns / point.items : null,
      itemsPerSecond: ns !== null && point.items > 0 ? throughput(point.items, ns) : null,
      bytesPerSecond: ns !== null && point.bytes > 0 ? throughput(point.bytes, ns) : null,
      reductionPercent: comparison.speedup ? reduction(comparison.speedup.value) : null,
      counters: measured ? countersOf(measured) : null,
      peakRssBytes: peaks.length ? Math.max(...peaks) : null,
    };
  });
}

const present = (point: PointResult, series: Series[]): { series: Series; measured: Measured }[] =>
  series.flatMap((s) => {
    const measured = point.series.find((x) => x.variant === s.id);
    return measured && measured.samples.length ? [{ series: s, measured }] : [];
  });

export function boxRows(point: PointResult, series: Series[]): BoxRow[] {
  return present(point, series).map(({ series: s, measured }) => {
    const values = callTimes(measured);
    const stats = summarize(values);
    const fences = outliers(values);
    const inside = values.filter((v) => v >= fences.low && v <= fences.high);
    return { ...s, values, q1: stats.q1, median: stats.median, q3: stats.q3, low: Math.min(...inside), high: Math.max(...inside), extremes: fences.indexes.length };
  });
}

/** Mesmas faixas para todas as variantes, tiradas do conjunto: histogramas comparáveis. */
export function histogramRows(point: PointResult, series: Series[]): { rows: Bins[]; from: number; width: number } {
  const list = present(point, series).map((p) => ({ ...p, values: callTimes(p.measured) }));
  const scale = binning(list.map((l) => l.values));
  return { rows: list.map((l) => ({ ...l.series, counts: histogram(l.values, scale).counts })), from: scale.from, width: scale.width };
}

/** x: rodada, com as amostras do mesmo processo lado a lado. */
export function timelineRows(point: PointResult, series: Series[], samplesPerProcess: number): Dots[] {
  const list = present(point, series);
  return list.map(({ series: s, measured }) => ({
    ...s,
    points: measured.samples.map((x) => ({
      x: x.round - 0.4 + (0.8 * (x.position + (x.index + 0.5) / Math.max(1, samplesPerProcess))) / Math.max(1, list.length),
      y: x.ns / x.iterations,
      note: `rodada ${x.round + 1}, ${x.position + 1}º processo, amostra ${x.index + 1}`,
    })),
  }));
}

/** Lotes descartados e os medidos do primeiro processo, em ordem: onde termina o aquecimento. */
export function warmupRows(point: PointResult, series: Series[]): { rows: Dots[]; xMax: number } {
  const rows = present(point, series).map(({ series: s, measured }) => {
    const warm = measured.warmup.map((ns) => ns / measured.iterations);
    const first = measured.processes[0]?.round ?? 0;
    const kept = measured.samples.filter((x) => x.round === first).map((x) => x.ns / x.iterations);
    return { ...s, points: [...warm.map((y, x) => ({ x, y, note: `aquecimento, descartado (lote ${x + 1})`, hollow: true })), ...kept.map((y, i) => ({ x: warm.length + i, y, note: `amostra ${i + 1}, contada` }))] };
  });
  return { rows, xMax: Math.max(1, ...rows.map((r) => r.points.length)) };
}

export const forestRows = (rows: Row[]): Forest[] =>
  rows.flatMap((r) => (r.comparison.speedup ? [{ ...r.series, value: r.comparison.speedup.value, low: r.comparison.speedup.low, high: r.comparison.speedup.high, text: VERDICT_LABEL[r.comparison.verdict] }] : []));

/* ------------------------------------------------------------------ */

export const METRICS = ['time', 'perItem', 'items', 'bytes', 'speedup', 'scaling', 'efficiency'] as const;
export type Metric = (typeof METRICS)[number];
export const METRIC_LABEL: Record<Metric, string> = {
  time: 'Tempo por chamada',
  perItem: 'Tempo por item',
  items: 'Vazão (itens/s)',
  bytes: 'Vazão (bytes lógicos/s)',
  speedup: 'Speedup sobre a linha de base',
  scaling: 'Escala (1 thread ÷ p threads)',
  efficiency: 'Eficiência paralela',
};
export function metricsFor(result: BenchResult): Metric[] {
  const list: Metric[] = ['time'];
  if (result.points.every((p) => p.items > 0)) list.push('perItem', 'items');
  if (result.points.every((p) => p.bytes > 0)) list.push('bytes');
  list.push('speedup');
  if (result.config.axis === 'threads' && result.points.some((p) => p.threads === 1)) list.push('scaling', 'efficiency');
  return list;
}

/** Uma curva por variante. Intervalos só onde foram calculados: tempo e speedup pareado. */
export function curveRows(result: BenchResult, metric: Metric): Curve[] {
  const axis = result.config.axis;
  if (!axis) return [];
  const series = seriesOf(result);
  const points = result.points.map((point, i) => ({ point, rows: comparePoint(result, i) }));
  return series.flatMap((s, k) => {
    const alone = points.find((p) => p.point.threads === 1)?.rows[k].medianNs ?? null;
    const list = points.flatMap(({ point, rows }): Curve['points'] => {
      const c = rows[k];
      const ns = c.medianNs;
      if (ns === null) return [];
      const x = point[axis];
      switch (metric) {
        case 'time':
          return [{ x, y: ns, ...(c.interval ? { low: c.interval.low, high: c.interval.high } : {}) }];
        case 'perItem':
          return [{ x, y: ns / point.items, ...(c.interval ? { low: c.interval.low / point.items, high: c.interval.high / point.items } : {}) }];
        case 'items':
          return [{ x, y: throughput(point.items, ns) }];
        case 'bytes':
          return [{ x, y: throughput(point.bytes, ns) }];
        case 'speedup':
          return c.speedup ? [{ x, y: c.speedup.value, low: c.speedup.low, high: c.speedup.high }] : [];
        case 'scaling':
          return alone === null ? [] : [{ x, y: alone / ns }];
        case 'efficiency':
          return alone === null ? [] : [{ x, y: efficiency(alone / ns, point.threads) }];
      }
    });
    return list.length ? [{ ...s, points: list }] : [];
  });
}

/** Fração serial experimental (Karp–Flatt) em cada número de threads: diagnóstico derivado, não medida direta. */
export function serialFractions(result: BenchResult): { series: Series; values: { threads: number; fraction: number }[] }[] {
  if (result.config.axis !== 'threads') return [];
  return curveRows(result, 'scaling').map((c) => ({
    series: c,
    values: c.points.flatMap((p) => {
      const fraction = karpFlatt(p.y, p.x);
      return fraction === null ? [] : [{ threads: p.x, fraction }];
    }),
  }));
}

/** O que muda entre dois resultados, par a par, no ponto comum. Só é speedup quando as condições são equivalentes. */
export interface RunPair {
  variant: string;
  label: string;
  before: number | null;
  after: number | null;
}
export function pairRuns(before: BenchResult, after: BenchResult, point: number): RunPair[] {
  const [a, b] = [comparePoint(before, point), comparePoint(after, point)];
  const ids = [...new Set([...before.variants, ...after.variants].map((v) => v.id))];
  return ids.map((id) => ({
    variant: id,
    label: (after.variants.find((v) => v.id === id) ?? before.variants.find((v) => v.id === id))!.label,
    before: a.find((c) => c.variant === id)?.medianNs ?? null,
    after: b.find((c) => c.variant === id)?.medianNs ?? null,
  }));
}

export const pointLabel = (result: BenchResult, index: number, argLabel = 'parâmetro'): string => {
  const p = result.points[index];
  return AXES.filter((a) => (a === 'threads' ? p.threads > 1 || result.config.axis === 'threads' : a === 'arg' ? p.arg !== 0 || result.config.axis === 'arg' : true))
    .map((a) => (a === 'n' ? `n = ${integer(p.n)}` : a === 'threads' ? `${p.threads} thread(s)` : `${argLabel} = ${p.arg}`))
    .join(' · ');
};

export const speedupText = (c: Comparison): string => (c.speedup ? `${ratio(c.speedup.value)} [${ratio(c.speedup.low)} – ${ratio(c.speedup.high)}]` : '—');
export const timeText = (c: Comparison): string => (c.medianNs === null ? '—' : duration(c.medianNs));
/** Mediana dos tempos que já chegaram, durante a medição. É parcial: nunca vira veredito. */
export const partialMedian = (samples: number[] | undefined): number | null => (samples?.length ? median(samples) : null);
