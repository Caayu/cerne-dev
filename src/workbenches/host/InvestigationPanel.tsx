import { useEffect, useState, type ReactNode } from 'react';
import { Check, CircleDashed, RotateCcw, Upload } from 'lucide-react';
import { workbenchActivity } from '@/content/activities';
import { useStore } from '@/storage/store';
import { Button } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { capture, explainDone, formatValue, MIN_EXPLANATION, parseNumber, predict, STAGES, START, verify, type Progress } from '../investigation';
import type { Answer, Experiment, Investigation, Observation, Question } from '../types';
import { useWorkbench } from '../store';
import { ProvenanceTag } from './ProvenanceTag';

/** Pergunta de escolha ou numérica. A resposta só sai daqui quando o aluno confirma. */
function Ask({ question, submit, onAnswer, label }: { question: Question; submit: string; onAnswer: (a: Answer) => void; label: string }) {
  const [choice, setChoice] = useState<string | null>(null);
  const [text, setText] = useState('');
  const number = parseNumber(text);
  const value: Answer | null = question.kind === 'choice' ? choice : number;
  return (
    <form
      className="mt-2 space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (value !== null) onAnswer(value);
      }}
    >
      {question.kind === 'choice' ? (
        <div role="radiogroup" aria-label={label} className="space-y-1">
          {question.options.map((o) => (
            <label key={o.id} className={`flex cursor-pointer items-start gap-2 rounded-sm border px-2.5 py-1.5 text-[0.84rem] leading-snug ${choice === o.id ? 'border-accent/60 bg-accent-soft text-fg' : 'border-line text-muted hover:border-line-strong hover:text-fg'}`}>
              <input type="radio" name={label} checked={choice === o.id} onChange={() => setChoice(o.id)} className="mt-0.5 accent-(--color-accent)" />
              <span>
                <RichText plain>{o.label}</RichText>
              </span>
            </label>
          ))}
        </div>
      ) : (
        <label className="flex items-center gap-2 text-[0.84rem] text-muted">
          <span className="sr-only">{label}</span>
          <input value={text} onChange={(e) => setText(e.target.value)} inputMode="decimal" placeholder="número" aria-invalid={text !== '' && number === null} className="h-8 w-28 rounded-sm border border-line-strong bg-canvas px-2 font-mono text-[0.86rem] text-fg aria-invalid:border-danger" />
          {question.unit ?? ''}
        </label>
      )}
      <Button size="sm" variant="primary" type="submit" disabled={value === null}>
        {submit}
      </Button>
    </form>
  );
}

const show = (q: Question, a: Answer): ReactNode => (q.kind === 'choice' ? <RichText plain>{q.options.find((o) => o.id === a)?.label ?? String(a)}</RichText> : formatValue(a, q.unit));

function StageRow({ label, state, children }: { label: string; state: 'done' | 'now' | 'later'; children?: ReactNode }) {
  return (
    <li className={`relative border-l pl-4 ${state === 'done' ? 'border-ok/50' : state === 'now' ? 'border-accent' : 'border-line'}`} aria-current={state === 'now' ? 'step' : undefined}>
      <span className={`absolute top-0.5 -left-[7px] flex h-3.5 w-3.5 items-center justify-center rounded-full border bg-panel ${state === 'done' ? 'border-ok text-ok' : state === 'now' ? 'border-accent' : 'border-line-strong'}`}>{state === 'done' ? <Check size={9} aria-hidden /> : null}</span>
      <p className={`label ${state === 'now' ? 'text-accent' : ''}`}>{label}</p>
      {children ? <div className="pt-1 pb-3 text-[0.86rem] leading-relaxed text-muted">{children}</div> : <div className="pb-2" />}
    </li>
  );
}

