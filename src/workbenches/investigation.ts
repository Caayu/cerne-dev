import type { Answer, Investigation, Observation, Question, Value } from './types';

/**
 * Ciclo de uma investigação, sem interface: prever → experimentar → explicar → verificar → concluída.
 * Percorrer o ciclo não altera progresso nem domínio das aulas.
 */

export type Stage = 'predict' | 'experiment' | 'explain' | 'verify' | 'done';

export const STAGES: { id: Stage; label: string }[] = [
  { id: 'predict', label: 'Prever' },
  { id: 'experiment', label: 'Experimentar e observar' },
  { id: 'explain', label: 'Explicar' },
  { id: 'verify', label: 'Verificar' },
];

export interface Progress {
  stage: Stage;
  prediction: Answer | null;
  /** Retrato do que o modelo mediu quando o aluno registrou a observação. */
  observed: { values: Observation; answer: Answer; confirmed: boolean } | null;
  verification: { answer: Answer; correct: boolean; attempts: number } | null;
}

export const START: Progress = { stage: 'predict', prediction: null, observed: null, verification: null };

/** Uma explicação precisa ser uma frase, não um “ok”. */
export const MIN_EXPLANATION = 40;

export const sameAnswer = (q: Question, given: Answer, expected: Answer): boolean =>
  q.kind === 'number' ? Math.abs(Number(given) - Number(expected)) <= (q.tolerance ?? 0) + 1e-9 : given === expected;

/** Interpreta o que foi digitado: vírgula ou ponto decimal. `null` quando não é um número. */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  return Number(t);
}

export function predict(p: Progress, answer: Answer): Progress {
  return p.stage === 'predict' ? { ...p, prediction: answer, stage: 'experiment' } : p;
}

/** Registra a observação. Sem efeito enquanto o experimento pedido não foi realizado. */
export function capture<S>(p: Progress, inv: Investigation<S>, values: Observation, state: S): Progress {
  if (p.stage !== 'experiment' || p.prediction === null || !inv.reached(values, state)) return p;
  const answer = inv.measure(values, state);
  return { ...p, stage: 'explain', observed: { values: { ...values }, answer, confirmed: sameAnswer(inv.question, p.prediction, answer) } };
}

export function explainDone(p: Progress, text: string): Progress {
  return p.stage === 'explain' && text.trim().length >= MIN_EXPLANATION ? { ...p, stage: 'verify' } : p;
}

export function verify<S>(p: Progress, inv: Investigation<S>, answer: Answer): Progress {
  if (p.stage !== 'verify') return p;
  const correct = sameAnswer(inv.verify.question, answer, inv.verify.answer());
  return { ...p, stage: correct ? 'done' : 'verify', verification: { answer, correct, attempts: (p.verification?.attempts ?? 0) + 1 } };
}

export function formatValue(v: Value | undefined, unit?: string): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'sim' : 'não';
  if (typeof v === 'string') return v;
  const text = Number.isInteger(v) ? v.toLocaleString('pt-BR') : v.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
  return unit ? `${text} ${unit}` : text;
}
