/**
 * Plano de uma instalação, atualização ou retirada de revisão — puro. O dry-run mostra; o import executa.
 *
 *  - mesma release e mesmo SHA-256: nada a fazer;
 *  - mesma release com outro conteúdo, ou release menor: recusado;
 *  - uma release nova ocupa o lugar da anterior na ordem do lock, e é avaliada contra o estado daquele ponto;
 *  - revisões instaladas depois precisam continuar se aplicando sem conflito;
 *  - em relação ao que o aluno vê hoje, uma instalação ou atualização nunca remove nada (só a retirada explícita).
 */
import type { Lesson } from '../schema.ts';
import { compareRelease } from '../packages/format.ts';
import type { ValidationContext } from '../packages/validate.ts';
import { err, type Issue } from '../packages/shape.ts';
import { composeRevisions, type Materialize } from './apply.ts';
import { type ContentRevision, type InstalledRevision, type RevisionLock } from './format.ts';
import { evaluateRevision, noticesOf, preservationIssues, shapeIssues, type Change, type RevisionContext } from './validate.ts';
import type { Digest } from './view.ts';

export interface RevisionPlatform {
  /** Aulas escritas em TypeScript, sem revisões. */
  authored: Lesson[];
  /** Todas as aulas como a plataforma as mostra hoje (com revisões e pacotes): para os termos do glossário. */
  lessons: Lesson[];
  /** Revisões instaladas, na ordem do lock. */
  installed: ContentRevision[];
  ctx: ValidationContext;
  digest: Digest;
  materialize: Materialize;
}

export type RevisionAction = 'install' | 'update' | 'unchanged' | 'refused';

export interface RevisionPlan {
  action: RevisionAction;
  revisionId: string;
  from?: string;
  to: string;
  reasons: string[];
  issues: Issue[];
  changes: Change[];
  notices: string[];
  lockAfter: RevisionLock;
  /** Aulas revisadas como ficariam. */
  results: Map<string, Lesson>;
}

function contextAt(platform: RevisionPlatform, earlier: ContentRevision[]): RevisionContext {
  const authored = new Map(platform.authored.map((l) => [l.id, l]));
  const before = composeRevisions(platform.authored, earlier, platform.materialize);
  return {
    authored,
    before: new Map(before.lessons.map((l) => [l.id, l])),
    platform: platform.ctx,
    termLesson: new Map(platform.lessons.flatMap((l) => l.glossary.map((t) => [t.id, l.id] as const))),
    digest: platform.digest,
    materialize: platform.materialize,
  };
}

/** Cada revisão instalada se aplica, sem conflito, ao estado deixado pelas anteriores. */
export function chainIssues(platform: RevisionPlatform, revisions: ContentRevision[], from = 0): Issue[] {
  const out: Issue[] = [];
  for (let i = from; i < revisions.length; i++) {
    const shape = shapeIssues(revisions[i]);
    if (shape.length) {
      out.push(...shape.map((x) => ({ ...x, path: `${revisions[i].id}: ${x.path}` })));
      continue;
    }
    const { issues } = evaluateRevision(revisions[i], contextAt(platform, revisions.slice(0, i)));
    out.push(...issues.filter((x) => x.severity === 'error').map((x) => ({ ...x, path: `${revisions[i].id}: ${x.path}` })));
  }
  return out;
}

