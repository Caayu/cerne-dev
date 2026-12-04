import type { Block, CalloutTone, Lesson } from '@/content/schema';
import { getTerm } from '@/content/glossary';
import { activityKindLabel, activityRoute, findActivity } from '@/content/activities';
import { withReturn } from '@/app/lessonReturn';
import { Link } from 'react-router-dom';
import { PracticeQuestion } from '@/features/assessment/PracticeQuestion';
import { LabHost } from '@/labs/shared/LabHost';
import { useStore } from '@/storage/store';
import { CodeBlock } from '@/ui/code/CodeBlock';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import { RichText } from '@/ui/RichText';

const CALLOUT: Record<CalloutTone, { label: string; border: string; text: string }> = {
  note: { label: 'Nota', border: 'border-line-strong', text: 'text-muted' },
  insight: { label: 'Ideia central', border: 'border-accent', text: 'text-accent' },
  pitfall: { label: 'Armadilha', border: 'border-warn', text: 'text-warn' },
  warning: { label: 'Risco', border: 'border-danger', text: 'text-danger' },
  bridge: { label: 'Ponte com TypeScript', border: 'border-violet', text: 'text-violet' },
  unreal: { label: 'Na Unreal', border: 'border-accent', text: 'text-accent' },
  cost: { label: 'Custo', border: 'border-teal', text: 'text-teal' },
  industry: { label: 'Na indústria', border: 'border-info', text: 'text-info' },
  english: { label: 'Vocabulário', border: 'border-teal', text: 'text-teal' },
  simplification: { label: 'Simplificação', border: 'border-line-strong', text: 'text-muted' },
};

/** Blocos que precisam de mais largura que a coluna de leitura. */
export function isWide(block: Block): boolean {
  return block.type === 'lab' || block.type === 'compare' || (block.type === 'figure' && Boolean(block.wide)) || (block.type === 'table' && block.head.length > 3);
}

function CheckBlock({ lesson, block }: { lesson: Lesson; block: Extract<Block, { type: 'check' }> }) {
  const previous = useStore((s) => s.lessons[lesson.id]?.answers[block.question.id]);
  const recordAnswer = useStore((s) => s.recordAnswer);
  return (
    <div className="my-6">
      <p className="label mb-2">Verificação rápida — responda antes de continuar</p>
      <PracticeQuestion
        question={block.question}
        previous={previous}
        compact
        onGraded={(g) => recordAnswer(lesson, block.question.id, block.question.concepts, g.score, g.correct, 'check')}
      />
    </div>
  );
}

