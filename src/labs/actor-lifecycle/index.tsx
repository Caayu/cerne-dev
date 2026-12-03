import { useState } from 'react';
import { Check, Minus, X } from 'lucide-react';
import { Badge, Segmented } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { LabNarration, LabPanel, Legend, labColor } from '../shared/parts';
import { StepControls, useStepper } from '../shared/StepControls';
import {
  changedAt,
  FLAG_LABEL,
  FLAG_ORDER,
  SCENARIO_ORDER,
  SCENARIOS,
  stateAt,
  type Flags,
  type Phase,
  type Role,
  type ScenarioId,
  type Step,
  type Subject,
} from './sim';

const PHASE: Record<Phase, { label: string; color: string }> = {
  template: { label: 'classe (CDO)', color: labColor.static },
  construct: { label: 'construção da instância', color: labColor.heap },
  init: { label: 'inicialização para o jogo', color: labColor.stack },
  play: { label: 'em jogo', color: labColor.ok },
  end: { label: 'saída do jogo', color: 'var(--color-warn)' },
  gc: { label: 'garbage collector', color: labColor.danger },
};

const SUBJECT: Record<Subject, string> = {
  cdo: 'no CDO',
  instance: 'na instância',
  world: 'no World',
};

const ROLE: Record<Role, { label: string; hint: string }> = {
  yours: { label: 'você escreve', hint: 'Função que código de gameplay chama ou sobrescreve com frequência' },
  rare: { label: 'raramente sobrescrita', hint: 'Existe e pode ser sobrescrita, mas a maior parte das classes de gameplay não precisa' },
  engine: { label: 'feito pela engine', hint: 'Você não escreve este passo; só precisa saber que ele acontece' },
};

/** Fatos que só interessam quando verdadeiros: mostrá-los como "não" seria ruído. */
const NEGATIVE: (keyof Flags)[] = ['pendingDestroy', 'freed'];

