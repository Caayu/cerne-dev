import { LabNarration, LabPanel } from '@/labs/shared/parts';
import { StepControls } from '@/labs/shared/StepControls';
import { RichText } from '@/ui/RichText';
import { Controls, Pick, useStateStepper } from '../../shared/controls';
import { SourceEditor } from '../../shared/SourceEditor';
import type { ViewProps } from '../../types';
import { load, runOf, type State } from './experiment';
import { FORMS, PRESETS, REGISTERS, WORDS, preset } from './model';

export default function View({ state, set }: ViewProps<State>) {
  const { errors, run, program } = runOf(state);
  const stepper = useStateStepper(run.trace.length + 1, state.step, (step) => set({ step }), 400);
  const done = run.trace[stepper.index - 1];
  const next = run.trace[stepper.index]?.instr ?? (run.end === 'fault' ? undefined : program[done ? done.index + 1 : 0]);
  const before = run.trace[stepper.index - 2];
  const regs = done?.regs ?? Array<number>(REGISTERS).fill(0);
  const memory = done?.memory ?? Array.from({ length: WORDS }, (_, i) => preset(state.preset).memory[i] ?? 0);
  return (
    <div className="space-y-3">
      <Controls>
        <Pick label="Programa" value={state.preset} options={PRESETS.map((p) => ({ value: p.id, label: p.title }))} onChange={(id) => set(load(id))} />
        {state.source !== preset(state.preset).text ? (
          <button type="button" className="text-[0.8rem] text-accent hover:underline" onClick={() => set(load(state.preset))}>
            Desfazer minhas mudanças
          </button>
        ) : null}
      </Controls>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <LabPanel title="Programa da máquina didática">
          <SourceEditor label="Código do programa" value={state.source} errors={errors} current={run.trace[stepper.index]?.instr.line} onChange={(source) => set({ source, step: 0 })} />
          <details className="mt-2 text-[0.8rem] text-muted">
            <summary className="cursor-pointer text-faint hover:text-fg">Instruções aceitas</summary>
            <ul className="mt-1.5 grid gap-x-4 gap-y-0.5 sm:grid-cols-2">
              {FORMS.map((f) => (
                <li key={f.op}>
                  <code className="font-mono text-2xs text-fg">{f.form}</code> <span className="text-2xs">{f.meaning}</span>
                </li>
              ))}
            </ul>
          </details>
        </LabPanel>
        <div className="space-y-3">
          <LabPanel title="Registradores">
            <dl className="grid grid-cols-4 gap-1 font-mono text-[0.78rem]">
              {regs.map((v, i) => {
                const wrote = done?.instr.dst === i;
                const read = next?.src.includes(i) && !stepper.atEnd;
                return (
                  <div key={i} className={`rounded-[2px] border px-1.5 py-0.5 ${wrote ? 'border-accent bg-accent-soft' : read ? 'border-info/60' : 'border-line'}`}>
                    <dt className="text-2xs text-faint">r{i}</dt>
                    <dd className="truncate text-fg tabular">{v}</dd>
                  </div>
                );
              })}
            </dl>
            <p className="mt-1.5 text-2xs text-faint">Âmbar: escrito agora. Azul: a próxima instrução lê.</p>
          </LabPanel>
          <LabPanel title="Memória (palavras de 4 bytes)">
            <div className="grid grid-cols-8 gap-0.5 font-mono text-2xs" role="img" aria-label={memory.map((v, i) => `${i * 4}: ${v}`).join(', ')}>
              {memory.map((v, i) => {
                const now = done?.address === i * 4;
                return (
                  <span key={i} title={`endereço ${i * 4}`} className={`rounded-[2px] px-1 py-0.5 text-right tabular ${now ? (done.instr.op === 'st' ? 'bg-accent-soft text-accent' : 'bg-info-soft text-info') : v ? 'bg-raised text-fg' : 'bg-raised/40 text-faint'}`}>
                    {v}
                  </span>
                );
              })}
            </div>
            <p className="mt-1.5 text-2xs text-faint">Linha n começa no endereço n × 32. Azul: lida agora. Âmbar: escrita agora.</p>
          </LabPanel>
        </div>
      </div>
      <StepControls fromZero stepper={stepper} label="Instrução" />
      <LabNarration tone={errors.length || run.fault ? 'danger' : done?.address !== null && done ? 'info' : 'neutral'} title={done?.instr.text}>
        <RichText plain>
          {errors.length
            ? 'O programa tem erro de escrita e não foi executado.'
            : stepper.atEnd && run.fault
              ? `Execução interrompida: ${run.fault}.`
              : done
                ? `${done.effect}.${before?.instr.dst != null && done.instr.src.includes(before.instr.dst) ? ` Dependia de \`r${before.instr.dst}\`, escrito pela instrução anterior.` : ''}`
                : 'Nada executado ainda. As contagens abaixo são da execução completa.'}
        </RichText>
      </LabNarration>
    </div>
  );
}
