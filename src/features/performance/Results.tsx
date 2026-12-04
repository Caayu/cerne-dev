import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Download } from 'lucide-react';
import { compatibility, VERDICT_HELP, VERDICT_LABEL, type Verdict } from '@/performance/analysis';
import { FAILURE_LABEL, MODALITY_LABEL, type BenchResult, type VariantResult } from '@/performance/contract';
import { requestDocument, serializeResult } from '@/performance/validate';
import { amdahl, MAX_BINS, RESAMPLES } from '@/performance/stats';
import { Badge, Button } from '@/ui/primitives';
import { Pick, Slider } from '@/workbenches/shared/controls';
import { Tabs } from '@/features/debugger/parts';
import { AssemblyPanel } from './AssemblyPanel';
import { BoxPlot, Curves, CutNote, DataTable, domain, Figure, ForestPlot, Histograms, Legend, ScaleToggle, StackedBar, Timeline, type Curve, type Scale } from './charts';
import { SERIES, decimal, duration, integer, millis, percent, rate, ratio, size } from './format';
import type { Origin } from './history';
import type { Shown } from './store';
import { AXIS_LABEL, boxRows, curveRows, forestRows, histogramRows, METRIC_LABEL, metricsFor, pairRuns, pointLabel, rowsFor, serialFractions, seriesOf, speedupText, timelineRows, timeText, warmupRows, type Metric, type Row } from './view';

const TONE: Record<Verdict, Parameters<typeof Badge>[0]['tone']> = { baseline: 'neutral', faster: 'ok', slower: 'warn', negligible: 'neutral', inconclusive: 'neutral', insufficient: 'warn', invalid: 'danger' };

