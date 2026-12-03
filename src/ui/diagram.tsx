import { createContext, useContext, useId, type ReactNode } from 'react';

/**
 * Peças para diagramas estáticos das aulas (SVG). Mantêm traço, tipografia e
 * cores consistentes entre todas as figuras. Coordenadas em unidades do viewBox.
 *
 * Tons seguem o mesmo significado dos laboratórios (ver src/labs/shared/parts.tsx).
 */

export type DiagramTone = 'neutral' | 'accent' | 'info' | 'violet' | 'teal' | 'ok' | 'danger' | 'ghost';

const STROKE: Record<DiagramTone, string> = {
  neutral: 'var(--color-line-strong)',
  accent: 'var(--color-accent)',
  info: 'var(--color-info)',
  violet: 'var(--color-violet)',
  teal: 'var(--color-teal)',
  ok: 'var(--color-ok)',
  danger: 'var(--color-danger)',
  ghost: 'var(--color-line)',
};

const FILL: Record<DiagramTone, string> = {
  neutral: 'var(--color-raised)',
  accent: 'var(--color-accent-soft)',
  info: 'var(--color-info-soft)',
  violet: 'var(--color-violet-soft)',
  teal: 'var(--color-teal-soft)',
  ok: 'var(--color-ok-soft)',
  danger: 'var(--color-danger-soft)',
  ghost: 'transparent',
};

export const toneStroke = STROKE;
export const toneFill = FILL;

export function Diagram({
  width,
  height,
  label,
  children,
  className = '',
}: {
  width: number;
  height: number;
  /** Descrição do diagrama para leitores de tela. */
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      className={`block h-auto w-full ${className}`}
      style={{ maxWidth: width }}
      fontFamily="var(--font-sans)"
    >
      <defs>
        {(Object.keys(STROKE) as DiagramTone[]).map((tone) => (
          <marker
            key={tone}
            id={`${id}-arrow-${tone}`}
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M1 1.5 L8.5 5 L1 8.5" fill="none" stroke={tone === 'neutral' ? 'var(--color-faint)' : STROKE[tone]} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </marker>
        ))}
      </defs>
      <DiagramContext.Provider value={id}>{children}</DiagramContext.Provider>
    </svg>
  );
}

const DiagramContext = createContext('');

export function Box({
  x,
  y,
  w,
  h,
  title,
  sub,
  tone = 'neutral',
  mono = false,
  dashed = false,
  align = 'center',
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  title?: string;
  sub?: string;
  tone?: DiagramTone;
  /** Título em fonte monoespaçada (nomes de arquivos, símbolos). */
  mono?: boolean;
  dashed?: boolean;
  align?: 'center' | 'start';
}) {
  const tx = align === 'center' ? x + w / 2 : x + 10;
  const anchor = align === 'center' ? 'middle' : 'start';
  const ty = sub ? y + h / 2 - 3 : y + h / 2 + 4;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={5} fill={FILL[tone]} stroke={STROKE[tone]} strokeWidth={1.2} strokeDasharray={dashed ? '4 3' : undefined} />
      {title ? (
        <text x={tx} y={ty} textAnchor={anchor} fill="var(--color-fg)" fontSize={mono ? 11.5 : 12.5} fontWeight={mono ? 500 : 600} fontFamily={mono ? 'var(--font-mono)' : undefined}>
          {title}
        </text>
      ) : null}
      {sub ? (
        <text x={tx} y={y + h / 2 + 13} textAnchor={anchor} fill="var(--color-muted)" fontSize={10.5}>
          {sub}
        </text>
      ) : null}
    </g>
  );
}

export function Arrow({
  from,
  to,
  tone = 'neutral',
  label,
  dashed = false,
  curve = 0,
  labelOffset = -6,
}: {
  from: [number, number];
  to: [number, number];
  tone?: DiagramTone;
  label?: string;
  dashed?: boolean;
  /** Curvatura perpendicular ao segmento, em unidades do viewBox. */
  curve?: number;
  labelOffset?: number;
}) {
  const id = useContext(DiagramContext);
  const [x1, y1] = from;
  const [x2, y2] = to;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const nx = -(y2 - y1) / len;
  const ny = (x2 - x1) / len;
  const cx = mx + nx * curve;
  const cy = my + ny * curve;
  const d = curve ? `M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}` : `M${x1} ${y1} L${x2} ${y2}`;
  return (
    <g>
      <path
        d={d}
        fill="none"
        stroke={tone === 'neutral' ? 'var(--color-faint)' : STROKE[tone]}
        strokeWidth={1.3}
        strokeDasharray={dashed ? '4 3' : undefined}
        markerEnd={`url(#${id}-arrow-${tone})`}
      />
      {label ? (
        <text x={curve ? (mx + cx) / 2 : mx} y={(curve ? (my + cy) / 2 : my) + labelOffset} textAnchor="middle" fill="var(--color-muted)" fontSize={10.5}>
          {label}
        </text>
      ) : null}
    </g>
  );
}

export function Label({
  x,
  y,
  children,
  tone = 'muted',
  size = 11,
  anchor = 'start',
  mono = false,
  weight,
}: {
  x: number;
  y: number;
  children: ReactNode;
  tone?: 'fg' | 'muted' | 'faint' | 'accent' | 'danger' | 'ok' | 'info' | 'violet' | 'teal';
  size?: number;
  anchor?: 'start' | 'middle' | 'end';
  mono?: boolean;
  weight?: number;
}) {
  return (
    <text x={x} y={y} textAnchor={anchor} fill={`var(--color-${tone})`} fontSize={size} fontWeight={weight} fontFamily={mono ? 'var(--font-mono)' : undefined}>
      {children}
    </text>
  );
}

/** Rótulo de seção em caixa alta dentro de um diagrama. */
export function Caps({ x, y, children, anchor = 'start' }: { x: number; y: number; children: ReactNode; anchor?: 'start' | 'middle' | 'end' }) {
  return (
    <text x={x} y={y} textAnchor={anchor} fill="var(--color-faint)" fontSize={9.5} fontFamily="var(--font-mono)" letterSpacing="0.08em" style={{ textTransform: 'uppercase' }}>
      {children}
    </text>
  );
}
