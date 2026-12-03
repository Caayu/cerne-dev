import { useMemo } from 'react';
import { LabPanel, Legend, labColor } from '@/labs/shared/parts';
import { Segmented, Toggle } from '@/ui/primitives';
import { Controls, Slider } from '../../shared/controls';
import { PixelCanvas } from '../../shared/PixelCanvas';
import type { ViewProps } from '../../types';
import { probe, type State } from './experiment';
import { extentOf, lightDirection, render, SIZE, type Model } from './model';

const f = (x: number) => (Math.round(x * 100) / 100 || 0).toLocaleString('pt-BR');

export default function View({ state, set }: ViewProps<State>) {
  const image = useMemo(() => render(state), [state]);
  const extent = extentOf(state);
  const pixels = useMemo(() => {
    const out = new Uint8ClampedArray(SIZE * SIZE * 4);
    image.values.forEach((v, k) => {
      const c = Math.min(1, Math.max(0, v));
      out.set(v < 0 ? [13, 15, 19, 255] : [c * 236, c * 214, c * 178, 255], k * 4);
    });
    return out;
  }, [image]);
  const p = probe(state);
  const l = lightDirection(state.azimuth, state.elevation);
  // Corte visto de cima (plano XZ): observador embaixo.
  const arrow = (v: readonly number[], color: string, label: string, size = 74) => {
    const x = 100 + v[0] * size;
    const y = 76 + v[2] * size;
    return (
      <g key={label}>
        <line x1="100" y1="76" x2={x} y2={y} stroke={color} strokeWidth="2" />
        <text x={x + (v[0] >= 0 ? 4 : -4)} y={y + 4} fontSize="11" textAnchor={v[0] >= 0 ? 'start' : 'end'} fill={color}>{label}</text>
      </g>
    );
  };
  const place = (i: number, j: number) => set({ px: Math.round((((i + 0.5) / SIZE) * 2 - 1) * extent * 100) / 100, py: Math.round((1 - ((j + 0.5) / SIZE) * 2) * extent * 100) / 100 });
  return (
    <div className="space-y-3">
      <Controls>
        <Segmented<Model>
          label="Modelo"
          value={state.model}
          options={[
            { value: 'lambert', label: 'Só difusa' },
            { value: 'phong', label: 'Phong' },
            { value: 'blinn', label: 'Blinn-Phong' },
          ]}
          onChange={(model) => set({ model })}
        />
        <Slider label="Azimute da luz" value={state.azimuth} min={-180} max={180} step={5} unit="°" onChange={(azimuth) => set({ azimuth })} />
        <Slider label="Elevação" value={state.elevation} min={-90} max={90} step={5} unit="°" onChange={(elevation) => set({ elevation })} />
        <Slider label="Intensidade" value={state.intensity} min={0} max={3} step={0.1} onChange={(intensity) => set({ intensity })} />
        <Slider label="kd" value={state.diffuse} min={0} max={1} step={0.05} onChange={(diffuse) => set({ diffuse })} />
        {state.model !== 'lambert' ? (
          <>
            <Slider label="ks" value={state.specular} min={0} max={1} step={0.05} onChange={(specular) => set({ specular })} />
            <Slider label="Expoente" value={Math.log2(state.shininess)} min={0} max={8} format={(v) => String(2 ** v)} onChange={(v) => set({ shininess: 2 ** v })} />
          </>
        ) : null}
        <Slider label="Ambiente" value={state.ambient} min={0} max={0.5} step={0.05} onChange={(ambient) => set({ ambient })} />
        <Slider label="Escala em X" value={state.stretch} min={0.5} max={3} step={0.5} onChange={(stretch) => set({ stretch })} />
        {state.model === 'blinn' ? (
          <Toggle checked={state.normalized} onChange={(normalized) => set({ normalized })}>
            Normalizar o brilho
          </Toggle>
        ) : null}
        <Toggle checked={state.normalMatrix} onChange={(normalMatrix) => set({ normalMatrix })}>
          Normal pela inversa transposta
        </Toggle>
      </Controls>
      <div className="grid gap-3 lg:grid-cols-2">
        <LabPanel title="Objeto" aside={<span className="text-2xs text-muted">clique para inspecionar</span>}>
          <div className="relative mx-auto max-w-md">
            <PixelCanvas pixels={pixels} width={SIZE} height={SIZE} label={`Objeto iluminado; ponto inspecionado em ${f(state.px)}, ${f(state.py)}`} onPick={place} />
            <span aria-hidden className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-info" style={{ left: `${((state.px / extent + 1) / 2) * 100}%`, top: `${((1 - state.py / extent) / 2) * 100}%` }} />
          </div>
          <div className="mt-2 flex gap-4">
            <Slider label="Ponto x" value={state.px} min={-3} max={3} step={0.1} onChange={(v) => set({ px: Math.round(v * 100) / 100 })} />
            <Slider label="Ponto y" value={state.py} min={-1} max={1} step={0.1} onChange={(v) => set({ py: Math.round(v * 100) / 100 })} />
          </div>
        </LabPanel>
        <div className="space-y-3">
          <LabPanel title="Vetores no ponto, vistos de cima">
            <svg viewBox="0 0 200 164" className="mx-auto block h-auto w-full max-w-sm" role="img" aria-label={p ? `n·l = ${f(p.shading.ndotl)}; normal (${p.normal.map(f).join(', ')}); luz (${l.map(f).join(', ')})` : 'ponto fora do objeto'}>
              <circle cx="100" cy="76" r="74" fill="none" stroke="var(--color-line)" />
              {p ? arrow(p.normal, labColor.stack, 'n') : null}
              {arrow(l, labColor.focus, 'l', 56)}
              {arrow([0, 0, 1], labColor.muted, 'v', 38)}
              {p ? arrow(p.tangent, labColor.static, 't') : null}
            </svg>
            <Legend
              items={[
                { color: labColor.stack, label: 'n: normal usada' },
                { color: labColor.focus, label: 'l: de onde vem a luz' },
                { color: labColor.muted, label: 'v: observador' },
                { color: labColor.static, label: 't: tangente da superfície' },
              ]}
            />
            <p className="mt-1 text-2xs text-faint">Projeção no plano XZ. Só a direção importa: os tamanhos diferem para que vetores coincidentes sejam legíveis, e um vetor com componente em Y aparece mais curto.</p>
          </LabPanel>
          <LabPanel title="Conta no ponto">
            {p ? (
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 font-mono text-[0.78rem]">
                <dt className="text-muted">n</dt>
                <dd className="text-fg">({p.normal.map(f).join(' · ')})</dd>
                <dt className="text-muted">l</dt>
                <dd className="text-fg">({l.map(f).join(' · ')})</dd>
                <dt className="text-muted">n · l</dt>
                <dd className="text-fg">{f(p.shading.ndotl)}{p.shading.ndotl < 0 ? ' → 0, a luz vem de trás' : ''}</dd>
                <dt className="text-muted">ambiente + difusa + especular</dt>
                <dd className="text-fg">
                  {f(state.ambient)} + {f(p.shading.diffuse)} + {f(p.shading.specular)} = {f(p.shading.total)}
                </dd>
              </dl>
            ) : (
              <p className="text-[0.84rem] text-muted">O ponto está fora do objeto.</p>
            )}
          </LabPanel>
        </div>
      </div>
    </div>
  );
}
