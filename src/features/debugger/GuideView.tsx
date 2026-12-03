import type { Inline } from '@/content/schema';
import { RichText } from '@/ui/RichText';

/** Roteiro de um programa: objetivo, breakpoints sugeridos, o que observar e o que investigar. */
export function GuideView({ objective, breakpoints, observe, questions }: { objective: Inline; breakpoints: { file: string; line: number; why: Inline }[]; observe: Inline[]; questions: Inline[] }) {
  return (
    <div className="grid gap-x-8 gap-y-3 px-3 py-2.5 text-[0.84rem] leading-relaxed xl:grid-cols-2">
      <div className="space-y-3">
        <section>
          <h2 className="label mb-0.5">Objetivo</h2>
          <p className="text-fg">
            <RichText plain>{objective}</RichText>
          </p>
        </section>
        <section>
          <h2 className="label mb-0.5">Breakpoints sugeridos</h2>
          <ul className="space-y-1 text-muted">
            {breakpoints.map((b) => (
              <li key={`${b.file}:${b.line}`}>
                <span className="font-mono text-[0.76rem] text-accent">
                  {b.file}:{b.line}
                </span>{' '}
                <RichText plain>{b.why}</RichText>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="space-y-3">
        <section>
          <h2 className="label mb-0.5">O que observar</h2>
          <ul className="list-disc space-y-1 pl-4 text-muted marker:text-faint">
            {observe.map((o) => (
              <li key={o}>
                <RichText plain>{o}</RichText>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="label mb-0.5">Investigue</h2>
          <ol className="list-decimal space-y-1 pl-5 text-fg marker:text-faint">
            {questions.map((q) => (
              <li key={q}>
                <RichText plain>{q}</RichText>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
