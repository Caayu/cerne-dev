import { DAY } from '../srs';
import type { EvidenceEvent } from './competence';

/**
 * Estimativa de retenção por conceito — separada do histórico de domínio.
 *
 * O histórico diz o que o aluno já demonstrou e nunca é apagado. A retenção é uma *estimativa* de quando vale
 * recuperar o conceito de novo, para não esquecê-lo. Modelo declarado (heurística de espaçamento, não medida de
 * memória):
 *
 *   - Só conta recuperação objetiva (questão conferida, exercício verificado, verificação de Workbench).
 *   - O primeiro acerto abre um intervalo de INITIAL dias.
 *   - Um acerto depois de esperar ao menos metade do intervalo vigente é recuperação espaçada: o intervalo é
 *     multiplicado por GROWTH (até MAX dias). Acertos em sequência, no mesmo dia, não aumentam o intervalo.
 *   - Um erro reduz o intervalo a um quarto (mínimo de 1 dia) e pede reaprendizagem.
 *
 * A ausência prolongada não apaga nada: só torna a revisão vencida.
 */

export const INITIAL_DAYS = 2;
export const GROWTH = 2.5;
export const MAX_DAYS = 180;

export type RetentionStatus = 'unseen' | 'fresh' | 'due' | 'overdue' | 'relearn';

export const retentionLabel: Record<RetentionStatus, string> = {
  unseen: 'Ainda não recuperado',
  fresh: 'Em dia',
  due: 'Revisão vencida',
  overdue: 'Revisão muito atrasada',
  relearn: 'Reaprender: o último erro é recente',
};

export interface Retention {
  conceptId: string;
  status: RetentionStatus;
  /** Intervalo vigente, em dias. */
  intervalDays: number;
  lastSuccess?: number;
  dueAt?: number;
  /** Recuperações espaçadas bem-sucedidas. */
  spacedRetrievals: number;
  why: string;
}

export function retentionOf(conceptId: string, events: EvidenceEvent[], now: number): Retention {
  const objective = events.filter((e) => e.conceptId === conceptId && e.objective).sort((a, b) => a.at - b.at);
  if (!objective.length) return { conceptId, status: 'unseen', intervalDays: 0, spacedRetrievals: 0, why: 'Sem recuperação objetiva registrada.' };

  let interval = 0;
  let lastSuccess: number | undefined;
  let spaced = 0;
  let lastFailure: number | undefined;
  // Vários eventos no mesmo instante (uma questão com dois conceitos, ou duas competências) contam uma vez.
  const moments = new Map<number, boolean>();
  for (const e of objective) moments.set(e.at, (moments.get(e.at) ?? true) && e.success);
  for (const [at, success] of [...moments.entries()].sort((a, b) => a[0] - b[0])) {
    if (!success) {
      interval = interval ? Math.max(1, interval / 4) : 0;
      lastFailure = at;
      continue;
    }
    if (lastSuccess === undefined || interval === 0) interval = INITIAL_DAYS;
    else if (at - lastSuccess >= (interval * DAY) / 2) {
      interval = Math.min(MAX_DAYS, interval * GROWTH);
      spaced += 1;
    }
    lastSuccess = at;
  }
  const round = (d: number) => Math.round(d * 10) / 10;
  if (lastSuccess === undefined) return { conceptId, status: 'unseen', intervalDays: 0, spacedRetrievals: 0, why: 'Nenhuma recuperação objetiva bem-sucedida ainda.' };
  if (lastFailure !== undefined && lastFailure > lastSuccess) {
    return { conceptId, status: 'relearn', intervalDays: round(interval), lastSuccess, dueAt: lastFailure, spacedRetrievals: spaced, why: 'O erro mais recente veio depois do último acerto.' };
  }
  const dueAt = lastSuccess + interval * DAY;
  const status: RetentionStatus = now < dueAt ? 'fresh' : now < dueAt + interval * DAY ? 'due' : 'overdue';
  const days = round(interval);
  return {
    conceptId,
    status,
    intervalDays: days,
    lastSuccess,
    dueAt,
    spacedRetrievals: spaced,
    why:
      status === 'fresh'
        ? `Intervalo estimado de ${days} d desde o último acerto (${spaced} ${spaced === 1 ? 'recuperação espaçada' : 'recuperações espaçadas'}).`
        : `O intervalo estimado de ${days} d desde o último acerto passou. O que foi demonstrado continua registrado; falta recuperar de novo.`,
  };
}

export function retentions(conceptIds: string[], events: EvidenceEvent[], now: number): Map<string, Retention> {
  const byConcept = new Map<string, EvidenceEvent[]>();
  for (const e of events) {
    const list = byConcept.get(e.conceptId) ?? [];
    list.push(e);
    byConcept.set(e.conceptId, list);
  }
  return new Map(conceptIds.map((id) => [id, retentionOf(id, byConcept.get(id) ?? [], now)]));
}
