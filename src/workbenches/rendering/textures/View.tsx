import { useMemo } from 'react';
import { LabPanel } from '@/labs/shared/parts';
import { Segmented } from '@/ui/primitives';
import { Controls, Pick, Slider } from '../../shared/controls';
import { PixelCanvas } from '../../shared/PixelCanvas';
import type { ViewProps } from '../../types';
import type { State } from './experiment';
import { HEIGHT, levelBytes, lodAt, mipChain, render, WIDTH, type Filter, type Format, type Mips } from './model';

const gray = (values: Float32Array): Uint8ClampedArray => {
  const out = new Uint8ClampedArray(values.length * 4);
  values.forEach((v, k) => out.set([v * 236 + 10, v * 222 + 12, v * 196 + 18, 255], k * 4));
  return out;
};

export default function View({ state, set }: ViewProps<State>) {
  const r = useMemo(() => render(state), [state]);
  const image = useMemo(() => gray(r.image), [r]);
  const ref = useMemo(() => gray(r.reference), [r]);
  const error = useMemo(() => {
    const out = new Uint8ClampedArray(r.image.length * 4);
    r.image.forEach((v, k) => {
      const e = Math.min(1, Math.abs(v - r.reference[k]) * 2);
      out.set([20 + e * 212, 22 + e * 90, 28 + e * 68, 255], k * 4);
    });
    return out;
  }, [r]);
  const levels = mipChain(state.size).length;
  return (
    <div className="space-y-3">
      <Controls>
        <Segmented<Filter>
          label="Filtro"
          value={state.filter}
          options={[
            { value: 'nearest', label: 'Nearest' },
            { value: 'bilinear', label: 'Bilinear' },
          ]}
          onChange={(filter) => set({ filter })}
        />
        <Segmented<Mips>
          label="Mipmaps"
          value={state.mips}
          options={[
            { value: 'none', label: 'Sem mips' },
            { value: 'nearest', label: 'Mip mais próximo' },
            { value: 'linear', label: 'Entre dois mips' },
          ]}
          onChange={(mips) => set({ mips })}
        />
        <Pick label="Textura" value={state.size} options={[16, 32, 64, 128, 256, 512, 1024].map((v) => ({ value: v, label: `${v} × ${v}` }))} onChange={(size) => set({ size })} />
        <Pick<Format>
          label="Formato (memória)"
          value={state.format}
          options={[
            { value: 'rgba8', label: 'RGBA8' },
            { value: 'bc1', label: 'BC1' },
            { value: 'bc7', label: 'BC7' },
          ]}
          onChange={(format) => set({ format })}
        />
        <Slider label="Altura da câmera" value={state.height} min={0.25} max={4} step={0.25} onChange={(height) => set({ height })} />
        <Slider label="Repetições por unidade" value={state.repeat} min={0.05} max={2} step={0.05} onChange={(v) => set({ repeat: Math.round(v * 100) / 100 })} />
        <Slider label="Viés de LOD" value={state.bias} min={-3} max={3} step={0.5} onChange={(bias) => set({ bias })} />
      </Controls>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <LabPanel title="Piso amostrado">
          <PixelCanvas pixels={image} width={WIDTH} height={HEIGHT} label={`Piso com filtro ${state.filter}, erro de ${r.rms.toFixed(2)}%`} />
          <div className="mt-2 flex gap-px" role="img" aria-label="LOD por linha da tela, do horizonte à câmera">
            {Array.from({ length: 27 }, (_, i) => {
              const lod = lodAt(state, WIDTH / 2, i * 2 + 1) + state.bias;
              const t = Math.max(0, Math.min(1, lod / Math.max(1, levels - 1)));
              return <span key={i} title={`linha ${i * 2}: LOD ${lod.toFixed(1)}`} className="h-3 flex-1" style={{ background: lod <= 0 ? 'var(--color-ok)' : `color-mix(in oklab, var(--color-violet) ${20 + t * 80}%, var(--color-canvas))` }} />;
            })}
          </div>
          <p className="mt-1 text-2xs text-muted">LOD no centro da tela, do horizonte (esquerda) à câmera (direita). Verde: LOD ≤ 0, ampliação.</p>
        </LabPanel>
        <div className="space-y-3">
          <LabPanel title="Referência (64 amostras por pixel)">
            <PixelCanvas pixels={ref} width={WIDTH} height={HEIGHT} label="Imagem de referência por superamostragem" />
          </LabPanel>
          <LabPanel title="Diferença contra a referência">
            <PixelCanvas pixels={error} width={WIDTH} height={HEIGHT} label="Erro por pixel" />
          </LabPanel>
        </div>
      </div>
      <LabPanel title="Níveis na memória">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2 font-mono text-2xs">
          {Array.from({ length: levels }, (_, l) => {
            const n = state.size >> l;
            const on = l === 0 || state.mips !== 'none';
            return (
              <span key={l} className="flex flex-col items-center gap-1" style={{ opacity: on ? 1 : 0.3 }}>
                <span className="rounded-[2px] border border-line-strong bg-violet-soft" style={{ width: Math.max(4, 72 / 2 ** l), height: Math.max(4, 72 / 2 ** l) }} />
                <span className="text-muted">{n}</span>
                <span className="text-faint">{levelBytes(n, state.format).toLocaleString('pt-BR')} B</span>
              </span>
            );
          })}
        </div>
      </LabPanel>
    </div>
  );
}
