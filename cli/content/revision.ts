/**
 * Revisões de aulas escritas em TypeScript, no Content Manager:
 *
 *   validate|inspect <revisao.json>               forma, conflitos, preservação e portão; nada é compilado nem escrito
 *   import <revisao.json> [--dry-run]             plano, compilação real, instalação transacional e verificação
 *   export <aula…> [--out <pasta>] [--without id] o dossiê de cada aula para quem vai escrever a revisão
 *   revert <id> [--dry-run]                       retira uma revisão instalada, com a mesma transação
 *
 * `validate`, `inspect` e `import` são os mesmos comandos dos pacotes: o campo `format` do arquivo diz qual é.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { ContentRevision, RevisionLock } from '../../src/content/revisions/format.ts';
import { shapeIssues } from '../../src/content/revisions/validate.ts';
import { composeRevisions } from '../../src/content/revisions/apply.ts';
import { lessonBrief } from '../../src/content/revisions/brief.ts';
import { chainIssues, planRevert, planRevision, type RevisionPlan, type RevisionPlatform } from '../../src/content/revisions/plan.ts';
import { auditLesson } from '../../src/content/audit/rubric.ts';
import { compileAll, ContentError, EXIT, printIssues, readPackage, type ContentDeps, type ContentIo } from './command.ts';
import { revisionJobs } from './compile.ts';
import type { Platform } from './platform.ts';
import { generateRevisionIndex, readRevisionHistory, readRevisionLock, REVISION_HISTORY, REVISION_INDEX, REVISION_LOCK, revisionFile, type RevisionHistoryEntry } from './revisionStore.ts';
import { acquire, sha256, write } from './store.ts';

export const digest = (text: string) => createHash('sha256').update(text).digest('hex');

export function revisionPlatform(platform: Platform): RevisionPlatform {
  return { authored: platform.authored, lessons: platform.lessons, installed: platform.revisions, ctx: platform.ctx, digest, materialize: platform.materialize };
}

/** O plano supõe que o que a plataforma carrega é o que o lock diz, na mesma ordem. */
function assertCoherent(lock: RevisionLock, platform: Platform) {
  const loaded = platform.revisions.map((r) => `${r.id}@${r.release}`).join(',');
  const locked = lock.revisions.map((r) => `${r.id}@${r.release}`).join(',');
  if (loaded !== locked) throw new ContentError(`As revisões carregadas (${loaded || 'nenhuma'}) não são as do lock (${locked || 'nenhuma'}). Rode \`content verify\`: nada foi escrito.`, EXIT.failed);
}

async function planFor(path: string, deps: ContentDeps) {
  const { raw, bytes } = await readPackage(path);
  const platform = await deps.loadPlatform(deps.root);
  const lock = await readRevisionLock(deps.root);
  assertCoherent(lock, platform);
  const stamp = deps.now().toISOString();
  const sha = sha256(bytes);
  const plan = planRevision(raw, sha, lock, revisionPlatform(platform), stamp);
  return { raw: raw as ContentRevision, bytes, platform, lock, stamp, sha, plan };
}

function printPlan(plan: RevisionPlan, io: ContentIo) {
  const label = { install: 'INSTALAR', update: 'ATUALIZAR', unchanged: 'NADA A FAZER', refused: 'RECUSADO' }[plan.action];
  io.out(`${label}  revisão ${plan.revisionId} ${plan.from ? `${plan.from} → ` : ''}${plan.to}`);
  for (const r of plan.reasons) io.out(`  ${r}`);
  for (const c of plan.changes) io.out(`  ${c.op === 'add' ? '+' : '~'} ${c.lessonId} ${c.target}`);
  for (const n of plan.notices) io.out(`  atenção: ${n}`);
}

function printAudit(platform: Platform, plan: RevisionPlan, io: ContentIo) {
  for (const [id, next] of plan.results) {
    const today = platform.lessons.find((l) => l.id === id)!;
    io.out(`  rubrica estrutural de ${id}: ${auditLesson(today).score} → ${auditLesson(next).score} de 100 (não mede correção técnica)`);
  }
}

export async function revisionValidate(path: string, deps: ContentDeps, io: ContentIo): Promise<number> {
  const { platform, plan } = await planFor(path, deps);
  if (plan.issues.length) printIssues(plan.issues, io);
  printPlan(plan, io);
  printAudit(platform, plan, io);
  if (plan.action === 'refused') return EXIT.invalid;
  io.out('O código não foi compilado: use import --dry-run com --sandbox.');
  return EXIT.ok;
}

