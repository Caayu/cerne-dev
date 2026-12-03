import { LabNarration, LabPanel, Legend, labColor } from '@/labs/shared/parts';
import { StepControls } from '@/labs/shared/StepControls';
import { Controls, Pick, Slider, useStateStepper } from '../../shared/controls';
import type { ViewProps } from '../../types';
import { resultOf, tasksOf, type State } from './experiment';
import { TASK_SETS, type Activity } from './model';

const STYLE: Record<Activity, { background: string; label: string }> = {
  run: { background: labColor.stack, label: 'executando' },
  switch: { background: labColor.danger, label: 'troca de tarefa' },
  wait: { background: 'color-mix(in oklab, var(--color-teal) 45%, var(--color-canvas))', label: 'esperando (disco)' },
  ready: { background: 'var(--color-line-strong)', label: 'pronta, na fila' },
  done: { background: 'transparent', label: 'terminou' },
};
const HUES = ['var(--color-info)', 'var(--color-violet)', 'var(--color-teal)', 'var(--color-accent)', 'var(--color-ok)'];

export default function View({ state, set }: ViewProps<State>) {
  const r = resultOf(state);
  const tasks = tasksOf(state);
  const stepper = useStateStepper(r.makespan + 1, state.step, (step) => set({ step }), 350);
  const now = stepper.index;
  const line = r.timeline[now - 1];
  const cell = (t: number) => ({ width: `${100 / r.makespan}%`, opacity: now === 0 || t < now ? 1 : 0.25 });
  return (
    <div className="space-y-3">
      <Controls>
        <Pick label="Tarefas" value={state.set} options={TASK_SETS.map((t) => ({ value: t.id, label: t.title }))} onChange={(id) => set({ set: id, step: 0 })} />
        <Slider label="Núcleos" value={state.cores} min={1} max={4} onChange={(cores) => set({ cores })} />
        <Slider label="Quantum" value={state.quantum} min={1} max={10} unit="u" onChange={(quantum) => set({ quantum })} />
        <Slider label="Custo da troca" value={state.switchCost} min={0} max={3} unit="u" onChange={(switchCost) => set({ switchCost })} />
      </Controls>
      <StepControls fromZero stepper={stepper} label="Instante" />
      <LabPanel title="Tarefas" aside={<span className="font-mono text-2xs text-muted">{r.makespan} unidades</span>}>
        <div className="space-y-1">
          {tasks.map((t, i) => (
            <div key={t.name} className="flex items-center gap-2">
              <span className="w-24 shrink-0 truncate text-[0.78rem] text-muted">{t.name}</span>
              <div className="flex h-5 flex-1 gap-px" role="img" aria-label={`${t.name}: ${r.timeline.map((x) => STYLE[x[i]].label).join(', ')}`}>
                {r.timeline.map((x, k) => (
                  <span key={k} className="rounded-[1px]" style={{ ...cell(k), background: STYLE[x[i]].background }} title={`instante ${k}: ${STYLE[x[i]].label}`} />
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 mb-1 label">Núcleos</p>
        <div className="space-y-1">
          {Array.from({ length: state.cores }, (_, c) => (
            <div key={c} className="flex items-center gap-2">
              <span className="w-24 shrink-0 text-[0.78rem] text-muted">Núcleo {c}</span>
              <div className="flex h-5 flex-1 gap-px" role="img" aria-label={`Núcleo ${c}: ${r.cores.map((x) => (x[c].task < 0 ? 'ocioso' : tasks[x[c].task].name)).join(', ')}`}>
                {r.cores.map((x, k) => (
                  <span key={k} className="flex items-center justify-center overflow-hidden rounded-[1px] font-mono text-2xs text-canvas" style={{ ...cell(k), background: x[c].task < 0 ? 'var(--color-raised)' : x[c].switching ? labColor.danger : HUES[x[c].task % HUES.length] }} title={x[c].task < 0 ? 'ocioso' : `${tasks[x[c].task].name}${x[c].switching ? ' (troca)' : ''}`}>
                    {x[c].task >= 0 && r.makespan <= 40 ? tasks[x[c].task].name[0] : ''}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2.5">
          <Legend items={(['run', 'ready', 'wait', 'switch'] as Activity[]).map((a) => ({ color: STYLE[a].background, label: STYLE[a].label }))} />
        </div>
      </LabPanel>
      <LabNarration>
        {line
          ? `Instante ${now - 1}: ${tasks.map((t, i) => `${t.name} ${STYLE[line[i]].label}`).join('; ')}.`
          : 'Linha do tempo completa. Ande para ver um instante por vez; os números abaixo são da execução inteira.'}
      </LabNarration>
    </div>
  );
}
