/**
 * `node cli/cerne.mjs content …` — o Content Manager.
 *
 *   validate <pacote.json>                 forma e sentido contra a plataforma real, sem compilar nem escrever
 *   inspect <pacote.json>                  o que o pacote traz, para a revisão editorial
 *   import <pacote.json> --dry-run         plano do import (e a compilação, se uma modalidade for dada); nada é escrito
 *   import <pacote.json> --sandbox|--trust-host-code   valida, compila, instala, verifica; desfaz se algo falhar
 *   verify                                 lock, arquivos instalados e módulo gerado coerentes; pacotes revalidados
 *   inventory [--out <arquivo>]            inventário de aulas, conceitos e pacotes (JSON)
 *   coverage [--out <arquivo>]             cobertura por área e por conceito (JSON e resumo)
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Executor } from '../../src/runtime/contract.ts';
import type { ContentPackage } from '../../src/content/packages/format.ts';
import { lockIssues, planImport, type ImportPlan } from '../../src/content/packages/plan.ts';
import { coverage, inventory } from '../../src/content/packages/report.ts';
import { auditLessons, auditMarkdown } from '../../src/content/audit/rubric.ts';
import { validatePackage, type Issue } from '../../src/content/packages/validate.ts';
import { AUTHORED } from '../../src/content/packages/context.ts';
import { checkCode, packageJobs, type CodeCheck, type CodeJob } from './compile.ts';
import { loadPlatform, type Platform, type PlatformLoader } from './platform.ts';
import { verifyRevisions } from './revision.ts';
import { acquire, generateIndex, HISTORY, INDEX, installedFile, LOCK, readHistory, readLock, sha256, write, type HistoryEntry } from './store.ts';

export interface ContentIo {
  out: (line: string) => void;
  err: (line: string) => void;
}

/** Roda os portões depois de escrever: a suíte de conteúdo (o mesmo portão de toda aula) e o typecheck. */
export type Verifier = (root: string, io: ContentIo, signal?: AbortSignal) => Promise<{ ok: boolean; summary: string }>;

export interface ContentDeps {
  root: string;
  loadPlatform: PlatformLoader;
  verify: Verifier;
  /** Só existe quando o usuário escolheu uma modalidade de execução. */
  executor?: () => Promise<Executor>;
  now: () => Date;
}

export class ContentError extends Error {
  readonly exit: number;
  constructor(message: string, exit: number) {
    super(message);
    this.exit = exit;
  }
}

export const EXIT = { ok: 0, failed: 1, invalid: 2, untrusted: 4 } as const;

export async function readPackage(path: string): Promise<{ raw: unknown; bytes: Buffer }> {
  const bytes = await readFile(resolve(path));
  if (bytes.length > 8 * 1024 * 1024) throw new ContentError('Pacote maior que 8 MiB: recusado.', EXIT.invalid);
  try {
    return { raw: JSON.parse(bytes.toString('utf8')), bytes };
  } catch (e) {
    throw new ContentError(`O arquivo não é JSON válido: ${(e as Error).message}`, EXIT.invalid);
  }
}

export function printIssues(issues: Issue[], io: ContentIo) {
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  for (const i of errors) io.err(`ERRO   ${i.path}: ${i.message}`);
  for (const i of warnings) io.out(`aviso  ${i.path}: ${i.message}`);
  io.out(`${errors.length} erro(s), ${warnings.length} aviso(s) editorial(is).`);
}

function printPlan(plan: ImportPlan, io: ContentIo) {
  const label = { install: 'INSTALAR', update: 'ATUALIZAR', unchanged: 'NADA A FAZER', refused: 'RECUSADO' }[plan.action];
  io.out(`${label}  ${plan.packageId} ${plan.from ? `${plan.from} → ` : ''}${plan.to}`);
  for (const r of plan.reasons) io.out(`  ${r}`);
  for (const c of plan.changes) io.out(`  ${c.op === 'add' ? '+' : c.op === 'update' ? '~' : '-'} ${c.kind} ${c.id}${c.reason ? ` — ${c.reason}` : ''}`);
  for (const n of plan.notices) io.out(`  atenção: ${n}`);
}

function printChecks(checks: CodeCheck[], io: ContentIo) {
  for (const c of checks) io.out(`  ${c.ok ? '[ok]' : '[--]'} ${c.subject} — ${c.expectation === 'passes' ? 'deve passar' : 'não deve passar'}: ${c.detail} (${c.toolchain})`);
}

