import { useId, useState, type ReactNode } from 'react';
import { Segmented } from '@/ui/primitives';
import { DASH, niceMax, ticks } from './format';

/**
 * Gráficos do Performance Lab, em SVG. Regras: um eixo por gráfico; o eixo começa em zero, e quando o aluno escolhe
 * recortar isso fica escrito; a série é identificada também por traço ou posição, não só por cor; todo gráfico tem a
 * tabela dos mesmos valores.
 */
export interface Series {
  id: string;
  label: string;
  color: string;
  /** Posição na ordem fixa das variantes: escolhe o traço. */
  order: number;
}

const FONT = 10.5;

export function Legend({ series, dashed = false }: { series: Series[]; dashed?: boolean }) {
  if (series.length < 2) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-2xs text-muted">
      {series.map((s) => (
        <li key={s.id} className="inline-flex items-center gap-1.5">
          <svg width="18" height="8" aria-hidden>
            {dashed ? <line x1="0" x2="18" y1="4" y2="4" stroke={s.color} strokeWidth="2" strokeDasharray={DASH[s.order % DASH.length]} /> : <circle cx="9" cy="4" r="3.5" fill={s.color} />}
          </svg>
          {s.label}
        </li>
      ))}
    </ul>
  );
}

export interface Table {
  head: string[];
  rows: string[][];
}
/** Moldura: título, escala, legenda, gráfico e a tabela dos mesmos números. */
export function Figure({ title, help, controls, table, children }: { title: string; help?: ReactNode; controls?: ReactNode; table: Table; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <figure className="min-w-0">
      <figcaption className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="text-[0.88rem] font-medium text-fg">{title}</span>
        <span className="flex items-center gap-2">{controls}</span>
      </figcaption>
      {children}
      {help ? <p className="mt-1 text-[0.78rem] leading-relaxed text-faint">{help}</p> : null}
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className="mt-1 text-2xs text-faint underline decoration-dotted underline-offset-2 hover:text-fg">
        {open ? 'Esconder a tabela' : 'Ver os valores em tabela'}
      </button>
      <div id={id}>{open ? <DataTable {...table} label={title} /> : null}</div>
    </figure>
  );
}

