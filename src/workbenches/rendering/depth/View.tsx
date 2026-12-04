import { useMemo } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { LabPanel, Legend } from '@/labs/shared/parts';
import { Segmented, Toggle } from '@/ui/primitives';
import { Controls, Pick, Slider } from '../../shared/controls';
import { PixelCanvas } from '../../shared/PixelCanvas';
import type { ViewProps } from '../../types';
import { load, type State } from './experiment';
import { HEIGHT, PRESETS, render, WIDTH, type Bits, type Func } from './model';

const RGB: [number, number, number][] = [[92, 104, 124], [196, 148, 74], [104, 160, 226]];
const NEARS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5];
const FARS = [50, 100, 500, 1000, 5000, 10000];

function paint(of: (k: number) => [number, number, number]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let k = 0; k < WIDTH * HEIGHT; k++) out.set([...of(k), 255], k * 4);
  return out;
}

export default function View({ state, set }: ViewProps<State>) {
  const r = useMemo(() => render(state), [state]);
  const image = useMemo(() => paint((k) => (r.visible[k] < 0 ? [14, 16, 20] : RGB[r.visible[k]])), [r]);
  const low = Math.min(...r.depth);
  const high = Math.max(...r.depth);
  // O contraste é esticado entre o menor e o maior valor gravados: perto de 1, as diferenças não apareceriam.
  const depth = useMemo(() => paint((k) => Array<number>(3).fill(Math.round(30 + ((r.depth[k] - low) / (high - low || 1)) * 200)) as [number, number, number]), [r, low, high]);
  const wrong = useMemo(() => paint((k) => (r.visible[k] === r.nearest[k] ? [26, 30, 37] : [232, 112, 96])), [r]);
  const swap = (i: number, by: number) => {
    const order = [...state.order];
    [order[i], order[i + by]] = [order[i + by], order[i]];
    set({ order });
  };
  return (
    <div className="space-y-3">
      <Controls>
        <Pick label="Cena" value={state.preset} options={PRESETS.map((p) => ({ value: p.id, label: p.title }))} onChange={(id) => set(load(id))} />
        <Slider label="Near" value={Math.max(0, NEARS.indexOf(state.near))} min={0} max={NEARS.length - 1} format={(i) => NEARS[i].toLocaleString('pt-BR')} onChange={(i) => set({ near: NEARS[i] })} />
        <Slider label="Far" value={Math.max(0, FARS.indexOf(state.far))} min={0} max={FARS.length - 1} format={(i) => FARS[i].toLocaleString('pt-BR')} onChange={(i) => set({ far: FARS[i] })} />
        <Pick<Bits> label="Formato" value={state.bits} options={[8, 16, 24, 32].map((b) => ({ value: b as Bits, label: b === 32 ? 'float de 32 bits' : `${b} bits inteiros` }))} onChange={(bits) => set({ bits })} />
        <Segmented<Func>
          label="Comparação"
          value={state.func}
          options={[
            { value: 'less', label: 'less' },
            { value: 'lessEqual', label: 'less-equal' },
            { value: 'greater', label: 'greater' },
            { value: 'always', label: 'always' },
          ]}
          onChange={(func) => set({ func })}
        />
        <Toggle checked={state.write} onChange={(write) => set({ write })}>
          Escrever profundidade
        </Toggle>
      </Controls>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <LabPanel title="Imagem">
          <PixelCanvas pixels={image} width={WIDTH} height={HEIGHT} label={`Imagem final: ${state.bodies.map((b, i) => `${b.name} em ${r.visible.filter((v) => v === i).length} pixels`).join(', ')}`} />
          <div className="mt-2">
            <Legend items={state.bodies.map((b, i) => ({ color: `rgb(${RGB[i].join(' ')})`, label: b.name }))} />
          </div>
        </LabPanel>
        <div className="space-y-3">
          <LabPanel title="Depth buffer (claro = longe)">
            <PixelCanvas pixels={depth} width={WIDTH} height={HEIGHT} label={`Profundidade gravada em cada pixel, de ${low.toFixed(6)} a ${high.toFixed(6)}`} />
            <p className="mt-1 font-mono text-2xs text-muted">
              gravado: {low.toLocaleString('pt-BR', { maximumFractionDigits: 6 })} a {high.toLocaleString('pt-BR', { maximumFractionDigits: 6 })} (contraste esticado)
            </p>
          </LabPanel>
          <LabPanel title="Pixels errados">
            <PixelCanvas pixels={wrong} width={WIDTH} height={HEIGHT} label={`${r.wrong} pixels em que o visível não é o mais próximo`} />
          </LabPanel>
        </div>
      </div>
      <LabPanel title="Ordem de desenho">
        <ol className="space-y-1.5">
          {state.order.map((b, i) => (
            <li key={b} className="flex items-center gap-3">
              <span className="w-5 font-mono text-2xs text-faint">{i + 1}</span>
              <span className="h-3 w-3 rounded-[2px]" style={{ background: `rgb(${RGB[b].join(' ')})` }} aria-hidden />
              <span className="w-24 text-[0.84rem] text-fg">{state.bodies[b].name}</span>
              <Slider label={`Distância: ${state.bodies[b].name}`} value={state.bodies[b].distance} min={1} max={60} step={0.1} onChange={(distance) => set({ bodies: state.bodies.map((x, k) => (k === b ? { ...x, distance } : x)) })} />
              <span className="flex">
                <button type="button" aria-label={`Desenhar ${state.bodies[b].name} antes`} disabled={i === 0} onClick={() => swap(i, -1)} className="rounded-xs p-1 text-muted hover:bg-hover hover:text-fg disabled:text-faint/40">
                  <ArrowUp size={13} />
                </button>
                <button type="button" aria-label={`Desenhar ${state.bodies[b].name} depois`} disabled={i === state.order.length - 1} onClick={() => swap(i, 1)} className="rounded-xs p-1 text-muted hover:bg-hover hover:text-fg disabled:text-faint/40">
                  <ArrowDown size={13} />
                </button>
              </span>
            </li>
          ))}
        </ol>
      </LabPanel>
    </div>
  );
}
