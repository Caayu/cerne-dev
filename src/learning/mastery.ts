import type { Lesson } from '@/content/schema';

/**
 * Modelo de domínio.
 *
 * Abrir ou ler uma aula não prova nada. O domínio é inferido de quatro
 * evidências independentes, cada uma com sua própria fonte:
 *
 *   estudada     todas as seções de conteúdo foram percorridas
 *   compreendida ≥ 80% nos exercícios de compreensão (todos respondidos)
 *   praticada    exercícios de programação concluídos e práticas de campo evidenciadas
 *   dominada     ≥ 85% na avaliação de domínio (a tentativa mais recente)
 *
 * O teste diagnóstico é a própria avaliação de domínio feita antes do estudo:
 * passar marca a aula como dominada sem exigir as demais evidências.
 */

export const UNDERSTOOD_THRESHOLD = 0.8;
export const MASTERY_THRESHOLD = 0.85;

export interface AnswerRecord {
  score: number;
  correct: boolean;
  at: number;
  attempts: number;
}

/** Dicas abertas e se a solução foi mostrada. Só cresce. */
export interface ExerciseAssist {
  hints: number;
  solution: boolean;
}

export function mergeAssist(a: ExerciseAssist | undefined, b: ExerciseAssist | undefined): ExerciseAssist | undefined {
  if (!a || !b) return a ?? b;
  return { hints: Math.max(a.hints, b.hints), solution: a.solution || b.solution };
}

export interface ExerciseRecord {
  /** verified: saída conferida por compilação real. self: autoavaliado contra os requisitos. */
  status: 'verified' | 'self' | 'attempted';
  at: number;
  criteria?: boolean[];
  /**
   * Ajuda usada até este registro: dicas abertas e se a solução foi mostrada. Ausente em registros anteriores à
   * Fase 4 — nesse caso a independência é desconhecida, e não presumida.
   */
  assist?: ExerciseAssist;
  /** Já houve uma verificação real sem dica e sem solução vista. Nunca volta a `false`. */
  independent?: boolean;
}

export interface TaskRecord {
  evidence: boolean[];
  at: number;
}

export interface MasteryAttempt {
  at: number;
  score: number;
  byConcept: Record<string, number>;
  /** Feita antes de estudar a aula (para avançar sobre o que já se domina). */
  diagnostic: boolean;
}

export interface LessonProgress {
  lessonId: string;
  startedAt?: number;
  lastVisitedAt?: number;
  timeMs: number;
  sectionsSeen: string[];
  /** Última resposta a cada questão de verificação/compreensão (id local). */
  answers: Record<string, AnswerRecord>;
  exercises: Record<string, ExerciseRecord>;
  /**
   * Ajuda aberta por exercício (Fase 4), registrada no momento em que é aberta, mesmo sem nenhuma execução. Não é
   * um registro do exercício: só entra em `exercises[id].assist` quando chega um resultado real.
   */
  assists?: Record<string, ExerciseAssist>;
  tasks: Record<string, TaskRecord>;
  masteryAttempts: MasteryAttempt[];
}

export function emptyProgress(lessonId: string): LessonProgress {
  return { lessonId, timeMs: 0, sectionsSeen: [], answers: {}, exercises: {}, tasks: {}, masteryAttempts: [] };
}

export type Level = 'none' | 'started' | 'studied' | 'understood' | 'practiced' | 'mastered';

export const levelLabel: Record<Level, string> = {
  none: 'Não iniciada',
  started: 'Em estudo',
  studied: 'Estudada',
  understood: 'Compreendida',
  practiced: 'Praticada',
  mastered: 'Dominada',
};

export const levelRank: Record<Level, number> = { none: 0, started: 1, studied: 2, understood: 3, practiced: 4, mastered: 5 };

export interface EvidenceItem {
  /** 0–1: quanto desta evidência já existe. */
  value: number;
  done: boolean;
  detail: string;
}

export interface Evidence {
  studied: EvidenceItem;
  understood: EvidenceItem;
  practiced: EvidenceItem;
  mastered: EvidenceItem;
}

function exerciseDone(record: ExerciseRecord | undefined, requirements: number): boolean {
  if (!record) return false;
  if (record.status === 'verified') return true;
  if (record.status === 'self') return (record.criteria?.filter(Boolean).length ?? 0) >= requirements;
  return false;
}