async function prepare(path: string, deps: ContentDeps, io: ContentIo) {
  const { raw, bytes } = await readPackage(path);
  const platform = await deps.loadPlatform(deps.root);
  const result = validatePackage(raw, platform.ctx);
  printIssues(result.issues, io);
  if (!result.ok || !result.pkg) throw new ContentError('Pacote inválido: nada foi escrito.', EXIT.invalid);
  return { pkg: result.pkg, sha: sha256(bytes), bytes, platform };
}

export async function compileAll(jobs: CodeJob[], deps: ContentDeps, io: ContentIo, signal?: AbortSignal): Promise<CodeCheck[]> {
  const executor = await deps.executor!();
  const checks = await checkCode(jobs, executor, (l) => io.err(l), signal);
  printChecks(checks, io);
  return checks;
}

export async function contentValidate(path: string, deps: ContentDeps, io: ContentIo): Promise<number> {
  const { pkg } = await prepare(path, deps, io);
  io.out(`Pacote válido: ${pkg.id}@${pkg.release} · ${pkg.lessons.length} aula(s) · ${pkg.concepts.length} conceito(s) · ${pkg.labs.length} laboratório(s). O código não foi compilado: use import --dry-run com --sandbox.`);
  return EXIT.ok;
}

export async function contentInspect(path: string, deps: ContentDeps, io: ContentIo): Promise<number> {
  const { raw } = await readPackage(path);
  const platform = await deps.loadPlatform(deps.root);
  const result = validatePackage(raw, platform.ctx);
  const pkg = raw as ContentPackage;
  io.out(`${pkg.id}@${pkg.release} — ${pkg.title}`);
  io.out(`autores     ${(pkg.authors ?? []).join(', ')}`);
  io.out(`resumo      ${pkg.summary}`);
  for (const l of pkg.lessons ?? []) {
    const stub = platform.ctx.stubs.get(l.id);
    io.out(`\naula ${l.id} — ${l.title} (${l.tier}, ${l.duration} min, área ${l.areaId}${stub ? '' : ', FORA DO CURRÍCULO'})`);
    io.out(`  camadas    ${l.layers.join(', ')}`);
    io.out(`  seções     ${l.sections.map((s) => `${s.kind}:${s.id}`).join(' · ')}`);
    io.out(`  conceitos  ${l.concepts.join(', ')}`);
    io.out(`  avaliação  ${l.comprehension.length} compreensão · ${l.mastery.length} domínio (${[...new Set(l.mastery.map((q) => q.kind))].join(', ')})`);
    io.out(`  prática    ${l.exercises.map((e) => `${e.id} [${e.target}${e.testCases ? `, ${e.testCases.length} casos` : ''}]`).join(' · ')}`);
    io.out(`  campo      ${l.unrealTasks.map((t) => `${t.id} [${t.env ?? 'unreal'}]`).join(' · ')}`);
    io.out(`  referências ${l.references.map((r) => `${r.source}: ${r.url}`).join('\n              ')}`);
  }
  for (const lab of pkg.labs ?? []) io.out(`\nlaboratório ${lab.id} (rastreamento guiado, ${lab.cases.length} caso(s)) — ${lab.objective}\n  simplificação: ${lab.simplification}`);
  for (const r of pkg.removals ?? []) io.out(`\nremove ${r.kind} ${r.id} — ${r.reason}`);
  io.out('');
  printIssues(result.issues, io);
  return result.ok ? EXIT.ok : EXIT.invalid;
}

