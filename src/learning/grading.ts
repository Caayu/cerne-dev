import type { Question } from '@/content/schema';

/** Resposta do aluno a uma questão, uma variante por formato. */
export type Answer =
  | { kind: 'choice'; index: number }
  | { kind: 'multi'; indices: number[] }
  | { kind: 'predict'; text: string }
  | { kind: 'order'; items: string[]; /** false enquanto o aluno não moveu nenhum item da ordem inicial embaralhada. */ touched?: boolean }
  | { kind: 'lines'; lines: number[] }
  | { kind: 'open'; text: string; rubric: boolean[] };

export interface Grade {
  /** 0–1. Crédito parcial existe, mas só `correct` conta como acerto. */
  score: number;
  correct: boolean;
}

export function normalizeAnswer(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.;]+$/, '');
}

/** Aproveitamento mínimo da rubrica para uma resposta aberta contar como acerto. */
export const OPEN_PASS = 0.75;

function setScore(chosen: number[], correct: number[]): Grade {
  const want = new Set(correct);
  const got = new Set(chosen);
  let hits = 0;
  let wrong = 0;
  got.forEach((i) => (want.has(i) ? (hits += 1) : (wrong += 1)));
  const exact = wrong === 0 && hits === want.size;
  return { score: exact ? 1 : Math.max(0, (hits - wrong) / want.size), correct: exact };
}

export function grade(question: Question, answer: Answer): Grade {
  if (question.kind !== answer.kind) return { score: 0, correct: false };
  switch (question.kind) {
    case 'choice': {
      const a = answer as Extract<Answer, { kind: 'choice' }>;
      const ok = Boolean(question.options[a.index]?.correct);
      return { score: ok ? 1 : 0, correct: ok };
    }
    case 'multi': {
      const a = answer as Extract<Answer, { kind: 'multi' }>;
      const correct = question.options.flatMap((o, i) => (o.correct ? [i] : []));
      return setScore(a.indices, correct);
    }
    case 'predict': {
      const a = answer as Extract<Answer, { kind: 'predict' }>;
      const ok = question.accept.some((x) => normalizeAnswer(x) === normalizeAnswer(a.text));
      return { score: ok ? 1 : 0, correct: ok };
    }
    case 'order': {
      const a = answer as Extract<Answer, { kind: 'order' }>;
      const inPlace = question.items.filter((item, i) => a.items[i] === item).length;
      const exact = inPlace === question.items.length && a.items.length === question.items.length;
      return { score: exact ? 1 : (inPlace / question.items.length) * 0.5, correct: exact };
    }
    case 'lines': {
      const a = answer as Extract<Answer, { kind: 'lines' }>;
      return setScore(a.lines, question.correctLines);
    }
    case 'open': {
      const a = answer as Extract<Answer, { kind: 'open' }>;
      const met = question.rubric.filter((_, i) => a.rubric[i]).length;
      const score = question.rubric.length ? met / question.rubric.length : 0;
      return { score, correct: score >= OPEN_PASS };
    }
  }
}

/** A resposta está completa o bastante para ser corrigida? */
export function isAnswered(question: Question, answer: Answer | undefined): boolean {
  if (!answer || answer.kind !== question.kind) return false;
  switch (answer.kind) {
    case 'choice':
      return answer.index >= 0;
    case 'multi':
      return answer.indices.length > 0;
    case 'predict':
      return answer.text.trim().length > 0;
    case 'order':
      return answer.items.length > 0 && answer.touched !== false;
    case 'lines':
      return answer.lines.length > 0;
    case 'open':
      return answer.text.trim().length >= 20;
  }
}

/** Embaralhamento determinístico (mesma semente → mesma ordem), para a UI não reembaralhar a cada render. */
export function shuffled<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let s = seed >>> 0 || 1;
  const next = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 0xffffffff;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