export function evidence(lesson: Lesson, progress: LessonProgress | undefined): Evidence {
  const p = progress ?? emptyProgress(lesson.id);

  const seen = lesson.sections.filter((s) => p.sectionsSeen.includes(s.id)).length;
  const studiedValue = lesson.sections.length ? seen / lesson.sections.length : 0;

  const answered = lesson.comprehension.filter((q) => p.answers[q.id]);
  const comprehensionScore = lesson.comprehension.length
    ? lesson.comprehension.reduce((sum, q) => sum + (p.answers[q.id]?.score ?? 0), 0) / lesson.comprehension.length
    : 0;
  const allAnswered = answered.length === lesson.comprehension.length && lesson.comprehension.length > 0;

  const requiredTasks = lesson.unrealTasks.filter((t) => !t.optional);
  const exercisesDone = lesson.exercises.filter((e) => exerciseDone(p.exercises[e.id], e.requirements.length)).length;
  const tasksDone = requiredTasks.filter((t) => {
    const marks = p.tasks[t.id]?.evidence ?? [];
    return t.evidence.every((_, i) => marks[i]);
  }).length;
  const practiceTotal = lesson.exercises.length + requiredTasks.length;
  const practicedValue = practiceTotal ? (exercisesDone + tasksDone) / practiceTotal : 0;

  const last = p.masteryAttempts[p.masteryAttempts.length - 1];
  const masteryScore = last?.score ?? 0;

  return {
    studied: {
      value: studiedValue,
      done: studiedValue >= 1,
      detail: `${seen} de ${lesson.sections.length} seções percorridas`,
    },
    understood: {
      value: Math.min(1, comprehensionScore / UNDERSTOOD_THRESHOLD),
      done: allAnswered && comprehensionScore >= UNDERSTOOD_THRESHOLD,
      detail: answered.length
        ? `${Math.round(comprehensionScore * 100)}% em compreensão (${answered.length}/${lesson.comprehension.length} respondidas; mínimo ${UNDERSTOOD_THRESHOLD * 100}%)`
        : 'Exercícios de compreensão não respondidos',
    },
    practiced: {
      value: practicedValue,
      done: practiceTotal > 0 && exercisesDone + tasksDone === practiceTotal,
      detail: `${exercisesDone}/${lesson.exercises.length} exercícios de programação · ${tasksDone}/${requiredTasks.length} práticas de campo`,
    },
    mastered: {
      value: Math.min(1, masteryScore / MASTERY_THRESHOLD),
      done: Boolean(last) && masteryScore >= MASTERY_THRESHOLD,
      detail: last
        ? `${Math.round(masteryScore * 100)}% na ${last.diagnostic ? 'avaliação diagnóstica' : 'avaliação de domínio'} mais recente (mínimo ${MASTERY_THRESHOLD * 100}%)`
        : 'Avaliação de domínio não realizada',
    },
  };
}

export function levelOf(lesson: Lesson, progress: LessonProgress | undefined): Level {
  if (!progress) return 'none';
  const e = evidence(lesson, progress);
  if (e.mastered.done) return 'mastered';
  if (e.understood.done && e.practiced.done) return 'practiced';
  if (e.understood.done) return 'understood';
  if (e.studied.done) return 'studied';
  const touched =
    progress.sectionsSeen.length > 0 ||
    Object.keys(progress.answers).length > 0 ||
    Object.keys(progress.exercises).length > 0 ||
    progress.masteryAttempts.length > 0;
  return touched ? 'started' : 'none';
}

/** A aula foi dominada por diagnóstico, sem as demais evidências? */
export function masteredByDiagnostic(lesson: Lesson, progress: LessonProgress | undefined): boolean {
  if (!progress) return false;
  const last = progress.masteryAttempts[progress.masteryAttempts.length - 1];
  const e = evidence(lesson, progress);
  return Boolean(last?.diagnostic) && e.mastered.done && !e.practiced.done;
}

/* ------------------------------------------------------------------ */
/* Competência por conceito                                            */
/* ------------------------------------------------------------------ */

/** `investigation`: previsão e verificação de uma investigação dos Workbenches (id `workbench:…`). */
export type AttemptContext = 'check' | 'comprehension' | 'mastery' | 'diagnostic' | 'cumulative' | 'investigation';

export interface Attempt {
  at: number;
  lessonId: string;
  /** Id global: `${lessonId}/${questionId}`. */
  questionId: string;
  concepts: string[];
  score: number;
  correct: boolean;
  context: AttemptContext;
}

export type ConceptStatus = 'unknown' | 'weak' | 'developing' | 'strong';

export interface ConceptStrength {
  conceptId: string;
  /** Média das tentativas, ponderada para dar mais peso às recentes. */
  strength: number;
  attempts: number;
  lastAt?: number;
  status: ConceptStatus;
}

const RECENCY_DECAY = 0.65;

export function conceptStrengths(attempts: Attempt[], conceptIds: string[]): Map<string, ConceptStrength> {
  const byConcept = new Map<string, Attempt[]>();
  for (const a of attempts) {
    for (const c of a.concepts) {
      const list = byConcept.get(c) ?? [];
      list.push(a);
      byConcept.set(c, list);
    }
  }
  const out = new Map<string, ConceptStrength>();
  for (const id of conceptIds) {
    const list = (byConcept.get(id) ?? []).slice().sort((a, b) => b.at - a.at);
    if (!list.length) {
      out.set(id, { conceptId: id, strength: 0, attempts: 0, status: 'unknown' });
      continue;
    }
    let weight = 1;
    let total = 0;
    let weights = 0;
    for (const a of list) {
      total += a.score * weight;
      weights += weight;
      weight *= RECENCY_DECAY;
    }
    const strength = total / weights;
    const status: ConceptStatus = list.length < 2 ? 'developing' : strength >= 0.8 ? 'strong' : strength < 0.6 ? 'weak' : 'developing';
    out.set(id, { conceptId: id, strength, attempts: list.length, lastAt: list[0].at, status });
  }
  return out;
}
