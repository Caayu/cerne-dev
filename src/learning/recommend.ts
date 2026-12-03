import type { Lesson, Question } from '@/content/schema';
import { conceptStrengths, evidence, levelOf, levelRank, type Attempt, type ConceptStrength, type Level, type LessonProgress } from './mastery';
import { DAY, isDue, type CardState } from './srs';
import { globalId } from '@/content/helpers';

/**
 * Recomendações de estudo. Tudo aqui é função pura do progresso registrado:
 * nenhuma recomendação é inventada quando não há dado que a sustente.
 */

export type RecommendationKind = 'review' | 'continue' | 'reinforce' | 'assess' | 'start';

export interface Recommendation {
  kind: RecommendationKind;
  title: string;
  /** Por que isto é o próximo passo — sempre derivado de um dado do progresso. */
  reason: string;
  to: string;
  lessonId?: string;
}

export interface LearnerSnapshot {
  lessons: Lesson[];
  /** Ordem recomendada dos ids de aula. */
  path: string[];
  progress: Record<string, LessonProgress>;
  attempts: Attempt[];
  cards: Record<string, CardState>;
  conceptNames: Record<string, string>;
  now: number;
}

export function dueCards(cards: Record<string, CardState>, now: number): CardState[] {
  return Object.values(cards)
    .filter((c) => isDue(c, now))
    .sort((a, b) => a.due - b.due);
}

export function lessonLevels(lessons: Lesson[], progress: Record<string, LessonProgress>): Record<string, Level> {
  return Object.fromEntries(lessons.map((l) => [l.id, levelOf(l, progress[l.id])]));
}

/** Pré-requisitos (aulas) ainda não ao menos estudados. */
export function unmetPrerequisites(lesson: Lesson, levels: Record<string, Level>): string[] {
  return lesson.prerequisites.flatMap((p) => (p.lessonId && levelRank[levels[p.lessonId] ?? 'none'] < levelRank.studied ? [p.lessonId] : []));
}

export function weakConcepts(strengths: Map<string, ConceptStrength>): ConceptStrength[] {
  return [...strengths.values()].filter((s) => s.status === 'weak').sort((a, b) => a.strength - b.strength);
}

/** O que falta para a aula avançar de nível, em uma frase. */
export function nextEvidence(lesson: Lesson, progress: LessonProgress | undefined): { text: string; anchor: string } {
  const e = evidence(lesson, progress);
  if (!e.studied.done) {
    const next = lesson.sections.find((s) => !progress?.sectionsSeen.includes(s.id));
    return { text: `Faltam seções: ${e.studied.detail}.`, anchor: next ? `#${next.id}` : '' };
  }
  if (!e.understood.done) return { text: `Compreensão ainda não evidenciada: ${e.understood.detail}.`, anchor: '#compreensao' };
  if (!e.practiced.done) return { text: `Prática incompleta: ${e.practiced.detail}.`, anchor: '#pratica' };
  if (!e.mastered.done) return { text: `Falta a avaliação de domínio: ${e.mastered.detail}.`, anchor: '#dominio' };
  return { text: 'Todas as evidências registradas.', anchor: '' };
}

export function recommend(s: LearnerSnapshot): Recommendation[] {
  const out: Recommendation[] = [];
  const byId = new Map(s.lessons.map((l) => [l.id, l]));
  const ordered = s.path.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
  const levels = lessonLevels(s.lessons, s.progress);

  const due = dueCards(s.cards, s.now);
  if (due.length) {
    const overdue = due.filter((c) => s.now - c.due > DAY).length;
    out.push({
      kind: 'review',
      title: `Revisar ${due.length} ${due.length === 1 ? 'cartão' : 'cartões'}`,
      reason: overdue
        ? `${overdue} ${overdue === 1 ? 'está atrasado' : 'estão atrasados'} há mais de um dia. Revisar antes de conteúdo novo protege o que já foi aprendido.`
        : 'O intervalo de repetição espaçada desses cartões venceu.',
      to: '/revisao',
    });
  }

  const strengths = conceptStrengths(s.attempts, Object.keys(s.conceptNames));
  const weak = weakConcepts(strengths);
  if (weak.length) {
    const names = weak.slice(0, 3).map((w) => s.conceptNames[w.conceptId] ?? w.conceptId);
    out.push({
      kind: 'reinforce',
      title: `Reforçar: ${names.join(', ')}`,
      reason: `Suas respostas recentes nesses conceitos ficaram abaixo de 60% (${weak.length} ${weak.length === 1 ? 'conceito' : 'conceitos'} no total). A prática cumulativa prioriza exatamente eles.`,
      to: '/revisao?modo=cumulativo',
    });
  }

  // Aulas em andamento, na ordem da trilha: continuar antes de abrir outra.
  const inProgress = ordered.filter((l) => {
    const level = levels[l.id];
    return level !== 'none' && level !== 'mastered';
  });
  for (const lesson of inProgress.slice(0, 2)) {
    const missing = nextEvidence(lesson, s.progress[lesson.id]);
    const level = levels[lesson.id];
    out.push({
      kind: level === 'practiced' ? 'assess' : 'continue',
      title: level === 'practiced' ? `Avaliação de domínio: ${lesson.title}` : `Continuar: ${lesson.title}`,
      reason: missing.text,
      to: `/aula/${lesson.id}${missing.anchor}`,
      lessonId: lesson.id,
    });
  }

  // Próxima aula ainda não iniciada cujos pré-requisitos foram ao menos estudados.
  if (inProgress.length < 2) {
    const next = ordered.find((l) => levels[l.id] === 'none' && unmetPrerequisites(l, levels).length === 0);
    if (next) {
      const first = ordered.every((l) => levels[l.id] === 'none');
      out.push({
        kind: 'start',
        title: `${first ? 'Começar por' : 'Próxima aula'}: ${next.title}`,
        reason: first
          ? 'Primeira aula da trilha. Se você já domina o assunto, faça o diagnóstico no topo da aula para avançar.'
          : next.prerequisites.some((p) => p.lessonId)
            ? 'Os pré-requisitos desta aula já foram estudados.'
            : 'Esta aula não depende de nenhuma outra.',
        to: `/aula/${next.id}`,
        lessonId: next.id,
      });
    }
  }

  return out;
}

