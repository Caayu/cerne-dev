import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import type { CodeExercise } from '@/content/schema';
import { globalId } from '@/content/helpers';
import { lessons } from '@/content/lessons';
import { Workbench } from '@/features/debugger/Workbench';
import { casesFor } from '@/features/editor/exerciseCases';
import { exerciseSubject } from '@/features/editor/exerciseRequest';
import NotFoundPage from '@/pages/NotFoundPage';
import { useStore } from '@/storage/store';

/** O mesmo rascunho do editor da aula: nada do exercício é alterado e nenhum progresso é registrado. */
function ExerciseWorkbench({ lessonId, exercise }: { lessonId: string; exercise: CodeExercise }) {
  const id = globalId(lessonId, exercise.id);
  const draft = useStore((s) => s.drafts[id]);
  const setDraft = useStore((s) => s.setDraft);
  const source = draft ?? exercise.starter;
  const files = useMemo(() => [{ path: 'main.cpp', content: source }], [source]);
  const subject = useMemo(() => exerciseSubject(lessonId, exercise), [lessonId, exercise]);
  const stdins = useMemo(() => casesFor(exercise).map((c) => ({ label: c.label, stdin: c.stdin })), [exercise]);
  return (
    <Workbench
      subject={subject}
      back={{ to: `/aula/${lessonId}`, label: 'Voltar à aula' }}
      files={files}
      onChange={(_, content) => setDraft(id, content === exercise.starter ? null : content)}
      stdins={stdins.length ? stdins : [{ label: 'Sem entrada', stdin: '' }]}
    />
  );
}

export default function DebuggerExercisePage() {
  const { lessonId, exerciseId } = useParams();
  const exercise = lessons.find((l) => l.id === lessonId)?.exercises.find((e) => e.id === exerciseId);
  return exercise?.target === 'cpp' ? <ExerciseWorkbench key={`${lessonId}/${exerciseId}`} lessonId={lessonId!} exercise={exercise} /> : <NotFoundPage />;
}
