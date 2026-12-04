import { LabNarration, LabPanel, Legend, labColor } from '@/labs/shared/parts';
import { StepControls } from '@/labs/shared/StepControls';
import { Segmented, Toggle } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { Controls, Pick, useStateStepper } from '../../shared/controls';
import { SourceEditor } from '../../shared/SourceEditor';
import type { ViewProps } from '../../types';
import { PRESETS } from '../isa/model';
import { load, scheduleOf, type State } from './experiment';
import { STAGES, type Row } from './model';

const COLOR = ['var(--color-muted)', labColor.stack, labColor.focus, labColor.heap, labColor.ok];
const SHOWN = 28;

/** O que a instrução faz em um ciclo: um estágio, uma espera, ou nada. */
function cell(r: Row, cycle: number): { stage: number; waiting: boolean } | null {
  if (cycle < r.at[0] || cycle > r.at[4]) return null;
  for (let s = 4; s >= 0; s--) if (cycle >= r.at[s]) return { stage: s, waiting: cycle > r.at[s] };
  return null;
}

export default function View({ state, set }: ViewProps<State>) {
  const { errors, run, plan } = scheduleOf(state);
  const stepper = useStateStepper(plan.cycles + 1, state.step, (step) => set({ step }), 450);
  const cycle = stepper.index;
  // A janela acompanha o ciclo: a primeira linha é a mais antiga ainda em andamento.
  const active = plan.rows.findIndex((r) => r.at[4] >= Math.max(1, cycle));
  const from = Math.max(0, Math.min(active < 0 ? 0 : active - 4, plan.rows.length - SHOWN));
  const rows = plan.rows.slice(from, from + SHOWN);
  const firstCycle = rows[0]?.at[0] ?? 1;
  const lastCycle = Math.min(rows.at(-1)?.at[4] ?? 1, firstCycle + 47);
  const cycles = Array.from({ length: lastCycle - firstCycle + 1 }, (_, i) => firstCycle + i);
  const stalled = plan.rows.find((r) => cycle > r.at[1] && cycle < r.at[2] && r.waitsFor !== null);
  return (
    <div className="space-y-3">
      <Controls>
        <Pick label="Programa" value={state.preset} options={PRESETS.map((p) => ({ value: p.id, label: p.title }))} onChange={(id) => set(load(id))} />
        <Toggle checked={state.forwarding} onChange={(forwarding) => set({ forwarding })}>
          Forwarding
        </Toggle>
        <Segmented
          label="Desvios"
          value={state.branch}
          options={[
            { value: 'ex', label: 'Desvio resolvido em EX' },
            { value: 'perfect', label: 'Previsão perfeita' },
          ]}
          onChange={(branch) => set({ branch })}
        />
      </Controls>
      <div className="grid gap-3 xl:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
        <LabPanel title="Programa">
          <SourceEditor label="Código do programa" value={state.source} errors={errors} rows={10} onChange={(source) => set({ source, step: 0 })} />
          {run.fault ? <p className="mt-1.5 text-[0.8rem] text-danger">{run.fault.replaceAll('`', '')}</p> : null}
        </LabPanel>
        <LabPanel title="Estágios por ciclo" aside={plan.rows.length > SHOWN ? <span className="font-mono text-2xs text-muted">instruções {from + 1} a {from + rows.length} de {plan.rows.length}</span> : null}>
          <div className="overflow-x-auto">
            <table className="border-separate border-spacing-px font-mono text-2xs">
              <thead>
                <tr className="text-faint">
                  <th scope="col" className="sticky left-0 bg-canvas pr-3 text-left font-normal">instrução</th>
                  {cycles.map((c) => (
                    <th key={c} scope="col" className={`w-8 min-w-8 font-normal ${c === cycle ? 'text-accent' : ''}`}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={from + i}>
                    <th scope="row" className="sticky left-0 bg-canvas pr-3 text-left font-normal whitespace-nowrap text-muted">{r.exec.instr.text}</th>
                    {cycles.map((c) => {
                      const x = cell(r, c);
                      const visible = cycle === 0 || c <= cycle;
                      return (
                        <td key={c} className={`h-5 text-center ${c === cycle ? 'bg-accent-soft' : ''}`}>
                          {x ? (
                            <span
                              className="block rounded-[2px] leading-5"
                              style={
                                x.waiting
                                  ? { border: `1px dashed ${labColor.danger}`, color: labColor.danger, opacity: visible ? 1 : 0.25 }
                                  : { background: `color-mix(in oklab, ${COLOR[x.stage]} 32%, var(--color-canvas))`, color: 'var(--color-fg)', opacity: visible ? 1 : 0.25 }
                              }
                              title={x.waiting ? `espera em ${STAGES[x.stage]}` : STAGES[x.stage]}
                            >
                              {x.waiting ? '—' : STAGES[x.stage]}
                            </span>
                          ) : null}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2">
            <Legend items={[...STAGES.map((s, i) => ({ color: COLOR[i], label: s })), { color: labColor.danger, label: 'espera (stall)' }]} />
          </div>
        </LabPanel>
      </div>
      <StepControls fromZero stepper={stepper} label="Ciclo" />
      <LabNarration tone={stalled ? 'warn' : 'neutral'} title={cycle ? `Ciclo ${cycle}` : undefined}>
        <RichText plain>
          {cycle === 0
            ? 'Diagrama completo. Ande ciclo a ciclo para ver cada estágio ocupado.'
            : stalled
              ? `\`${stalled.exec.instr.text}\` espera: precisa do resultado de \`${plan.rows[stalled.waitsFor!].exec.instr.text}\`, que ainda não está disponível.`
              : `Em andamento: ${plan.rows.filter((r) => cell(r, cycle)).length} instrução(ões).`}
        </RichText>
      </LabNarration>
    </div>
  );
}
