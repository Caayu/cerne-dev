import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { LabPanel, Legend, labColor } from '@/labs/shared/parts';
import { Button, Segmented, Toggle } from '@/ui/primitives';
import { Controls, Pick, Slider } from '../../shared/controls';
import type { ViewProps } from '../../types';
import { inspected, load, type State } from './experiment';
import { cover, HEIGHT, PRESETS, SUB, triangles, WIDTH, type Vertex } from './model';

const NAMES = ['A', 'B', 'C', 'D'];
const CELL = 20;

export default function View({ state, set }: ViewProps<State>) {
  const c = cover(state, state);
  const probe = inspected(state);
  const dragging = useRef<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const used = state.second ? 4 : 3;
  const move = (i: number, patch: Partial<Vertex>) => {
    const vertices = state.vertices.map((v, k) => (k === i ? { ...v, ...patch } : v)) as State['vertices'];
    set({ vertices });
  };
  const limit = (v: number, max: number) => Math.round(Math.max(-2, Math.min(max + 2, v)) * SUB) / SUB;
  const drag = (e: PointerEvent) => {
    if (dragging.current === null || !svg.current) return;
    const r = svg.current.getBoundingClientRect();
    move(dragging.current, { x: limit(((e.clientX - r.left) / r.width) * WIDTH, WIDTH), y: limit(((e.clientY - r.top) / r.height) * HEIGHT, HEIGHT) });
  };
  const key = (i: number) => (e: KeyboardEvent) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const by = e.shiftKey ? 1 / SUB : 0.5;
    move(i, { x: limit(state.vertices[i].x + d[0] * by, WIDTH), y: limit(state.vertices[i].y + d[1] * by, HEIGHT) });
  };
  // Valor do atributo por pixel (o último triângulo desenhado fica por cima).
  const value = new Float32Array(WIDTH * HEIGHT).fill(-1);
  for (const r of c.rasters) for (const f of r.fragments) value[f.y * WIDTH + f.x] = state.interp === 'affine' ? f.affine : f.perspective;
  return (
    <div className="space-y-3">
      <Controls>
        <Pick label="Carregar" value={state.preset} options={PRESETS.map((p) => ({ value: p.id, label: p.title }))} onChange={(id) => set(load(id))} />
        <Segmented
          label="Regra das arestas"
          value={state.rule}
          options={[
            { value: 'top-left', label: 'Top-left' },
            { value: 'inclusive', label: 'Bordas dos dois' },
          ]}
          onChange={(rule) => set({ rule })}
        />
        <Segmented
          label="Interpolação mostrada"
          value={state.interp}
          options={[
            { value: 'perspective', label: 'Com perspectiva' },
            { value: 'affine', label: 'Afim' },
          ]}
          onChange={(interp) => set({ interp })}
        />
        <Toggle checked={state.cull === 'back'} onChange={(on) => set({ cull: on ? 'back' : 'none' })}>
          Backface culling
        </Toggle>
        <Toggle checked={state.second} onChange={(second) => set({ second })}>
          Segundo triângulo (A, C, D)
        </Toggle>
        <Button size="sm" onClick={() => set({ vertices: [state.vertices[0], state.vertices[2], state.vertices[1], state.vertices[3]] })}>
          Inverter o sentido de A, B, C
        </Button>
      </Controls>
      <LabPanel title="Pixels" aside={<span className="font-mono text-2xs text-muted">pixel ({state.px}, {state.py})</span>}>
        <svg ref={svg} viewBox={`0 0 ${WIDTH * CELL} ${HEIGHT * CELL}`} className="block h-auto w-full touch-none select-none" role="group" aria-label={`Grade de ${WIDTH} por ${HEIGHT} pixels; ${c.covered} cobertos`} onPointerMove={drag} onPointerUp={() => (dragging.current = null)} onPointerLeave={() => (dragging.current = null)}>
          {Array.from(c.count, (n, i) => {
            const x = i % WIDTH;
            const y = Math.floor(i / WIDTH);
            const v = Math.max(0, Math.min(1, value[i]));
            return <rect key={i} x={x * CELL} y={y * CELL} width={CELL - 1} height={CELL - 1} fill={n > 1 ? labColor.danger : n ? `color-mix(in oklab, var(--color-accent) ${15 + v * 75}%, var(--color-info-soft))` : 'var(--color-raised)'} onClick={() => set({ px: x, py: y })} />;
          })}
          {Array.from(c.count, (_, i) => (
            <circle key={i} cx={(i % WIDTH) * CELL + CELL / 2} cy={Math.floor(i / WIDTH) * CELL + CELL / 2} r="1.1" fill="var(--color-faint)" pointerEvents="none" />
          ))}
          <rect x={state.px * CELL} y={state.py * CELL} width={CELL - 1} height={CELL - 1} fill="none" stroke="var(--color-fg)" strokeWidth="2" pointerEvents="none" />
          {triangles(state).map((t, i) => (
            <polygon key={i} points={t.map((v) => `${v.x * CELL},${v.y * CELL}`).join(' ')} fill="none" stroke={c.rasters[i].culled ? 'var(--color-faint)' : labColor.stack} strokeWidth="1.6" strokeDasharray={c.rasters[i].culled ? '4 4' : undefined} pointerEvents="none" />
          ))}
          {state.vertices.slice(0, used).map((v, i) => (
            <g
              key={i}
              role="button"
              tabIndex={0}
              aria-label={`Vértice ${NAMES[i]} em ${v.x}, ${v.y}. Use as setas para mover.`}
              className="cursor-move outline-none focus-visible:[&>circle]:stroke-fg"
              onPointerDown={(e) => {
                dragging.current = i;
                e.currentTarget.focus();
              }}
              onKeyDown={key(i)}
            >
              <circle cx={v.x * CELL} cy={v.y * CELL} r="9" fill="var(--color-panel)" stroke={labColor.focus} strokeWidth="2" />
              <text x={v.x * CELL} y={v.y * CELL + 4} textAnchor="middle" fontSize="11" fill="var(--color-fg)">{NAMES[i]}</text>
            </g>
          ))}
        </svg>
        <div className="mt-2">
          <Legend
            items={[
              { color: labColor.focus, label: 'coberto (mais claro: atributo maior)' },
              { color: labColor.danger, label: 'coberto duas vezes' },
              { color: labColor.stack, label: 'aresta do triângulo' },
            ]}
          />
        </div>
      </LabPanel>
      <div className="grid gap-3 sm:grid-cols-2">
        <LabPanel title="Vértices">
          <div className="space-y-1">
            {state.vertices.slice(0, used).map((v, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="w-36 shrink-0 font-mono text-2xs text-muted">
                  {NAMES[i]} ({v.x}, {v.y}) · attr {v.attr}
                </span>
                <Slider label={`w de ${NAMES[i]}`} value={v.w} min={1} max={10} step={0.5} onChange={(w) => move(i, { w })} />
              </div>
            ))}
          </div>
        </LabPanel>
        <LabPanel title={`Pixel (${state.px}, ${state.py})`}>
          {probe.bary ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[0.82rem]">
              {probe.bary.map((b, i) => (
                <div key={i} className="contents">
                  <dt className="text-muted">Peso de {triangles(state)[probe.triangle].map((v) => NAMES[state.vertices.indexOf(v)])[i]}</dt>
                  <dd className={`font-mono tabular ${b < 0 ? 'text-danger' : 'text-fg'}`}>{b.toLocaleString('pt-BR', { maximumFractionDigits: 3 })}</dd>
                </div>
              ))}
              <dt className="text-muted">Afim</dt>
              <dd className="font-mono text-fg">{probe.value!.affine.toLocaleString('pt-BR', { maximumFractionDigits: 3 })}</dd>
              <dt className="text-muted">Com perspectiva</dt>
              <dd className="font-mono text-fg">{probe.value!.perspective.toLocaleString('pt-BR', { maximumFractionDigits: 3 })}</dd>
            </dl>
          ) : (
            <p className="text-[0.84rem] text-muted">Triângulo degenerado: área zero.</p>
          )}
          <p className="mt-1.5 text-2xs text-faint">Peso negativo: o centro está fora, do lado oposto àquele vértice.</p>
        </LabPanel>
      </div>
      <p className="sr-only" aria-live="polite">{c.covered} pixels cobertos, {c.twice} duas vezes</p>
    </div>
  );
}