/* ------------------------------------------------------------------ */
/* Prática cumulativa                                                  */
/* ------------------------------------------------------------------ */

export interface PoolQuestion {
  lessonId: string;
  lessonTitle: string;
  question: Question;
  globalId: string;
  weight: number;
}

/** Questões de verificação embutidas nas seções. */
export function checkQuestions(lesson: Lesson): Question[] {
  return lesson.sections.flatMap((s) => s.blocks.flatMap((b) => (b.type === 'check' ? [b.question] : [])));
}

/**
 * Monta o conjunto de onde sai a prática cumulativa: questões de aulas já
 * estudadas. As questões da avaliação de domínio só entram depois que a aula
 * foi dominada — antes disso, vê-las aqui contaminaria a avaliação.
 */
export function cumulativePool(s: Pick<LearnerSnapshot, 'lessons' | 'progress' | 'attempts' | 'now'>): PoolQuestion[] {
  const lastByQuestion = new Map<string, Attempt>();
  for (const a of s.attempts) {
    const prev = lastByQuestion.get(a.questionId);
    if (!prev || prev.at <= a.at) lastByQuestion.set(a.questionId, a);
  }
  const conceptIds = [...new Set(s.lessons.flatMap((l) => l.concepts))];
  const strengths = conceptStrengths(s.attempts, conceptIds);

  const pool: PoolQuestion[] = [];
  for (const lesson of s.lessons) {
    const level = levelOf(lesson, s.progress[lesson.id]);
    if (levelRank[level] < levelRank.studied) continue;
    const questions = [...checkQuestions(lesson), ...lesson.comprehension, ...(level === 'mastered' ? lesson.mastery : [])];
    for (const question of questions) {
      const id = globalId(lesson.id, question.id);
      const last = lastByQuestion.get(id);
      let weight = 1;
      if (!last) weight += 1;
      else {
        if (!last.correct) weight += 2;
        weight += Math.min(2, (s.now - last.at) / (7 * DAY));
      }
      const weakest = Math.min(1, ...question.concepts.map((c) => (strengths.get(c)?.attempts ? strengths.get(c)!.strength : 1)));
      weight += (1 - weakest) * 3;
      pool.push({ lessonId: lesson.id, lessonTitle: lesson.title, question, globalId: id, weight });
    }
  }
  return pool;
}

/** Sorteio ponderado sem reposição, determinístico para uma mesma semente. */
export function drawCumulative(pool: PoolQuestion[], size: number, seed: number): PoolQuestion[] {
  let state = seed >>> 0 || 1;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  const rest = [...pool];
  const out: PoolQuestion[] = [];
  while (out.length < size && rest.length) {
    const total = rest.reduce((sum, q) => sum + q.weight, 0);
    let pick = random() * total;
    let index = 0;
    for (; index < rest.length - 1; index++) {
      pick -= rest[index].weight;
      if (pick <= 0) break;
    }
    out.push(rest.splice(index, 1)[0]);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Histórico                                                           */
/* ------------------------------------------------------------------ */

export interface DaySummary {
  key: string;
  date: Date;
  ms: number;
  questions: number;
  reviews: number;
}

/** Os últimos `days` dias, do mais antigo ao mais recente, incluindo dias sem estudo. */
export function recentDays(
  history: Record<string, { ms: number; questions: number; reviews: number }>,
  days: number,
  now: number,
  keyOf: (time: number) => string,
): DaySummary[] {
  const out: DaySummary[] = [];
  const today = new Date(now);
  today.setHours(12, 0, 0, 0);
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(today.getTime() - i * DAY);
    const key = keyOf(date.getTime());
    const log = history[key];
    out.push({ key, date, ms: log?.ms ?? 0, questions: log?.questions ?? 0, reviews: log?.reviews ?? 0 });
  }
  return out;
}

export function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60000);
  if (minutes < 1) return ms > 0 ? '< 1 min' : '0 min';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
