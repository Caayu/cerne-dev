import { useMemo } from 'react';
import { ArrowDown, ArrowUp, Check, X } from 'lucide-react';
import type { Question, Skill } from '@/content/schema';
import { shuffled, type Answer, type Grade } from '@/learning/grading';
import { CodeBlock } from '@/ui/code/CodeBlock';
import { RichText } from '@/ui/RichText';

export const skillLabel: Record<Skill, string> = {
  explain: 'Explicar',
  trace: 'Rastrear execução',
  read: 'Ler código',
  debug: 'Depurar',
  review: 'Revisar código',
  design: 'Projetar',
  investigate: 'Investigar',
};

const kindHint: Record<Question['kind'], string> = {
  choice: 'Uma alternativa',
  multi: 'Marque todas as corretas',
  predict: 'Resposta curta',
  order: 'Ordene os itens',
  lines: 'Marque as linhas com defeito',
  open: 'Resposta aberta, autoavaliada',
};

/** Ordem inicial de uma questão de ordenação: embaralhada e nunca igual à correta. */
export function initialOrder(items: string[], seed: number): string[] {
  let out = shuffled(items, seed);
  if (items.length > 1 && out.every((item, i) => item === items[i])) out = [...out.slice(1), out[0]];
  return out;
}

export function emptyAnswer(question: Question, seed: number): Answer {
  switch (question.kind) {
    case 'choice':
      return { kind: 'choice', index: -1 };
    case 'multi':
      return { kind: 'multi', indices: [] };
    case 'predict':
      return { kind: 'predict', text: '' };
    case 'order':
      return { kind: 'order', items: initialOrder(question.items, seed), touched: false };
    case 'lines':
      return { kind: 'lines', lines: [] };
    case 'open':
      return { kind: 'open', text: '', rubric: question.rubric.map(() => false) };
  }
}

interface Props {
  question: Question;
  answer: Answer;
  onChange: (answer: Answer) => void;
  /** Semente do embaralhamento das alternativas (estável por tentativa). */
  seed: number;
  /** Quando há correção, a questão fica travada e mostra o gabarito. */
  grade?: Grade;
  /** Em respostas abertas: mostra a resposta de referência e a rubrica para autoavaliação. */
  selfAssess?: boolean;
  name: string;
}

/**
 * Corpo de uma questão: enunciado, código e o controle de resposta do formato.
 * Não decide quando corrigir — quem usa (prática, avaliação) é que decide.
 */
