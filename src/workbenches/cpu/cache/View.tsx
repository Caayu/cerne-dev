import { LabNarration, LabPanel, Legend, labColor } from '@/labs/shared/parts';
import { StepControls } from '@/labs/shared/StepControls';
import { RichText } from '@/ui/RichText';
import { Controls, Pick, Seed, Slider, useStateStepper } from '../../shared/controls';
import type { ViewProps } from '../../types';
import { accessesOf, config, type State } from './experiment';
import { capacity, locate, simulate, type Policy, type TraceKind } from './model';

const TRACES: { value: TraceKind; label: string }[] = [
  { value: 'sequential', label: 'Array em sequência' },
  { value: 'shuffled', label: 'Array embaralhado' },
  { value: 'stride', label: 'Array com passo' },
  { value: 'rows', label: 'Matriz por linhas' },
  { value: 'columns', label: 'Matriz por colunas' },
  { value: 'repeat', label: 'Conjunto repetido' },
  { value: 'conflict', label: 'Arrays em conflito' },
  { value: 'aos', label: 'hp em AoS (64 B)' },
  { value: 'soa', label: 'hp em SoA' },
];
const KIND = { compulsory: 'compulsória', capacity: 'de capacidade', conflict: 'de conflito' } as const;
const COLOR = { hit: labColor.ok, compulsory: labColor.stack, capacity: labColor.focus, conflict: labColor.danger };
const powers = (from: number, to: number) => Array.from({ length: Math.log2(to / from) + 1 }, (_, i) => from * 2 ** i);

