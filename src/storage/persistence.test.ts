/**
 * Regressão: recarregar logo após "Concluir correção" perdia a avaliação inteira, e encerrar a aba podia
 * deixar a avaliação registrada sem as tentativas. Nenhum teste daqui espera o atraso das demais gravações.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeDb, readAttempts, readSlice } from './db';
import { dayKey, emptyPersisted, useStore } from './store';
import { getLesson } from '@/content/lessons';
import { recommendedPath } from '@/content/curriculum';
import { globalId } from '@/content/helpers';

const lesson = getLesson(recommendedPath[0])!;
const answers = lesson.mastery.map((q) => ({ questionId: globalId(lesson.id, q.id), concepts: q.concepts, score: 1, correct: true, context: 'mastery' as const }));

/** O que `finish` da avaliação de domínio faz quando o aluno é aprovado. */
function concludeAssessment() {
  const s = useStore.getState();
  s.recordMastery(lesson, { score: 1, byConcept: {}, diagnostic: false }, answers);
  s.unlockCards(lesson);
}

async function freshStore() {
  await useStore.getState().replaceEverything(emptyPersisted(), []);
  useStore.setState({ ready: false, storageError: null });
  await useStore.getState().init();
}

/** Reabre sem pedir gravação alguma: só existe o que já tinha sido gravado. */
async function reopenWithoutFlush() {
  await closeDb();
  useStore.setState({ ...emptyPersisted(), attempts: [], ready: false });
  await useStore.getState().init();
  return useStore.getState();
}

describe('persistência das avaliações', () => {
  beforeEach(freshStore);
  afterEach(() => vi.restoreAllMocks());

  it('a avaliação concluída é gravada na hora, sem esperar o atraso das demais gravações', async () => {
    concludeAssessment();
    await Promise.resolve();
    // A leitura é pedida depois da gravação, e o IndexedDB respeita essa ordem.
    expect(await readAttempts()).toHaveLength(answers.length);
    const after = await reopenWithoutFlush();
    expect(after.lessons[lesson.id].masteryAttempts).toHaveLength(1);
    expect(after.history[dayKey()].questions).toBe(answers.length);
    expect(Object.keys(after.cards)).toHaveLength(lesson.flashcards.length);
  });

  it('flush() pede tudo numa só transação, já confirmada, antes de devolver o controle (o que o pagehide permite)', () => {
    const transaction = vi.spyOn(IDBDatabase.prototype, 'transaction');
    const commit = vi.spyOn(IDBTransaction.prototype, 'commit');
    concludeAssessment();
    void useStore.getState().flush();
    // Sem nenhum await: depois do manipulador de pagehide não há garantia de que a continuação rode.
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(transaction.mock.calls[0][0]).toEqual(['kv', 'attempts']);
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it('se uma tentativa não pode ser gravada, nada da avaliação fica pela metade', async () => {
    // Uma função não é clonável: o IndexedDB recusa a segunda tentativa depois de aceitar a primeira.
    const broken = [answers[0], { ...answers[1], concepts: [() => {}] as unknown as string[] }];
    useStore.getState().recordMastery(lesson, { score: 1, byConcept: {}, diagnostic: false }, broken);
    await vi.waitFor(() => expect(useStore.getState().storageError).not.toBeNull());
    expect(await readAttempts()).toHaveLength(0);
    expect(await readSlice('lessons')).toEqual({});
  });

  it('avaliações consecutivas gravam cada tentativa exatamente uma vez', async () => {
    for (let i = 0; i < 3; i++) {
      concludeAssessment();
      await Promise.resolve();
    }
    expect(await readAttempts()).toHaveLength(3 * answers.length);
    // Gravações repetidas (visibilitychange e pagehide chamam flush) não duplicam nada.
    await Promise.all([useStore.getState().flush(), useStore.getState().flush()]);
    const after = await reopenWithoutFlush();
    expect(after.attempts).toHaveLength(3 * answers.length);
    expect(after.lessons[lesson.id].masteryAttempts).toHaveLength(3);
    expect(after.history[dayKey()].questions).toBe(3 * answers.length);
  });
});
