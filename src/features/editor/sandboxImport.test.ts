import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { getLesson } from '@/content/lessons';
import { readReport } from '@/runtime/report';
import { emptyPersisted, persistedSnapshot, useStore } from '@/storage/store';
import { matchReport } from './exerciseRequest';

const lessonId = 'cpp-stack-heap-lifetime';
const exercise = getLesson(lessonId)!.exercises.find((e) => e.target === 'cpp' && e.expectedStdout !== undefined)!;
/** Relatório real do sandbox (ASan); o assunto é apontado para um exercício `cpp` real da aula. */
const base = JSON.parse(readFileSync('src/runtime/fixtures/report-sandbox-1b.json', 'utf8'));
const text = JSON.stringify({ ...base, subject: { id: `${lessonId}/${exercise.id}`, title: exercise.title } });

describe('importar um relatório do Cerne Sandbox', () => {
  beforeEach(async () => {
    await useStore.getState().replaceEverything(emptyPersisted(), []);
    useStore.setState({ ready: false, storageError: null });
    await useStore.getState().init();
  });

  it('o exercício do relatório existe', () => {
    expect(exercise).toBeDefined();
  });

  it('é lido e confrontado com o exercício sem alterar progresso, tentativas nem rascunhos', async () => {
    const s = useStore.getState();
    s.setDraft(exercise.id, 'int main() { return 0; }');
    s.recordExercise(lessonId, exercise.id, { status: 'attempted' });
    const before = JSON.stringify([persistedSnapshot(useStore.getState()), useStore.getState().attempts]);

    const report = await readReport(new File([text], 'sandbox.report.json'));
    expect(report.isolation).toBe('container');
    expect(report.sandbox).toBeDefined();
    await matchReport(lessonId, exercise, 'int main() { return 0; }', report);
    await useStore.getState().flush();

    expect(JSON.stringify([persistedSnapshot(useStore.getState()), useStore.getState().attempts])).toBe(before);
    expect(useStore.getState().drafts[exercise.id]).toBe('int main() { return 0; }');
  });

  it('um relatório de outro exercício é recusado e nada muda', async () => {
    const other = JSON.stringify({ ...JSON.parse(text), subject: { id: 'x/y', title: 'outro' } });
    const report = await readReport(new File([other], 'x.json')).catch(() => null);
    if (report) await expect(matchReport(lessonId, exercise, '', report)).rejects.toThrow();
    expect(Object.keys(useStore.getState().lessons)).toEqual([]);
  });
});