export async function contentImport(path: string, options: { dryRun: boolean }, deps: ContentDeps, io: ContentIo, signal?: AbortSignal): Promise<number> {
  const { pkg, sha, bytes, platform } = await prepare(path, deps, io);
  const lock = await readLock(deps.root);
  const stamp = deps.now().toISOString();
  const plan = planImport(pkg, sha, lock, platform.ctx.concepts.map((c) => ({ id: c.id, requires: platform.concepts.find((x) => x.id === c.id)?.requires ?? [], owner: c.owner })), stamp);
  printPlan(plan, io);
  if (plan.action === 'refused') return EXIT.invalid;
  if (plan.action === 'unchanged') return EXIT.ok;

  if (!deps.executor) {
    if (options.dryRun) {
      io.out('Dry-run sem compilação: o código do pacote não foi conferido. Para conferir, repita com --sandbox ou --trust-host-code.');
      return EXIT.ok;
    }
    io.err('O import compila o código do pacote antes de instalar. Escolha: --sandbox (container restrito; recomendado para conteúdo de terceiros) ou --trust-host-code (sem isolamento).');
    return EXIT.untrusted;
  }
  const checks = await compileAll(packageJobs(pkg), deps, io, signal);
  if (signal?.aborted) {
    io.err('Cancelado: nada foi escrito.');
    return 130;
  }
  if (checks.some((c) => !c.ok)) {
    io.err('O código do pacote não passou na compilação real: nada foi escrito.');
    return EXIT.failed;
  }
  if (options.dryRun) {
    io.out('Dry-run: validação, plano e compilação aprovados; nada foi escrito.');
    return EXIT.ok;
  }

  const release = await acquire(deps.root);
  try {
    // O lock pode ter mudado entre o plano e a aquisição: o plano só vale para o lock que o gerou.
    const current = await readLock(deps.root);
    if (JSON.stringify(current) !== JSON.stringify(lock)) throw new ContentError('O lock mudou durante o import: nada foi escrito. Repita o comando.', EXIT.failed);
    const changes = new Map<string, string | null>([
      [installedFile(pkg.id), bytes.toString('utf8')],
      [LOCK, `${JSON.stringify(plan.lockAfter, null, 2)}\n`],
      [INDEX, generateIndex(plan.lockAfter)],
    ]);
    const tx = await write(deps.root, changes, stamp.replace(/[:.]/g, '-'));
    io.out(`backup      ${tx.backup}`);
    const verdict = await deps.verify(deps.root, io, signal);
    if (!verdict.ok) {
      await tx.rollback();
      io.err(`A verificação depois de instalar falhou (${verdict.summary}). Tudo foi restaurado ao estado anterior; o backup continua em ${tx.backup}.`);
      return EXIT.failed;
    }
    const history: HistoryEntry[] = [...(await readHistory(deps.root)), { at: stamp, packageId: pkg.id, action: plan.action, from: plan.from, to: plan.to, sha256: sha, verification: `${verdict.summary}; ${checks.length} compilação(ões) reais aprovadas (${[...new Set(checks.map((c) => c.toolchain))].join(', ')})`, backup: tx.backup.replace(/\\/g, '/') }];
    await writeFile(join(deps.root, HISTORY), `${JSON.stringify(history, null, 2)}\n`);
    io.out(`${plan.action === 'install' ? 'Instalado' : 'Atualizado'}: ${pkg.id}@${pkg.release}. Verificação: ${verdict.summary}.`);
    return EXIT.ok;
  } finally {
    await release();
  }
}

export async function contentVerify(deps: ContentDeps, io: ContentIo): Promise<number> {
  const problems: string[] = [];
  const lock = await readLock(deps.root);
  problems.push(...lockIssues(lock));
  const index = existsSync(join(deps.root, INDEX)) ? await readFile(join(deps.root, INDEX), 'utf8') : '';
  if (index !== generateIndex(lock)) problems.push(`${INDEX} não corresponde ao lock (editado à mão ou import interrompido).`);
  for (const p of lock.packages) {
    const file = join(deps.root, installedFile(p.id));
    if (!existsSync(file)) {
      problems.push(`${installedFile(p.id)} não existe.`);
      continue;
    }
    if (sha256(await readFile(file)) !== p.sha256) problems.push(`${installedFile(p.id)} foi alterado depois do import (SHA-256 diferente do lock).`);
  }
  const platform = await deps.loadPlatform(deps.root);
  for (const pkg of platform.packages) {
    const result = validatePackage(pkg, platform.ctx);
    for (const i of result.issues.filter((x) => x.severity === 'error')) problems.push(`${pkg.id}: ${i.path}: ${i.message}`);
  }
  const notRegistered = platform.packages.flatMap((p) => p.lessons.map((l) => l.id)).filter((id) => !platform.lessons.some((l) => l.id === id));
  for (const id of notRegistered) problems.push(`a aula ${id} está instalada, mas não aparece no registro de aulas.`);
  const revisions = await verifyRevisions(deps.root, platform);
  problems.push(...revisions.problems);
  for (const line of problems) io.err(`ERRO   ${line}`);
  io.out(`${lock.packages.length} pacote(s) e ${revisions.count} revisão(ões) instalados; ${problems.length ? `${problems.length} problema(s)` : 'lock, arquivos, módulo gerado e conteúdo coerentes'}.`);
  return problems.length ? EXIT.failed : EXIT.ok;
}

function owners(platform: Platform) {
  return {
    lesson: (id: string) => platform.ctx.lessonOwner.get(id) ?? AUTHORED,
    concept: (id: string) => platform.ctx.concepts.find((c) => c.id === id)?.owner ?? AUTHORED,
  };
}

async function emit(data: unknown, out: string | undefined, io: ContentIo) {
  const text = `${JSON.stringify(data, null, 2)}\n`;
  if (out) {
    await writeFile(resolve(out), text);
    io.out(`gravado em ${out}`);
  } else io.out(text);
}

