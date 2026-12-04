/**
 * FIXTURES DE TESTE — perfis sintéticos de estudantes. Nada aqui é dado real de um aluno, nem é usado fora dos
 * testes. Cada perfil é montado só com registros que a plataforma grava (tentativas, exercícios, cartões); nenhum
 * conhecimento é atribuído sem evidência registrada.
 */
import type { Lesson } from '@/content/schema';
import type { Attempt, LessonProgress } from '../mastery';
import { emptyProgress } from '../mastery';
import { newCard, review, type CardState } from '../srs';
import { DAY } from '../srs';

export interface StudentFixture {
  /** Rótulo explícito de fixture. */
  label: string;
  progress: Record<string, LessonProgress>;
  attempts: Attempt[];
  cards: Record<string, CardState>;
}

export const T0 = Date.UTC(2026, 0, 5, 12);

/** Iniciante sem nenhum conhecimento de C++: nada registrado. */
export function beginner(): StudentFixture {
  return { label: 'fixture: iniciante sem C++', progress: {}, attempts: [], cards: {} };
}

/** Marca uma aula como percorrida (todas as seções vistas). Percorrer não é evidência de domínio. */
export function studied(lesson: Lesson, at: number): LessonProgress {
  return { ...emptyProgress(lesson.id), startedAt: at, lastVisitedAt: at, sectionsSeen: lesson.sections.map((s) => s.id) };
}

/** Responde a todas as questões de compreensão de uma aula, com o acerto pedido. */
export function answerComprehension(lesson: Lesson, at: number, correct: (questionId: string) => boolean): Attempt[] {
  return lesson.comprehension.map((q, i) => {
    const ok = correct(q.id);
    return { at: at + i * 60_000, lessonId: lesson.id, questionId: `${lesson.id}/${q.id}`, concepts: q.concepts, score: ok ? 1 : 0, correct: ok, context: 'comprehension' as const };
  });
}

/**
 * Desenvolvedor web experiente, iniciante em C++: percorreu e acertou a compreensão das primeiras aulas da
 * introdução (o que um programador transfere de outra linguagem). Nada de memória, ponteiros ou ownership:
 * nenhuma evidência foi registrada nesses conceitos, e o modelo não deve presumir que ele os conheça.
 */
export function webDeveloper(lessons: Lesson[], intro: string[]): StudentFixture {
  const progress: Record<string, LessonProgress> = {};
  const attempts: Attempt[] = [];
  let at = T0;
  for (const id of intro) {
    const lesson = lessons.find((l) => l.id === id)!;
    progress[id] = studied(lesson, at);
    attempts.push(...answerComprehension(lesson, at, () => true));
    at += DAY;
  }
  return { label: 'fixture: desenvolvedor web, iniciante em C++', progress, attempts, cards: {} };
}

/** Cartões revisados com uma sequência de respostas, a partir de `at`. */
export function reviewedCard(id: string, at: number, ratings: Parameters<typeof review>[1][]): CardState {
  let card = newCard(id, at);
  let now = at;
  for (const r of ratings) {
    card = review(card, r, now);
    now = card.due;
  }
  return card;
}
