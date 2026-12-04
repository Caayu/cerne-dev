import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { closeDb, readAttempts, readSlice } from './db';
import { emptyPersisted, persistedSnapshot, useStore } from './store';
import { backupFileName, createBackup, parseBackup, summarizeBackup } from './backup';
import { getLesson } from '@/content/lessons';
import { recommendedPath } from '@/content/curriculum';
import { levelOf } from '@/learning/mastery';

const lesson = getLesson(recommendedPath[0])!;

async function freshStore() {
  await useStore.getState().replaceEverything(emptyPersisted(), []);
  useStore.setState({ ready: false, storageError: null });
  await useStore.getState().init();
}

/** Simula fechar e reabrir o navegador: descarta a memória e relê do IndexedDB. */
async function reopen() {
  await useStore.getState().flush();
  await closeDb();
  useStore.setState({ ...emptyPersisted(), attempts: [], ready: false });
  await useStore.getState().init();
}

describe('persistência', () => {
  beforeEach(freshStore);

  it('progresso de aula sobrevive a fechar e reabrir', async () => {
    const s = useStore.getState();
    lesson.sections.forEach((section) => s.markSectionSeen(lesson.id, section.id));
    s.recordAnswer(lesson, lesson.comprehension[0].id, lesson.comprehension[0].concepts, 1, true, 'comprehension');
    s.recordExercise(lesson.id, lesson.exercises[0].id, { status: 'verified' });
    s.setNote(`lesson:${lesson.id}`, 'unresolved external = falta definição');
    s.addStudyTime(lesson.id, 120_000);

    await reopen();

    const after = useStore.getState();
    expect(levelOf(lesson, after.lessons[lesson.id])).toBe('studied');
    expect(after.lessons[lesson.id].answers[lesson.comprehension[0].id].correct).toBe(true);
    expect(after.lessons[lesson.id].exercises[lesson.exercises[0].id].status).toBe('verified');
    expect(after.lessons[lesson.id].timeMs).toBe(120_000);
    expect(after.notes[`lesson:${lesson.id}`].text).toContain('unresolved');
    expect(after.attempts).toHaveLength(1);
    expect(after.attempts[0].questionId).toBe(`${lesson.id}/${lesson.comprehension[0].id}`);
  });

  it('respostas são registradas uma única vez no log, mesmo com vários flushes', async () => {
    const s = useStore.getState();
    s.recordAnswer(lesson, 'a', ['linking'], 0, false, 'check');
    await s.flush();
    s.recordAnswer(lesson, 'a', ['linking'], 1, true, 'check');
    await s.flush();
    await s.flush();
    expect(await readAttempts()).toHaveLength(2);
    expect(useStore.getState().lessons[lesson.id].answers.a.attempts).toBe(2);
  });

  it('exercício verificado por compilação não é rebaixado por autoavaliação', async () => {
    const s = useStore.getState();
    s.recordExercise(lesson.id, 'e', { status: 'verified' });
    s.recordExercise(lesson.id, 'e', { status: 'attempted' });
    expect(useStore.getState().lessons[lesson.id].exercises.e.status).toBe('verified');
  });

  it('cartões só existem depois de liberados e a revisão os reagenda', async () => {
    const s = useStore.getState();
    expect(Object.keys(s.cards)).toHaveLength(0);
    s.unlockCards(lesson);
    const ids = Object.keys(useStore.getState().cards);
    expect(ids).toHaveLength(lesson.flashcards.length);
    s.unlockCards(lesson);
    expect(Object.keys(useStore.getState().cards)).toHaveLength(ids.length);

    s.reviewCard(ids[0], 'good');
    await reopen();
    expect(useStore.getState().cards[ids[0]].reps).toBe(1);
    expect(useStore.getState().cards[ids[0]].due).toBeGreaterThan(Date.now());
  });

  it('favoritos alternam e notas vazias são removidas', async () => {
    const s = useStore.getState();
    s.toggleFavorite('term:linker', { kind: 'term', to: '/glossario#linker', label: 'linker' });
    expect(useStore.getState().favorites['term:linker'].label).toBe('linker');
    s.toggleFavorite('term:linker', { kind: 'term', to: '/glossario#linker', label: 'linker' });
    expect(useStore.getState().favorites['term:linker']).toBeUndefined();
    s.setNote('k', 'x');
    s.setNote('k', '   ');
    expect(useStore.getState().notes.k).toBeUndefined();
  });

  it('exportar, apagar e importar restaura exatamente o mesmo estado', async () => {
    const s = useStore.getState();
    s.markSectionSeen(lesson.id, lesson.sections[0].id);
    s.recordAnswer(lesson, lesson.comprehension[0].id, ['linking'], 1, true, 'comprehension');
    s.unlockCards(lesson);
    s.setDraft(`${lesson.id}/e`, 'int main() {}');
    await s.flush();

    const before = useStore.getState();
    const text = JSON.stringify(createBackup(persistedSnapshot(before), before.attempts));

    await before.replaceEverything(emptyPersisted(), []);
    expect(Object.keys(useStore.getState().lessons)).toHaveLength(0);
    expect(await readSlice('lessons')).toEqual({});

    const backup = parseBackup(text);
    expect(summarizeBackup(backup)).toEqual({ lessons: 1, attempts: 1, cards: lesson.flashcards.length, notes: 0 });
    await useStore.getState().replaceEverything(backup.data, backup.attempts);
    await reopen();

    const after = useStore.getState();
    expect(persistedSnapshot(after)).toEqual(persistedSnapshot(before));
    expect(after.attempts).toEqual(before.attempts);
  });

  it('o backup leva progresso, domínio, notas, revisão e rascunhos (aulas, Workbenches e Performance Lab) a outra máquina', async () => {
    const s = useStore.getState();
    lesson.sections.forEach((section) => s.markSectionSeen(lesson.id, section.id));
    s.recordExercise(lesson.id, lesson.exercises[0].id, { status: 'verified' });
    s.unlockCards(lesson);
    s.setNote(`lesson:${lesson.id}`, 'nota com acento, “aspas” e \\ barra invertida');
    const drafts = { [`${lesson.id}/${lesson.exercises[0].id}`]: 'int main() {}\r\n', 'workbench/cache/explicacao': 'texto', 'performance/colisoes/codigo/variant.cpp': '#include "world.hpp"\n', 'performance/colisoes/explicar': 'o que medi' };
    for (const [key, text] of Object.entries(drafts)) s.setDraft(key, text);
    await s.flush();
    const before = persistedSnapshot(useStore.getState());
    // O arquivo é texto: o que um editor do Windows faria com ele não muda os dados.
    const text = `${JSON.stringify(createBackup(before, useStore.getState().attempts), null, 2).replace(/\n/g, '\r\n')}\r\n`;
    expect(text).not.toMatch(/[A-Z]:\\\\Users|\/Users\//);

    await useStore.getState().replaceEverything(emptyPersisted(), []);
    const backup = parseBackup(text);
    await useStore.getState().replaceEverything(backup.data, backup.attempts);
    await reopen();

    const after = useStore.getState();
    expect(persistedSnapshot(after)).toEqual(before);
    expect(after.drafts).toMatchObject(drafts);
    expect(levelOf(lesson, after.lessons[lesson.id])).toBe(levelOf(lesson, before.lessons[lesson.id]));
    expect(after.notes[`lesson:${lesson.id}`].text).toContain('barra invertida');
  });

  it('recusa arquivos que não são backups válidos', () => {
    expect(() => parseBackup('não é json')).toThrow(/JSON/);
    expect(() => parseBackup('{"app":"outro"}')).toThrow(/Cerne/);
    expect(() => parseBackup('{"app":"cerne","version":9,"data":{},"attempts":[]}')).toThrow(/Versão/);
    expect(() => parseBackup('{"app":"cerne","version":1,"data":{"lessons":[]},"attempts":[]}')).toThrow(/corrompida/);
    expect(() => parseBackup('{"app":"cerne","version":1,"data":{},"attempts":[{"x":1}]}')).toThrow(/inválidas/);
    expect(parseBackup('{"app":"cerne","version":1,"data":{},"attempts":[]}').data).toEqual(emptyPersisted());
    expect(backupFileName(new Date('2026-12-03T10:00:00Z'))).toBe('cerne-progresso-2026-12-03.json');
  });
});