export function planRevision(raw: unknown, sha256: string, lock: RevisionLock, platform: RevisionPlatform, now: string): RevisionPlan {
  const shape = shapeIssues(raw);
  const pkg = raw as ContentRevision;
  const entry = shape.length ? undefined : lock.revisions.find((r) => r.id === pkg.id);
  const base = { revisionId: String(pkg?.id), from: entry?.release, to: String(pkg?.release), changes: [] as Change[], notices: [] as string[], lockAfter: lock, results: new Map<string, Lesson>() };
  const refused = (reasons: string[], issues: Issue[] = []): RevisionPlan => ({ ...base, action: 'refused', reasons, issues });
  if (shape.length) return refused(['O arquivo não tem a forma de uma revisão.'], shape);

  if (entry) {
    const order = compareRelease(pkg.release, entry.release);
    if (order === 0 && entry.sha256 === sha256) return { ...base, action: 'unchanged', reasons: [`${pkg.id}@${pkg.release} já está instalada com este mesmo conteúdo.`], issues: [] };
    if (order === 0) return refused([`${pkg.id}@${pkg.release} já está instalada com OUTRO conteúdo. Uma release publicada não muda: aumente a versão.`]);
    if (order < 0) return refused([`A release instalada (${entry.release}) é mais nova que ${pkg.release}.`]);
  }

  const at = entry ? lock.revisions.indexOf(entry) : lock.revisions.length;
  const evaluation = evaluateRevision(pkg, contextAt(platform, platform.installed.slice(0, at)));
  const issues = [...evaluation.issues];
  if (issues.some((x) => x.severity === 'error')) return refused(['A revisão não pode ser aplicada.'], issues);

  const revisions = [...platform.installed.slice(0, at), pkg, ...platform.installed.slice(at + (entry ? 1 : 0))];
  const later = chainIssues(platform, revisions, at + 1);
  if (later.length) return refused(['Revisões instaladas depois deixariam de se aplicar.'], [...issues, ...later]);

  // Em relação ao que o aluno vê HOJE (inclusive o que a release anterior desta revisão acrescentou), nada sai.
  const composed = composeRevisions(platform.authored, revisions, platform.materialize);
  const today = composeRevisions(platform.authored, platform.installed, platform.materialize);
  const affected = new Set([...pkg.lessons.map((l) => l.lessonId), ...(entry?.lessons ?? [])]);
  const notices: string[] = [];
  const results = new Map<string, Lesson>();
  for (const id of affected) {
    const installed = today.lessons.find((l) => l.id === id)!;
    const next = composed.lessons.find((l) => l.id === id)!;
    issues.push(...preservationIssues(installed, next, platform.authored.find((l) => l.id === id)!, `$.lessons(${id})`));
    notices.push(...noticesOf(installed, next));
    results.set(id, next);
  }
  for (const problem of composed.problems) err(issues, '$', problem);
  if (issues.some((x) => x.severity === 'error')) return refused(['A revisão desfaria algo que o aluno já tem.'], issues);

  const record: InstalledRevision = { id: pkg.id, release: pkg.release, sha256, lessons: pkg.lessons.map((l) => l.lessonId), importedAt: now };
  const entries = [...lock.revisions];
  entries.splice(at, entry ? 1 : 0, record);
  return { ...base, action: entry ? 'update' : 'install', reasons: [], issues, changes: evaluation.changes, notices, lockAfter: { ...lock, revisions: entries }, results };
}

export interface RevertPlan {
  action: 'revert' | 'refused';
  revisionId: string;
  from?: string;
  reasons: string[];
  notices: string[];
  lockAfter: RevisionLock;
}

/** Retirar uma revisão: volta ao estado sem ela. É a única operação que faz algo deixar de aparecer, e só por pedido. */
export function planRevert(id: string, lock: RevisionLock, platform: RevisionPlatform): RevertPlan {
  const entry = lock.revisions.find((r) => r.id === id);
  const refused = (...reasons: string[]): RevertPlan => ({ action: 'refused', revisionId: id, from: entry?.release, reasons, notices: [], lockAfter: lock });
  if (!entry) return refused(`Não há revisão "${id}" instalada.`);
  const at = lock.revisions.indexOf(entry);
  const revisions = platform.installed.filter((_, i) => i !== at);
  const later = chainIssues(platform, revisions, at);
  if (later.length) return refused('Revisões instaladas depois dependem desta: retire-as antes.', ...later.map((x) => `${x.path}: ${x.message}`));

  const today = composeRevisions(platform.authored, platform.installed, platform.materialize);
  const without = composeRevisions(platform.authored, revisions, platform.materialize);
  const notices: string[] = [];
  for (const lessonId of entry.lessons) {
    const before = today.lessons.find((l) => l.id === lessonId)!;
    const after = without.lessons.find((l) => l.id === lessonId)!;
    const gone = (a: { id: string }[], b: { id: string }[]) => a.filter((x) => !b.some((y) => y.id === x.id)).map((x) => x.id);
    const ids = [
      ...gone(before.sections, after.sections),
      ...gone(before.comprehension, after.comprehension),
      ...gone(before.mastery, after.mastery),
      ...gone(before.exercises, after.exercises),
      ...gone(before.unrealTasks, after.unrealTasks),
      ...gone(before.flashcards, after.flashcards),
    ];
    if (ids.length) notices.push(`${lessonId}: deixam de aparecer ${ids.join(', ')}. O progresso e os rascunhos continuam no navegador e no backup; reinstalar a revisão os traz de volta.`);
  }
  return { action: 'revert', revisionId: id, from: entry.release, reasons: [], notices, lockAfter: { ...lock, revisions: lock.revisions.filter((r) => r.id !== id) } };
}