function Timeline({ steps, index, onGo }: { steps: Step[]; index: number; onGo: (i: number) => void }) {
  return (
    <ol aria-label="Linha do tempo de chamadas" className="relative">
      {steps.map((step, i) => {
        const current = i === index;
        const done = i < index;
        return (
          <li key={step.id}>
            <button
              type="button"
              onClick={() => onGo(i)}
              aria-current={current ? 'step' : undefined}
              className={`flex w-full items-stretch gap-2 rounded-xs py-1 pr-1.5 pl-1 text-left transition-colors ${
                current ? 'bg-accent-soft' : 'hover:bg-hover'
              }`}
            >
              <span className="flex w-3 shrink-0 flex-col items-center" aria-hidden>
                <span className={`w-px flex-1 ${i === 0 ? 'bg-transparent' : 'bg-line-strong'}`} />
                <span
                  className="my-0.5 h-2 w-2 shrink-0 rounded-full border"
                  style={{
                    borderColor: PHASE[step.phase].color,
                    background: current || done ? PHASE[step.phase].color : 'transparent',
                    outline: current ? `2px solid ${labColor.focus}` : undefined,
                    outlineOffset: 1,
                  }}
                />
                <span className={`w-px flex-1 ${i === steps.length - 1 ? 'bg-transparent' : 'bg-line-strong'}`} />
              </span>
              <span className="min-w-0 flex-1 py-0.5">
                <span className={`block font-mono text-[0.74rem] leading-snug break-words ${current ? 'text-fg' : done ? 'text-muted' : 'text-faint'}`}>
                  {step.event}
                </span>
                <span className="block text-[0.68rem] leading-snug text-faint">
                  {SUBJECT[step.subject]}
                  {step.role === 'engine' ? ' · engine' : ''}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function StateList({ state, changed }: { state: Flags; changed: (keyof Flags)[] }) {
  return (
    <ul className="space-y-0.5">
      {FLAG_ORDER.map((key) => {
        const on = state[key];
        const hot = changed.includes(key);
        const bad = NEGATIVE.includes(key);
        const tone = !on ? 'text-faint' : bad ? 'text-danger' : 'text-ok';
        return (
          <li
            key={key}
            className={`flex items-center gap-2 rounded-xs px-1.5 py-1 text-[0.8rem] ${hot ? 'bg-accent-soft' : ''}`}
            style={hot ? { boxShadow: `inset 2px 0 0 ${labColor.focus}` } : undefined}
          >
            <span className={`inline-flex h-4 w-4 shrink-0 items-center justify-center ${tone}`}>
              {on ? bad ? <X size={13} aria-hidden /> : <Check size={13} aria-hidden /> : <Minus size={13} aria-hidden />}
            </span>
            <span className={`min-w-0 flex-1 ${on ? 'text-fg' : 'text-faint'}`}>{FLAG_LABEL[key]}</span>
            <span className="font-mono text-2xs text-faint">{on ? 'sim' : 'não'}</span>
            {hot ? <span className="font-mono text-2xs text-accent">mudou</span> : null}
          </li>
        );
      })}
    </ul>
  );
}

function Runner({ scenarioId }: { scenarioId: ScenarioId }) {
  const scenario = SCENARIOS[scenarioId];
  const stepper = useStepper(scenario.steps.length, 2600);
  const step = scenario.steps[stepper.index];
  const state = stateAt(scenario, stepper.index);
  const changed = changedAt(scenario, stepper.index);
  const phase = PHASE[step.phase];

  return (
    <div className="space-y-3">
      <StepControls stepper={stepper} label="Passo" />

      <div className="grid gap-3 @2xl:grid-cols-[15rem_minmax(0,1fr)]">
        <LabPanel title="Chamadas, em ordem">
          <Timeline steps={scenario.steps} index={stepper.index} onGo={stepper.go} />
        </LabPanel>

        <div className="min-w-0 space-y-3">
          <LabPanel
            title={`Passo ${stepper.index + 1} de ${scenario.steps.length}`}
            aside={
              <span className="flex items-center gap-1.5 text-2xs text-muted">
                <span className="h-2 w-2 rounded-[2px]" style={{ background: phase.color }} aria-hidden />
                {phase.label}
              </span>
            }
          >
            <p className="font-mono text-[0.9rem] leading-snug break-words text-fg">{step.event}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Badge tone={step.subject === 'cdo' ? 'teal' : step.subject === 'world' ? 'info' : 'violet'}>{SUBJECT[step.subject]}</Badge>
              <span title={ROLE[step.role].hint}>
                <Badge tone={step.role === 'yours' ? 'accent' : 'neutral'}>{ROLE[step.role].label}</Badge>
              </span>
            </div>
            <p className="mt-2 text-[0.8rem] leading-relaxed text-faint">
              <span className="label mr-1.5">quem chama</span>
              {step.caller}
            </p>
            <p className="mt-2 text-[0.875rem] leading-relaxed text-muted">
              <RichText plain>{step.what}</RichText>
            </p>
          </LabPanel>

          <div className="grid gap-3 @3xl:grid-cols-2">
            <LabPanel title="O que já existe" aside={changed.length ? <span className="label text-accent">{changed.length} mudança(s)</span> : <span className="label">sem mudança</span>}>
              <StateList state={state} changed={changed} />
            </LabPanel>
            <div className="min-w-0 space-y-3">
              <LabNarration tone="ok" title="Seguro aqui">
                <ul className="list-disc space-y-1 pl-4">
                  {step.safe.map((item) => (
                    <li key={item}>
                      <RichText plain>{item}</RichText>
                    </li>
                  ))}
                </ul>
              </LabNarration>
              <LabNarration tone="danger" title="Erro típico">
                <p className="text-fg">
                  <RichText plain>{step.mistake.action}</RichText>
                </p>
                <p className="mt-1">
                  <RichText plain>{step.mistake.why}</RichText>
                </p>
              </LabNarration>
            </div>
          </div>
        </div>
      </div>

      <p className="rounded-sm border border-line px-3 py-2 text-[0.8rem] leading-relaxed text-muted">
        <span className="label mr-1.5">ressalva</span>
        <RichText plain>{scenario.note}</RichText>
      </p>
    </div>
  );
}

export default function ActorLifecycleLab() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>('placed');
  const scenario = SCENARIOS[scenarioId];

  return (
    <div className="@container space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <Segmented
          label="Cenário"
          value={scenarioId}
          onChange={setScenarioId}
          options={SCENARIO_ORDER.map((id) => ({ value: id, label: SCENARIOS[id].label }))}
        />
        <p className="min-w-0 flex-1 basis-56 text-[0.8rem] leading-snug text-faint">{scenario.describe}</p>
      </div>

      {/* A chave reinicia o stepper ao trocar de cenário. */}
      <Runner key={scenarioId} scenarioId={scenarioId} />

      <Legend items={(Object.keys(PHASE) as Phase[]).map((p) => ({ color: PHASE[p].color, label: PHASE[p].label }))} />
    </div>
  );
}