export async function contentInventory(out: string | undefined, deps: ContentDeps, io: ContentIo): Promise<number> {
  const p = await deps.loadPlatform(deps.root);
  const data = inventory(p.lessons, p.concepts, owners(p), p.packages, deps.now().toISOString());
  await emit(data, out, io);
  if (out) io.out(`${data.lessons.length} aula(s), ${data.concepts.length} conceito(s), ${data.packages.length} pacote(s).`);
  return EXIT.ok;
}

export async function contentCoverage(out: string | undefined, deps: ContentDeps, io: ContentIo): Promise<number> {
  const p = await deps.loadPlatform(deps.root);
  const data = coverage(p.areas, p.lessons, p.concepts, p.activities, deps.now().toISOString());
  if (out) await emit(data, out, io);
  io.out(`${data.totals.produced} de ${data.totals.stubs} aulas produzidas · ${data.totals.concepts} conceitos, ${data.totals.conceptsWithGaps} com lacunas`);
  for (const a of data.areas) io.out(`${String(a.number).padStart(2)} ${a.title.padEnd(38)} ${String(a.produced).padStart(2)} produzida(s), ${String(a.planned).padStart(2)} planejada(s)${a.produced ? ` · camadas ausentes: ${a.missingLayers.join(', ') || 'nenhuma'}` : ''}`);
  if (!out) for (const c of data.concepts.filter((x) => x.gaps.length)) io.out(`  ${c.id} (${c.lessonId}): ${c.gaps.join('; ')}`);
  return EXIT.ok;
}

/**
 * Rubrica estrutural de 100 pontos das aulas produzidas. Com `--out x.json`, grava o JSON e, ao lado, `x.md` com a tabela e o
 * que falta em cada aula. A nota é estrutural: correção técnica e clareza continuam como revisão humana pendente.
 */
export async function contentAudit(out: string | undefined, deps: ContentDeps, io: ContentIo): Promise<number> {
  const p = await deps.loadPlatform(deps.root);
  const data = auditLessons(p.lessons, deps.now().toISOString());
  if (out) {
    await emit(data, out, io);
    const md = resolve(out).replace(/\.json$/i, '') + '.md';
    await writeFile(md, auditMarkdown(data));
    io.out(`Relatório legível: ${md}`);
  }
  io.out(`${data.summary.lessons} aula(s) produzida(s) · média ${data.summary.mean}/100 · mínima ${data.summary.min} · máxima ${data.summary.max}`);
  for (const c of data.summary.byCriterion) io.out(`  ${c.id.padEnd(12)} média ${String(c.mean).padStart(4)}/${c.max} · nota máxima em ${c.full} aula(s)`);
  io.out('Mérito técnico, clareza e adequação ao nível não entram na nota: são revisão humana.');
  return EXIT.ok;
}

/** Verificador real: a suíte de conteúdo do Vitest (o portão de toda aula) e o typecheck do projeto. */
export const realVerifier: Verifier = async (root, io, signal) => {
  const run = (args: string[]) =>
    new Promise<number>((done) => {
      const child = spawn(process.execPath, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, signal, env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' } });
      let tail = '';
      const keep = (chunk: Buffer) => (tail = (tail + chunk.toString()).slice(-20_000));
      child.stdout.on('data', keep);
      child.stderr.on('data', keep);
      child.on('error', () => done(-1));
      child.on('close', (code) => {
        // Os testes reprovados primeiro (a saída do Vitest termina pelo resumo), depois o fim da saída.
        if (code !== 0) io.err([...new Set(tail.split('\n').filter((l) => /FAIL|AssertionError|error TS\d/.test(l)))].slice(0, 40).concat(tail.trim().split('\n').slice(-8)).join('\n'));
        done(code ?? -1);
      });
    });
  io.err('verificando: vitest run src/content …');
  const tests = await run([join(root, 'node_modules', 'vitest', 'vitest.mjs'), 'run', 'src/content']);
  if (tests !== 0) return { ok: false, summary: 'a suíte de conteúdo (vitest run src/content) falhou' };
  io.err('verificando: tsc --noEmit …');
  const types = await run([join(root, 'node_modules', 'typescript', 'bin', 'tsc'), '--noEmit']);
  if (types !== 0) return { ok: false, summary: 'o typecheck (tsc --noEmit) falhou' };
  return { ok: true, summary: 'vitest run src/content e tsc --noEmit aprovados' };
};

export const defaultDeps = (root: string, executor?: () => Promise<Executor>): ContentDeps => ({ root, loadPlatform, verify: realVerifier, executor, now: () => new Date() });
