import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Challenge, Lesson, Mistake, UnrealTask } from '@/content/schema';
import { baseline } from '@/content/baseline';
import { PracticeQuestion } from '@/features/assessment/PracticeQuestion';
import { ExerciseView } from '@/features/editor/ExerciseView';
import { useStore } from '@/storage/store';
import { CodeBlock } from '@/ui/code/CodeBlock';
import { Badge } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';

export function Mistakes({ mistakes }: { mistakes: Mistake[] }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="divide-y divide-line rounded-lg border border-line bg-panel">
      {mistakes.map((m, i) => {
        const expanded = open === i;
        return (
          <div key={i}>
            <h3>
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setOpen(expanded ? null : i)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-hover/50"
              >
                <span className="font-mono text-[0.78rem] text-faint tabular">{String(i + 1).padStart(2, '0')}</span>
                <span className="min-w-0 flex-1 text-[0.98rem] font-medium text-fg"><RichText plain>{m.title}</RichText></span>
                <ChevronDown size={15} className={`shrink-0 text-faint transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden />
              </button>
            </h3>
            {expanded ? (
              <div className="px-4 pb-4 pl-[3.1rem]">
                <dl className="max-w-[44rem] space-y-2.5 text-[0.94rem] leading-relaxed">
                  {(
                    [
                      ['Sintoma', m.symptom, 'text-danger'],
                      ['Causa', m.cause, 'text-warn'],
                      ['Correção', m.fix, 'text-ok'],
                    ] as const
                  ).map(([label, text, tone]) => (
                    <div key={label}>
                      <dt className={`label ${tone}`}>{label}</dt>
                      <dd className="mt-0.5 text-fg/90">
                        <RichText>{text}</RichText>
                      </dd>
                    </div>
                  ))}
                </dl>
                {m.code ? <CodeBlock {...m.code} className="!mb-0" /> : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function Comprehension({ lesson }: { lesson: Lesson }) {
  const answers = useStore((s) => s.lessons[lesson.id]?.answers);
  const recordAnswer = useStore((s) => s.recordAnswer);
  return (
    <div className="space-y-4">
      {lesson.comprehension.map((q, i) => (
        <PracticeQuestion key={q.id} question={q} number={i + 1} previous={answers?.[q.id]} onGraded={(g) => recordAnswer(lesson, q.id, q.concepts, g.score, g.correct, 'comprehension')} />
      ))}
    </div>
  );
}

export function Exercises({ lesson }: { lesson: Lesson }) {
  return (
    <div className="space-y-6">
      {lesson.exercises.map((exercise, i) => (
        <ExerciseView key={exercise.id} lessonId={lesson.id} exercise={exercise} number={i + 1} />
      ))}
    </div>
  );
}

function FieldTask({ lessonId, task, number }: { lessonId: string; task: UnrealTask; number: number }) {
  const record = useStore((s) => s.lessons[lessonId]?.tasks[task.id]);
  const setTaskEvidence = useStore((s) => s.setTaskEvidence);
  const marks = record?.evidence ?? [];
  const done = task.evidence.every((_, i) => marks[i]);
  const toolchain = task.env === 'toolchain';

  return (
    <article className="rounded-lg border border-line bg-panel" aria-labelledby={`${lessonId}-${task.id}`}>
      <header className="border-b border-line px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[0.8rem] text-faint tabular">{String(number).padStart(2, '0')}</span>
          {toolchain ? <Badge tone="teal">No seu toolchain de C++ · fora da plataforma</Badge> : <Badge tone="accent">Na Unreal Engine {baseline.unreal.version} instalada · fora da plataforma</Badge>}
          {task.optional ? <Badge>Opcional</Badge> : null}
          {done ? <Badge tone="ok">Evidências registradas</Badge> : null}
        </div>
        <h4 id={`${lessonId}-${task.id}`} className="mt-2 text-[1.08rem] font-semibold text-fg">
          <RichText plain>{task.title}</RichText>
        </h4>
        <p className="mt-1.5 max-w-[46rem] text-[0.96rem] leading-relaxed text-fg/90">
          <RichText>{task.goal}</RichText>
        </p>
      </header>
      <div className="px-5 py-4">
        <p className="label mb-2">Passos</p>
        <ol className="max-w-[46rem] list-decimal space-y-1.5 pl-5 text-[0.94rem] leading-relaxed text-fg/90 marker:font-mono marker:text-[0.8rem] marker:text-faint">
          {task.steps.map((step, i) => (
            <li key={i} className="pl-1">
              <RichText>{step}</RichText>
            </li>
          ))}
        </ol>
        {task.code?.map((sample, i) => <CodeBlock key={i} {...sample} />)}
      </div>
      <div className="border-t border-line px-5 py-4">
        <p className="label mb-1">Evidências — marque somente o que você observou</p>
        <p className="mb-2.5 text-[0.84rem] text-muted">A plataforma não executa nem simula {toolchain ? 'o seu compilador' : 'a Unreal'}: este registro é seu.</p>
        <ul className="space-y-1.5">
          {task.evidence.map((item, i) => (
            <li key={i}>
              <label className="flex cursor-pointer gap-2.5 text-[0.93rem] leading-relaxed text-fg">
                <input
                  type="checkbox"
                  checked={Boolean(marks[i])}
                  onChange={(e) => setTaskEvidence(lessonId, task.id, task.evidence.map((_, k) => (k === i ? e.target.checked : Boolean(marks[k]))))}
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
    </article>
  );
}

export function FieldTasks({ lesson }: { lesson: Lesson }) {
  return (
    <div className="space-y-6">
      {lesson.unrealTasks.map((task, i) => (
        <FieldTask key={task.id} lessonId={lesson.id} task={task} number={i + 1} />
      ))}
    </div>
  );
}

export function Challenges({ challenges }: { challenges: Challenge[] }) {
  return (
    <ul className="space-y-3">
      {challenges.map((c) => (
        <li key={c.id} className="rounded-lg border border-line bg-panel px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-[1rem] font-semibold text-fg"><RichText plain>{c.title}</RichText></h4>
            {c.open ? (
              <>
                <Badge tone="violet">Problema aberto</Badge>
                <span className="text-[0.8rem] text-muted">projetar, implementar, testar e defender</span>
              </>
            ) : (
              <Badge>Opcional</Badge>
            )}
          </div>
          <p className="mt-1.5 max-w-[46rem] text-[0.95rem] leading-relaxed text-fg/90">
            <RichText>{c.text}</RichText>
          </p>
          {c.open ? (
            <p className="mt-2 max-w-[46rem] text-[0.84rem] text-muted">
              Não há gabarito. Resolva sem IA e escreva uma defesa curta: a decisão tomada, a alternativa rejeitada, o custo e como você verificou.
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
