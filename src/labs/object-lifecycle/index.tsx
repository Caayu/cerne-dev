import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Badge, Kbd, Segmented, Toggle } from '@/ui/primitives';
import { CodeBlock } from '@/ui/code/CodeBlock';
import { RichText } from '@/ui/RichText';
import { LabNarration, LabPanel, Legend, labColor } from '../shared/parts';
import { StepControls, useStepper } from '../shared/StepControls';
import {
  buildTrace,
  scenarios,
  type Dispatch,
  type LogEntry,
  type MemObject,
  type Part,
  type PartState,
  type PointerVar,
  type ScenarioId,
  type Step,
  type Trace,
} from './sim';

type BadgeTone = 'neutral' | 'ok' | 'danger' | 'warn';

/** O estado é sempre dito em texto; a cor apenas reforça. */
const STATE: Record<PartState, { label: string; tone: BadgeTone }> = {
  raw: { label: 'memória sem objeto', tone: 'neutral' },
  constructing: { label: 'em construção', tone: 'neutral' },
  alive: { label: 'vivo', tone: 'ok' },
  destroying: { label: 'em destruição', tone: 'warn' },
  destroyed: { label: 'destruído', tone: 'neutral' },
  leaked: { label: 'nunca destruído', tone: 'danger' },
};

const FOCUS = 'shadow-[0_0_0_1px_var(--color-accent)]';

function boxClass(state: PartState, storage: MemObject['storage']): string {
  const live = storage === 'heap' ? 'border-violet/55' : 'border-info/55';
  switch (state) {
    case 'raw':
      return 'border-dashed border-line-strong';
    case 'constructing':
    case 'destroying':
      return `border-dashed ${live}`;
    case 'alive':
      return `${live} bg-raised`;
    case 'destroyed':
      return 'border-line opacity-55';
    case 'leaked':
      return 'border-danger/60 bg-danger-soft';
  }
}

/* ------------------------------ memória ------------------------------ */

function FieldRow({ part, focused }: { part: Part; focused: boolean }) {
  const known = part.state !== 'raw';
  return (
    <div
      className={`flex flex-wrap items-baseline justify-between gap-x-3 rounded-xs border border-line px-2 py-1 font-mono text-[12px] ${
        part.state === 'destroyed' ? 'opacity-55' : ''
      } ${part.state === 'leaked' ? 'border-danger/60 bg-danger-soft' : ''} ${focused ? FOCUS : ''}`}
    >
      <span className="min-w-0 break-words">
        <span className="text-faint">{part.type} </span>
        <span className="text-fg">{part.label}</span>
        <span className="text-faint"> = </span>
        <span className={known ? 'text-fg' : 'text-faint'} title={known ? undefined : 'valor indeterminado: nada foi inicializado ainda'}>
          {known ? part.value : '?'}
        </span>
      </span>
      <span className="text-2xs text-faint">{STATE[part.state].label}</span>
    </div>
  );
}

