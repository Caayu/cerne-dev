import type { Attempt } from '../mastery';
import type { PoolQuestion } from '../recommend';
import { DAY } from '../srs';

/** Janela em que uma questão acertada não volta à recuperação, se houver outras: lembrar o que acabou de ver não é recuperar. */
export const RECENT_WINDOW = DAY;

/**
 * Restringe a prática cumulativa a conceitos (quando pedidos) e tira as questões acertadas há pouco, desde que
 * sobrem outras. A ordem e os pesos de `cumulativePool` são preservados.
 */
export function focusPool(pool: PoolQuestion[], concepts: string[], attempts: Attempt[], now: number): PoolQuestion[] {
  const wanted = concepts.length ? pool.filter((p) => p.question.concepts.some((c) => concepts.includes(c))) : pool;
  const recent = new Set(attempts.filter((a) => a.correct && now - a.at < RECENT_WINDOW).map((a) => a.questionId));
  const fresh = wanted.filter((p) => !recent.has(p.globalId));
  return fresh.length ? fresh : wanted;
}
