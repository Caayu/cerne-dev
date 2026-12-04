import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { openDB } from 'idb';
import { testResult } from '@/performance/fixtures';
import { serializeResult } from '@/performance/validate';
import { BUNDLE_FORMAT, closeHistory, exportBundle, HISTORY_LIMITS, listHistory, loadResult, parseImport, removeResult, saveResult } from './history';

const result = (i = 0) => ({ ...testResult({ base: (_, a) => 100_000 + a + i, outra: (_, a) => 50_000 + a }), id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}` });

beforeEach(async () => {
  for (const e of await listHistory()) await removeResult(e.id);
});
afterAll(closeHistory);

describe('histórico de benchmarks', () => {
  it('guarda o resultado inteiro, sobrevive a fechar o navegador e não repete o mesmo', async () => {
    const r = result(1);
    expect(await saveResult(r, 'local', undefined, 10)).toMatchObject({ duplicate: false, removed: 0 });
    expect(await saveResult(r, 'imported', 'x.json', 20)).toMatchObject({ duplicate: true });
    await closeHistory();
    const [entry] = await listHistory();
    expect(entry).toMatchObject({ id: r.id, origin: 'local', savedAt: 10, cpu: expect.stringContaining(r.environment.machine.arch), variants: r.variants.map((v) => v.label) });
    expect(await loadResult(r.id)).toEqual(r);
  });

  it('o que foi importado continua marcado como importado, com o ambiente de origem', async () => {
    const r = result(2);
    const there = { ...r, environment: { ...r.environment, os: { platform: 'win32', release: '10.0', name: 'Windows 11' } } };
    const [parsed] = parseImport(serializeResult(there));
    await saveResult(parsed, 'imported', 'do-windows.json');
    expect((await listHistory())[0]).toMatchObject({ origin: 'imported', fileName: 'do-windows.json', os: 'Windows 11' });
  });

  it('tem teto: passa dele, os mais antigos saem, e isso é contado', async () => {
    for (let i = 0; i < HISTORY_LIMITS.results; i++) await saveResult(result(i), 'local', undefined, i);
    expect((await saveResult(result(900), 'local', undefined, 900)).removed).toBe(1);
    const all = await listHistory();
    expect(all).toHaveLength(HISTORY_LIMITS.results);
    expect(all[0].id).toBe(result(900).id);
    expect(await loadResult(result(0).id)).toBeNull();
    expect(await loadResult(result(1).id)).not.toBeNull();
  });

  it('exporta tudo em um arquivo e traz de volta; um resultado inválido recusa o arquivo inteiro', async () => {
    await saveResult(result(1), 'local');
    await saveResult(result(2), 'local');
    const text = await exportBundle();
    expect(parseImport(text).map((r) => r.id).sort()).toEqual([result(1).id, result(2).id]);
    expect(parseImport(text.replace(/\n/g, '\r\n'))).toHaveLength(2);
    const bundle = JSON.parse(text) as { results: { points: unknown[] }[] };
    bundle.results[1].points = [];
    expect(() => parseImport(JSON.stringify(bundle))).toThrow();
    expect(() => parseImport(JSON.stringify({ format: BUNDLE_FORMAT, version: 2, results: [] }))).toThrow(/versão/);
    expect(() => parseImport('{')).toThrow(/JSON/);
    expect(() => parseImport(' '.repeat(HISTORY_LIMITS.bundleBytes + 1))).toThrow(/grande/);
  });

  it('um registro corrompido é recusado ao abrir, sem derrubar os outros', async () => {
    await saveResult(result(1), 'local');
    await saveResult(result(2), 'local');
    await closeHistory();
    const d = await openDB('cerne-benchmarks', 1);
    await d.put('results', { lixo: true }, result(1).id);
    d.close();
    await expect(loadResult(result(1).id)).rejects.toThrow();
    expect(await loadResult(result(2).id)).not.toBeNull();
    expect(parseImport(await exportBundle())).toHaveLength(1);
  });

  it('não toca no banco do estudo', async () => {
    await saveResult(result(1), 'local');
    const names = (await indexedDB.databases()).map((d) => d.name);
    expect(names).toContain('cerne-benchmarks');
    expect(names).not.toContain('cerne');
  });
});
