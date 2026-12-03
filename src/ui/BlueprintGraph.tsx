import { useId } from 'react';

/**
 * Desenho esquemático de um grafo de Blueprint (SVG).
 *
 * É uma REPRESENTAÇÃO para estudo, não o editor da Unreal: segue as convenções
 * de leitura do editor (execução em branco, da esquerda para a direita; cor do
 * pino indica o tipo; nós "pure" não têm pinos de execução), mas não reproduz
 * sua interface.
 */

export type PinType = 'exec' | 'bool' | 'int' | 'float' | 'string' | 'name' | 'object' | 'struct' | 'vector' | 'delegate';

export interface BpPin {
  id: string;
  label?: string;
  type: PinType;
  /** Valor literal mostrado ao lado de um pino de entrada não conectado. */
  value?: string;
}

export type BpNodeKind = 'event' | 'function' | 'pure' | 'flow' | 'variable';

export interface BpNode {
  id: string;
  title: string;
  /** Linha secundária: classe alvo, ou origem ("definido em C++"). */
  subtitle?: string;
  kind: BpNodeKind;
  x: number;
  y: number;
  width?: number;
  inputs?: BpPin[];
  outputs?: BpPin[];
}

export interface BpWire {
  from: [nodeId: string, pinId: string];
  to: [nodeId: string, pinId: string];
}

const PIN_COLOR: Record<PinType, string> = {
  exec: '#e9e7e2',
  bool: '#c0504a',
  int: '#4fc6b0',
  float: '#8fd16a',
  string: '#d868c8',
  name: '#b79ae8',
  object: '#4aa3e8',
  struct: '#5f7fd6',
  vector: '#e6c14a',
  delegate: '#e8776c',
};

const HEADER: Record<BpNodeKind, string> = {
  event: '#7d2f2b',
  function: '#28527d',
  pure: '#3d6b35',
  flow: '#4a4f58',
  variable: '#23272e',
};

const HEAD_H = 26;
const SUB_H = 14;
const ROW_H = 22;
const PAD = 8;

function headerHeight(node: BpNode) {
  if (node.kind === 'variable') return 0;
  return HEAD_H + (node.subtitle ? SUB_H : 0);
}

function nodeSize(node: BpNode) {
  const rows = Math.max(node.inputs?.length ?? 0, node.outputs?.length ?? 0, 1);
  return { w: node.width ?? 190, h: headerHeight(node) + rows * ROW_H + PAD };
}

function pinPos(node: BpNode, side: 'in' | 'out', index: number) {
  const { w } = nodeSize(node);
  return {
    x: side === 'in' ? node.x : node.x + w,
    y: node.y + headerHeight(node) + PAD / 2 + index * ROW_H + ROW_H / 2,
  };
}

function PinGlyph({ x, y, type, connected }: { x: number; y: number; type: PinType; connected: boolean }) {
  const color = PIN_COLOR[type];
  if (type === 'exec') {
    const p = `${x - 5},${y - 5} ${x + 1},${y - 5} ${x + 6},${y} ${x + 1},${y + 5} ${x - 5},${y + 5}`;
    return <polygon points={p} fill={connected ? color : 'none'} stroke={color} strokeWidth={1.4} strokeLinejoin="round" />;
  }
  return <circle cx={x} cy={y} r={4.5} fill={connected ? color : 'var(--color-panel)'} stroke={color} strokeWidth={1.6} />;
}

export interface BlueprintGraphProps {
  nodes: BpNode[];
  wires: BpWire[];
  width: number;
  height: number;
  /** Descrição textual do que o grafo faz — obrigatória para acessibilidade. */
  label: string;
  /** Ids de nós a destacar. */
  highlight?: string[];
  className?: string;
}

