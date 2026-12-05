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
/** A conexão já aberta: com ela uma gravação é pedida sem nenhum `await` antes. */
let connection: IDBPDatabase | null = null;

function db(): Promise<IDBPDatabase> {
  dbPromise ??= openDB(DB_NAME, DB_VERSION, {
    upgrade(database) {
      if (!database.objectStoreNames.contains('kv')) database.createObjectStore('kv');
      if (!database.objectStoreNames.contains('attempts')) database.createObjectStore('attempts', { autoIncrement: true });
    },
  }).then((database) => (connection = database));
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

/**
 * Grava fatias e tentativas em uma única transação: ou tudo, ou nada.
 *
 * Com a conexão aberta, todos os pedidos e o `commit()` saem antes de a função retornar. Quando a página está
 * sendo recarregada ou fechada, uma continuação depois de `await` pode nunca rodar, e uma transação que ainda
 * dependa dela para ser confirmada é descartada.
 */
export function writeBatch(slices: [key: string, value: unknown][], attempts: Attempt[]): Promise<void> {
  const write = (database: IDBPDatabase): Promise<void> => {
    const tx = database.transaction(['kv', 'attempts'], 'readwrite');
    const requests: Promise<unknown>[] = [tx.done];
    try {
      const kv = tx.objectStore('kv');
      const log = tx.objectStore('attempts');
      for (const [key, value] of slices) requests.push(kv.put(value, key));
      for (const a of attempts) requests.push(log.add(a));
      tx.commit();
    } catch (err) {
      // Um valor recusado de forma síncrona não pode deixar os pedidos anteriores serem confirmados.
      tx.abort();
      void Promise.allSettled(requests);
      return Promise.reject(err);
    }
    return Promise.all(requests).then(() => undefined);
  };
  return connection ? write(connection) : db().then(write);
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
  connection = null;
}