export function QuestionBody({ question, answer, onChange, seed, grade, selfAssess, name }: Props) {
  const locked = Boolean(grade);
  const optionOrder = useMemo(
    () => (question.kind === 'choice' || question.kind === 'multi' ? shuffled(question.options.map((_, i) => i), seed) : []),
    [question, seed],
  );

  return (
    <div>
      <p className="label mb-2 flex flex-wrap items-center gap-x-2">
        <span className="text-muted">{skillLabel[question.skill]}</span>
        <span aria-hidden>·</span>
        <span>{kindHint[question.kind]}</span>
      </p>
      <p className="text-[1rem] leading-relaxed text-fg">
        <RichText>{question.prompt}</RichText>
      </p>

      {question.kind !== 'lines' && question.code ? <CodeBlock {...question.code} className="!my-3" /> : null}

      <div className="mt-3">
        {(question.kind === 'choice' || question.kind === 'multi') && (answer.kind === 'choice' || answer.kind === 'multi') ? (
          <ul className="space-y-1.5" role={question.kind === 'choice' ? 'radiogroup' : 'group'} aria-label="Alternativas">
            {optionOrder.map((optionIndex) => {
              const option = question.options[optionIndex];
              const chosen = answer.kind === 'choice' ? answer.index === optionIndex : answer.indices.includes(optionIndex);
              const state = !locked ? 'idle' : option.correct ? (chosen ? 'hit' : 'missed') : chosen ? 'wrong' : 'idle';
              const border =
                state === 'hit'
                  ? 'border-ok/60 bg-ok-soft'
                  : state === 'wrong'
                    ? 'border-danger/60 bg-danger-soft'
                    : state === 'missed'
                      ? 'border-warn/50 bg-warn-soft'
                      : chosen
                        ? 'border-accent/70 bg-accent-soft'
                        : 'border-line hover:border-line-strong';
              return (
                <li key={optionIndex}>
                  <label className={`flex gap-3 rounded-md border px-3 py-2.5 transition-colors ${border} ${locked ? '' : 'cursor-pointer'}`}>
                    <input
                      type={question.kind === 'choice' ? 'radio' : 'checkbox'}
                      name={name}
                      checked={chosen}
                      disabled={locked}
                      onChange={() => {
                        if (answer.kind === 'choice') onChange({ kind: 'choice', index: optionIndex });
                        else
                          onChange({
                            kind: 'multi',
                            indices: chosen ? answer.indices.filter((i) => i !== optionIndex) : [...answer.indices, optionIndex],
                          });
                      }}
                      className="mt-1 h-3.5 w-3.5 shrink-0 accent-(--color-accent)"
                    />
                    <span className="min-w-0 flex-1 text-[0.93rem] leading-relaxed">
                      <span className="text-fg">
                        <RichText plain>{option.text}</RichText>
                      </span>
                      {locked && (chosen || option.correct) ? (
                        <span className="mt-1 flex gap-1.5 text-[0.84rem] text-muted">
                          {option.correct ? <Check size={14} className="mt-0.5 shrink-0 text-ok" aria-label="Correta" /> : <X size={14} className="mt-0.5 shrink-0 text-danger" aria-label="Incorreta" />}
                          <span>
                            {state === 'missed' ? <span className="text-warn">Correta e não marcada. </span> : null}
                            {option.why ? <RichText>{option.why}</RichText> : option.correct ? 'Correta.' : 'Incorreta.'}
                          </span>
                        </span>
                      ) : null}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        ) : null}

        {question.kind === 'predict' && answer.kind === 'predict' ? (
          <div>
            <input
              type="text"
              value={answer.text}
              disabled={locked}
              onChange={(e) => onChange({ kind: 'predict', text: e.target.value })}
              placeholder={question.placeholder ?? 'Sua resposta'}
              aria-label="Sua resposta"
              spellCheck={false}
              autoComplete="off"
              className={`h-9 w-full max-w-md rounded-sm border bg-canvas px-3 font-mono text-[0.86rem] text-fg outline-none placeholder:text-faint focus:border-accent ${
                grade ? (grade.correct ? 'border-ok/60' : 'border-danger/60') : 'border-line-strong'
              }`}
            />
            {grade && !grade.correct ? (
              <p className="mt-2 text-[0.86rem] text-muted">
                Resposta esperada: <code className="inline-code">{question.accept[0]}</code>
              </p>
            ) : null}
          </div>
        ) : null}

        {question.kind === 'order' && answer.kind === 'order' ? (
          <ol className="space-y-1.5" aria-label="Itens a ordenar">
            {answer.items.map((item, i) => {
              const right = locked && question.items[i] === item;
              const move = (delta: number) => {
                const next = [...answer.items];
                const j = i + delta;
                [next[i], next[j]] = [next[j], next[i]];
                onChange({ kind: 'order', items: next, touched: true });
              };
              return (
                <li
                  key={item}
                  className={`flex items-center gap-2 rounded-md border px-2.5 py-2 ${
                    locked ? (right ? 'border-ok/50 bg-ok-soft' : 'border-danger/50 bg-danger-soft') : 'border-line'
                  }`}
                >
                  <span className="w-5 shrink-0 text-center font-mono text-2xs text-faint tabular">{i + 1}</span>
                  <span className="min-w-0 flex-1 text-[0.92rem] text-fg">
                    <RichText plain>{item}</RichText>
                    {locked && !right ? <span className="ml-2 text-[0.8rem] text-muted">(posição correta: {question.items.indexOf(item) + 1})</span> : null}
                  </span>
                  {!locked ? (
                    <span className="flex shrink-0 gap-0.5">
                      <button type="button" disabled={i === 0} onClick={() => move(-1)} aria-label={`Mover item ${i + 1} para cima`} className="rounded-xs p-1 text-muted hover:bg-hover hover:text-fg disabled:opacity-30">
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        disabled={i === answer.items.length - 1}
                        onClick={() => move(1)}
                        aria-label={`Mover item ${i + 1} para baixo`}
                        className="rounded-xs p-1 text-muted hover:bg-hover hover:text-fg disabled:opacity-30"
                      >
                        <ArrowDown size={14} />
                      </button>
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ol>
        ) : null}

        {question.kind === 'lines' && answer.kind === 'lines' ? (
          <div>
            <CodeBlock
              {...question.code}
              className="!my-0"
              selectable={!locked}
              selected={new Set(answer.lines)}
              onToggleLine={(line) => onChange({ kind: 'lines', lines: answer.lines.includes(line) ? answer.lines.filter((l) => l !== line) : [...answer.lines, line].sort((a, b) => a - b) })}
              lineMarks={
                locked
                  ? new Map<number, 'hit' | 'miss' | 'wrong'>([
                      ...question.correctLines.map((l) => [l, answer.lines.includes(l) ? 'hit' : 'miss'] as [number, 'hit' | 'miss']),
                      ...answer.lines.filter((l) => !question.correctLines.includes(l)).map((l) => [l, 'wrong'] as [number, 'wrong']),
                    ])
                  : undefined
              }
            />
            <p className="mt-1.5 text-[0.8rem] text-faint">
              {locked
                ? 'Verde: defeito apontado. Amarelo: defeito não apontado. Vermelho: linha sem defeito.'
                : `Clique nas linhas defeituosas. Selecionadas: ${answer.lines.length ? answer.lines.join(', ') : 'nenhuma'}.`}
            </p>
          </div>
        ) : null}

        {question.kind === 'open' && answer.kind === 'open' ? (
          <div>
            <textarea
              value={answer.text}
              disabled={locked || selfAssess}
              onChange={(e) => onChange({ ...answer, text: e.target.value })}
              rows={5}
              placeholder="Escreva sua resposta com suas palavras, como explicaria a um colega em um code review."
              aria-label="Sua resposta"
              className="block w-full rounded-sm border border-line-strong bg-canvas px-3 py-2 text-[0.92rem] leading-relaxed text-fg outline-none placeholder:text-faint focus:border-accent disabled:text-muted"
            />
            {!selfAssess && !locked ? (
              <p className="mt-1.5 text-[0.8rem] text-faint">
                Você compara sua resposta com uma referência e se avalia por uma rubrica. Mínimo de 20 caracteres.
              </p>
            ) : null}
            {selfAssess || locked ? (
              <div className="mt-3 rounded-md border border-line bg-canvas/50 p-3">
                <p className="label mb-1.5">Resposta de referência</p>
                <p className="text-[0.92rem] leading-relaxed text-muted">
                  <RichText>{question.modelAnswer}</RichText>
                </p>
                <p className="label mt-3 mb-1.5">Rubrica — marque o que a sua resposta de fato contém</p>
                <ul className="space-y-1">
                  {question.rubric.map((item, i) => (
                    <li key={i}>
                      <label className={`flex gap-2.5 text-[0.9rem] leading-relaxed ${locked ? 'text-muted' : 'cursor-pointer text-fg'}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(answer.rubric[i])}
                          disabled={locked}
                          onChange={(e) => {
                            const rubric = question.rubric.map((_, k) => (k === i ? e.target.checked : Boolean(answer.rubric[k])));
                            onChange({ ...answer, rubric });
                          }}
                          className="mt-1 h-3.5 w-3.5 shrink-0 accent-(--color-accent)"
                        />
                        <span>
                          <RichText plain>{item}</RichText>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
