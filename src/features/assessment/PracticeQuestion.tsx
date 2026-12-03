import { useId, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import type { Question } from '@/content/schema';
import { conceptName } from '@/content/concepts';
import { grade as gradeAnswer, isAnswered, type Answer, type Grade } from '@/learning/grading';
import { Button } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { emptyAnswer, QuestionBody } from './QuestionBody';

interface Props {
  question: Question;
  /** Chamado a cada correção (cada tentativa conta). */
  onGraded: (grade: Grade) => void;
  /** Última correção registrada em sessões anteriores, se houver. */
  previous?: { correct: boolean; attempts: number };
  number?: number;
  allowRetry?: boolean;
  compact?: boolean;
}

/** Questão com correção imediata e explicação — usada em verificações, compreensão e prática cumulativa. */
export function PracticeQuestion({ question, onGraded, previous, number, allowRetry = true, compact = false }: Props) {
  const name = useId();
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9) + 1);
  const [answer, setAnswer] = useState<Answer>(() => emptyAnswer(question, seed));
  const [grade, setGrade] = useState<Grade | undefined>();
  const [selfAssess, setSelfAssess] = useState(false);

  const answered = isAnswered(question, answer);
  const isOpen = question.kind === 'open';

  const submit = () => {
    if (isOpen && !selfAssess) {
      setSelfAssess(true);
      return;
    }
    const result = gradeAnswer(question, answer);
    setGrade(result);
    onGraded(result);
  };

  const retry = () => {
    const next = Math.floor(Math.random() * 1e9) + 1;
    setSeed(next);
    setAnswer(emptyAnswer(question, next));
    setGrade(undefined);
    setSelfAssess(false);
  };

  return (
    <article className={`rounded-lg border border-line bg-panel ${compact ? 'p-4' : 'p-5'}`}>
      <div className="flex gap-3">
        {number !== undefined ? <span className="mt-0.5 font-mono text-[0.8rem] text-faint tabular">{String(number).padStart(2, '0')}</span> : null}
        <div className="min-w-0 flex-1">
          <QuestionBody question={question} answer={answer} onChange={setAnswer} seed={seed} grade={grade} selfAssess={selfAssess} name={name} />

          {grade ? (
            <div className={`mt-4 rounded-md border px-3.5 py-3 ${grade.correct ? 'border-ok/40 bg-ok-soft' : 'border-danger/40 bg-danger-soft'}`} role="status">
              <p className={`flex items-center gap-1.5 text-[0.9rem] font-medium ${grade.correct ? 'text-ok' : 'text-danger'}`}>
                {grade.correct ? <Check size={15} aria-hidden /> : <X size={15} aria-hidden />}
                {grade.correct ? 'Correto' : grade.score > 0 ? `Parcial — ${Math.round(grade.score * 100)}%` : 'Incorreto'}
                {isOpen ? <span className="font-normal text-muted">· autoavaliação pela rubrica</span> : null}
              </p>
              <p className="mt-1.5 text-[0.92rem] leading-relaxed text-fg/90">
                <RichText>{question.explanation}</RichText>
              </p>
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {!grade ? (
              <Button variant="primary" size="sm" disabled={!answered} onClick={submit}>
                {isOpen ? (selfAssess ? 'Registrar autoavaliação' : 'Comparar com a referência') : 'Conferir'}
              </Button>
            ) : allowRetry ? (
              <Button variant="ghost" size="sm" onClick={retry}>
                <RotateCcw size={13} aria-hidden /> Responder de novo
              </Button>
            ) : null}
            <p className="text-[0.78rem] text-faint">
              {question.concepts.map(conceptName).join(' · ')}
              {!grade && previous ? ` — última tentativa: ${previous.correct ? 'correta' : 'incorreta'} (${previous.attempts}ª)` : ''}
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}
