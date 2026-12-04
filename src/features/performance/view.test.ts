import { describe, expect, it } from 'vitest';
import { testConfig, testResult, testVariant } from '@/performance/fixtures';
import { duration, integer, niceMax, percent, rate, ratio, size, ticks } from './format';
import { boxRows, curveRows, forestRows, histogramRows, metricsFor, pairRuns, pointLabel, rowsFor, serialFractions, seriesOf, timelineRows, warmupRows } from './view';

const base = () => testResult({ base: (_, a) => 100_000 + a, outra: (_, a) => 50_000 + a });

describe('linhas da comparação', () => {
  it('mediana, por item, vazão e redução, com unidades derivadas do mesmo número', () => {
    const [b, o] = rowsFor(base(), 0);
    expect(b.comparison.verdict).toBe('baseline');
    expect(o.perItemNs! * 1000).toBeCloseTo(o.comparison.medianNs!, 6);
    expect(o.itemsPerSecond!).toBeCloseTo(1000 / (o.comparison.medianNs! / 1e9), 0);
    expect(o.bytesPerSecond! / o.itemsPerSecond!).toBeCloseTo(8, 9);
    expect(o.reductionPercent).toBeCloseTo(50, 1);
    expect(b.reductionPercent).toBeNull();
    expect(o).toMatchObject({ batch: true, peakRssBytes: 1 << 20, tails: { p95: 'weak', p99: 'insufficient' } });
  });
  it('variante que falhou aparece sem números', () => {
    const r = base();
    r.variants[1] = { ...r.variants[1], status: 'incorrect' };
    r.points[0].series = r.points[0].series.filter((s) => s.variant === 'base');
    expect(rowsFor(r, 0)[1]).toMatchObject({ measured: null, summary: null, perItemNs: null, comparison: { verdict: 'invalid' } });
    expect(forestRows(rowsFor(r, 0))).toEqual([]);
  });
  it('a cor é da variante, não da posição visível', () => {
    const r = base();
    const colors = seriesOf(r).map((s) => s.color);
    r.points[0].series.shift();
    expect(seriesOf(r).map((s) => s.color)).toEqual(colors);
    expect(boxRows(r.points[0], seriesOf(r))[0].color).toBe(colors[1]);
  });
});

describe('gráficos', () => {
  it('todas as amostras estão em cada gráfico', () => {
    const r = base();
    const s = seriesOf(r);
    expect(boxRows(r.points[0], s).map((x) => x.values.length)).toEqual([24, 24]);
    expect(histogramRows(r.points[0], s).rows.map((x) => x.counts.reduce((a, b) => a + b, 0))).toEqual([24, 24]);
    expect(timelineRows(r.points[0], s, 3).map((x) => x.points.length)).toEqual([24, 24]);
  });
  it('o box plot mostra os extremos em vez de retirá-los', () => {
    const r = testResult({ base: (_, a, i) => (a === 2 && i === 0 ? 900_000 : 100_000 + a * 10 + i), outra: () => 1 });
    const row = boxRows(r.points[0], seriesOf(r))[0];
    expect(row.extremes).toBe(1);
    expect(row.high).toBeLessThan(200_000);
    expect(Math.max(...row.values)).toBe(900_000);
  });
  it('o aquecimento é mostrado como descartado, separado das amostras', () => {
    const r = base();
    const { rows, xMax } = warmupRows(r.points[0], seriesOf(r));
    expect(rows[0].points.map((p) => p.note.includes('descartado'))).toEqual([true, true, false, false, false]);
    expect(xMax).toBe(5);
  });
  it('escala e eficiência só existem com 1 thread na varredura; Karp–Flatt devolve a fração do modelo', () => {
    const points = [1, 2, 4].map((threads) => ({ n: 1000, threads, arg: 0 }));
    const r = testResult({ base: () => 100_000, outra: (p) => 100_000 * (0.2 + 0.8 / p.threads) }, { config: { points, axis: 'threads', variants: [testVariant('base'), testVariant('outra')] } });
    expect(metricsFor(r)).toEqual(['time', 'perItem', 'items', 'bytes', 'speedup', 'scaling', 'efficiency']);
    const scaling = curveRows(r, 'scaling')[1].points;
    expect(scaling[2].y).toBeCloseTo(1 / (0.2 + 0.8 / 4), 3);
    expect(curveRows(r, 'efficiency')[1].points[2].y).toBeCloseTo(scaling[2].y / 4, 9);
    expect(serialFractions(r)[1].values.map((v) => Number(v.fraction.toFixed(3)))).toEqual([0.2, 0.2]);
    const without = testResult({ base: () => 1_000, outra: () => 1_000 }, { config: { points: points.slice(1), axis: 'threads' } });
    expect(metricsFor(without)).not.toContain('scaling');
    expect(metricsFor(base())).not.toContain('scaling');
  });
  it('pares de execuções: o que só existe em uma fica sem par', () => {
    const a = base();
    const b = testResult({ base: () => 90_000, nova: () => 10_000 });
    expect(pairRuns(a, b, 0).map((p) => [p.variant, p.before !== null, p.after !== null])).toEqual([
      ['base', true, true],
      ['outra', true, false],
      ['nova', false, true],
    ]);
  });
  it('o rótulo do ponto diz só o que foi usado', () => {
    expect(pointLabel(base(), 0)).toBe('n = 1.000');
    expect(pointLabel(testResult({ base: () => 1, outra: () => 1 }, { config: { ...testConfig(), points: [{ n: 8, threads: 4, arg: 16 }], variants: [testVariant('base'), testVariant('outra')] } }), 0, 'stride')).toBe('n = 8 · 4 thread(s) · stride = 16');
  });
});

describe('unidades', () => {
  it('escolhe a unidade sem perder o valor', () => {
    expect([duration(0.5), duration(41), duration(1234), duration(12_345_678), duration(2.5e9)]).toEqual(['0,50 ns', '41,0 ns', '1,23 µs', '12,3 ms', '2,50 s']);
    expect([rate(1500, 'itens'), rate(2.5e9, 'B'), size(1536), size(512), ratio(1.23456), percent(0.1234), integer(1234.4)]).toEqual(['1,50 kitens/s', '2,50 GB/s', '1,50 KiB', '512 B', '1,235×', '12,3 %', '1.234']);
  });
  it('marcas de eixo redondas', () => {
    expect(ticks(0, 100)).toEqual([0, 20, 40, 60, 80, 100]);
    expect(niceMax(97)).toBe(100);
    expect(niceMax(0)).toBe(1);
  });
});
