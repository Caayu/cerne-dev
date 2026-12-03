import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Page } from '@/app/Shell';
import { isProduced, producedLesson } from '@/app/progress';
import { useStudyTimer } from '@/features/lesson/hooks';
import { labById } from '@/labs/registry';
import { LabHost } from '@/labs/shared/LabHost';
import { EmptyState } from '@/ui/primitives';

export default function LabPage() {
  const { labId = '' } = useParams();
  const lab = labById.get(labId);
  const available = lab && isProduced(lab.lessonId);
  const lesson = lab ? producedLesson(lab.lessonId) : undefined;
  useStudyTimer(available ? lab.lessonId : null);

  return (
    <Page wide>
      <p className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-[0.84rem]">
        <Link to="/laboratorios" className="inline-flex items-center gap-1.5 text-muted hover:text-fg">
          <ArrowLeft size={13} aria-hidden /> Todos os laboratórios
        </Link>
        {lesson ? (
          <span className="text-faint">
            Parte da aula{' '}
            <Link to={`/aula/${lesson.id}`} className="link">
              {lesson.title}
            </Link>
          </span>
        ) : null}
      </p>
      {available ? (
        <LabHost labId={labId} standalone />
      ) : (
        <EmptyState title="Laboratório não encontrado">
          Não há laboratório disponível com o identificador “{labId}”.
        </EmptyState>
      )}
    </Page>
  );
}
