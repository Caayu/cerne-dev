import { CodeBlock } from '@/ui/code/CodeBlock';
import { LabNarration, LabPanel, Legend, labColor } from '@/labs/shared/parts';
import { StepControls } from '@/labs/shared/StepControls';
import { RichText } from '@/ui/RichText';
import { Controls, Pick, Slider, useStateStepper } from '../../shared/controls';
import type { ViewProps } from '../../types';
import { CODE, type Scenario } from './model';
import { traceOf, type State } from './experiment';

const SCENARIOS: { value: Scenario; label: string; max: number; n: string }[] = [
  { value: 'calls', label: 'Ataque: chamadas aninhadas', max: 100, n: 'base do ataque' },
  { value: 'recursion', label: 'Árvore de habilidades: recursão', max: 30, n: 'profundidade' },
  { value: 'fib', label: 'Recursão dupla (fib)', max: 7, n: 'n' },
  { value: 'scope', label: 'Ondas: escopo de um laço', max: 8, n: 'voltas' },
  { value: 'local-address', label: 'Endereço de uma local', max: 100, n: 'hp' },
];

export default function View({ state, set }: ViewProps<State>) {
  const info = SCENARIOS.find((s) => s.value === state.scenario)!;
  const trace = traceOf(state);
  const stepper = useStateStepper(trace.steps.length, state.step, (step) => set({ step }));
  const now = trace.steps[stepper.index];
  const span = Math.max(now.used, trace.peak, 64);
  const danger = now.event === 'overflow' || now.event === 'undefined';
  return (
    <div className="space-y-3">
      <Controls>
        <Pick label="Programa" value={state.scenario} options={SCENARIOS} onChange={(scenario) => set({ scenario, n: Math.min(state.n, SCENARIOS.find((s) => s.value === scenario)!.max), step: 0 })} />
        <Slider label={`N (${info.n})`} value={state.n} min={0} max={info.max} onChange={(n) => set({ n, step: 0 })} />
        <Slider label="Capacidade da pilha" value={state.capacity} min={64} max={2048} step={32} unit="B" onChange={(capacity) => set({ capacity, step: 0 })} />
      </Controls>
      <StepControls stepper={stepper} label="Evento" />
      <LabNarration tone={danger ? 'danger' : now.event === 'return' || now.event === 'end-scope' ? 'warn' : 'info'}>
        <RichText plain>{now.text}</RichText>
      </LabNarration>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <CodeBlock code={CODE[state.scenario].replace(/\bN\b/g, String(state.n))} lang="cpp" highlight={now.line ? [now.line] : []} dense className="!my-0" />
        <LabPanel title="Pilha do modelo" aside={<span className="font-mono text-2xs text-muted tabular">{now.used} / {state.capacity} B</span>}>
          <div className="mb-2 flex h-3 overflow-hidden rounded-xs border border-line" role="img" aria-label={`${now.used} bytes ocupados de ${span} mostrados`}>
            {now.frames.map((f, i) => (
              <span key={f.id} style={{ width: `${(f.size / span) * 100}%`, background: labColor.stack, opacity: 0.35 + 0.65 * ((i + 1) / now.frames.length) }} className="border-r border-canvas" title={`${f.fn}: ${f.size} B`} />
            ))}
            {now.residue ? <span style={{ width: `${(now.residue.size / span) * 100}%`, backgroundImage: 'repeating-linear-gradient(45deg, transparent 0 3px, var(--color-line-strong) 3px 4px)' }} title={`bytes do frame de ${now.residue.from}, que já retornou`} /> : null}
          </div>
          <ol className="flex max-h-[26rem] flex-col-reverse gap-1.5 overflow-y-auto" aria-label="Frames, do topo para a base">
            {now.frames.map((f, i) => (
              <li key={f.id} className={`rounded-sm border px-2.5 py-1.5 ${i === now.frames.length - 1 ? 'border-info/60 bg-info-soft' : 'border-line bg-panel'}`}>
                <p className="flex justify-between gap-2 font-mono text-[0.76rem]">
                  <span className="text-fg">{f.fn}()</span>
                  <span className="text-faint tabular">
                    +{f.offset} · {f.size} B
                  </span>
                </p>
                <ul className="mt-0.5 flex flex-wrap gap-x-4 gap-y-0.5 font-mono text-[0.76rem]">
                  {f.slots.map((v) => (
                    <li key={v.name} className={v.alive ? 'text-fg' : 'text-faint line-through decoration-line-strong'} title={`${v.role === 'argument' ? 'parâmetro' : 'variável local'} ${v.type}, posição +${v.offset}${v.alive ? '' : ' — fora do lifetime'}`}>
                      {v.name}
                      <span className="text-faint no-underline"> @{v.offset}</span> {v.alive ? <span className="text-accent">{v.value}</span> : null}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
            {now.frames.length === 0 ? <li className="py-6 text-center text-[0.84rem] text-faint">Nenhum frame.</li> : null}
          </ol>
          <div className="mt-2">
            <Legend
              items={[
                { color: labColor.stack, label: 'frame vivo (topo destacado)' },
                { color: labColor.line, label: 'bytes de um frame que já retornou' },
              ]}
            />
          </div>
        </LabPanel>
      </div>
    </div>
  );
}