export function BlueprintGraph({ nodes, wires, width, height, label, highlight = [], className = '' }: BlueprintGraphProps) {
  const gridId = useId();
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const connected = new Set<string>();
  wires.forEach((w) => {
    connected.add(`${w.from[0]}.out.${w.from[1]}`);
    connected.add(`${w.to[0]}.in.${w.to[1]}`);
  });

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      className={`block h-auto w-full rounded-sm border border-line bg-canvas ${className}`}
      style={{ maxWidth: width }}
    >
      <defs>
        <pattern id={gridId} width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M16 0H0V16" fill="none" stroke="var(--color-line)" strokeWidth="0.5" opacity="0.55" />
        </pattern>
      </defs>
      <rect width={width} height={height} fill={`url(#${gridId})`} />

      {wires.map((wire, i) => {
        const a = byId.get(wire.from[0]);
        const b = byId.get(wire.to[0]);
        if (!a || !b) return null;
        const ai = a.outputs?.findIndex((p) => p.id === wire.from[1]) ?? -1;
        const bi = b.inputs?.findIndex((p) => p.id === wire.to[1]) ?? -1;
        if (ai < 0 || bi < 0) return null;
        const p1 = pinPos(a, 'out', ai);
        const p2 = pinPos(b, 'in', bi);
        const type = a.outputs![ai].type;
        const dx = Math.max(36, Math.abs(p2.x - p1.x) * 0.5);
        return (
          <path
            key={i}
            d={`M${p1.x + 6} ${p1.y} C${p1.x + dx} ${p1.y}, ${p2.x - dx} ${p2.y}, ${p2.x - 6} ${p2.y}`}
            fill="none"
            stroke={PIN_COLOR[type]}
            strokeWidth={type === 'exec' ? 2.4 : 1.6}
            opacity={type === 'exec' ? 0.95 : 0.85}
          />
        );
      })}

      {nodes.map((node) => {
        const { w, h } = nodeSize(node);
        const hh = headerHeight(node);
        const hot = highlight.includes(node.id);
        return (
          <g key={node.id}>
            <rect
              x={node.x}
              y={node.y}
              width={w}
              height={h}
              rx={6}
              fill="var(--color-raised)"
              stroke={hot ? 'var(--color-accent)' : 'var(--color-line-strong)'}
              strokeWidth={hot ? 1.8 : 1}
            />
            {hh > 0 ? (
              <>
                <path
                  d={`M${node.x + 0.5} ${node.y + hh} V${node.y + 6.5} a6 6 0 0 1 6 -6 H${node.x + w - 6.5} a6 6 0 0 1 6 6 V${node.y + hh} Z`}
                  fill={HEADER[node.kind]}
                />
                <text x={node.x + 10} y={node.y + 17} fill="#f3f1ec" fontSize="11.5" fontWeight={600} fontFamily="var(--font-sans)">
                  {node.title}
                </text>
                {node.subtitle ? (
                  <text x={node.x + 10} y={node.y + 31} fill="#f3f1ec" opacity={0.7} fontSize="9.5" fontFamily="var(--font-sans)">
                    {node.subtitle}
                  </text>
                ) : null}
              </>
            ) : null}
            {node.inputs?.map((pin, i) => {
              const p = pinPos(node, 'in', i);
              const isConnected = connected.has(`${node.id}.in.${pin.id}`);
              return (
                <g key={pin.id}>
                  <PinGlyph x={p.x + 12} y={p.y} type={pin.type} connected={isConnected} />
                  <text x={p.x + 24} y={p.y + 3.5} fill="var(--color-muted)" fontSize="10.5" fontFamily="var(--font-sans)">
                    {pin.label}
                    {pin.value !== undefined && !isConnected ? (
                      <tspan fill="var(--color-fg)" fontFamily="var(--font-mono)" fontSize="10">
                        {pin.label ? '  ' : ''}
                        {pin.value}
                      </tspan>
                    ) : null}
                  </text>
                </g>
              );
            })}
            {node.outputs?.map((pin, i) => {
              const p = pinPos(node, 'out', i);
              return (
                <g key={pin.id}>
                  <PinGlyph x={p.x - 12} y={p.y} type={pin.type} connected={connected.has(`${node.id}.out.${pin.id}`)} />
                  <text x={p.x - 24} y={p.y + 3.5} textAnchor="end" fill="var(--color-muted)" fontSize="10.5" fontFamily="var(--font-sans)">
                    {node.kind === 'variable' ? node.title : pin.label}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

export const blueprintPinColor = PIN_COLOR;
