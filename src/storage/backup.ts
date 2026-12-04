import type { Attempt } from '@/learning/mastery';
import { emptyAdaptive, emptyPersisted, SLICE_KEYS, type PersistedState } from './store';

/**
 * Arquivo de exportação do progresso.
 *
 *   versão 1  fatias até a Fase 3
 *   versão 2  + `adaptive` (sessão de estudo e histórico de sessões, Fase 4). Exercícios podem trazer `assist` e
 *             `independent`; tentativas podem ter o contexto `investigation`.
 *
 * Um backup da versão 1 é migrado ao importar: `adaptive` começa vazia e nada mais muda.
 */
export const BACKUP_VERSION = 2;

export interface Backup {
  app: 'cerne';
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  data: PersistedState;
  attempts: Attempt[];
}

export function createBackup(data: PersistedState, attempts: Attempt[], now = new Date()): Backup {
  return { app: 'cerne', version: BACKUP_VERSION, exportedAt: now.toISOString(), data, attempts };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Valida um backup antes de substituir o progresso atual. Recusa qualquer
 * arquivo que não tenha a forma esperada, em vez de importar pela metade.
 */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('O arquivo não é um JSON válido.');
  }
  if (!isRecord(raw) || raw.app !== 'cerne') throw new Error('Este arquivo não é um backup do Cerne.');
  if (raw.version !== 1 && raw.version !== BACKUP_VERSION) throw new Error(`Versão de backup não suportada: ${String(raw.version)}.`);
  if (!isRecord(raw.data)) throw new Error('Backup sem dados de progresso.');
  if (!Array.isArray(raw.attempts)) throw new Error('Backup sem o registro de respostas.');

  const data = emptyPersisted();
  for (const key of SLICE_KEYS) {
    const slice = raw.data[key];
    if (slice === undefined) continue;
    if (!isRecord(slice)) throw new Error(`Seção "${key}" do backup está corrompida.`);
    (data[key] as Record<string, unknown>) = slice;
  }
  // Migração da versão 1 e conferência da fatia adaptativa.
  if (raw.version === 1 || raw.data.adaptive === undefined) data.adaptive = emptyAdaptive();
  else if (!Array.isArray(data.adaptive.history) || (data.adaptive.session !== undefined && (!isRecord(data.adaptive.session) || !Array.isArray(data.adaptive.session.items)))) {
    throw new Error('Seção "adaptive" do backup está corrompida.');
  }

  const attempts = raw.attempts.filter(
    (a): a is Attempt =>
      isRecord(a) && typeof a.at === 'number' && typeof a.lessonId === 'string' && typeof a.questionId === 'string' && Array.isArray(a.concepts) && typeof a.score === 'number',
  );
  if (attempts.length !== raw.attempts.length) throw new Error('O registro de respostas do backup contém entradas inválidas.');

  return { app: 'cerne', version: BACKUP_VERSION, exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '', data, attempts };
}

export function backupFileName(now = new Date()): string {
  const stamp = now.toISOString().slice(0, 10);
  return `cerne-progresso-${stamp}.json`;
}

export function summarizeBackup(backup: Backup): { lessons: number; attempts: number; cards: number; notes: number } {
  return {
    lessons: Object.keys(backup.data.lessons).length,
    attempts: backup.attempts.length,
    cards: Object.keys(backup.data.cards).length,
    notes: Object.keys(backup.data.notes).length,
  };
}