export function DataTable({ head, rows, label }: Table & { label: string }) {
  return (
    <div className="mt-1 max-h-72 overflow-auto rounded-sm border border-line" tabIndex={0} role="region" aria-label={`Tabela: ${label}`}>
      <table className="w-full border-collapse text-[0.76rem] tabular">
        <thead className="sticky top-0 bg-raised">
          <tr>
            {head.map((h, i) => (
              <th key={`${h}${i}`} scope="col" className={`px-2 py-1 font-medium text-muted ${i ? 'text-right' : 'text-left'}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-line">
              {r.map((c, k) => (
                <td key={k} className={`px-2 py-0.5 whitespace-nowrap ${k ? 'text-right font-mono text-fg' : 'text-muted'}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export type Scale = 'zero' | 'recortado';
export function ScaleToggle({ value, onChange }: { value: Scale; onChange: (s: Scale) => void }) {
  return (
    <Segmented
      label="Início do eixo de tempo"
      value={value}
      onChange={onChange}
      options={[
        { value: 'zero', label: 'Eixo desde 0' },
        { value: 'recortado', label: 'Eixo recortado', title: 'Amplia a faixa dos dados. Diferenças parecem maiores do que são.' },
      ]}
    />
  );
}
/** Faixa do eixo: desde zero, ou a dos dados com folga. */
export function domain(values: number[], scale: Scale): [number, number] {
  if (!values.length) return [0, 1];
  const [min, max] = [Math.min(...values), Math.max(...values)];
  if (scale === 'zero') return [0, niceMax(max * 1.02)];
  const pad = (max - min || Math.abs(max) || 1) * 0.06;
  return [Math.max(0, min - pad), max + pad];
}
export const CutNote = ({ scale, from }: { scale: Scale; from: string }) => (scale === 'recortado' ? <p className="text-2xs text-warn">Eixo recortado: começa em {from}, não em zero. As diferenças parecem maiores do que são.</p> : null);

interface Tip {
  x: number;
  y: number;
  lines: string[];
}
function TipBox({ tip, width, height }: { tip: Tip | null; width: number; height: number }) {
  if (!tip) return null;
  const w = Math.max(...tip.lines.map((l) => l.length)) * 6.1 + 14;
  const h = tip.lines.length * 14 + 8;
  const x = Math.min(Math.max(2, tip.x + 10), width - w - 2);
  const y = tip.y - h - 8 < 0 ? Math.min(tip.y + 12, height - h) : tip.y - h - 8;
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={w} height={h} rx="3" fill="var(--color-raised)" stroke="var(--color-line-strong)" />
      {tip.lines.map((l, i) => (
        <text key={i} x={x + 7} y={y + 15 + i * 14} fontSize="10.5" fill={i ? 'var(--color-muted)' : 'var(--color-fg)'}>
          {l}
        </text>
      ))}
    </g>
  );
}
function useTip() {
  const [tip, setTip] = useState<Tip | null>(null);
  return { tip, on: (t: Tip) => ({ onPointerEnter: () => setTip(t), onPointerLeave: () => setTip(null) }) };
}

const W = 720;
/** Rótulo de marca no eixo horizontal: nas pontas, alinhado para dentro, para não ser cortado. */
const anchor = (at: number): 'start' | 'middle' | 'end' => (at < 34 ? 'start' : at > W - 34 ? 'end' : 'middle');

/* ------------------------------------------------------------------ */

export interface BoxRow extends Series {
  values: number[];
  q1: number;
  median: number;
  q3: number;
  /** Último valor dentro das cercas de Tukey. */
  low: number;
  high: number;
  extremes: number;
}
/** Todas as amostras e o box plot de cada variante, no mesmo eixo. */
export function BoxPlot({ rows, domain: [min, max], format, unit, mark }: { rows: BoxRow[]; domain: [number, number]; format: (v: number) => string; unit: string; mark?: { value: number; label: string } }) {
  const { tip, on } = useTip();
  const rowHeight = 64;
  const pad = { l: 8, r: 16, t: 6, b: 34 };
  const height = pad.t + rows.length * rowHeight + pad.b;
  const x = (v: number) => pad.l + ((v - min) / (max - min || 1)) * (W - pad.l - pad.r);
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="block h-auto w-full max-w-[56rem]" role="img" aria-label={`Distribuição das amostras: ${rows.map((r) => `${r.label}, mediana ${format(r.median)}, de ${format(r.q1)} a ${format(r.q3)} na metade central, ${r.extremes} extremos`).join('; ')}`}>
      {ticks(min, max).map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={pad.t} y2={height - pad.b} stroke="var(--color-line)" />
          <text x={x(t)} y={height - pad.b + 14} textAnchor={anchor(x(t))} fontSize={FONT} fill="var(--color-muted)">
            {format(t)}
          </text>
        </g>
      ))}
      <text x={W / 2} y={height - 4} textAnchor="middle" fontSize={FONT} fill="var(--color-faint)">
        {unit}
      </text>
      {mark ? <line x1={x(mark.value)} x2={x(mark.value)} y1={pad.t} y2={height - pad.b} stroke="var(--color-faint)" strokeDasharray="3 3" /> : null}
      {rows.map((r, i) => {
        const top = pad.t + i * rowHeight;
        const mid = top + 44;
        return (
          <g key={r.id}>
            <text x={pad.l} y={top + 13} fontSize="11" fill="var(--color-fg)">
              {r.label}
            </text>
            {r.values.map((v, k) => (
              // Deslocamento vertical fixo por índice: só separa pontos sobrepostos.
              <circle key={k} cx={x(v)} cy={top + 22 + ((k * 7) % 9)} r="2.2" fill={r.color} fillOpacity="0.75" {...on({ x: x(v), y: top + 22, lines: [r.label, format(v)] })} />
            ))}
            <line x1={x(r.low)} x2={x(r.high)} y1={mid} y2={mid} stroke={r.color} strokeWidth="1.5" />
            {[r.low, r.high].map((v, k) => (
              <line key={k} x1={x(v)} x2={x(v)} y1={mid - 4} y2={mid + 4} stroke={r.color} strokeWidth="1.5" />
            ))}
            <rect x={x(r.q1)} y={mid - 7} width={Math.max(1, x(r.q3) - x(r.q1))} height="14" rx="2" fill="var(--color-panel)" stroke={r.color} strokeWidth="1.5" {...on({ x: x(r.median), y: mid, lines: [r.label, `mediana ${format(r.median)}`, `Q1 ${format(r.q1)} · Q3 ${format(r.q3)}`, `${r.values.length} amostras, ${r.extremes} extremas`] })} />
            <line x1={x(r.median)} x2={x(r.median)} y1={mid - 7} y2={mid + 7} stroke={r.color} strokeWidth="2.5" pointerEvents="none" />
          </g>
        );
      })}
      <TipBox tip={tip} width={W} height={height} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */

export interface Bins extends Series {
  counts: number[];
}
/** Histogramas com as mesmas faixas, um por variante. */
export function Histograms({ rows, from, width, format, unit }: { rows: Bins[]; from: number; width: number; format: (v: number) => string; unit: string }) {
  const { tip, on } = useTip();
  const bins = rows[0]?.counts.length ?? 0;
  const top = niceMax(Math.max(1, ...rows.flatMap((r) => r.counts)), 3);
  const rowHeight = 84;
  const pad = { l: 34, r: 10, t: 4, b: 32 };
  const height = pad.t + rows.length * rowHeight + pad.b;
  const barWidth = (W - pad.l - pad.r) / Math.max(1, bins);
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="block h-auto w-full max-w-[56rem]" role="img" aria-label={`Histogramas de ${rows.map((r) => r.label).join(', ')}, em ${bins} faixas de ${format(width)}`}>
      {rows.map((r, i) => {
        const base = pad.t + (i + 1) * rowHeight - 6;
        const y = (n: number) => base - (n / top) * (rowHeight - 24);
        return (
          <g key={r.id}>
            {[0, top].map((n) => (
              <g key={n}>
                <line x1={pad.l} x2={W - pad.r} y1={y(n)} y2={y(n)} stroke="var(--color-line)" />
                <text x={pad.l - 5} y={y(n) + 3.5} textAnchor="end" fontSize={FONT} fill="var(--color-muted)">
                  {n}
                </text>
              </g>
            ))}
            {r.counts.map((n, k) =>
              n ? (
                <rect
                  key={k}
                  x={pad.l + k * barWidth + 1}
                  y={y(n)}
                  width={Math.max(1, barWidth - 2)}
                  height={base - y(n)}
                  rx="1.5"
                  fill={r.color}
                  {...on({ x: pad.l + k * barWidth, y: y(n), lines: [r.label, `${n} amostra(s)`, `${format(from + k * width)} a ${format(from + (k + 1) * width)}`] })}
                />
              ) : null,
            )}
            <text x={pad.l + 4} y={pad.t + i * rowHeight + 12} fontSize="11" fill="var(--color-fg)">
              {r.label}
            </text>
          </g>
        );
      })}
      {Array.from({ length: Math.min(6, bins) + 1 }, (_, k) => Math.round((k * bins) / Math.min(6, Math.max(1, bins)))).map((k) => (
        <text key={k} x={pad.l + k * barWidth} y={height - 18} textAnchor={anchor(pad.l + k * barWidth - 10)} fontSize={FONT} fill="var(--color-muted)">
          {format(from + k * width)}
        </text>
      ))}
      <text x={(W + pad.l) / 2} y={height - 3} textAnchor="middle" fontSize={FONT} fill="var(--color-faint)">
        {unit} · altura: quantidade de amostras
      </text>
      <TipBox tip={tip} width={W} height={height} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */

export interface Dots extends Series {
  /** `hollow`: ponto mostrado, mas que não conta nas estatísticas. */
  points: { x: number; y: number; note: string; hollow?: boolean }[];
}
/** Amostras na ordem em que foram colhidas. */
export function Timeline({ rows, xMax, domain: [min, max], format, xLabel, yLabel }: { rows: Dots[]; xMax: number; domain: [number, number]; format: (v: number) => string; xLabel: string; yLabel: string }) {
  const { tip, on } = useTip();
  const height = 240;
  const pad = { l: 62, r: 10, t: 10, b: 34 };
  const x = (v: number) => pad.l + ((v + 0.5) / Math.max(1, xMax)) * (W - pad.l - pad.r);
  const y = (v: number) => height - pad.b - ((v - min) / (max - min || 1)) * (height - pad.t - pad.b);
  const every = Math.max(1, Math.ceil(xMax / 15));
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="block h-auto w-full max-w-[56rem]" role="img" aria-label={`${yLabel} por ${xLabel}, ${rows.map((r) => `${r.label}: ${r.points.length} pontos`).join('; ')}`}>
      {ticks(min, max).map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--color-line)" />
          <text x={pad.l - 6} y={y(t) + 3.5} textAnchor="end" fontSize={FONT} fill="var(--color-muted)">
            {format(t)}
          </text>
        </g>
      ))}
      {Array.from({ length: Math.ceil(xMax) }, (_, i) => i)
        .filter((i) => i % every === 0)
        .map((i) => (
          <text key={i} x={x(i)} y={height - pad.b + 14} textAnchor="middle" fontSize={FONT} fill="var(--color-muted)">
            {i + 1}
          </text>
        ))}
      <text x={(W + pad.l) / 2} y={height - 3} textAnchor="middle" fontSize={FONT} fill="var(--color-faint)">
        {xLabel}
      </text>
      {rows.map((r) => (
        <g key={r.id}>
          {r.points.map((p, k) => (
            <circle key={k} cx={x(p.x)} cy={y(p.y)} r="3" fill={r.color} fillOpacity={p.hollow ? 0 : 0.85} stroke={p.hollow ? r.color : 'none'} {...on({ x: x(p.x), y: y(p.y), lines: [r.label, format(p.y), p.note] })} />
          ))}
        </g>
      ))}
      <TipBox tip={tip} width={W} height={height} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */

export interface Curve extends Series {
  points: { x: number; y: number; low?: number; high?: number }[];
  /** Linha de modelo ou limite teórico: tracejada e sem marcadores. */
  model?: boolean;
}
/** Curvas com o intervalo de cada ponto. O eixo x mostra os valores medidos, na ordem; não é uma escala contínua. */
export function Curves({ rows, xs, xFormat, domain: [min, max], format, xLabel, yLabel, height = 280 }: { rows: Curve[]; xs: number[]; xFormat: (v: number) => string; domain: [number, number]; format: (v: number) => string; xLabel: string; yLabel: string; height?: number }) {
  const { tip, on } = useTip();
  const pad = { l: 72, r: 16, t: 10, b: 36 };
  const x = (v: number) => pad.l + (xs.length < 2 ? 0.5 : xs.indexOf(v) / (xs.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => height - pad.b - ((v - min) / (max - min || 1)) * (height - pad.t - pad.b);
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="block h-auto w-full max-w-[56rem]" role="img" aria-label={`${yLabel} por ${xLabel}: ${rows.map((r) => `${r.label}: ${r.points.map((p) => `${xFormat(p.x)} → ${format(p.y)}`).join(', ')}`).join('; ')}`}>
      {ticks(min, max).map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--color-line)" />
          <text x={pad.l - 6} y={y(t) + 3.5} textAnchor="end" fontSize={FONT} fill="var(--color-muted)">
            {format(t)}
          </text>
        </g>
      ))}
      {xs.map((v) => (
        <text key={v} x={x(v)} y={height - pad.b + 14} textAnchor={anchor(x(v))} fontSize={FONT} fill="var(--color-muted)">
          {xFormat(v)}
        </text>
      ))}
      <text x={(W + pad.l) / 2} y={height - 3} textAnchor="middle" fontSize={FONT} fill="var(--color-faint)">
        {xLabel}
      </text>
      {rows.map((r) => (
        <g key={r.id}>
          <polyline fill="none" stroke={r.color} strokeWidth={r.model ? 1.4 : 2} strokeDasharray={r.model ? '2 4' : DASH[r.order % DASH.length]} points={r.points.map((p) => `${x(p.x)},${y(p.y)}`).join(' ')} />
          {r.model
            ? null
            : r.points.map((p) => (
                <g key={p.x}>
                  {p.low !== undefined && p.high !== undefined ? <line x1={x(p.x)} x2={x(p.x)} y1={y(p.low)} y2={y(p.high)} stroke={r.color} strokeWidth="1.5" /> : null}
                  <circle cx={x(p.x)} cy={y(p.y)} r="4" fill={r.color} stroke="var(--color-panel)" strokeWidth="1.5" {...on({ x: x(p.x), y: y(p.y), lines: [r.label, `${xFormat(p.x)}: ${format(p.y)}`, ...(p.low !== undefined && p.high !== undefined ? [`intervalo ${format(p.low)} a ${format(p.high)}`] : [])] })} />
                </g>
              ))}
        </g>
      ))}
      <TipBox tip={tip} width={W} height={height} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */

export interface Forest extends Series {
  value: number;
  low: number;
  high: number;
  text: string;
}
/** Speedup e intervalo de cada variante, com a linha de "nenhuma diferença" em 1. */
export function ForestPlot({ rows, format }: { rows: Forest[]; format: (v: number) => string }) {
  const { tip, on } = useTip();
  const rowHeight = 34;
  const pad = { l: 236, r: 16, t: 4, b: 34 };
  const height = pad.t + rows.length * rowHeight + pad.b;
  const max = niceMax(Math.max(1.2, ...rows.map((r) => r.high)) * 1.02);
  const x = (v: number) => pad.l + (v / max) * (W - pad.l - pad.r);
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="block h-auto w-full max-w-[56rem]" role="img" aria-label={`Speedup em relação à linha de base: ${rows.map((r) => `${r.label} ${format(r.value)}, intervalo ${format(r.low)} a ${format(r.high)}, ${r.text}`).join('; ')}`}>
      {ticks(0, max).map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={pad.t} y2={height - pad.b} stroke="var(--color-line)" />
          <text x={x(t)} y={height - pad.b + 14} textAnchor={anchor(x(t))} fontSize={FONT} fill="var(--color-muted)">
            {t.toLocaleString('pt-BR')}
          </text>
        </g>
      ))}
      <line x1={x(1)} x2={x(1)} y1={pad.t} y2={height - pad.b} stroke="var(--color-fg)" strokeDasharray="3 3" />
      <text x={(pad.l + W - pad.r) / 2} y={height - 4} textAnchor="middle" fontSize={FONT} fill="var(--color-faint)">
        speedup (tempo da linha de base ÷ tempo da variante) · 1 = nenhuma diferença
      </text>
      {rows.map((r, i) => {
        const mid = pad.t + i * rowHeight + rowHeight / 2;
        return (
          <g key={r.id} {...on({ x: x(r.value), y: mid, lines: [r.label, `${format(r.value)} (${r.text})`, `intervalo de 95%: ${format(r.low)} a ${format(r.high)}`] })}>
            <rect x={0} y={mid - rowHeight / 2} width={W} height={rowHeight} fill="transparent" />
            <text x={0} y={mid - 3} fontSize="11" fill="var(--color-fg)">
              {r.label}
              <tspan x={0} dy={13} fontSize={FONT} fill="var(--color-muted)">{`${format(r.value)} · ${r.text}`}</tspan>
            </text>
            <line x1={x(r.low)} x2={x(r.high)} y1={mid} y2={mid} stroke={r.color} strokeWidth="2" />
            {[r.low, r.high].map((v, k) => (
              <line key={k} x1={x(v)} x2={x(v)} y1={mid - 4} y2={mid + 4} stroke={r.color} strokeWidth="2" />
            ))}
            <circle cx={x(r.value)} cy={mid} r="4.5" fill={r.color} stroke="var(--color-panel)" strokeWidth="1.5" />
          </g>
        );
      })}
      <TipBox tip={tip} width={W} height={height} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */

export interface Segment {
  label: string;
  value: number;
  color: string;
}
/** Uma barra dividida: para onde foi o tempo. */
export function StackedBar({ segments, format, label }: { segments: Segment[]; format: (v: number) => string; label: string }) {
  const total = segments.reduce((n, s) => n + s.value, 0);
  return (
    <div>
      <div className="flex h-5 gap-[2px] overflow-hidden rounded-xs bg-canvas" role="img" aria-label={`${label}: ${segments.map((s) => `${s.label} ${format(s.value)}`).join(', ')}`}>
        {segments.map((s) => (total > 0 && s.value / total > 0.002 ? <div key={s.label} title={`${s.label}: ${format(s.value)}`} style={{ width: `${(s.value / total) * 100}%`, background: s.color }} /> : null))}
      </div>
      <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-2xs text-muted">
        {segments.map((s) => (
          <li key={s.label} className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-2 w-2 rounded-xs" style={{ background: s.color }} />
            {s.label} <span className="font-mono text-fg">{format(s.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