export function saveFile(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
export const resultFileName = (r: BenchResult): string => `${r.config.subject.id.replace('/', '-')}-${r.producedAt.slice(0, 10)}-${r.id.slice(0, 8)}.cerne-benchmark.json`;

export function OriginBadge({ origin }: { origin: Origin }) {
  return origin === 'local' ? <Badge tone="ok">medido por este serviço</Badge> : <Badge tone="info">importado</Badge>;
}

const optional = (x: number | null | undefined, f: (x: number) => string): string => (x === null || x === undefined ? '—' : f(x));

/* ------------------------------------------------------------------ */

export function Failures({ variants }: { variants: VariantResult[] }) {
  const bad = variants.filter((v) => v.status !== 'ok');
  if (!bad.length) return null;
  return (
    <ul className="space-y-2" aria-label="Variantes sem resultado">
      {bad.map((v) => (
        <li key={v.id} className="rounded-sm border border-danger/35 bg-danger-soft px-3 py-2 text-[0.84rem]" data-failure={v.status}>
          <p className="text-fg">
            <strong className="font-medium">{v.label}</strong> <Badge tone="danger">{v.status === 'ok' ? 'ok' : FAILURE_LABEL[v.status]}</Badge>
          </p>
          <p className="mt-0.5 whitespace-pre-line text-muted">{v.message ?? 'Sem detalhe.'} O tempo dela não é comparado.</p>
          {v.mismatch?.length ? <DataTable label={`Divergências de ${v.label}`} head={['Valor conferido', 'Referência', 'Variante']} rows={v.mismatch.map((m) => [`#${m.index}`, String(m.expected), String(m.actual)])} /> : null}
          {v.compile?.output ? <pre className="mt-1.5 max-h-56 overflow-auto rounded-xs bg-canvas p-2 font-mono text-[0.74rem] whitespace-pre-wrap text-muted">{v.compile.output}</pre> : null}
        </li>
      ))}
    </ul>
  );
}

function Comparison({ result, rows, point }: { result: BenchResult; rows: Row[]; point: number }) {
  const [full, setFull] = useState(false);
  const forest = forestRows(rows);
  const p = result.points[point];
  const any = (f: (r: Row) => number | null | undefined) => rows.some((r) => f(r) !== null && f(r) !== undefined);
  const columns: { head: string; cell: (r: Row) => ReactNode; show?: boolean }[] = [
    { head: 'Mediana por chamada', cell: (r) => timeText(r.comparison) },
    { head: 'Intervalo de 95 %', cell: (r) => (r.comparison.interval ? `${duration(r.comparison.interval.low)} – ${duration(r.comparison.interval.high)}` : '—') },
    { head: 'Speedup', cell: (r) => speedupText(r.comparison) },
    { head: 'Redução do tempo', cell: (r) => optional(r.reductionPercent, (x) => `${decimal(x, 1)} %`) },
    { head: 'Por item', cell: (r) => optional(r.perItemNs, duration), show: any((r) => r.perItemNs) },
    { head: 'Vazão', cell: (r) => optional(r.itemsPerSecond, (x) => rate(x, 'itens')), show: any((r) => r.itemsPerSecond) },
    { head: 'Bytes lógicos', cell: (r) => optional(r.bytesPerSecond, (x) => rate(x, 'B')), show: any((r) => r.bytesPerSecond) },
    { head: 'CV', cell: (r) => optional(r.summary?.cv, (x) => percent(x)) },
    { head: 'Instruções/chamada', cell: (r) => optional(r.counters?.instructionsPerCall, integer), show: any((r) => r.counters?.instructionsPerCall) },
    { head: 'IPC', cell: (r) => optional(r.counters?.ipc, (x) => decimal(x)), show: any((r) => r.counters?.ipc) },
    { head: 'Memória de pico', cell: (r) => optional(r.peakRssBytes, size), show: any((r) => r.peakRssBytes) },
  ];
  const shown = columns.filter((c) => c.show !== false);
  const t = (ns: number) => duration(ns);
  const tail = (r: Row, k: 'p95' | 'p99') => (r.summary && r.tails ? `${t(r.summary[k])}${r.tails[k] === 'ok' ? '' : r.tails[k] === 'weak' ? ' (fraco)' : ' (insuf.)'}` : '—');
  return (
    <div className="space-y-5">
      <div className="overflow-x-auto rounded-md border border-line" tabIndex={0} role="region" aria-label="Comparação das variantes">
        <table className="w-full border-collapse text-[0.82rem] tabular" data-table="comparacao">
          <thead className="bg-raised/60">
            <tr>
              <th scope="col" className="sticky left-0 bg-raised px-3 py-1.5 text-left font-medium text-muted">
                Variante
              </th>
              <th scope="col" className="px-3 py-1.5 text-left font-medium text-muted">
                O que a medição sustenta
              </th>
              {shown.map((c) => (
                <th key={c.head} scope="col" className="px-3 py-1.5 text-right font-medium text-muted">
                  {c.head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.series.id} className="border-t border-line" data-variant={r.series.id}>
                <th scope="row" className="sticky left-0 min-w-36 bg-panel px-3 py-1.5 text-left font-normal text-fg">
                  <span className="inline-flex items-center gap-2">
                    <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: r.series.color }} />
                    {r.series.label}
                  </span>
                </th>
                <td className="px-3 py-1.5">
                  <span title={VERDICT_HELP[r.comparison.verdict]}>
                    <Badge tone={TONE[r.comparison.verdict]}>{VERDICT_LABEL[r.comparison.verdict]}</Badge>
                  </span>
                </td>
                {shown.map((c) => (
                  <td key={c.head} className="px-3 py-1.5 text-right font-mono whitespace-nowrap text-fg">
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="max-w-[56rem] text-[0.79rem] leading-relaxed text-faint">
        Por chamada do kernel. {p.items > 0 ? `Cada chamada processa ${integer(p.items)} item(ns)` : 'Itens não declarados'}
        {p.bytes > 0 ? ` e ${size(p.bytes)} lógicos (o que o programa pede, não o tráfego físico de memória)` : ''}.{' '}
        {rows.some((r) => r.batch) ? `Cada amostra é um lote de ${[...new Set(rows.flatMap((r) => (r.measured ? [integer(r.measured.iterations)] : [])))].join(' ou ')} chamadas: a distribuição é de médias de lote, não da latência de uma chamada.` : 'Cada amostra é uma chamada.'}{' '}
        Intervalos e speedup usam a mediana de cada rodada ({rows[0]?.comparison.rounds ?? 0} rodadas, um processo novo em cada), com bootstrap percentil pareado por rodada, {integer(RESAMPLES)} reamostragens e seed fixa.
      </p>
      {forest.length ? (
        <Figure title="Speedup e intervalo de 95 %" table={{ head: ['Variante', 'Speedup', 'Mínimo do intervalo', 'Máximo do intervalo', 'Leitura'], rows: forest.map((f) => [f.label, ratio(f.value), ratio(f.low), ratio(f.high), f.text]) }} help="Só vale para esta máquina, estas flags e esta entrada. Um intervalo que cruza a linha de 1 não separa as variantes.">
          <ForestPlot rows={forest} format={ratio} />
        </Figure>
      ) : null}
      <div>
        <button type="button" aria-expanded={full} onClick={() => setFull((f) => !f)} className="text-[0.82rem] text-muted underline decoration-dotted underline-offset-2 hover:text-fg">
          {full ? 'Esconder a estatística completa' : 'Estatística completa das amostras'}
        </button>
        {full ? (
          <>
            <DataTable
              label="Estatística completa"
              head={['Variante', 'n', 'Mín.', 'P50', 'Média', 'P90', 'P95', 'P99', 'Máx.', 'Desvio', 'Variância', 'IQR', 'MAD', 'CV', 'Extremas']}
              rows={rows.map((r) =>
                r.summary
                  ? [r.series.label, String(r.summary.n), t(r.summary.min), t(r.summary.median), t(r.summary.mean), t(r.summary.p90), tail(r, 'p95'), tail(r, 'p99'), t(r.summary.max), optional(r.summary.sd, t), optional(r.summary.variance, (x) => `${x.toExponential(3)} ns²`), t(r.summary.iqr), t(r.summary.mad), optional(r.summary.cv, (x) => percent(x)), String(r.extremes)]
                  : [r.series.label, '0', ...Array.from({ length: 13 }, () => '—')],
              )}
            />
            <p className="mt-1 max-w-[56rem] text-2xs leading-relaxed text-faint">
              Percentis pelo tipo 7 (interpolação linear entre estatísticas de ordem). Desvio e variância amostrais (n − 1). Extremas: fora das cercas de Tukey (1,5 × IQR); são mostradas e contadas, nunca retiradas. Amostras do mesmo processo não são independentes: por isso os intervalos usam
              uma observação por rodada. “Fraco”: há menos de cinco amostras além do percentil; “insuf.”: menos de uma.
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
}

function Samples({ result, point }: { result: BenchResult; point: number }) {
  const [scale, setScale] = useState<Scale>('zero');
  const p = result.points[point];
  const series = useMemo(() => seriesOf(result), [result]);
  const boxes = useMemo(() => boxRows(p, series), [p, series]);
  const hist = useMemo(() => histogramRows(p, series), [p, series]);
  const time = useMemo(() => timelineRows(p, series, result.config.plan.samples), [p, series, result]);
  const warm = useMemo(() => warmupRows(p, series), [p, series]);
  const range = domain(boxes.flatMap((b) => b.values), scale);
  const warmRange = domain(warm.rows.flatMap((r) => r.points.map((x) => x.y)), scale);
  if (!boxes.length) return <p className="text-[0.86rem] text-muted">Nenhuma variante tem amostras neste ponto.</p>;
  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center gap-3">
        <ScaleToggle value={scale} onChange={setScale} />
        <CutNote scale={scale} from={duration(range[0])} />
      </div>
      <Figure title="Distribuição das amostras" help="Pontos: cada amostra. Caixa: metade central (Q1 a Q3), com a mediana; hastes: último valor dentro de 1,5 × IQR. Pontos além das hastes são extremos, mantidos." table={{ head: ['Variante', 'Q1', 'Mediana', 'Q3', 'Haste inferior', 'Haste superior', 'Extremas', 'Amostras'], rows: boxes.map((b) => [b.label, duration(b.q1), duration(b.median), duration(b.q3), duration(b.low), duration(b.high), String(b.extremes), String(b.values.length)]) }}>
        <BoxPlot rows={boxes} domain={range} format={duration} unit="tempo por chamada" />
      </Figure>
      <Figure title="Histogramas" help={`Mesmas faixas para todas, pela regra de Freedman–Diaconis de cada variante (largura ${duration(hist.width)}; no máximo ${MAX_BINS} faixas). A faixa horizontal é a dos dados e não começa em zero.`} table={{ head: ['Faixa', ...hist.rows.map((r) => r.label)], rows: (hist.rows[0]?.counts ?? []).map((_, k) => [`${duration(hist.from + k * hist.width)} – ${duration(hist.from + (k + 1) * hist.width)}`, ...hist.rows.map((r) => String(r.counts[k]))]) }}>
        <Histograms rows={hist.rows} from={hist.from} width={hist.width} format={duration} unit="tempo por chamada" />
      </Figure>
      <Figure title="Tempo por amostra, na ordem das rodadas" help="Uma tendência ao longo das rodadas sugere temperatura, frequência ou outro processo; um padrão dentro da rodada, aquecimento insuficiente." table={{ head: ['Variante', 'Rodada', 'Posição', 'Amostra', 'Lote', 'Por chamada'], rows: p.series.flatMap((s) => s.samples.map((x) => [series.find((y) => y.id === s.variant)!.label, String(x.round + 1), String(x.position + 1), String(x.index + 1), duration(x.ns), duration(x.ns / x.iterations)])) }}>
        <Legend series={time} />
        <Timeline rows={time} xMax={result.config.plan.rounds} domain={range} format={duration} xLabel="rodada" yLabel="Tempo por chamada" />
      </Figure>
      <Figure title="Aquecimento do primeiro processo" help="Círculos vazados: lotes de aquecimento, descartados. Cheios: as amostras contadas." table={{ head: ['Variante', 'Lote', 'Por chamada', 'Uso'], rows: warm.rows.flatMap((r) => r.points.map((x) => [r.label, String(x.x + 1), duration(x.y), x.note])) }}>
        <Legend series={warm.rows} />
        <Timeline rows={warm.rows} xMax={warm.xMax} domain={warmRange} format={duration} xLabel="lote, em ordem" yLabel="Tempo por chamada" />
      </Figure>
    </div>
  );
}

const METRIC_FORMAT: Record<Metric, (v: number) => string> = { time: duration, perItem: duration, items: (v) => rate(v, 'itens'), bytes: (v) => rate(v, 'B'), speedup: ratio, scaling: ratio, efficiency: (v) => percent(v, 0) };
const METRIC_HELP: Partial<Record<Metric, string>> = {
  scaling: 'Observado: mediana da própria variante com 1 thread dividida pela mediana com p threads. A linha pontilhada cinza é o limite linear (um modelo); núcleos diferentes entre si o tornam inalcançável mesmo sem contenção.',
  efficiency: 'Escala observada dividida pelo número de threads. Em núcleos heterogêneos, cai mesmo com divisão perfeita.',
  speedup: 'Contra a linha de base no mesmo ponto, pareado por rodada.',
};

function Sweep({ result, argLabel, argOption }: { result: BenchResult; argLabel: string; argOption?: (v: number) => string }) {
  const metrics = metricsFor(result);
  const [metric, setMetric] = useState<Metric>(metrics[0]);
  const [serial, setSerial] = useState<number | null>(null);
  const axis = result.config.axis!;
  const xs = result.points.map((p) => p[axis]);
  const rows = useMemo(() => curveRows(result, metric), [result, metric]);
  const format = METRIC_FORMAT[metric];
  const xFormat = axis === 'arg' && argOption ? argOption : integer;
  const models: Curve[] = [];
  if (metric === 'scaling') {
    models.push({ id: 'linear', label: 'limite linear (modelo)', color: 'var(--color-faint)', order: 0, model: true, points: xs.map((x) => ({ x, y: x })) });
    if (serial !== null) models.push({ id: 'amdahl', label: `Amdahl com ${percent(serial, 0)} serial (modelo)`, color: 'var(--color-fg)', order: 0, model: true, points: xs.map((x) => ({ x, y: amdahl(serial, x) })) });
  }
  const top = domain([...rows.flatMap((r) => r.points.flatMap((p) => [p.y, p.high ?? p.y])), ...models.filter((m) => m.id === 'amdahl').flatMap((m) => m.points.map((p) => p.y))], 'zero');
  // O limite linear pode passar muito dos dados: ele é cortado na escala, e não a escala esticada por ele.
  const clipped = models.map((m) => ({ ...m, points: m.points.map((p) => ({ ...p, y: Math.min(p.y, top[1]) })) }));
  const fractions = metric === 'scaling' ? serialFractions(result) : [];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-4">
        <Pick label="Grandeza" value={metric} options={metrics.map((m) => ({ value: m, label: METRIC_LABEL[m] }))} onChange={setMetric} />
        {metric === 'scaling' ? (
          <div className="w-72">
            <Slider label="Modelo de Amdahl: fração serial" value={serial === null ? 0 : serial * 100} min={0} max={60} unit="%" onChange={(v) => setSerial(v / 100)} />
          </div>
        ) : null}
      </div>
      <Figure title={`${METRIC_LABEL[metric]} por ${axis === 'arg' ? argLabel : AXIS_LABEL[axis].toLowerCase()}`} help={`${METRIC_HELP[metric] ?? ''} O eixo horizontal traz os valores medidos, em ordem; a distância entre eles não é proporcional. O vertical começa em zero.`.trim()} table={{ head: [axis === 'arg' ? argLabel : AXIS_LABEL[axis], ...rows.map((r) => r.label)], rows: xs.map((x) => [xFormat(x), ...rows.map((r) => optional(r.points.find((p) => p.x === x)?.y, format))]) }}>
        <Legend series={[...rows, ...models]} dashed />
        <Curves rows={[...rows, ...clipped]} xs={xs} xFormat={xFormat} domain={top} format={format} xLabel={axis === 'arg' ? argLabel : AXIS_LABEL[axis]} yLabel={METRIC_LABEL[metric]} />
      </Figure>
      {fractions.some((f) => f.values.length) ? (
        <div>
          <p className="mb-1 text-[0.84rem] font-medium text-fg">Fração serial experimental (Karp–Flatt)</p>
          <DataTable label="Fração serial experimental" head={['Variante', ...xs.filter((x) => x > 1).map((x) => `${x} threads`)]} rows={fractions.map((f) => [f.series.label, ...xs.filter((x) => x > 1).map((x) => optional(f.values.find((v) => v.threads === x)?.fraction, (v) => percent(v)))])} />
          <p className="mt-1 max-w-[52rem] text-2xs leading-relaxed text-faint">
            Derivada da escala observada, supondo núcleos iguais. Crescer com as threads sugere custo de coordenação; aqui, núcleos mais lentos produzem o mesmo efeito. Negativa indica que a escala passou do linear (efeito de cache ou variação).
          </p>
        </div>
      ) : null}
    </div>
  );
}

function Parallel({ result, point }: { result: BenchResult; point: number }) {
  const p = result.points[point];
  const list = p.series.filter((s) => s.anatomy);
  if (!list.length) return null;
  const series = seriesOf(result);
  return (
    <div className="space-y-3">
      <p className="text-[0.84rem] font-medium text-fg">Um lote paralelo, por dentro</p>
      <p className="max-w-[52rem] text-[0.79rem] leading-relaxed text-faint">
        Uma execução instrumentada, fora das amostras: a instrumentação custa tempo. A criação das threads do grupo acontece antes da região medida; despacho e espera estão dentro dela.
      </p>
      {list.map((s) => {
        const a = s.anatomy!;
        return (
          <div key={s.variant}>
            <p className="mb-1 text-[0.8rem] text-muted">
              {series.find((x) => x.id === s.variant)!.label} · {a.workers} thread(s) · criação do grupo {duration(a.createNs)} · região {duration(a.totalNs)}
            </p>
            <StackedBar
              label={s.variant}
              format={duration}
              segments={[
                { label: 'até a última começar', value: a.lastStartNs, color: SERIES[1] },
                { label: 'trabalho da mais longa', value: Math.max(...a.busyNs), color: SERIES[0] },
                { label: 'espera pela última', value: a.imbalanceNs, color: SERIES[4] },
              ]}
            />
            <DataTable label={`Trabalho por thread de ${s.variant}`} head={['Thread', ...a.busyNs.map((_, i) => `#${i}`)]} rows={[['ocupada', ...a.busyNs.map(duration)]]} />
          </div>
        );
      })}
    </div>
  );
}

function ProfileView({ result }: { result: BenchResult }) {
  const [raw, setRaw] = useState(false);
  const p = result.profile;
  if (!p) return null;
  return (
    <div className="space-y-2" data-panel="perfil">
      <p className="max-w-[54rem] text-[0.82rem] leading-relaxed text-muted">
        Amostragem de pilha real de <span className="text-fg">{result.variants.find((v) => v.id === p.variant)?.label}</span> por {p.tool}: {integer(p.samples)} amostras em {millis(p.durationMs)}, a cada {p.intervalMs} ms, somando todas as threads. Uma thread parada (em espera) também é amostrada:
        <code className="inline-code">__semwait_signal</code> e semelhantes são a thread de vigilância da moldura, não trabalho. O programa foi recompilado com símbolos; este tempo não entra em nenhuma comparação.
      </p>
      <DataTable label="Funções amostradas" head={['Função', 'No topo', '% amostras', 'Na pilha', 'Onde']} rows={p.functions.slice(0, 25).map((f) => [f.name.length > 72 ? `${f.name.slice(0, 71)}…` : f.name, integer(f.self), percent(f.self / p.samples), integer(f.total), f.location ?? '—'])} />
      <button type="button" aria-expanded={raw} onClick={() => setRaw((r) => !r)} className="text-2xs text-faint underline decoration-dotted underline-offset-2 hover:text-fg">
        {raw ? 'Esconder o grafo de chamadas' : 'Grafo de chamadas, por linha'}
      </button>
      {raw ? <pre className="max-h-80 overflow-auto rounded-sm border border-line bg-canvas p-2 font-mono text-[0.72rem] text-muted">{p.raw}</pre> : null}
    </div>
  );
}

function Method({ result, limits }: { result: BenchResult; limits: string[] }) {
  const { environment: e, config: c, timings: t } = result;
  const m = e.machine;
  const facts: [string, string][] = [
    ['Processador', `${m.cpu} (${m.arch})`],
    ['Núcleos', `${m.groups.length ? m.groups.map((g) => `${g.physical} ${g.name}`).join(' + ') : (m.physicalCores ?? 'não informado')} · ${m.logicalCores} lógicos`],
    ['Memória', size(m.memoryBytes)],
    ['Linha de cache declarada', m.cacheLineBytes ? `${m.cacheLineBytes} B` : 'não informada'],
    ['Sistema', `${e.os.name} (${e.os.platform} ${e.os.release})`],
    ['Modalidade', `${MODALITY_LABEL[e.modality]}${e.container ? ` · ${e.container.engine} · ${e.container.cpus} CPUs, ${size(e.container.memoryBytes)}` : ''}`],
    ['Compilador', `${e.toolchain.name}${e.toolchain.target ? ` · ${e.toolchain.target}` : ''}`],
    ['SIMD detectado', e.simd.join(', ') || 'nenhum'],
    ['Relógio', result.clock ? `${result.clock.source} · passo ${duration(result.clock.tickNs)} · leitura ${duration(result.clock.overheadNs)}` : 'não lido'],
    ['Contadores', result.counters ? `${result.counters.source}: ${result.counters.what}` : 'nenhum nesta plataforma'],
    ...e.conditions.map((x): [string, string] => [x.label, x.value]),
    ['Plano', `${c.plan.rounds} rodadas × ${c.plan.samples} amostras · aquecimento ${c.plan.warmupMs} ms · região ≥ ${c.plan.minRegionMs} ms · ${c.plan.iterations ? `${c.plan.iterations} iterações` : 'iterações calibradas'}`],
    ['Ordem', `${c.plan.order === 'random' ? 'sorteada' : 'alternada (A B, B A)'} · seed ${c.plan.orderSeed}`],
    ['Seed da entrada', String(c.seed)],
    ['Tolerância da conferência', c.tolerance === 0 ? 'valores iguais' : `relativa, ${c.tolerance}`],
    ['Produzido em', new Date(result.producedAt).toLocaleString('pt-BR')],
    ['Hashes', `moldura ${result.hashes.harness.slice(0, 12)} · mundo ${result.hashes.shared.slice(0, 12)} · ${Object.entries(result.hashes.variants).map(([k, v]) => `${k} ${v.slice(0, 12)}`).join(' · ')}`],
  ];
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-1.5 text-[0.84rem] font-medium text-fg">Para onde foi o tempo</p>
        <StackedBar
          label="Tempos da execução"
          format={millis}
          segments={[
            { label: 'regiões medidas', value: t.measuredMs, color: SERIES[0] },
            { label: 'aquecimento', value: t.warmupMs, color: SERIES[1] },
            { label: 'preparo dos dados', value: t.prepareMs, color: SERIES[2] },
            { label: 'conferência', value: t.verifyMs, color: SERIES[3] },
            { label: 'início e fim dos processos', value: t.processMs, color: SERIES[4] },
            { label: 'compilação', value: t.compileMs, color: 'var(--color-faint)' },
          ]}
        />
        <p className="mt-1 text-2xs text-faint">
          Só as regiões medidas entram nas estatísticas. Fora da barra: ambiente {millis(t.environmentMs)}, calibração {millis(t.pilotMs)}, leitura das saídas {millis(t.collectMs)}, Assembly {millis(t.inspectMs)}. Total {millis(t.totalMs)}.
        </p>
      </div>
      <dl className="grid gap-x-6 gap-y-1 text-[0.8rem] sm:grid-cols-[12rem_minmax(0,1fr)]">
        {facts.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-faint">{k}</dt>
            <dd className="mb-1 break-words text-muted sm:mb-0">{v}</dd>
          </div>
        ))}
      </dl>
      <div>
        <p className="mb-1 text-[0.84rem] font-medium text-fg">Flags por variante</p>
        <DataTable label="Flags" head={['Variante', 'Compilação e link', 'Warnings', 'Tempo']} rows={result.variants.map((v) => [v.label, v.compile ? [...v.compile.flags.compile, ...v.compile.flags.link].join(' ') : '—', v.compile ? String(v.compile.warnings) : '—', v.compile ? millis(v.compile.durationMs) : '—'])} />
      </div>
      <div>
        <p className="mb-1 text-[0.84rem] font-medium text-fg">O que este resultado não permite concluir</p>
        <ul className="list-disc space-y-1 pl-5 text-[0.82rem] leading-relaxed text-muted">
          {limits.map((l) => (
            <li key={l}>{l}</li>
          ))}
          <li>Escalonamento, frequência dinâmica, temperatura, outros programas, estado dos caches e disposição do código na memória interferem. A ordem embaralhada e o pareamento por rodada reduzem o efeito; não o eliminam, e não há isolamento perfeito aqui.</li>
          <li>A moldura mantém o resultado vivo com barreiras do compilador ao redor do kernel: isso impede apagar o trabalho, não impede simplificá-lo por dentro. O Assembly mostra o que sobrou.</li>
          <li>Uma diferença de tempo é evidência do efeito; a causa (cache, desvio, vetorização) é hipótese, até um experimento que a isole ou um contador que a meça.</li>
        </ul>
      </div>
    </div>
  );
}

const LEVEL_TEXT = {
  same: ['ok', 'Mesmas condições e mesmo código: a diferença mostra a variação entre execuções.'],
  'changed-code': ['ok', 'Mesmas condições, código diferente: a comparação é válida, mas não pareada.'],
  'different-environment': ['warn', 'Ambientes diferentes: os tempos aparecem lado a lado e nenhum speedup é calculado. A diferença não pode ser atribuída ao código.'],
  incompatible: ['danger', 'Entradas ou experimento diferentes: não há o que comparar.'],
} as const;

function Runs({ result, compare, choose }: { result: BenchResult; compare: Shown | null; choose: ReactNode }) {
  const c = useMemo(() => (compare ? compatibility(compare.result, result) : null), [compare, result]);
  return (
    <div className="space-y-3" data-panel="execucoes">
      {choose}
      {compare && c ? (
        <>
          <p role="status" className={`text-[0.86rem] ${LEVEL_TEXT[c.level][0] === 'ok' ? 'text-ok' : LEVEL_TEXT[c.level][0] === 'warn' ? 'text-warn' : 'text-danger'}`} data-compatibility={c.level}>
            {LEVEL_TEXT[c.level][1]}
          </p>
          {c.differences.length ? (
            <ul className="list-disc space-y-0.5 pl-5 text-[0.8rem] text-muted">
              {c.differences.map((d) => (
                <li key={d} className="break-words">
                  {d}
                </li>
              ))}
            </ul>
          ) : null}
          {c.level === 'incompatible'
            ? null
            : result.points.map((_, i) => (
                <div key={i}>
                  <p className="mb-0.5 text-[0.8rem] text-muted">{pointLabel(result, i)}</p>
                  <DataTable
                    label={`Execuções em ${pointLabel(result, i)}`}
                    head={['Variante', `Anterior (${new Date(compare.result.producedAt).toLocaleString('pt-BR')})`, 'Atual', c.level === 'different-environment' ? 'Razão' : 'Anterior ÷ atual']}
                    rows={pairRuns(compare.result, result, i).map((p) => [p.label, optional(p.before, duration), optional(p.after, duration), c.level === 'different-environment' ? 'não calculada' : p.before !== null && p.after !== null ? ratio(p.before / p.after) : '—'])}
                  />
                </div>
              ))}
          {c.level === 'same' || c.level === 'changed-code' ? <p className="text-2xs text-faint">A razão é de medianas de duas execuções separadas no tempo, sem pareamento nem intervalo: para afirmar uma diferença, meça as duas versões na mesma execução, como variantes.</p> : null}
        </>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */

type Tab = 'comparacao' | 'amostras' | 'curvas' | 'codigo' | 'perfil' | 'metodo' | 'execucoes';

export function Results({ shown: { result, origin }, compare, choose, limits = [], argLabel = 'parâmetro', argOption }: { shown: Shown; compare: Shown | null; choose?: ReactNode; limits?: string[]; argLabel?: string; argOption?: (v: number) => string }) {
  const [tab, setTab] = useState<Tab>('comparacao');
  const [chosen, setPoint] = useState(0);
  const point = Math.min(chosen, Math.max(0, result.points.length - 1));
  const measured = result.points.length > 0;
  const rows = useMemo(() => (measured ? rowsFor(result, point) : []), [result, point, measured]);
  const inspected = result.variants.some((v) => v.inspection);
  const tabs: { id: Tab; label: string }[] = [
    ...(measured ? [{ id: 'comparacao' as const, label: 'Comparação' }, { id: 'amostras' as const, label: 'Amostras' }] : []),
    ...(measured && result.config.axis ? [{ id: 'curvas' as const, label: 'Curvas' }] : []),
    ...(inspected ? [{ id: 'codigo' as const, label: 'Assembly' }] : []),
    ...(result.profile ? [{ id: 'perfil' as const, label: 'Pilha amostrada' }] : []),
    { id: 'metodo', label: 'Método e ambiente' },
    ...(measured && choose ? [{ id: 'execucoes' as const, label: 'Outra execução' }] : []),
  ];
  // Um resultado novo pode não ter a aba que estava aberta.
  useEffect(() => {
    if (!tabs.some((t) => t.id === tab)) setTab(tabs[0].id);
  });
  const notes = result.notes.filter((n) => n.severity !== 'info');
  const infos = result.notes.filter((n) => n.severity === 'info');
  return (
    <section aria-label="Resultados" data-result={result.id}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 pt-3 pb-2">
        <h2 className="text-[1.02rem] font-semibold text-fg">Resultados</h2>
        <OriginBadge origin={origin} />
        <span className="text-[0.8rem] text-muted">
          {result.environment.machine.cpu} · {result.environment.os.name} · {MODALITY_LABEL[result.environment.modality]} · {result.environment.toolchain.name}
        </span>
        <span className="ml-auto flex gap-2">
          <Button size="sm" onClick={() => saveFile(resultFileName(result), serializeResult(result))}>
            <Download size={13} aria-hidden /> Exportar resultado
          </Button>
          <Button size="sm" variant="ghost" onClick={() => saveFile(`${result.config.subject.id.replace('/', '-')}.cerne-request.json`, `${JSON.stringify(requestDocument(result.config), null, 2)}\n`)} title="Para repetir a mesma medição em outra máquina: node cli/cerne.mjs bench run arquivo.json">
            Exportar pedido
          </Button>
        </span>
      </header>
      <div className="space-y-2 px-4 pb-3">
        <Failures variants={result.variants} />
        {notes.length ? (
          <ul className="space-y-1 rounded-sm border border-warn/30 bg-warn-soft px-3 py-2 text-[0.81rem] text-fg" aria-label="Avisos da medição">
            {notes.map((n, i) => (
              <li key={i} data-note={n.code}>
                {n.message}
              </li>
            ))}
          </ul>
        ) : null}
        {infos.length ? (
          <ul className="space-y-0.5 text-[0.78rem] text-faint">
            {infos.map((n, i) => (
              <li key={i}>{n.message}</li>
            ))}
          </ul>
        ) : null}
        {result.points.length > 1 ? (
          <Pick label="Ponto mostrado" value={point} options={result.points.map((_, i) => ({ value: i, label: pointLabel(result, i, argLabel) }))} onChange={setPoint} />
        ) : measured ? (
          <p className="text-[0.8rem] text-muted">{pointLabel(result, 0, argLabel)}</p>
        ) : null}
      </div>
      <Tabs label="Visões do resultado" items={tabs} value={tab} onChange={setTab} />
      <div className="p-4" data-tab={tab}>
        {tab === 'comparacao' && measured ? (
          <div className="space-y-7">
            <Comparison result={result} rows={rows} point={point} />
            <Parallel result={result} point={point} />
          </div>
        ) : null}
        {tab === 'amostras' && measured ? <Samples result={result} point={point} /> : null}
        {tab === 'curvas' && result.config.axis ? <Sweep result={result} argLabel={argLabel} argOption={argOption} /> : null}
        {tab === 'codigo' ? <AssemblyPanel key={result.id} result={result} /> : null}
        {tab === 'perfil' ? <ProfileView result={result} /> : null}
        {tab === 'metodo' ? <Method result={result} limits={limits} /> : null}
        {tab === 'execucoes' ? <Runs result={result} compare={compare} choose={choose} /> : null}
      </div>
    </section>
  );
}