export function BlockView({ block, lesson, figureId }: { block: Block; lesson: Lesson; figureId: string }) {
  switch (block.type) {
    case 'p':
      return (
        <p className="my-4">
          <RichText>{block.text}</RichText>
        </p>
      );
    case 'h':
      return <h3 className="mt-8 mb-2 text-[1.12rem] font-semibold tracking-[-0.005em] text-fg">{block.text}</h3>;
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return (
        <Tag className={`my-4 space-y-1.5 pl-5 ${block.ordered ? 'list-decimal' : 'list-disc'} marker:text-faint`}>
          {block.items.map((item, i) => (
            <li key={i} className="pl-1">
              <RichText>{item}</RichText>
            </li>
          ))}
        </Tag>
      );
    }
    case 'code': {
      const { type: _type, ...sample } = block;
      return <CodeBlock {...sample} />;
    }
    case 'compare':
      return (
        <div className="my-6">
          <div className="grid gap-3 lg:grid-cols-2">
            {[block.left, block.right].map((side, i) => {
              const { label, ...sample } = side;
              return (
                <div key={i} className="min-w-0">
                  <p className="label mb-1.5 text-muted">{label}</p>
                  <CodeBlock {...sample} className="!my-0" />
                </div>
              );
            })}
          </div>
          {block.note ? (
            <p className="mt-2.5 max-w-[44rem] text-[0.92rem] leading-relaxed text-muted">
              <RichText>{block.note}</RichText>
            </p>
          ) : null}
        </div>
      );
    case 'callout': {
      const tone = CALLOUT[block.tone];
      return (
        <aside className={`my-5 border-l-2 ${tone.border} bg-panel py-3 pr-4 pl-4`}>
          <p className={`label mb-1 ${tone.text}`}>
            {tone.label}
            {block.title ? <span className="ml-2 tracking-normal text-fg normal-case"><RichText plain>{block.title}</RichText></span> : null}
          </p>
          <p className="text-[0.98rem] leading-relaxed text-fg/90">
            <RichText>{block.text}</RichText>
          </p>
          {block.items ? (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[0.95rem] leading-relaxed text-fg/90 marker:text-faint">
              {block.items.map((item, i) => (
                <li key={i}>
                  <RichText>{item}</RichText>
                </li>
              ))}
            </ul>
          ) : null}
        </aside>
      );
    }
    case 'figure': {
      const Figure = block.render;
      return (
        <figure className="my-7">
          <div className="overflow-x-auto rounded-md border border-line bg-panel p-4">
            <ErrorBoundary what="a figura">
              <Figure id={figureId} />
            </ErrorBoundary>
          </div>
          <figcaption className="mt-2 max-w-[44rem] text-[0.86rem] leading-relaxed text-muted">
            <RichText>{block.caption}</RichText>
            {block.simplified ? (
              <span className="mt-1 block text-faint">
                <span className="label mr-1.5">Simplificação</span>
                <RichText>{block.simplified}</RichText>
              </span>
            ) : null}
          </figcaption>
        </figure>
      );
    }
    case 'lab':
      return <LabHost labId={block.labId} />;
    case 'check':
      return <CheckBlock lesson={lesson} block={block} />;
    case 'table':
      return (
        <figure className="my-6">
          <div className="overflow-x-auto rounded-md border border-line">
            <table className="w-full border-collapse text-left text-[0.9rem]">
              <thead>
                <tr className="border-b border-line bg-raised/60">
                  {block.head.map((h, i) => (
                    <th key={i} scope="col" className="px-3 py-2 font-mono text-2xs font-medium tracking-wide text-muted uppercase [&_code]:tracking-normal [&_code]:normal-case">
                      <RichText plain>{h}</RichText>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, r) => (
                  <tr key={r} className="border-b border-line last:border-0">
                    {row.map((cell, c) => (
                      <td key={c} className={`px-3 py-2 align-top leading-relaxed ${c === 0 ? 'text-fg [&_code]:whitespace-nowrap' : 'text-fg/85'}`}>
                        <RichText>{cell}</RichText>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {block.caption ? (
            <figcaption className="mt-2 text-[0.86rem] text-muted">
              <RichText>{block.caption}</RichText>
            </figcaption>
          ) : null}
        </figure>
      );
    case 'steps':
      return (
        <ol className="my-5 space-y-0">
          {block.items.map((step, i) => (
            <li key={i} className="relative flex gap-3.5 pb-4 last:pb-0">
              {i < block.items.length - 1 ? <span className="absolute top-6 bottom-0 left-[0.6875rem] w-px bg-line" aria-hidden /> : null}
              <span className="z-10 flex h-[1.375rem] w-[1.375rem] shrink-0 items-center justify-center rounded-full border border-line-strong bg-canvas font-mono text-2xs text-muted tabular">
                {i + 1}
              </span>
              <div className="min-w-0">
                <p className="font-medium text-fg"><RichText plain>{step.title}</RichText></p>
                <p className="mt-0.5 text-[0.97rem] leading-relaxed text-fg/85">
                  <RichText>{step.text}</RichText>
                </p>
              </div>
            </li>
          ))}
        </ol>
      );
    case 'activity': {
      const activity = findActivity(block.kind, block.id);
      if (!activity) return null;
      const section = lesson.sections.find((s) => s.blocks.includes(block))?.id ?? '';
      return (
        <aside className="my-5 rounded-md border border-line bg-panel px-4 py-3">
          <p className="label mb-1">Atividade · {activityKindLabel[activity.kind]}</p>
          <p className="text-[0.97rem] leading-relaxed text-fg/90">
            <RichText>{block.text}</RichText>
          </p>
          <p className="mt-2 text-[0.9rem]">
            <Link to={withReturn(activityRoute(activity), lesson.id, section)} className="link">
              Abrir “{activity.title}”
            </Link>
            <span className="ml-2 text-faint">A página da atividade tem um link de volta para este ponto da aula.</span>
          </p>
        </aside>
      );
    }
    case 'define': {
      const term = getTerm(block.termId);
      if (!term) return null;
      return (
        <aside className="my-5 rounded-md border border-line bg-panel px-4 py-3">
          <p className="label mb-1">Definição</p>
          <p className="font-mono text-[0.95rem] text-fg">
            {term.term}
            {term.pt ? <span className="ml-2 font-sans text-[0.88rem] text-faint">{term.pt}</span> : null}
          </p>
          <p className="mt-1 text-[0.97rem] leading-relaxed text-fg/90">
            <RichText>{term.definition}</RichText>
          </p>
          {term.usage ? (
            <p className="mt-2 text-[0.88rem] text-muted" lang="en">
              <span className="label mr-2">Em uso</span>
              <em>{term.usage}</em>
            </p>
          ) : null}
        </aside>
      );
    }
  }
}
