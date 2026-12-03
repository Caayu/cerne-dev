import { LabPanel, Legend, labColor } from '@/labs/shared/parts';
import { Segmented, Toggle } from '@/ui/primitives';
import { Controls, Pick, Slider } from '../../shared/controls';
import type { ViewProps } from '../../types';
import type { State } from './experiment';
import { evaluate, megapixels, passCost, type Pass } from './model';

const HUES = ['var(--color-info)', 'var(--color-violet)', 'var(--color-teal)', 'var(--color-accent)', 'var(--color-ok)'];
const ms = (x: number) => x.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

export default function View({ state, set }: ViewProps<State>) {
  const r = evaluate(state);
  const mp = megapixels(state);
  const scale = Math.max(r.budget * 1.15, r.shown, ...r.stages.map((s) => s.time), state.pipelined ? 0 : r.interval);
  const width = (t: number) => `${(t / scale) * 100}%`;
  const edit = (i: number, patch: Partial<Pass>) => set({ passes: state.passes.map((p, k) => (k === i ? { ...p, ...patch } : p)) });
  let offset = 0;
  return (
    <div className="space-y-3">
      <p className="rounded-xs border border-accent/40 bg-accent-soft px-3 py-1.5 text-[0.82rem] text-fg">Custos hipotéticos. Nada nesta tela foi medido.</p>
      <Controls>
        <Segmented
          label="Alvo"
          value={String(state.target)}
          options={['30', '40', '60', '120'].map((v) => ({ value: v, label: `${v} FPS` }))}
          onChange={(v) => set({ target: Number(v) as State['target'] })}
        />
        <Pick label="Resolução" value={state.resolution} options={(['1080p', '1440p', '2160p'] as const).map((v) => ({ value: v, label: v }))} onChange={(resolution) => set({ resolution })} />
        <Slider label="Escala de resolução" value={Math.round(state.scale * 100)} min={50} max={100} step={5} unit="%" onChange={(v) => set({ scale: v / 100 })} />
        <Pick label="Monitor" value={state.refresh} options={[60, 120, 144].map((v) => ({ value: v, label: `${v} Hz` }))} onChange={(refresh) => set({ refresh })} />
        <Toggle checked={state.vsync} onChange={(vsync) => set({ vsync })}>
          Vsync
        </Toggle>
        <Toggle checked={state.pipelined} onChange={(pipelined) => set({ pipelined })}>
          Estágios sobrepostos
        </Toggle>
      </Controls>
      <Controls label="CPU">
        <Slider label="Game" value={state.game} min={0} max={30} step={0.5} unit="ms" onChange={(game) => set({ game })} />
        <Slider label="Fração paralela" value={Math.round(state.parallel * 100)} min={0} max={100} step={5} unit="%" onChange={(v) => set({ parallel: v / 100 })} />
        <Slider label="Workers" value={state.workers} min={1} max={16} onChange={(workers) => set({ workers })} />
        <Slider label="Render" value={state.render} min={0} max={30} step={0.5} unit="ms" onChange={(render) => set({ render })} />
        <Slider label="RHI" value={state.rhi} min={0} max={20} step={0.5} unit="ms" onChange={(rhi) => set({ rhi })} />
      </Controls>
      <LabPanel title={state.pipelined ? 'Estágios sobrepostos' : 'Estágios em série'} aside={<span className="font-mono text-2xs text-muted">{ms(mp)} megapixels</span>}>
        <div className="relative space-y-1.5 pt-4">
          {r.stages.map((s) => {
            const left = state.pipelined ? 0 : offset;
            offset += s.time;
            const limit = r.limiting.includes(s.name);
            return (
              <div key={s.name} className="flex items-center gap-2">
                <span className={`w-14 shrink-0 text-[0.78rem] ${limit ? 'text-accent' : 'text-muted'}`}>{s.name}</span>
                <div className="relative h-6 flex-1 rounded-[2px] bg-raised/50" role="img" aria-label={`${s.name}: ${ms(s.time)} ms`}>
                  {s.name === 'GPU' ? (
                    <span className="absolute inset-y-0 flex" style={{ left: width(left), width: width(s.time) }}>
                      {r.gpuPasses.map((t, i) => (
                        <span key={i} className="h-full border-r border-canvas" style={{ width: s.time ? `${(t / s.time) * 100}%` : 0, background: `color-mix(in oklab, ${HUES[i % HUES.length]} 55%, var(--color-canvas))` }} title={`${state.passes[i].name}: ${ms(t)} ms`} />
                      ))}
                    </span>
                  ) : (
                    <span className="absolute inset-y-0 rounded-[2px]" style={{ left: width(left), width: width(s.time), background: limit ? 'color-mix(in oklab, var(--color-accent) 60%, var(--color-canvas))' : 'var(--color-line-strong)' }} />
                  )}
                </div>
                <span className="w-16 text-right font-mono text-2xs text-fg tabular">{ms(s.time)} ms</span>
              </div>
            );
          })}
          <div aria-hidden className="pointer-events-none absolute inset-y-0 right-18 left-16">
            <span className="absolute inset-y-0 border-l-2 border-dashed border-danger" style={{ left: width(r.budget) }}>
              <span className="absolute top-0 left-1 text-2xs whitespace-nowrap text-danger">{ms(r.budget)} ms</span>
            </span>
            {state.vsync ? <span className="absolute inset-y-0 border-l border-info" style={{ left: width(r.shown) }} /> : null}
          </div>
        </div>
        <div className="mt-2">
          <Legend items={[{ color: labColor.danger, label: 'orçamento do alvo' }, ...(state.vsync ? [{ color: labColor.stack, label: 'mostrado pelo vsync' }] : []), ...state.passes.map((p, i) => ({ color: HUES[i % HUES.length], label: p.name }))]} />
        </div>
      </LabPanel>
      <LabPanel title="Passes da GPU (hipóteses)">
        <div className="overflow-x-auto">
          <table className="w-full text-[0.8rem]">
            <thead className="text-left text-faint">
              <tr>
                <th scope="col" className="font-normal">Passe</th>
                <th scope="col" className="font-normal">Fixo (ms)</th>
                <th scope="col" className="font-normal">Por megapixel (ms)</th>
                <th scope="col" className="text-right font-normal">Total agora</th>
              </tr>
            </thead>
            <tbody>
              {state.passes.map((p, i) => (
                <tr key={i} className="border-t border-line">
                  <th scope="row" className="py-1 text-left font-normal text-fg">{p.name}</th>
                  {(['fixed', 'perMegapixel'] as const).map((key) => (
                    <td key={key}>
                      <input type="number" aria-label={`${p.name}: ${key === 'fixed' ? 'custo fixo' : 'custo por megapixel'}`} min={0} max={30} step={0.5} value={p[key]} onChange={(e) => edit(i, { [key]: Math.max(0, Math.min(30, Number(e.target.value) || 0)) })} className="h-6 w-20 rounded-xs border border-line-strong bg-canvas px-1 font-mono text-fg" />
                    </td>
                  ))}
                  <td className="text-right font-mono text-fg tabular">{ms(passCost(p, mp))} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LabPanel>
    </div>
  );
}