export default function View({ state, set }: ViewProps<State>) {
  const c = config(state);
  const list = accessesOf(state);
  const at = Math.min(state.step, list.length);
  const sim = simulate(c, list.slice(0, at));
  const last = sim.steps.at(-1);
  const stepper = useStateStepper(list.length + 1, at, (step) => set({ step }), 250);
  const upcoming = list[at];
  const first = Math.max(0, at - 47);
  const change = (patch: Partial<State>) => set({ ...patch, step: Math.min(state.step, accessesOf({ ...state, ...patch }).length) });
  const t = state.trace;
  return (
    <div className="space-y-3">
      <Controls>
        <Pick label="Traço" value={t} options={TRACES} onChange={(v) => set({ trace: v, step: 0 })} />
        {['sequential', 'shuffled', 'stride', 'aos', 'soa'].includes(t) ? <Slider label="Acessos" value={state.n} min={1} max={256} onChange={(n) => change({ n })} /> : null}
        {t === 'stride' ? <Slider label="Passo" value={state.stride} min={1} max={64} unit="elem." onChange={(stride) => change({ stride })} /> : null}
        {t === 'rows' || t === 'columns' ? (
          <>
            <Slider label="Linhas da matriz" value={state.rows} min={1} max={32} onChange={(rows) => change({ rows })} />
            <Slider label="Colunas" value={state.cols} min={1} max={64} onChange={(cols) => change({ cols })} />
          </>
        ) : null}
        {t === 'repeat' ? <Slider label="Linhas distintas" value={state.n} min={1} max={64} onChange={(n) => change({ n })} /> : null}
        {t === 'conflict' ? (
          <>
            <Slider label="Arrays alternados" value={state.arrays} min={2} max={8} onChange={(arrays) => change({ arrays })} />
            <Pick label="Distância" value={state.distance} options={powers(64, 4096).map((v) => ({ value: v, label: `${v} B` }))} onChange={(distance) => change({ distance })} />
          </>
        ) : null}
        {t === 'repeat' || t === 'conflict' ? <Slider label="Voltas" value={state.passes} min={1} max={16} onChange={(passes) => change({ passes })} /> : null}
        {t === 'shuffled' || state.policy === 'random' ? <Seed value={state.seed} onChange={(seed) => set({ seed })} /> : null}
      </Controls>
      <Controls label="Geometria da cache">
        <Pick label="Linha" value={state.line} options={powers(16, 128).map((v) => ({ value: v, label: `${v} B` }))} onChange={(line) => change({ line })} />
        <Pick label="Conjuntos" value={state.sets} options={powers(1, 32).map((v) => ({ value: v, label: String(v) }))} onChange={(sets) => set({ sets })} />
        <Pick label="Ways" value={state.ways} options={[1, 2, 3, 4, 5, 6, 8].map((v) => ({ value: v, label: String(v) }))} onChange={(ways) => set({ ways })} />
        <Pick<Policy>
          label="Substituição"
          value={state.policy}
          options={[
            { value: 'lru', label: 'LRU' },
            { value: 'fifo', label: 'FIFO' },
            { value: 'random', label: 'Aleatória (seed)' },
          ]}
          onChange={(policy) => set({ policy })}
        />
        <p className="font-mono text-[0.8rem] text-muted">
          capacidade <span className="text-fg">{capacity(c).toLocaleString('pt-BR')} B</span>
        </p>
      </Controls>
      <StepControls fromZero stepper={stepper} label="Acesso" />
      <LabNarration tone={!last ? 'neutral' : last.hit ? 'ok' : 'warn'} title={last ? `${last.access.label} no endereço ${last.access.address}` : undefined}>
        <RichText plain>
          {!last
            ? `Cache vazia. Os resultados abaixo consideram o traço inteiro (${list.length} acessos); os passos mostram como se chega a eles.`
            : `Linha de memória ${last.block} (${last.access.address} ÷ ${c.line}), conjunto ${last.set} (${last.block} mod ${c.sets}). ${
                last.hit ? `**Hit** na way ${last.way}.` : `**Miss** ${KIND[last.kind!]}: entra na way ${last.way}${last.evicted === null ? '' : `, no lugar da linha ${last.evicted}`}.`
              }`}
        </RichText>
      </LabNarration>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <LabPanel title="Conteúdo da cache" aside={upcoming ? <span className="font-mono text-2xs text-muted">próximo: conjunto {locate(c, upcoming.address).set}</span> : null}>
          <div className="max-h-96 overflow-auto">
            <table className="w-full border-separate border-spacing-0.5 font-mono text-2xs">
              <thead>
                <tr className="text-faint">
                  <th scope="col" className="w-12 text-left font-normal">conj.</th>
                  {Array.from({ length: c.ways }, (_, w) => (
                    <th key={w} scope="col" className="font-normal">way {w}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sim.sets.map((ways, s) => (
                  <tr key={s}>
                    <th scope="row" className={`text-left font-normal ${last?.set === s ? 'text-accent' : 'text-faint'}`}>{s}</th>
                    {ways.map((slot, w) => {
                      const now = last?.set === s && last.way === w;
                      return (
                        <td
                          key={w}
                          className="h-6 min-w-14 rounded-[2px] text-center"
                          style={{ background: slot ? 'var(--color-info-soft)' : 'var(--color-raised)', boxShadow: now ? `inset 0 0 0 2px ${last.hit ? COLOR.hit : COLOR[last.kind!]}` : undefined }}
                          title={slot ? `bytes ${slot.block * c.line} a ${(slot.block + 1) * c.line - 1}` : 'vazia'}
                        >
                          {slot ? <span className="text-fg">L{slot.block}</span> : <span className="text-faint">·</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </LabPanel>
        <LabPanel title="Acessos feitos" aside={<span className="font-mono text-2xs text-muted">{at} de {list.length}</span>}>
          <div className="flex flex-wrap gap-0.5" role="img" aria-label={sim.steps.slice(first).map((s) => `${s.access.label}: ${s.hit ? 'hit' : `miss ${KIND[s.kind!]}`}`).join('; ')}>
            {sim.steps.slice(first).map((s, i) => (
              <span key={first + i} title={`${s.access.label} · linha ${s.block} · ${s.hit ? 'hit' : `miss ${KIND[s.kind!]}`}`} className="flex h-6 min-w-6 items-center justify-center rounded-[2px] px-1 font-mono text-2xs text-canvas" style={{ background: s.hit ? COLOR.hit : COLOR[s.kind!] }}>
                {s.hit ? 'H' : 'M'}
                {s.block}
              </span>
            ))}
            {!sim.steps.length ? <span className="text-[0.84rem] text-faint">Avance para fazer o primeiro acesso.</span> : null}
          </div>
          <div className="mt-2.5">
            <Legend
              items={[
                { color: COLOR.hit, label: 'hit' },
                { color: COLOR.compulsory, label: 'miss compulsório' },
                { color: COLOR.capacity, label: 'de capacidade' },
                { color: COLOR.conflict, label: 'de conflito' },
              ]}
            />
          </div>
        </LabPanel>
      </div>
    </div>
  );
}
