/**
 * Arquivos dos pacotes instalados e a transação que os troca.
 *
 *   src/content/packages/lock.json         o que está instalado (escrito só pelo importador)
 *   src/content/packages/installed/<id>.json  o pacote, byte a byte como foi validado
 *   src/content/packages/installed.ts      gerado a partir do lock: os imports que a plataforma carrega
 *   src/content/packages/history.json      registro de cada import (append), com o resultado da verificação
 *
 * A transação guarda uma cópia de tudo o que vai mudar em `.cerne/content-backups/<data>/` antes de escrever, escreve
 * cada arquivo por renomeação de um temporário, e sabe desfazer. Os backups não são apagados por nenhum comando.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { emptyLock, LOCK_FORMAT, type PackageLock } from '../../src/content/packages/format.ts';

export const DIR = 'src/content/packages';
export const LOCK = `${DIR}/lock.json`;
export const INDEX = `${DIR}/installed.ts`;
export const HISTORY = `${DIR}/history.json`;
export const installedFile = (id: string) => `${DIR}/installed/${id}.json`;
const MUTEX = `${DIR}/.import.lock`;

export const sha256 = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');

export class StoreError extends Error {}

export async function readLock(root: string): Promise<PackageLock> {
  const path = join(root, LOCK);
  if (!existsSync(path)) return emptyLock();
  const lock = JSON.parse(await readFile(path, 'utf8')) as PackageLock;
  if (lock.format !== LOCK_FORMAT || lock.version !== 1 || !Array.isArray(lock.packages)) throw new StoreError(`${LOCK} não é um lock da Cerne (formato ${LOCK_FORMAT} 1).`);
  return lock;
}

/** O módulo que a plataforma importa. Determinístico: o mesmo lock gera o mesmo texto. */
export function generateIndex(lock: PackageLock): string {
  const lines = [
    '// GERADO por `node cli/cerne.mjs content import` a partir de lock.json. Não edite à mão: `content verify` confere.',
    "import type { ContentPackage } from './format';",
  ];
  lock.packages.forEach((p, i) => lines.push(`import p${i} from './installed/${p.id}.json';`));
  lines.push('', '/** Pacotes editoriais instalados, na ordem do lock. */');
  lines.push(`export const installedPackages: ContentPackage[] = [${lock.packages.map((_, i) => `p${i} as unknown as ContentPackage`).join(', ')}];`, '');
  return lines.join('\n');
}

export interface HistoryEntry {
  at: string;
  packageId: string;
  action: 'install' | 'update';
  from?: string;
  to: string;
  sha256: string;
  verification: string;
  backup: string;
}

export async function readHistory(root: string): Promise<HistoryEntry[]> {
  const path = join(root, HISTORY);
  return existsSync(path) ? (JSON.parse(await readFile(path, 'utf8')) as HistoryEntry[]) : [];
}

/** Um import por vez: o arquivo é criado em modo exclusivo e removido no fim. */
export async function acquire(root: string): Promise<() => Promise<void>> {
  const path = join(root, MUTEX);
  await mkdir(dirname(path), { recursive: true });
  try {
    const handle = await open(path, 'wx');
    await handle.writeFile(`${process.pid} ${new Date().toISOString()}\n`);
    await handle.close();
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST') throw new StoreError(`Outro import está em andamento (${MUTEX}). Se nenhum está, confira e apague esse arquivo à mão.`);
    throw e;
  }
  return () => rm(path, { force: true });
}

export interface Transaction {
  backup: string;
  /** Restaura cada arquivo ao conteúdo anterior (ou o remove, se não existia). */
  rollback(): Promise<void>;
}

/**
 * Escreve `changes` (caminho relativo → conteúdo; null remove). Antes, copia o estado atual para o backup, com um
 * manifesto do que existia. Falha no meio: desfaz o que já foi escrito e repassa o erro.
 */
export async function write(root: string, changes: Map<string, string | null>, stamp: string): Promise<Transaction> {
  const backup = join('.cerne', 'content-backups', stamp);
  const before = new Map<string, string | null>();
  for (const rel of changes.keys()) {
    const path = join(root, rel);
    before.set(rel, existsSync(path) ? await readFile(path, 'utf8') : null);
  }
  await mkdir(join(root, backup), { recursive: true });
  for (const [rel, content] of before) if (content !== null) {
    await mkdir(dirname(join(root, backup, rel)), { recursive: true });
    await writeFile(join(root, backup, rel), content);
  }
  await writeFile(join(root, backup, 'manifest.json'), `${JSON.stringify({ stamp, files: [...before].map(([path, c]) => ({ path, existed: c !== null })) }, null, 2)}\n`);

  const restore = async () => {
    for (const [rel, content] of before) {
      const path = join(root, rel);
      if (content === null) await rm(path, { force: true });
      else await replace(path, content);
    }
  };
  try {
    for (const [rel, content] of changes) {
      const path = join(root, rel);
      if (content === null) await rm(path, { force: true });
      else await replace(path, content);
    }
  } catch (e) {
    await restore();
    throw e;
  }
  return { backup, rollback: restore };
}

async function replace(path: string, content: string) {
  await mkdir(dirname(path), { recursive: true });
  const temp = `${path}.${process.pid}.tmp`;
  await writeFile(temp, content);
  await rename(temp, path);
}
