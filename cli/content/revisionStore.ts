/**
 * Arquivos das revisões instaladas. A transação (backup, troca por renomeação, desfazer) e o "um import por vez" são os
 * mesmos dos pacotes (store.ts).
 *
 *   src/content/revisions/lock.json            o que está instalado, em ordem de aplicação
 *   src/content/revisions/installed/<id>.json  a revisão, byte a byte como foi validada
 *   src/content/revisions/revised.ts           gerado a partir do lock: os imports que a plataforma carrega
 *   src/content/revisions/history.json         registro de cada import e retirada
 */
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { emptyRevisionLock, REVISION_LOCK_FORMAT, type RevisionLock } from '../../src/content/revisions/format.ts';
import { StoreError } from './store.ts';

export const REVISION_DIR = 'src/content/revisions';
export const REVISION_LOCK = `${REVISION_DIR}/lock.json`;
export const REVISION_INDEX = `${REVISION_DIR}/revised.ts`;
export const REVISION_HISTORY = `${REVISION_DIR}/history.json`;
export const revisionFile = (id: string) => `${REVISION_DIR}/installed/${id}.json`;

export async function readRevisionLock(root: string): Promise<RevisionLock> {
  const path = join(root, REVISION_LOCK);
  if (!existsSync(path)) return emptyRevisionLock();
  const lock = JSON.parse(await readFile(path, 'utf8')) as RevisionLock;
  if (lock.format !== REVISION_LOCK_FORMAT || lock.version !== 1 || !Array.isArray(lock.revisions)) throw new StoreError(`${REVISION_LOCK} não é um lock de revisões da Cerne (formato ${REVISION_LOCK_FORMAT} 1).`);
  return lock;
}

/** Determinístico: o mesmo lock gera o mesmo texto. */
export function generateRevisionIndex(lock: RevisionLock): string {
  const lines = [
    '// GERADO por `node cli/cerne.mjs content import|revert` a partir de lock.json. Não edite à mão: `content verify` confere.',
    "import type { ContentRevision } from './format';",
  ];
  lock.revisions.forEach((r, i) => lines.push(`import r${i} from './installed/${r.id}.json';`));
  lines.push('', '/** Revisões editoriais instaladas, na ordem de aplicação. */');
  lines.push(`export const installedRevisions: ContentRevision[] = [${lock.revisions.map((_, i) => `r${i} as unknown as ContentRevision`).join(', ')}];`, '');
  return lines.join('\n');
}

export interface RevisionHistoryEntry {
  at: string;
  revisionId: string;
  action: 'install' | 'update' | 'revert';
  from?: string;
  to?: string;
  sha256?: string;
  verification: string;
  backup: string;
}

export async function readRevisionHistory(root: string): Promise<RevisionHistoryEntry[]> {
  const path = join(root, REVISION_HISTORY);
  return existsSync(path) ? (JSON.parse(await readFile(path, 'utf8')) as RevisionHistoryEntry[]) : [];
}