export async function revisionInspect(path: string, deps: ContentDeps, io: ContentIo): Promise<number> {
  const { raw, platform, plan } = await planFor(path, deps);
  // Sem a forma certa não há o que descrever com segurança.
  if (shapeIssues(raw).length) {
    printIssues(plan.issues, io);
    return EXIT.invalid;
  }
  io.out(`${raw.id}@${raw.release} — ${raw.title}`);
  io.out(`autores     ${(raw.authors ?? []).join(', ')}`);
  io.out(`resumo      ${raw.summary}`);
  for (const l of raw.lessons) {
    io.out(`\naula ${l.lessonId} — ${l.reason}`);
    for (const s of l.sections ?? []) io.out(`  seção ${s.id} (${s.kind}): ${s.title}`);
    for (const e of l.exercises ?? []) io.out(`  exercício ${e.id} [${e.target}${e.testCases ? `, ${e.testCases.length} casos` : ''}]: ${e.title}`);
    for (const r of l.references ?? []) io.out(`  referência ${r.source}: ${r.url}`);
  }
  io.out(`\nexemplos conferidos por compilação: ${raw.examples?.length ?? 0}`);
  if (plan.issues.length) printIssues(plan.issues, io);
  printPlan(plan, io);
  printAudit(platform, plan, io);
  return plan.action === 'refused' ? EXIT.invalid : EXIT.ok;
}

export async function revisionImport(path: string, options: { dryRun: boolean }, deps: ContentDeps, io: ContentIo, signal?: AbortSignal): Promise<number> {
  const { raw, bytes, platform, lock, stamp, sha, plan } = await planFor(path, deps);
  if (plan.issues.length) printIssues(plan.issues, io);
  printPlan(plan, io);
  if (plan.action === 'refused') return EXIT.invalid;
  if (plan.action === 'unchanged') return EXIT.ok;
  printAudit(platform, plan, io);

  if (!deps.executor) {
    if (options.dryRun) {
      io.out('Dry-run sem compilação: o código da revisão não foi conferido. Para conferir, repita com --sandbox ou --trust-host-code.');
      return EXIT.ok;
    }
    io.err('O import compila o código da revisão antes de instalar. Escolha: --sandbox (container restrito; recomendado para conteúdo de terceiros) ou --trust-host-code (sem isolamento).');
    return EXIT.untrusted;
  }
  const jobs = revisionJobs(raw);
  const checks = jobs.length ? await compileAll(jobs, deps, io, signal) : [];
  if (signal?.aborted) {
    io.err('Cancelado: nada foi escrito.');
    return 130;
  }
  if (checks.some((c) => !c.ok)) {
    io.err('O código da revisão não passou na compilação real: nada foi escrito.');
    return EXIT.failed;
  }
  if (!jobs.length) io.out('  a revisão não acrescenta nem altera código compilável.');
  if (options.dryRun) {
    io.out(`Dry-run: validação, conflitos, plano${jobs.length ? ' e compilação' : ''} aprovados; nada foi escrito.`);
    return EXIT.ok;
  }

  const compiled = checks.length ? `${checks.length} compilação(ões) reais aprovadas (${[...new Set(checks.map((c) => c.toolchain))].join(', ')})` : 'sem código a compilar';
  return transact(
    deps,
    io,
    lock,
    new Map<string, string | null>([
      [revisionFile(raw.id), bytes.toString('utf8')],
      [REVISION_LOCK, `${JSON.stringify(plan.lockAfter, null, 2)}\n`],
      [REVISION_INDEX, generateRevisionIndex(plan.lockAfter)],
    ]),
    stamp,
    (verification, backup) => ({ at: stamp, revisionId: raw.id, action: plan.action as 'install' | 'update', from: plan.from, to: plan.to, sha256: sha, verification: `${verification}; ${compiled}`, backup }),
    `${plan.action === 'install' ? 'Instalada' : 'Atualizada'}: revisão ${raw.id}@${raw.release}.`,
    signal,
  );
}

/** Escreve com backup, verifica e desfaz se reprovar: o mesmo caminho para instalar, atualizar e retirar. */
async function transact(
  deps: ContentDeps,
  io: ContentIo,
  planned: unknown,
  changes: Map<string, string | null>,
  stamp: string,
  entry: (verification: string, backup: string) => RevisionHistoryEntry,
  done: string,
  signal?: AbortSignal,
): Promise<number> {
  const release = await acquire(deps.root);
  try {
    if (JSON.stringify(await readRevisionLock(deps.root)) !== JSON.stringify(planned)) throw new ContentError('O lock mudou durante o comando: nada foi escrito. Repita.', EXIT.failed);
    const tx = await write(deps.root, changes, `${stamp.replace(/[:.]/g, '-')}-revisao`);
    io.out(`backup      ${tx.backup}`);
    let verdict: { ok: boolean; summary: string };
    try {
      verdict = await deps.verify(deps.root, io, signal);
    } catch (e) {
      await tx.rollback();
      throw e;
    }
    if (!verdict.ok) {
      await tx.rollback();
      io.err(`A verificação falhou (${verdict.summary}). Tudo foi restaurado ao estado anterior; o backup continua em ${tx.backup}.`);
      return EXIT.failed;
    }
    const history = [...(await readRevisionHistory(deps.root)), entry(verdict.summary, tx.backup.replace(/\\/g, '/'))];
    await writeFile(join(deps.root, REVISION_HISTORY), `${JSON.stringify(history, null, 2)}\n`);
    io.out(`${done} Verificação: ${verdict.summary}.`);
    return EXIT.ok;
  } finally {
    await release();
  }
}