function PartBox({ part, storage, focus }: { part: Part; storage: MemObject['storage']; focus: Set<string> }) {
  if (part.role === 'field') return <FieldRow part={part} focused={focus.has(part.id)} />;
  const state = STATE[part.state];
  return (
    <div className={`rounded-sm border px-2 py-1.5 ${boxClass(part.state, storage)} ${focus.has(part.id) ? FOCUS : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="min-w-0 font-mono text-[12px] break-words">
          {part.role === 'base' ? (
            <>
              <span className="text-faint">subobjeto de base </span>
              <span className="text-fg">{part.type}</span>
            </>
          ) : (
            <>
              <span className="text-faint">{part.type} </span>
              <span className="text-fg">{part.label}</span>
            </>
          )}
        </span>
        <Badge tone={state.tone}>{state.label}</Badge>
      </div>
      {part.children.length ? (
        <div className="mt-1.5 space-y-1.5">
          {part.children.map((child) => (
            <PartBox key={child.id} part={child} storage={storage} focus={focus} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ObjectCard({ obj, focus, vptrChanged }: { obj: MemObject; focus: Set<string>; vptrChanged: boolean }) {
  const heap = obj.storage === 'heap';
  const leaked = obj.root.state === 'leaked';
  return (
    <li className={obj.scope > 0 ? 'ml-4 border-l border-line-strong pl-2.5' : ''} title={obj.scope > 0 ? 'Declarado em um escopo mais interno' : undefined}>
      <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1">
        <Badge tone={heap ? 'violet' : 'info'}>{heap ? 'heap' : 'stack'}</Badge>
        {obj.scope > 0 ? <span className="text-2xs text-faint">escopo interno</span> : null}
        {obj.released ? (
          <span className={`text-2xs ${leaked ? 'text-danger' : 'text-faint'}`}>
            {heap ? 'bloco devolvido ao heap' : 'fora de escopo: bytes devolvidos à stack'}
          </span>
        ) : null}
      </div>
      {obj.hasVptr ? (
        <div
          className={`mb-1.5 flex flex-wrap items-center gap-x-1.5 rounded-xs border border-teal/40 bg-teal-soft px-2 py-1 font-mono text-[12px] ${
            vptrChanged ? FOCUS : ''
          } ${obj.vptr ? '' : 'opacity-60'}`}
        >
          <span className="text-teal">vptr</span>
          {obj.vptr ? (
            <>
              <ArrowRight size={12} className="text-teal" aria-label="referencia" />
              <span className="text-fg">vtable de {obj.vptr}</span>
            </>
          ) : (
            <span className="text-faint">{obj.released ? 'sem significado: o objeto acabou' : '= ? (ainda não preenchido)'}</span>
          )}
        </div>
      ) : null}
      <PartBox part={obj.root} storage={obj.storage} focus={focus} />
    </li>
  );
}

function PointerRow({ pointer, objects }: { pointer: PointerVar; objects: MemObject[] }) {
  const target = objects.find((o) => o.id === pointer.target);
  const isRef = pointer.kind === 'reference';
  return (
    <li className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-xs bg-raised px-2 py-1 font-mono text-[12px]">
      <span className="text-fg">{pointer.name}</span>
      <span className="text-faint">
        {isRef ? 'referência a' : 'ponteiro para'} {pointer.staticType}
      </span>
      <ArrowRight size={12} className="text-faint" aria-label={isRef ? 'é outro nome para' : 'aponta para'} />
      {target ? (
        <span className="text-fg">
          {target.name} <span className="text-faint">(objeto real: {target.type})</span>
        </span>
      ) : (
        <span className="text-faint">nada</span>
      )}
    </li>
  );
}

/* ------------------------------ despacho ------------------------------ */

const PHASES: { id: Dispatch['phase']; label: string }[] = [
  { id: 'vptr', label: '1. ler o vptr' },
  { id: 'slot', label: '2. indexar a vtable' },
  { id: 'call', label: '3. call indireto' },
];

function DispatchPanel({ dispatch }: { dispatch: Dispatch }) {
  const mismatch = dispatch.staticType !== dispatch.dynamicType;
  const slotKnown = dispatch.phase === 'slot' || dispatch.phase === 'call';
  return (
    <LabPanel title={`Como ${dispatch.expr} é resolvida`} aside={<Badge tone={dispatch.virtual ? 'teal' : 'neutral'}>{dispatch.virtual ? 'virtual' : 'não virtual'}</Badge>}>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-line bg-line">
        <div className="bg-canvas px-2 py-1.5">
          <dt className="label">tipo estático</dt>
          <dd className="mt-0.5 font-mono text-[12.5px] text-fg">{dispatch.staticType}</dd>
          <dd className="text-2xs text-faint">o que o compilador sabe</dd>
        </div>
        <div className="bg-canvas px-2 py-1.5">
          <dt className="label">tipo dinâmico</dt>
          <dd className={`mt-0.5 font-mono text-[12.5px] ${mismatch ? 'text-accent' : 'text-fg'}`}>{dispatch.dynamicType}</dd>
          <dd className="text-2xs text-faint">o que o objeto é</dd>
        </div>
      </dl>

      {dispatch.virtual ? (
        <>
          <ol className="mt-2 flex flex-wrap gap-1" aria-label="Etapas do despacho virtual">
            {PHASES.map((phase) => {
              const current = phase.id === dispatch.phase;
              return (
                <li
                  key={phase.id}
                  aria-current={current ? 'step' : undefined}
                  className={`rounded-xs border px-1.5 py-0.5 text-2xs ${current ? 'border-accent bg-accent-soft text-fg' : 'border-line text-faint'}`}
                >
                  {phase.label}
                </li>
              );
            })}
          </ol>
          <p className="label mt-2.5 mb-1">vtable de {dispatch.dynamicType}</p>
          <table className="w-full border-collapse font-mono text-[12px]">
            <thead className="sr-only">
              <tr>
                <th>slot</th>
                <th>função virtual</th>
                <th>implementação</th>
              </tr>
            </thead>
            <tbody>
              {dispatch.table.map((slot, i) => {
                const chosen = slotKnown && i === dispatch.slot;
                return (
                  <tr key={slot.fn} className={chosen ? 'bg-accent-soft' : ''}>
                    <td className={`w-8 border border-line px-1.5 py-1 text-center ${chosen ? 'text-accent' : 'text-faint'}`}>{i}</td>
                    <td className="border border-line px-1.5 py-1 text-muted">{slot.fn}</td>
                    <td className={`border border-line px-1.5 py-1 break-all ${chosen ? 'text-fg' : 'text-muted'}`}>
                      &amp;{slot.impl}
                      {chosen && dispatch.phase === 'call' ? <span className="ml-1.5 text-ok">executa</span> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      ) : (
        <p className="mt-2 text-[0.82rem] leading-relaxed text-muted">
          Decidida em tempo de compilação: call direto para <span className="font-mono text-fg">{dispatch.target}</span>. Nenhuma vtable é consultada
          {mismatch ? ' — por isso o tipo real do objeto não influencia o resultado.' : '.'}
        </p>
      )}
    </LabPanel>
  );
}

/* ------------------------------ registro ------------------------------ */

const LOG_PREFIX: Record<LogEntry['kind'], { mark: string; cls: string; label: string }> = {
  ctor: { mark: '+', cls: 'text-ok', label: 'construtor' },
  dtor: { mark: '−', cls: 'text-warn', label: 'destrutor' },
  call: { mark: '→', cls: 'text-info', label: 'chamada' },
};

function Timeline({ step, prev }: { step: Step; prev?: Step }) {
  const newLog = prev ? prev.log.length : 0;
  const newOut = prev ? prev.output.length : 0;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <LabPanel title="Funções executadas">
        {step.log.length === 0 ? (
          <p className="text-[0.82rem] text-faint">Nenhuma ainda.</p>
        ) : (
          <ol className="space-y-0.5 font-mono text-[12px]">
            {step.log.map((entry, i) => {
              const p = LOG_PREFIX[entry.kind];
              return (
                <li key={i} className={`flex gap-1.5 border-l-2 pl-1.5 ${i >= newLog ? 'border-accent text-fg' : 'border-transparent text-muted'}`}>
                  <span className={`w-3 shrink-0 text-center ${p.cls}`} aria-label={p.label}>
                    {p.mark}
                  </span>
                  <span className="min-w-0 break-all">{entry.text}</span>
                </li>
              );
            })}
          </ol>
        )}
      </LabPanel>
      <LabPanel title="Saída do programa (stdout)">
        {step.output.length === 0 ? (
          <p className="text-[0.82rem] text-faint">Nada impresso ainda.</p>
        ) : (
          <ol className="space-y-0.5 font-mono text-[12px]">
            {step.output.map((line, i) => (
              <li key={i} className={`border-l-2 pl-1.5 break-all ${i >= newOut ? 'border-accent text-fg' : 'border-transparent text-muted'}`}>
                {line}
              </li>
            ))}
          </ol>
        )}
      </LabPanel>
    </div>
  );
}

/* ------------------------------ execução ------------------------------ */

function Player({ trace }: { trace: Trace }) {
  const stepper = useStepper(trace.steps.length, 1700);
  const step = trace.steps[stepper.index];
  const prev = stepper.index > 0 ? trace.steps[stepper.index - 1] : undefined;
  const focus = useMemo(() => new Set(step.focus), [step]);
  const vptrBefore = (id: string) => prev?.objects.find((o) => o.id === id)?.vptr ?? null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <StepControls stepper={stepper} className="min-w-64 flex-1" />
        <p className="text-2xs text-faint">
          Com o foco nos controles: <Kbd>←</Kbd> <Kbd>→</Kbd> passo a passo · <Kbd>Home</Kbd> <Kbd>End</Kbd> início e fim
        </p>
      </div>

      <div className="grid gap-3 @4xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <CodeBlock dense code={trace.code} title="main.cpp" context="cpp-standard" highlight={[step.line]} className="!my-0" />
        </div>

        <div className="min-w-0 space-y-3">
          <LabNarration tone={step.tone} title={step.title}>
            {step.ub ? (
              <Badge tone="danger" className="mr-1.5 align-middle">
                comportamento indefinido
              </Badge>
            ) : null}
            {step.text}
          </LabNarration>

          <LabPanel title="Memória" aside={<span className="text-2xs text-faint">linha {step.line}</span>}>
            {step.objects.length === 0 ? (
              <p className="text-[0.82rem] text-faint">Nenhum objeto ainda.</p>
            ) : (
              <ul className="space-y-2.5">
                {step.objects.map((obj) => (
                  <ObjectCard key={obj.id} obj={obj} focus={focus} vptrChanged={obj.hasVptr && Boolean(prev) && vptrBefore(obj.id) !== obj.vptr} />
                ))}
              </ul>
            )}
            {step.pointers.length ? (
              <>
                <p className="label mt-3 mb-1">ponteiros e referências</p>
                <ul className="space-y-1">
                  {step.pointers.map((pointer) => (
                    <PointerRow key={pointer.name} pointer={pointer} objects={step.objects} />
                  ))}
                </ul>
              </>
            ) : null}
          </LabPanel>

          {step.dispatch ? <DispatchPanel dispatch={step.dispatch} /> : null}
        </div>
      </div>

      <Timeline step={step} prev={prev} />
    </div>
  );
}

export default function ObjectLifecycleLab() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>('members');
  const [virtualDtor, setVirtualDtor] = useState(false);
  const trace = useMemo(() => buildTrace(scenarioId, { virtualDtor }), [scenarioId, virtualDtor]);
  const { scenario } = trace;

  return (
    <div className="@container space-y-3">
      <LabPanel title="Programa">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
          <Segmented label="Programa a executar" value={scenarioId} onChange={setScenarioId} options={scenarios.map((s) => ({ value: s.id, label: s.label, title: s.title }))} />
          {scenario.hasToggle ? (
            <Toggle checked={virtualDtor} onChange={setVirtualDtor}>
              Destrutor de <code className="font-mono text-[0.78rem]">Weapon</code> é <code className="font-mono text-[0.78rem]">virtual</code>
            </Toggle>
          ) : null}
        </div>
        <p className="mt-2.5 text-[0.9rem] font-medium text-fg">{scenario.title}</p>
        <p className="mt-0.5 text-[0.84rem] leading-relaxed text-muted">
          <span className="text-accent">Preveja antes de avançar: </span>
          <RichText>{scenario.predict}</RichText>
        </p>
      </LabPanel>

      {/* A chave recria o player — e zera o passo — sempre que o programa muda. */}
      <Player key={`${scenarioId}:${virtualDtor}`} trace={trace} />

      <Legend
        items={[
          { color: labColor.stack, label: 'objeto na stack' },
          { color: labColor.heap, label: 'objeto no heap' },
          { color: labColor.static, label: 'vptr → vtable (dado estático, gerado pelo compilador)' },
          { color: labColor.focus, label: 'mudou neste passo' },
          { color: labColor.ok, label: 'vivo' },
          { color: labColor.danger, label: 'nunca destruído / comportamento indefinido' },
        ]}
      />
    </div>
  );
}
