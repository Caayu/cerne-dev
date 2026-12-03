/**
 * Repetição espaçada dos flashcards — variante do SM-2 com quatro respostas.
 *
 * Um cartão novo começa sem intervalo. "Errei" o traz de volta em minutos e
 * reduz a facilidade; "Bom" e "Fácil" multiplicam o intervalo pela facilidade.
 * Função pura: (estado, resposta, agora) → novo estado.
 */

export type Rating = 'again' | 'hard' | 'good' | 'easy';

export interface CardState {
  id: string;
  /** Quando o cartão deve reaparecer (ms desde epoch). */
  due: number;
  /** Intervalo atual em dias (0 enquanto o cartão está em aprendizado). */
  interval: number;
  ease: number;
  /** Acertos consecutivos. */
  reps: number;
  lapses: number;
  lastReviewed?: number;
}

export const DAY = 24 * 60 * 60 * 1000;
export const MINUTE = 60 * 1000;
const MIN_EASE = 1.3;
const START_EASE = 2.5;
const RELEARN_DELAY = 10 * MINUTE;

export function newCard(id: string, now: number): CardState {
  return { id, due: now, interval: 0, ease: START_EASE, reps: 0, lapses: 0 };
}

function nextInterval(state: CardState, rating: Exclude<Rating, 'again'>): number {
  if (state.reps === 0) return rating === 'easy' ? 4 : rating === 'good' ? 1 : 0.5;
  if (state.reps === 1) return rating === 'easy' ? 7 : rating === 'good' ? 3 : 1.5;
  const base = Math.max(1, state.interval);
  if (rating === 'hard') return base * 1.2;
  if (rating === 'good') return base * state.ease;
  return base * state.ease * 1.3;
}

export function review(state: CardState, rating: Rating, now: number): CardState {
  if (rating === 'again') {
    return {
      ...state,
      due: now + RELEARN_DELAY,
      interval: 0,
      ease: Math.max(MIN_EASE, state.ease - 0.2),
      reps: 0,
      lapses: state.reps > 0 || state.interval > 0 ? state.lapses + 1 : state.lapses,
      lastReviewed: now,
    };
  }
  const interval = Math.round(nextInterval(state, rating) * 100) / 100;
  const easeDelta = rating === 'hard' ? -0.15 : rating === 'easy' ? 0.15 : 0;
  return {
    ...state,
    due: now + interval * DAY,
    interval,
    ease: Math.max(MIN_EASE, Math.round((state.ease + easeDelta) * 100) / 100),
    reps: state.reps + 1,
    lastReviewed: now,
  };
}

export function isDue(state: CardState, now: number): boolean {
  return state.due <= now;
}

/** Rótulo do próximo intervalo para cada resposta — mostrado nos botões. */
export function previewIntervals(state: CardState): Record<Rating, string> {
  const fmt = (days: number) => {
    if (days < 1) return `${Math.round(days * 24)} h`;
    if (days < 30) return `${Math.round(days)} d`;
    if (days < 365) return `${Math.round(days / 30)} mês${Math.round(days / 30) > 1 ? 'es' : ''}`;
    return `${(days / 365).toFixed(1)} ano(s)`;
  };
  return {
    again: '10 min',
    hard: fmt(nextInterval(state, 'hard')),
    good: fmt(nextInterval(state, 'good')),
    easy: fmt(nextInterval(state, 'easy')),
  };
}

/** Um cartão é considerado retido quando já foi espaçado para uma semana ou mais. */
export function isRetained(state: CardState): boolean {
  return state.interval >= 7;
}
