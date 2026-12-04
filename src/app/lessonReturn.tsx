import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getLesson } from '@/content/lessons';

/**
 * Volta de uma atividade (Workbench, Debugger, Performance Lab) para o ponto da aula que a abriu: `?voltar=/aula/<id>#<seção>`.
 * Só um endereço de aula existente é aceito; qualquer outro valor é ignorado (nada de redirecionamento arbitrário).
 */
const RETURN = /^\/aula\/([a-z0-9-]+)(#[a-z0-9-]+)?$/;

export function lessonReturn(value: string | null): { to: string; label: string } | null {
  const match = value ? RETURN.exec(value) : null;
  const lesson = match ? getLesson(match[1]) : undefined;
  return lesson ? { to: value!, label: `Voltar à aula: ${lesson.title}` } : null;
}

/** Endereço de uma atividade com a volta para a aula. */
export function withReturn(route: string, lessonId: string, sectionId: string): string {
  return `${route}?voltar=${encodeURIComponent(`/aula/${lessonId}#${sectionId}`)}`;
}

export function useLessonReturn() {
  return lessonReturn(useSearchParams()[0].get('voltar'));
}

/** Link de volta, quando a página foi aberta a partir de uma aula. */
export function ReturnToLesson() {
  const back = useLessonReturn();
  if (!back) return null;
  return (
    <p className="mb-3 text-[0.84rem]">
      <Link to={back.to} className="inline-flex items-center gap-1.5 text-accent hover:text-fg">
        <ArrowLeft size={13} aria-hidden /> {back.label}
      </Link>
    </p>
  );
}
