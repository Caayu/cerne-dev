/**
 * Histórico dos benchmarks, em um banco próprio: não é progresso de estudo, não entra no backup e não altera domínio.
 * Guarda o resultado inteiro, com as amostras, dentro de um teto; passando dele, os mais antigos saem e isso é dito.
 */
import { openDB, type IDBPDatabase } from 'idb';
import { BENCH_LIMITS, type BenchResult } from '@/performance/contract';
import { checkResult, serializeResult } from '@/performance/validate';

export const HISTORY_LIMITS = { results: 60, bytes: 24 * 1024 * 1024, bundleBytes: 32 * 1024 * 1024 } as const;
export const BUNDLE_FORMAT = 'cerne-benchmark-history';

export type Origin = 'local' | 'imported';
export interface HistoryEntry {
  id: string;
  origin: Origin;
  savedAt: number;
  fileName?: string;
  bytes: number;
  /** O que a lista mostra, sem abrir o resultado. */
  subject: { id: string; title: string };
  producedAt: string;
  cpu: string;
  os: string;
  toolchain: string;
  modality: BenchResult['environment']['modality'];
  points: number;
  variants: string[];
  outcome: BenchResult['outcome'];
}

let dbPromise: Promise<IDBPDatabase> | null = null;
const db = (): Promise<IDBPDatabase> =>
  (dbPromise ??= openDB('cerne-benchmarks', 1, {
    upgrade(d) {
      if (!d.objectStoreNames.contains('entries')) d.createObjectStore('entries', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('results')) d.createObjectStore('results');
    },
  }));

export async function listHistory(): Promise<HistoryEntry[]> {
  const all = (await (await db()).getAll('entries')) as HistoryEntry[];
  return all.sort((a, b) => b.savedAt - a.savedAt);
}

/** O que está guardado volta pela mesma validação de um arquivo: um registro corrompido é recusado, não exibido. */
export async function loadResult(id: string): Promise<BenchResult | null> {
  const raw = (await (await db()).get('results', id)) as unknown;
  return raw === undefined ? null : checkResult(raw);
}

export interface SaveOutcome {
  entry: HistoryEntry | null;
  /** Já estava guardado: nada mudou. */
  duplicate: boolean;
  /** Resultados antigos que saíram para caber. */
  removed: number;
}

export async function saveResult(result: BenchResult, origin: Origin, fileName?: string, now = Date.now()): Promise<SaveOutcome> {
  const bytes = serializeResult(result).length;
  if (bytes > BENCH_LIMITS.resultBytes) throw new Error('O resultado passa do tamanho que o histórico guarda; exporte-o em arquivo.');
  const e = result.environment;
  const entry: HistoryEntry = {
    id: result.id,
    origin,
    savedAt: now,
    ...(fileName ? { fileName: fileName.slice(0, 160) } : {}),
    bytes,
    subject: result.config.subject,
    producedAt: result.producedAt,
    cpu: `${e.machine.cpu} (${e.machine.arch})`,
    os: e.os.name,
    toolchain: e.toolchain.name,
    modality: e.modality,
    points: result.points.length,
    variants: result.variants.map((v) => v.label),
    outcome: result.outcome,
  };
  const tx = (await db()).transaction(['entries', 'results'], 'readwrite');
  const entries = tx.objectStore('entries');
  const results = tx.objectStore('results');
  if (await entries.get(entry.id)) {
    await tx.done;
    return { entry: null, duplicate: true, removed: 0 };
  }
  const old = ((await entries.getAll()) as HistoryEntry[]).sort((a, b) => a.savedAt - b.savedAt);
  let total = old.reduce((n, x) => n + x.bytes, bytes);
  let removed = 0;
  while (old.length && (old.length + 1 > HISTORY_LIMITS.results || total > HISTORY_LIMITS.bytes)) {
    const x = old.shift()!;
    total -= x.bytes;
    removed++;
    await entries.delete(x.id);
    await results.delete(x.id);
  }
  await entries.put(entry);
  await results.put(JSON.parse(serializeResult(result)), entry.id);
  await tx.done;
  return { entry, duplicate: false, removed };
}

export async function removeResult(id: string): Promise<void> {
  const tx = (await db()).transaction(['entries', 'results'], 'readwrite');
  await tx.objectStore('entries').delete(id);
  await tx.objectStore('results').delete(id);
  await tx.done;
}

/** Todos os resultados em um arquivo, para levar a outra máquina. */
export async function exportBundle(): Promise<string> {
  const results: BenchResult[] = [];
  for (const e of await listHistory()) {
    const r = await loadResult(e.id).catch(() => null);
    if (r) results.push(r);
  }
  return `${JSON.stringify({ format: BUNDLE_FORMAT, version: 1, results })}\n`;
}

/** Um resultado, ou um arquivo com vários. Nada entra pela metade: um resultado inválido recusa o arquivo. */
export function parseImport(text: string): BenchResult[] {
  if (text.length > HISTORY_LIMITS.bundleBytes) throw new Error('O arquivo é grande demais.');
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('O arquivo não é um JSON válido.');
  }
  const bundle = value as { format?: unknown; version?: unknown; results?: unknown } | null;
  if (bundle?.format !== BUNDLE_FORMAT) return [checkResult(value)];
  if (bundle.version !== 1 || !Array.isArray(bundle.results) || bundle.results.length > HISTORY_LIMITS.results) throw new Error('O arquivo de histórico é de outra versão ou tem resultados demais.');
  return bundle.results.map((r) => checkResult(r));
}

/** Só em testes. */
export async function closeHistory(): Promise<void> {
  if (dbPromise) (await dbPromise).close();
  dbPromise = null;
}
