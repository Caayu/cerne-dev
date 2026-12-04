import { useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { getDebugDemo, suggestedLine, type DebugDemo } from '@/content/debugDemos';
import { GuideView } from '@/features/debugger/GuideView';
import { Workbench } from '@/features/debugger/Workbench';
import NotFoundPage from '@/pages/NotFoundPage';
import { useStore } from '@/storage/store';
import { allEntries, experimentPath } from '@/workbenches/catalog';
import { useLessonReturn } from '@/app/lessonReturn';

const draftId = (demo: DebugDemo, path: string) => `debug-demo/${demo.id}/${path}`;

function DemoWorkbench({ demo }: { demo: DebugDemo }) {
  const drafts = useStore((s) => s.drafts);
  const setDraft = useStore((s) => s.setDraft);
  const files = useMemo(() => demo.files.map((f) => ({ path: f.path, content: drafts[draftId(demo, f.path)] ?? f.content })), [demo, drafts]);
  const original = (path: string) => demo.files.find((f) => f.path === path)!.content;
  const edited = files.some((f) => f.content !== original(f.path));
  const subject = useMemo(() => ({ id: `debug-demo/${demo.id}`, title: demo.title }), [demo]);
  // As linhas sugeridas são as do código original: só valem enquanto ele não foi editado.
  const suggested = useMemo(() => (edited ? [] : demo.breakpoints.map((b) => ({ file: b.file, line: suggestedLine(demo, b) }))), [demo, edited]);
  // Só um experimento do catálogo pode ser o destino de volta.
  const from = useSearchParams()[0].get('de');
  const experiment = allEntries().find((e) => experimentPath(e.bench.id, e.entry.id) === from);
  // Aberta por uma aula: a volta é para o ponto da aula.
  const lesson = useLessonReturn();
  return (
    <Workbench
      subject={subject}
      back={lesson ?? (experiment ? { to: from!, label: `Voltar ao experimento: ${experiment.entry.title}` } : { to: '/debugger', label: 'Voltar ao catálogo' })}
      files={files}
      onChange={(path, content) => setDraft(draftId(demo, path), content === original(path) ? null : content)}
      onRestore={edited ? () => demo.files.forEach((f) => setDraft(draftId(demo, f.path), null)) : undefined}
      stdins={[{ label: 'Padrão', stdin: demo.stdin ?? '' }]}
      suggested={suggested}
      guide={<GuideView objective={demo.objective} breakpoints={demo.breakpoints.map((b) => ({ file: b.file, line: suggestedLine(demo, b), why: b.why }))} observe={demo.observe} questions={demo.questions} />}
    />
  );
}

export default function DebuggerDemoPage() {
  const { demoId } = useParams();
  const demo = getDebugDemo(demoId);
  return demo ? <DemoWorkbench key={demo.id} demo={demo} /> : <NotFoundPage />;
}
