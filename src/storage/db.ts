import { openDB, type IDBPDatabase } from 'idb';
import type { Attempt } from '@/learning/mastery';

/**
 * Persistência local em IndexedDB. Nada sai do navegador.
 *
 *   kv        fatias do estado, uma chave por fatia (lessons, cards, notes…)
 *   attempts  registro append-only de todas as respostas a questões
 */
const DB_NAME = 'cerne';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase> | null = null;

function db(): Promise<IDBPDatabase> {
  dbPromise ??= openDB(DB_NAME, DB_VERSION, {
    upgrade(database) {
      if (!database.objectStoreNames.contains('kv')) database.createObjectStore('kv');
      if (!database.objectStoreNames.contains('attempts')) database.createObjectStore('attempts', { autoIncrement: true });
    },
  });
  return dbPromise;
}

export async function readSlice<T>(key: string): Promise<T | undefined> {
  return (await db()).get('kv', key) as Promise<T | undefined>;
}

export async function writeSlice(key: string, value: unknown): Promise<void> {
  await (await db()).put('kv', value, key);
}

export async function readAttempts(): Promise<Attempt[]> {
  return (await db()).getAll('attempts') as Promise<Attempt[]>;
}

export async function appendAttempts(attempts: Attempt[]): Promise<void> {
  const tx = (await db()).transaction('attempts', 'readwrite');
  await Promise.all([...attempts.map((a) => tx.store.add(a)), tx.done]);
}

/** Substitui todo o conteúdo do banco (importação de backup ou reinício). */
export async function replaceAll(slices: Record<string, unknown>, attempts: Attempt[]): Promise<void> {
  const tx = (await db()).transaction(['kv', 'attempts'], 'readwrite');
  const kv = tx.objectStore('kv');
  const log = tx.objectStore('attempts');
  await kv.clear();
  await log.clear();
  for (const [key, value] of Object.entries(slices)) await kv.put(value, key);
  for (const a of attempts) await log.add(a);
  await tx.done;
}

/** Fecha a conexão — usado apenas em testes. */
export async function closeDb(): Promise<void> {
  if (dbPromise) (await dbPromise).close();
  dbPromise = null;
}
