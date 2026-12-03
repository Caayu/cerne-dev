import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { getDebugDemo, suggestedLine, type DebugDemo } from '@/content/debugDemos';
import { Workbench } from '@/features/debugger/Workbench';
import NotFoundPage from '@/pages/NotFoundPage';
import { useStore } from '@/storage/store';
import { RichText } from '@/ui/RichText';

const draftId = (demo: DebugDemo, path: string) => `debug-demo/${demo.id}/${path}`;

function Guide({ demo }: { demo: DebugDemo }) {
  return (
    <div className="grid gap-x-8 gap-y-3 px-3 py-2.5 text-[0.84rem] leading-relaxed xl:grid-cols-2">
      <div className="space-y-3">
        <section>
          <h2 className="label mb-0.5">Objetivo</h2>
          <p className="text-fg">
            <RichText plain>{demo.objective}</RichText>
          </p>
        </section>
        <section>
          <h2 className="label mb-0.5">Breakpoints sugeridos</h2>
          <ul className="space-y-1 text-muted">
            {demo.breakpoints.map((b) => (
              <li key={b.file + b.at}>
                <span className="font-mono text-[0.76rem] text-accent">
                  {b.file}:{suggestedLine(demo, b)}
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
            {demo.observe.map((o) => (
              <li key={o}>
                <RichText plain>{o}</RichText>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="label mb-0.5">Investigue</h2>
          <ol className="list-decimal space-y-1 pl-5 text-fg marker:text-faint">
            {demo.questions.map((q) => (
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

function DemoWorkbench({ demo }: { demo: DebugDemo }) {
  const drafts = useStore((s) => s.drafts);
  const setDraft = useStore((s) => s.setDraft);
  const files = useMemo(() => demo.files.map((f) => ({ path: f.path, content: drafts[draftId(demo, f.path)] ?? f.content })), [demo, drafts]);
  const original = (path: string) => demo.files.find((f) => f.path === path)!.content;
  const edited = files.some((f) => f.content !== original(f.path));
  const subject = useMemo(() => ({ id: `debug-demo/${demo.id}`, title: demo.title }), [demo]);
  // As linhas sugeridas são as do código original: só valem enquanto ele não foi editado.
  const suggested = useMemo(() => (edited ? [] : demo.breakpoints.map((b) => ({ file: b.file, line: suggestedLine(demo, b) }))), [demo, edited]);
  return (
    <Workbench
      subject={subject}
      back={{ to: '/debugger', label: 'Voltar ao catálogo' }}
      files={files}
      onChange={(path, content) => setDraft(draftId(demo, path), content === original(path) ? null : content)}
      onRestore={edited ? () => demo.files.forEach((f) => setDraft(draftId(demo, f.path), null)) : undefined}
      stdins={[{ label: 'Padrão', stdin: demo.stdin ?? '' }]}
      suggested={suggested}
      guide={<Guide demo={demo} />}
    />
  );
}

export default function DebuggerDemoPage() {
  const { demoId } = useParams();
  const demo = getDebugDemo(demoId);
  return demo ? <DemoWorkbench key={demo.id} demo={demo} /> : <NotFoundPage />;
}
