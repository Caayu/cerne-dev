import { useId, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import type { Lesson, Question } from '@/content/schema';
import { conceptName } from '@/content/concepts';
import { globalId } from '@/content/helpers';
import { grade as gradeAnswer, isAnswered, shuffled, type Answer, type Grade } from '@/learning/grading';
import { MASTERY_THRESHOLD, type MasteryAttempt } from '@/learning/mastery';
import { useStore } from '@/storage/store';
import { Button, Meter } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { emptyAnswer, QuestionBody } from './QuestionBody';

type Phase = 'intro' | 'running' | 'self' | 'result';

interface Run {
  seed: number;
  questions: Question[];
  answers: Answer[];
  index: number;
  diagnostic: boolean;
}

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function startRun(lesson: Lesson, diagnostic: boolean): Run {
  const seed = Math.floor(Math.random() * 1e9) + 1;
  const questions = shuffled(lesson.mastery, seed);
  return { seed, questions, answers: questions.map((q, i) => emptyAnswer(q, seed + i)), index: 0, diagnostic };
}

/**
 * Avaliação de domínio: todas as questões, sem correção nem dica até o fim.
 * Feita antes de estudar a aula, funciona como diagnóstico para avançar.
 */
export function MasteryAssessment({ lesson, studied }: { lesson: Lesson; studied: boolean }) {
  const name = useId();
  const attempts = useStore((s) => s.lessons[lesson.id]?.masteryAttempts) as MasteryAttempt[] | undefined;
  const recordMastery = useStore((s) => s.recordMastery);
  const unlockCards = useStore((s) => s.unlockCards);
  const [phase, setPhase] = useState<Phase>('intro');
  const [run, setRun] = useState<Run | null>(null);
  const [grades, setGrades] = useState<Grade[]>([]);

  const last = attempts?.[attempts.length - 1];
  const openIndexes = useMemo(() => (run ? run.questions.flatMap((q, i) => (q.kind === 'open' ? [i] : [])) : []), [run]);

  const begin = () => {
    setRun(startRun(lesson, !studied));
    setGrades([]);
    setPhase('running');
  };

  const setAnswer = (index: number, answer: Answer) => setRun((r) => (r ? { ...r, answers: r.answers.map((a, i) => (i === index ? answer : a)) } : r));

  const finish = (current: Run) => {
    const result = current.questions.map((q, i) => (isAnswered(q, current.answers[i]) ? gradeAnswer(q, current.answers[i]) : { score: 0, correct: false }));
    const score = result.reduce((sum, g) => sum + g.score, 0) / result.length;
    const totals = new Map<string, { sum: number; n: number }>();
    current.questions.forEach((q, i) =>
      q.concepts.forEach((c) => {
        const t = totals.get(c) ?? { sum: 0, n: 0 };
        totals.set(c, { sum: t.sum + result[i].score, n: t.n + 1 });
      }),
    );
    const byConcept = Object.fromEntries([...totals].map(([c, t]) => [c, t.sum / t.n]));
    recordMastery(
      lesson,
      { score, byConcept, diagnostic: current.diagnostic },
      current.questions.map((q, i) => ({
        questionId: globalId(lesson.id, q.id),
        concepts: q.concepts,
        score: result[i].score,
        correct: result[i].correct,
        context: current.diagnostic ? ('diagnostic' as const) : ('mastery' as const),
      })),
    );
    if (score >= MASTERY_THRESHOLD) unlockCards(lesson);
    setGrades(result);
    setPhase('result');
  };

  if (phase === 'intro' || !run) {
    return (
      <div className="rounded-lg border border-line bg-panel p-5">
        <ul className="max-w-[46rem] list-disc space-y-1 pl-5 text-[0.95rem] leading-relaxed text-fg/90 marker:text-faint">
          <li>
            {lesson.mastery.length} questões inéditas — leitura de código, rastreamento, depuração e respostas abertas. Nenhuma repete os exercícios de compreensão.
          </li>
          <li>Sem correção, dicas ou solução até você encerrar. Não consulte a aula nem uma IA: o objetivo é saber o que você sabe.</li>
          <li>
            A aula é marcada como <strong className="text-fg">dominada</strong> com {Math.round(MASTERY_THRESHOLD * 100)}% ou mais. Vale a tentativa mais recente — refazer e ir pior retira o domínio.
          </li>
          {!studied ? (
            <li className="text-accent">
              Você ainda não percorreu toda a aula: esta tentativa conta como <strong>diagnóstico</strong>. Se passar, pode avançar sem estudá-la.
            </li>
          ) : null}
        </ul>

        {attempts?.length ? (
          <div className="mt-4 max-w-md">
            <p className="label mb-1.5">Tentativas anteriores</p>
            <ul className="divide-y divide-line rounded-sm border border-line text-[0.86rem]">
              {attempts
                .slice()
                .reverse()
                .slice(0, 5)
                .map((a, i) => (
                  <li key={a.at} className="flex items-center justify-between gap-3 px-3 py-1.5">
                    <span className="text-muted">
                      {dateTime.format(a.at)}
                      {a.diagnostic ? ' · diagnóstico' : ''}
                      {i === 0 ? ' · vigente' : ''}
                    </span>
                    <span className={`font-mono tabular ${a.score >= MASTERY_THRESHOLD ? 'text-ok' : 'text-fg'}`}>{Math.round(a.score * 100)}%</span>
                  </li>
                ))}
            </ul>
          </div>
        ) : null}

        <Button variant="primary" className="mt-5" onClick={begin}>
          {last ? 'Refazer a avaliação' : studied ? 'Iniciar avaliação de domínio' : 'Iniciar diagnóstico'}
        </Button>
      </div>
    );
  }

  if (phase === 'running') {
    const q = run.questions[run.index];
    const answeredCount = run.questions.filter((question, i) => isAnswered(question, run.answers[i])).length;
    const isLast = run.index === run.questions.length - 1;
    return (
      <div className="rounded-lg border border-accent/40 bg-panel">
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
          <p className="label text-accent">{run.diagnostic ? 'Diagnóstico' : 'Avaliação de domínio'} em andamento</p>
          <p className="font-mono text-[0.8rem] text-muted tabular">
            Questão {run.index + 1} de {run.questions.length} · {answeredCount} respondida(s)
          </p>
          <Meter value={answeredCount / run.questions.length} label="Questões respondidas" className="ml-auto w-32" />
        </div>
        <div className="p-5">
          <QuestionBody key={run.index} question={q} answer={run.answers[run.index]} onChange={(a) => setAnswer(run.index, a)} seed={run.seed + run.index} name={`${name}-${run.index}`} />
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-3">
          <Button size="sm" disabled={run.index === 0} onClick={() => setRun({ ...run, index: run.index - 1 })}>
            <ArrowLeft size={13} aria-hidden /> Anterior
          </Button>
          {!isLast ? (
            <Button size="sm" onClick={() => setRun({ ...run, index: run.index + 1 })}>
              Próxima <ArrowRight size={13} aria-hidden />
            </Button>
          ) : null}
          <nav aria-label="Ir para a questão" className="mx-2 flex flex-wrap gap-1">
            {run.questions.map((question, i) => (
              <button
                key={question.id}
                type="button"
                onClick={() => setRun({ ...run, index: i })}
                aria-label={`Questão ${i + 1}${isAnswered(question, run.answers[i]) ? ', respondida' : ', sem resposta'}`}
                aria-current={i === run.index}
                className={`h-6 w-6 rounded-xs font-mono text-2xs tabular ${
                  i === run.index ? 'bg-accent text-accent-ink' : isAnswered(question, run.answers[i]) ? 'bg-hover text-fg' : 'border border-line text-faint'
                }`}
              >
                {i + 1}
              </button>
            ))}
          </nav>
          <span className="ml-auto flex gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (window.confirm('Abandonar esta tentativa? Nada será registrado.')) setPhase('intro');
              }}
            >
              Abandonar
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                const missing = run.questions.length - answeredCount;
                if (missing > 0 && !window.confirm(`${missing} questão(ões) sem resposta contarão como erradas. Encerrar mesmo assim?`)) return;
                if (openIndexes.some((i) => isAnswered(run.questions[i], run.answers[i]))) setPhase('self');
                else finish(run);
              }}
            >
              Encerrar e corrigir
            </Button>
          </span>
        </div>
      </div>
    );
  }

  if (phase === 'self') {
    const pending = openIndexes.filter((i) => isAnswered(run.questions[i], run.answers[i]));
    return (
      <div className="rounded-lg border border-accent/40 bg-panel">
        <div className="border-b border-line px-5 py-3">
          <p className="label text-accent">Autoavaliação das respostas abertas</p>
          <p className="mt-1 max-w-[46rem] text-[0.9rem] text-muted">
            Compare cada resposta com a referência e marque somente os itens da rubrica que o seu texto realmente contém. Ser generoso aqui só engana você.
          </p>
        </div>
        <div className="space-y-6 p-5">
          {pending.map((i) => (
            <QuestionBody key={i} question={run.questions[i]} answer={run.answers[i]} onChange={(a) => setAnswer(i, a)} seed={run.seed + i} selfAssess name={`${name}-self-${i}`} />
          ))}
        </div>
        <div className="border-t border-line px-5 py-3">
          <Button variant="primary" size="sm" onClick={() => finish(run)}>
            Concluir correção
          </Button>
        </div>
      </div>
    );
  }

  const score = grades.reduce((sum, g) => sum + g.score, 0) / grades.length;
  const passed = score >= MASTERY_THRESHOLD;
  const conceptScores = [...new Set(run.questions.flatMap((q) => q.concepts))].map((c) => {
    const idx = run.questions.flatMap((q, i) => (q.concepts.includes(c) ? [i] : []));
    return { id: c, score: idx.reduce((sum, i) => sum + grades[i].score, 0) / idx.length };
  });

  return (
    <div className="rounded-lg border border-line bg-panel">
      <div className={`border-b border-line px-5 py-4 ${passed ? 'bg-ok-soft' : ''}`} role="status">
        <p className={`label ${passed ? 'text-ok' : 'text-warn'}`}>{run.diagnostic ? 'Diagnóstico' : 'Avaliação de domínio'} — resultado</p>
        <p className="mt-1 flex items-baseline gap-3">
          <span className="font-mono text-[2rem] leading-none font-semibold text-fg tabular">{Math.round(score * 100)}%</span>
          <span className="text-[0.95rem] text-fg/90">
            {passed
              ? run.diagnostic
                ? 'Aula dominada por diagnóstico. Você pode avançar; os cartões de revisão foram liberados.'
                : 'Aula dominada. Os cartões de revisão desta aula estão liberados.'
              : `Abaixo do mínimo de ${Math.round(MASTERY_THRESHOLD * 100)}%. Reveja os conceitos mais fracos abaixo e refaça depois de um intervalo.`}
          </span>
        </p>
      </div>

      <div className="border-b border-line px-5 py-4">
        <p className="label mb-2">Por conceito</p>
        <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
          {conceptScores
            .sort((a, b) => a.score - b.score)
            .map((c) => (
              <li key={c.id} className="flex items-center gap-3 text-[0.88rem]">
                <span className="min-w-0 flex-1 truncate text-fg/90">{conceptName(c.id)}</span>
                <Meter value={c.score} tone={c.score >= 0.8 ? 'ok' : 'accent'} label={`Aproveitamento em ${conceptName(c.id)}`} className="w-24" />
                <span className="w-9 text-right font-mono text-[0.8rem] text-muted tabular">{Math.round(c.score * 100)}%</span>
              </li>
            ))}
        </ul>
      </div>

      <ol className="divide-y divide-line">
        {run.questions.map((q, i) => (
          <li key={q.id} className="px-5 py-5">
            <p className={`mb-2 flex items-center gap-1.5 text-[0.84rem] font-medium ${grades[i].correct ? 'text-ok' : 'text-danger'}`}>
              {grades[i].correct ? <Check size={14} aria-hidden /> : <X size={14} aria-hidden />}
              Questão {i + 1} — {grades[i].correct ? 'correta' : grades[i].score > 0 ? `parcial (${Math.round(grades[i].score * 100)}%)` : isAnswered(q, run.answers[i]) ? 'incorreta' : 'sem resposta'}
            </p>
            <QuestionBody question={q} answer={run.answers[i]} onChange={() => undefined} seed={run.seed + i} grade={grades[i]} name={`${name}-r-${i}`} />
            <p className="mt-3 border-l-2 border-line-strong pl-3 text-[0.92rem] leading-relaxed text-fg/90">
              <RichText>{q.explanation}</RichText>
            </p>
          </li>
        ))}
      </ol>

      <div className="border-t border-line px-5 py-3">
        <Button size="sm" onClick={() => setPhase('intro')}>
          Fechar correção
        </Button>
      </div>
    </div>
  );
}