function One({ experiment, inv, state, observation, onSetup }: { experiment: Experiment<any>; inv: Investigation<any>; state: object; observation: Observation; onSetup: (s: object) => void }) {
  const key = `${experiment.id}/${inv.id}`;
  const progress = useWorkbench((s) => s.progress[key]) ?? START;
  const setProgress = useWorkbench((s) => s.setProgress);
  const draftId = `workbench/${key}`;
  const saved = useStore((s) => s.drafts[draftId]) ?? '';
  const setDraft = useStore((s) => s.setDraft);
  const [explanation, setExplanation] = useState(saved);
  const [askNonce, setAskNonce] = useState(0);
  useEffect(() => setExplanation(saved), [saved]);

  const update = (p: Progress) => setProgress(key, p);
  const logCumulative = useStore((s) => s.logCumulative);
  // Só a previsão conferida pelo modelo e a verificação em situação nova contam como evidência; a explicação, não.
  const activity = workbenchActivity(`${experiment.workbench}/${experiment.id}`);
  const logEvidence = (stage: 'predict' | 'verify', correct: boolean) => {
    if (!activity?.concepts.length) return;
    logCumulative([{ lessonId: `workbench:${activity.id}`, questionId: `workbench:${activity.id}/${inv.id}#${stage}`, concepts: activity.concepts, score: correct ? 1 : 0, correct, context: 'investigation' }]);
  };
  const order = [...STAGES.map((s) => s.id), 'done'] as const;
  const at = order.indexOf(progress.stage);
  const row = (i: number): 'done' | 'now' | 'later' => (i < at ? 'done' : i === at ? 'now' : 'later');
  const reached = inv.reached(observation, state);
  const missing = MIN_EXPLANATION - explanation.trim().length;

  return (
    <ol className="space-y-1">
      <StageRow label="1 · Prever" state={row(0)}>
        <p className="text-fg">
          <RichText>{inv.hypothesis}</RichText>
        </p>
        {progress.stage === 'predict' ? (
          <Ask question={inv.question} submit="Registrar hipótese" label={`Hipótese: ${inv.title}`} onAnswer={(a) => update(predict(progress, a))} />
        ) : (
          <p className="mt-1.5 flex flex-wrap items-center gap-2">
            {progress.observed ? null : <ProvenanceTag kind="hypothesis" />}
            <span>
              Você previu: <strong className="font-medium text-fg">{show(inv.question, progress.prediction!)}</strong>
            </span>
          </p>
        )}
      </StageRow>
      <StageRow label="2 · Experimentar e observar" state={row(1)}>
        {at >= 1 ? (
          <>
            <p>
              <RichText>{inv.task}</RichText>
            </p>
            {progress.stage === 'experiment' ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {inv.setup ? (
                  <Button size="sm" onClick={() => onSetup(inv.setup as object)}>
                    <Upload size={13} aria-hidden /> Carregar configuração
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="primary"
                  disabled={!reached}
                  onClick={() => {
                    const next = capture(progress, inv, observation, state);
                    update(next);
                    if (next.observed && !progress.observed) logEvidence('predict', next.observed.confirmed);
                  }}
                >
                  Registrar observação
                </Button>
                <span className={`text-[0.78rem] ${reached ? 'text-ok' : 'text-faint'}`} role="status">
                  {reached ? 'O estado atual serve.' : 'O estado atual ainda não é o do experimento.'}
                </span>
              </div>
            ) : null}
            {progress.observed ? (
              <p className="mt-2 flex flex-wrap items-center gap-2" data-observed={progress.observed.confirmed ? 'confirmada' : 'refutada'}>
                <ProvenanceTag kind={experiment.kind} />
                <span>
                  Observado: <strong className="font-medium text-fg">{show(inv.question, progress.observed.answer)}</strong> — hipótese <span className={progress.observed.confirmed ? 'text-ok' : 'text-warn'}>{progress.observed.confirmed ? 'confirmada pelo modelo' : 'refutada pelo modelo'}</span>
                </span>
              </p>
            ) : null}
          </>
        ) : null}
      </StageRow>
      <StageRow label="3 · Explicar" state={row(2)}>
        {at >= 2 ? (
          <>
            <p>
              <RichText>{inv.explain}</RichText>
            </p>
            <textarea
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              onBlur={() => setDraft(draftId, explanation.trim() ? explanation : null)}
              rows={4}
              aria-label="Sua explicação"
              className="mt-2 block w-full rounded-sm border border-line-strong bg-canvas px-2.5 py-1.5 text-[0.86rem] text-fg"
            />
            {progress.stage === 'explain' ? (
              <div className="mt-2 flex items-center gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  disabled={missing > 0}
                  onClick={() => {
                    setDraft(draftId, explanation);
                    update(explainDone(progress, explanation));
                  }}
                >
                  Comparar com a referência
                </Button>
                {missing > 0 ? <span className="text-[0.78rem] text-faint">faltam {missing} caracteres</span> : null}
              </div>
            ) : (
              <div className="mt-2 border-l-2 border-line-strong pl-3">
                <p className="label">Explicação de referência</p>
                <p className="mt-0.5 text-fg">
                  <RichText>{inv.reference}</RichText>
                </p>
                <p className="mt-1 text-[0.78rem] text-faint">Compare com a sua: o que ficou faltando? A plataforma não corrige o seu texto.</p>
              </div>
            )}
          </>
        ) : null}
      </StageRow>
      <StageRow label="4 · Verificar em outra situação" state={row(3)}>
        {at >= 3 ? (
          <>
            <p className="text-fg">
              <RichText>{inv.verify.ask}</RichText>
            </p>
            {progress.stage === 'verify' ? (
              <>
                <Ask
                  key={askNonce}
                  question={inv.verify.question}
                  submit="Conferir"
                  label={`Verificação: ${inv.title}`}
                  onAnswer={(a) => {
                    const next = verify(progress, inv, a);
                    update(next);
                    if (next.verification) logEvidence('verify', next.verification.correct);
                    setAskNonce((n) => n + 1);
                  }}
                />
                {progress.verification && !progress.verification.correct ? (
                  <p role="status" className="mt-2 text-warn">
                    {show(inv.verify.question, progress.verification.answer)}: ainda não. Reveja a explicação ou teste no experimento e responda de novo.
                  </p>
                ) : null}
              </>
            ) : (
              <p className="mt-1.5" data-verified>
                <span className="text-ok">{show(inv.verify.question, progress.verification!.answer)}.</span> <RichText>{inv.verify.why}</RichText>
              </p>
            )}
          </>
        ) : null}
      </StageRow>
      {at > 0 ? (
        <li>
          <Button size="sm" variant="ghost" onClick={() => update(START)}>
            <RotateCcw size={12} aria-hidden /> Refazer esta investigação
          </Button>
        </li>
      ) : null}
    </ol>
  );
}

export function InvestigationPanel({ experiment, state, observation, onSetup }: { experiment: Experiment<any>; state: object; observation: Observation; onSetup: (s: object) => void }) {
  const activeId = useWorkbench((s) => s.active[experiment.id]) ?? experiment.investigations[0].id;
  const setActive = useWorkbench((s) => s.setActive);
  const all = useWorkbench((s) => s.progress);
  const inv = experiment.investigations.find((i) => i.id === activeId) ?? experiment.investigations[0];
  return (
    <section aria-label="Investigações" className="flex min-w-0 flex-col">
      <header className="border-b border-line px-4 py-2.5">
        <h2 className="label">Investigações</h2>
        <div role="tablist" aria-label="Escolher investigação" className="mt-1.5 space-y-px">
          {experiment.investigations.map((i) => {
            const done = all[`${experiment.id}/${i.id}`]?.stage === 'done';
            const selected = i.id === inv.id;
            return (
              <button key={i.id} type="button" role="tab" aria-selected={selected} onClick={() => setActive(experiment.id, i.id)} className={`flex w-full items-center gap-2 rounded-xs px-2 py-1 text-left text-[0.84rem] ${selected ? 'bg-hover text-fg' : 'text-muted hover:text-fg'}`}>
                {done ? <Check size={13} className="shrink-0 text-ok" aria-label="concluída nesta sessão" /> : <CircleDashed size={13} className="shrink-0 text-faint" aria-hidden />}
                {i.title}
              </button>
            );
          })}
        </div>
      </header>
      <div className="px-4 py-3" role="tabpanel" aria-label={inv.title}>
        <One key={inv.id} experiment={experiment} inv={inv} state={state} observation={observation} onSetup={onSetup} />
        <p className="mt-3 border-t border-line pt-2 text-[0.76rem] text-faint">Investigar não altera progresso nem domínio das aulas. Só o texto da sua explicação é guardado.</p>
      </div>
    </section>
  );
}