export async function revisionRevert(id: string, options: { dryRun: boolean }, deps: ContentDeps, io: ContentIo, signal?: AbortSignal): Promise<number> {
  const platform = await deps.loadPlatform(deps.root);
  const lock = await readRevisionLock(deps.root);
  assertCoherent(lock, platform);
  const plan = planRevert(id, lock, revisionPlatform(platform));
  io.out(`${plan.action === 'refused' ? 'RECUSADO' : 'RETIRAR'}  revisão ${id}${plan.from ? ` ${plan.from}` : ''}`);
  for (const r of plan.reasons) io.out(`  ${r}`);
  for (const n of plan.notices) io.out(`  atenção: ${n}`);
  if (plan.action === 'refused') return EXIT.invalid;
  if (options.dryRun) {
    io.out('Dry-run: nada foi escrito.');
    return EXIT.ok;
  }
  const stamp = deps.now().toISOString();
  return transact(
    deps,
    io,
    lock,
    new Map<string, string | null>([
      [revisionFile(id), null],
      [REVISION_LOCK, `${JSON.stringify(plan.lockAfter, null, 2)}\n`],
      [REVISION_INDEX, generateRevisionIndex(plan.lockAfter)],
    ]),
    stamp,
    (verification, backup) => ({ at: stamp, revisionId: id, action: 'revert', from: plan.from, verification, backup }),
    `Retirada: revisão ${id}.`,
    signal,
  );
}

export async function revisionExport(lessonIds: string[], options: { out?: string; without?: string }, deps: ContentDeps, io: ContentIo): Promise<number> {
  const platform = await deps.loadPlatform(deps.root);
  const lock = await readRevisionLock(deps.root);
  let until = platform.revisions.length;
  if (options.without !== undefined) {
    until = lock.revisions.findIndex((r) => r.id === options.without);
    if (until < 0) throw new ContentError(`Não há revisão "${options.without}" instalada.`, EXIT.invalid);
  }
  // Para uma release nova, os hashes são os do estado anterior à revisão que ela substitui.
  const applied = platform.revisions.slice(0, until);
  const state = composeRevisions(platform.authored, applied, platform.materialize).lessons;
  if (lessonIds.length > 1 && !options.out) throw new ContentError('Para mais de uma aula, dê a pasta de saída com --out.', EXIT.invalid);
  const briefs = lessonIds.map((id) => {
    const lesson = state.find((l) => l.id === id);
    const authored = platform.authored.find((l) => l.id === id);
    if (!lesson || !authored) throw new ContentError(`"${id}" não é uma aula escrita em TypeScript.`, EXIT.invalid);
    return lessonBrief({
      lesson,
      authored,
      lessons: platform.lessons,
      concepts: platform.concepts,
      stubs: platform.stubs as Parameters<typeof lessonBrief>[0]['stubs'],
      labs: platform.labs,
      activities: platform.activities,
      baseline: platform.baseline,
      revisedBy: applied.filter((r) => r.lessons.some((l) => l.lessonId === id)).map((r) => `${r.id}@${r.release}`),
      digest,
    });
  });
  if (!options.out) {
    io.out(`${JSON.stringify(briefs[0], null, 2)}\n`);
    return EXIT.ok;
  }
  await mkdir(resolve(options.out), { recursive: true });
  for (const brief of briefs) {
    const file = join(resolve(options.out), `${brief.lessonId}.cerne-lesson.json`);
    await writeFile(file, `${JSON.stringify(brief, null, 2)}\n`);
    io.out(`gravado em ${file} (rubrica atual: ${brief.structuralAudit.score}/100)`);
  }
  return EXIT.ok;
}

/** Parte de `content verify`: lock, arquivos, módulo gerado e a cadeia de revisões sem conflito com as aulas. */
export async function verifyRevisions(root: string, platform: Platform): Promise<{ count: number; problems: string[] }> {
  const problems: string[] = [];
  const lock = await readRevisionLock(root);
  if (new Set(lock.revisions.map((r) => r.id)).size !== lock.revisions.length) problems.push(`${REVISION_LOCK}: revisão repetida.`);
  const index = existsSync(join(root, REVISION_INDEX)) ? await readFile(join(root, REVISION_INDEX), 'utf8') : '';
  if (index !== generateRevisionIndex(lock)) problems.push(`${REVISION_INDEX} não corresponde ao lock (editado à mão ou import interrompido).`);
  for (const r of lock.revisions) {
    const file = join(root, revisionFile(r.id));
    if (!existsSync(file)) problems.push(`${revisionFile(r.id)} não existe.`);
    else if (sha256(await readFile(file)) !== r.sha256) problems.push(`${revisionFile(r.id)} foi alterado depois do import (SHA-256 diferente do lock).`);
  }
  for (const issue of chainIssues(revisionPlatform(platform), platform.revisions)) problems.push(`${issue.path}: ${issue.message}`);
  return { count: lock.revisions.length, problems };
}
