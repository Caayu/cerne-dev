import { useEffect, useId, useState, type ReactNode } from 'react';
import type { Stepper } from '@/labs/shared/StepControls';

/** Stepper cujo índice pertence ao estado do experimento (e não ao componente). */
export function useStateStepper(length: number, rawIndex: number, setIndex: (i: number) => void, intervalMs = 700): Stepper {
  const [playing, setPlaying] = useState(false);
  const max = Math.max(0, length - 1);
  const index = Math.max(0, Math.min(rawIndex, max));
  const go = (i: number) => setIndex(Math.max(0, Math.min(max, i)));
  useEffect(() => {
    if (!playing) return;
    if (index >= max) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => setIndex(index + 1), intervalMs);
    return () => window.clearTimeout(id);
  }, [playing, index, max, intervalMs, setIndex]);
  return {
    index,
    length,
    playing,
    atStart: index === 0,
    atEnd: index >= max,
    go,
    next: () => go(index + 1),
    prev: () => go(index - 1),
    first: () => go(0),
    last: () => go(max),
    toggle: () => {
      if (!playing && index >= max) setIndex(0);
      setPlaying((p) => !p);
    },
  };
}

/** Faixa de controles do experimento. */
export function Controls({ children, label = 'Parâmetros' }: { children: ReactNode; label?: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-end gap-x-5 gap-y-3 rounded-sm border border-line bg-raised/50 px-3 py-2.5">
      {children}
    </div>
  );
}

export function Slider({ label, value, min, max, step = 1, unit = '', onChange, format }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void; format?: (v: number) => string }) {
  const id = useId();
  return (
    <div className="min-w-36 flex-1 basis-36">
      <label htmlFor={id} className="flex items-baseline justify-between gap-2 text-[0.8rem] text-muted">
        <span>{label}</span>
        <span className="font-mono text-[0.78rem] text-fg tabular">
          {format ? format(value) : value.toLocaleString('pt-BR')}
          {unit ? ` ${unit}` : ''}
        </span>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 block h-1 w-full cursor-pointer accent-(--color-accent)" />
    </div>
  );
}

export function Pick<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string; title?: string }[]; onChange: (v: T) => void }) {
  const id = useId();
  return (
    <div className="min-w-32">
      <label htmlFor={id} className="block text-[0.8rem] text-muted">
        {label}
      </label>
      <select
        id={id}
        value={String(value)}
        onChange={(e) => onChange(options.find((o) => String(o.value) === e.target.value)!.value)}
        className="mt-0.5 h-7 w-full rounded-sm border border-line-strong bg-canvas px-1.5 text-[0.82rem] text-fg"
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)} title={o.title}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Seed({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-[0.8rem] text-muted" title="A mesma seed reproduz exatamente o mesmo cenário">
        Seed
      </label>
      <input
        id={id}
        type="number"
        min={0}
        max={9999}
        value={value}
        onChange={(e) => onChange(Math.max(0, Math.min(9999, Math.trunc(Number(e.target.value) || 0))))}
        className="mt-0.5 h-7 w-20 rounded-sm border border-line-strong bg-canvas px-1.5 font-mono text-[0.82rem] text-fg"
      />
    </div>
  );
}

/** Marca de gráfico de linhas simples, com valores legíveis também fora do SVG. */
export interface Series {
  id: string;
  label: string;
  color: string;
  points: { x: number; y: number }[];
}

export function LineChart({ series, xLabel, yLabel, yMax, format, mark, height = 220 }: { series: Series[]; xLabel: string; yLabel: string; yMax: number; format: (y: number) => string; mark?: number; height?: number }) {
  const w = 640;
  const pad = { l: 46, r: 12, t: 12, b: 34 };
  const xs = series[0]?.points.map((p) => p.x) ?? [];
  // Posições pela ordem dos pontos: as varreduras crescem em potências, e a distância entre elas não é o assunto.
  const px = (i: number) => pad.l + (xs.length < 2 ? 0 : (i / (xs.length - 1)) * (w - pad.l - pad.r));
  const py = (y: number) => height - pad.b - (Math.min(y, yMax) / yMax) * (height - pad.t - pad.b);
  return (
    <figure>
      <svg viewBox={`0 0 ${w} ${height}`} role="img" aria-label={`${yLabel} por ${xLabel}: ${series.map((s) => `${s.label}: ${s.points.map((p) => `${p.x} → ${format(p.y)}`).join(', ')}`).join('; ')}`} className="block h-auto w-full">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={pad.l} x2={w - pad.r} y1={py(f * yMax)} y2={py(f * yMax)} stroke="var(--color-line)" />
            <text x={pad.l - 6} y={py(f * yMax) + 3.5} textAnchor="end" fontSize="10.5" fill="var(--color-muted)">
              {format(f * yMax)}
            </text>
          </g>
        ))}
        {xs.map((x, i) => (
          <text key={x} x={px(i)} y={height - pad.b + 14} textAnchor="middle" fontSize="10.5" fill={x === mark ? 'var(--color-fg)' : 'var(--color-muted)'}>
            {x}
          </text>
        ))}
        <text x={(w + pad.l) / 2} y={height - 4} textAnchor="middle" fontSize="10.5" fill="var(--color-faint)">
          {xLabel}
        </text>
        {mark !== undefined && xs.includes(mark) ? <line x1={px(xs.indexOf(mark))} x2={px(xs.indexOf(mark))} y1={pad.t} y2={height - pad.b} stroke="var(--color-accent)" strokeDasharray="3 3" /> : null}
        {series.map((s, k) => (
          <g key={s.id}>
            <polyline fill="none" stroke={s.color} strokeWidth="1.8" strokeDasharray={['', '6 3', '2 3', '8 3 2 3'][k % 4]} points={s.points.map((p, i) => `${px(i)},${py(p.y)}`).join(' ')} />
            {s.points.map((p, i) => (
              <circle key={p.x} cx={px(i)} cy={py(p.y)} r="3" fill={s.color}>
                <title>{`${s.label}: ${p.x} → ${format(p.y)}`}</title>
              </circle>
            ))}
          </g>
        ))}
      </svg>
      <figcaption className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-2xs text-muted">
        <span className="text-faint">{yLabel}</span>
        {series.map((s, k) => (
          <span key={s.id} className="inline-flex items-center gap-1.5">
            <svg width="18" height="6" aria-hidden>
              <line x1="0" x2="18" y1="3" y2="3" stroke={s.color} strokeWidth="2" strokeDasharray={['', '6 3', '2 3', '8 3 2 3'][k % 4]} />
            </svg>
            {s.label}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
