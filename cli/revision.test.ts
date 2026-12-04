import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { allStubs, areas, recommendedPath } from '@/content/curriculum';
import { concepts } from '@/content/concepts';
import { authoredLessons } from '@/content/lessons';
import { activities } from '@/content/activities';
import { baseline } from '@/content/baseline';
import { labs } from '@/labs/registry';
import { interviewQuestions } from '@/content/career';
import { contextFrom } from '@/content/packages/context';
import { figureComponent } from '@/content/packages/materialize';
import { composeRevisions } from '@/content/revisions/apply';
import type { ContentRevision } from '@/content/revisions/format';
import type { ExecutionReport, Executor } from '../src/runtime/contract.ts';
import type { ContentDeps, Verifier } from './content/command.ts';
import { contentVerify } from './content/command.ts';
import type { Platform } from './content/platform.ts';
import { revisionExport, revisionImport, revisionRevert } from './content/revision.ts';
import { generateRevisionIndex, readRevisionHistory, readRevisionLock, REVISION_HISTORY, REVISION_INDEX, REVISION_LOCK, revisionFile } from './content/revisionStore.ts';
import { generateIndex, INDEX } from './content/store.ts';

/**
 * A transação das revisões em uma pasta temporária: o que é escrito, o que é desfeito e o que nunca é tocado. As aulas
 * são as reais; compilador e verificação são controlados — a compilação real foi feita no import isolado da Etapa 8C.
 */
const DEMO = readFileSync('examples/content/cpp-copy-move.cerne-revision.json', 'utf8');
const ID = 'cpp-copy-move-revisao';
let root: string;
let lines: string[];
const io = { out: (l: string) => lines.push(l), err: (l: string) => lines.push(l) };

async function platformAt(dir: string): Promise<Platform> {
  const lock = await readRevisionLock(dir);
  const revisions: ContentRevision[] = await Promise.all(lock.revisions.map(async (r) => JSON.parse(await readFile(join(dir, revisionFile(r.id)), 'utf8'))));
  const lessons = composeRevisions(authoredLessons, revisions, figureComponent).lessons;
  const r = { stubs: allStubs, lessons, concepts, labs, activities, interview: interviewQuestions, packages: [], unrealVersion: baseline.unreal.version };
  return { ...r, areas, recommendedPath, authored: authoredLessons, revisions, materialize: figureComponent, baseline: { unreal: '5.8', cpp: 'C++20', verifiedOn: '2026-12-03' }, ctx: contextFrom(r) } as unknown as Platform;
}

const report = (status: ExecutionReport['status']): ExecutionReport => ({ status, build: { status: 'ok', warnings: 0, diagnostics: [], output: '', durationMs: 1 }, cases: [], toolchain: { family: 'gcc', name: 'gcc de teste' } }) as unknown as ExecutionReport;
const ran: string[] = [];
const executor = (fail?: string): Executor => ({ origin: 'cerne-runtime', run: async (subject) => (ran.push(subject.id), report(subject.id === fail ? 'failed' : subject.id.endsWith('-inicial') ? 'failed' : 'passed')) });
const passing: Verifier = async () => ({ ok: true, summary: 'verificação de teste aprovada' });
const failing: Verifier = async () => ({ ok: false, summary: 'verificação de teste reprovada' });
const deps = (change: Partial<ContentDeps> = {}): ContentDeps => ({ root, loadPlatform: platformAt, verify: passing, executor: async () => executor(), now: () => new Date('2026-12-04T06:00:00Z'), ...change });

const file = () => join(root, 'revisao.json');
const run = (change?: Partial<ContentDeps>, dryRun = false) => revisionImport(file(), { dryRun }, deps(change), io);

async function snapshot() {
  const files = [REVISION_LOCK, REVISION_INDEX, REVISION_HISTORY, revisionFile(ID)];
  return Object.fromEntries(await Promise.all(files.map(async (f) => [f, existsSync(join(root, f)) ? await readFile(join(root, f), 'utf8') : null])));
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'cerne-revision-'));
  lines = [];
  ran.length = 0;
  await mkdir(join(root, 'src/content/packages'), { recursive: true });
  await mkdir(join(root, 'src/content/revisions'), { recursive: true });
  await writeFile(join(root, INDEX), generateIndex({ format: 'cerne-content-lock', version: 1, packages: [] }));
  await writeFile(join(root, REVISION_INDEX), generateRevisionIndex({ format: 'cerne-revision-lock', version: 1, revisions: [] }));
  await writeFile(file(), DEMO);
});
afterEach(() => rm(root, { recursive: true, force: true }));

describe('content import de uma revisão', () => {
  it('dry-run valida, planeja e compila só o que muda, e não escreve nada', async () => {
    const before = await snapshot();
    expect(await run({}, true)).toBe(0);
    expect(ran).toEqual(['cpp-copy-move/ex-loot-no-copy-solucao', 'cpp-copy-move/ex-loot-no-copy-inicial', 'cpp-copy-move/exemplo-1']);
    expect(await snapshot()).toEqual(before);
    expect(existsSync(join(root, '.cerne'))).toBe(false);
  });

  it('sem modalidade de execução não instala', async () => {
    const before = await snapshot();
    expect(await run({ executor: undefined })).toBe(4);
    expect(await snapshot()).toEqual(before);
  });

  it('instala byte a byte, com backup e histórico, e reimportar não muda nada', async () => {
    expect(await run()).toBe(0);
    expect(await readFile(join(root, revisionFile(ID)), 'utf8')).toBe(DEMO);
    expect((await readRevisionHistory(root)).map((h) => `${h.action} ${h.to}`)).toEqual(['install 1.0.0']);
    expect(existsSync(join(root, '.cerne/content-backups'))).toBe(true);
    const after = await snapshot();
    lines = [];
    expect(await run()).toBe(0);
    expect(lines.join('\n')).toContain('NADA A FAZER');
    expect(await snapshot()).toEqual(after);
    lines = [];
    expect(await contentVerify(deps(), io), lines.join('\n')).toBe(0);
  });

  it('compilação reprovada: nada é escrito', async () => {
    const before = await snapshot();
    expect(await run({ executor: async () => executor('cpp-copy-move/ex-loot-no-copy-solucao') })).toBe(1);
    expect(await snapshot()).toEqual(before);
  });

  it('verificação reprovada ou interrompida por erro: tudo é restaurado', async () => {
    const before = await snapshot();
    expect(await run({ verify: failing })).toBe(1);
    expect(await snapshot()).toEqual(before);
    await expect(run({ verify: async () => { throw new Error('caiu'); } })).rejects.toThrow('caiu');
    expect(await snapshot()).toEqual(before);
    // O mutex foi liberado: o próximo import funciona.
    expect(await run()).toBe(0);
  });

  it('release nova reprovada preserva a anterior', async () => {
    await run();
    const after = await snapshot();
    await writeFile(file(), DEMO.replace('"release": "1.0.0"', '"release": "1.0.1"'));
    expect(await run({ verify: failing })).toBe(1);
    expect(await snapshot()).toEqual(after);
    expect(await run()).toBe(0);
    expect((await readRevisionLock(root)).revisions.map((r) => r.release)).toEqual(['1.0.1']);
  });

  it('retira com a mesma transação: dry-run, reprovação restaurada e retirada', async () => {
    await run();
    const after = await snapshot();
    expect(await revisionRevert(ID, { dryRun: true }, deps(), io)).toBe(0);
    expect(await revisionRevert(ID, { dryRun: false }, deps({ verify: failing }), io)).toBe(1);
    expect(await snapshot()).toEqual(after);
    expect(await revisionRevert(ID, { dryRun: false }, deps(), io)).toBe(0);
    expect((await readRevisionLock(root)).revisions).toEqual([]);
    expect(existsSync(join(root, revisionFile(ID)))).toBe(false);
    expect((await readRevisionHistory(root)).map((h) => h.action)).toEqual(['install', 'revert']);
    expect(await revisionRevert(ID, { dryRun: false }, deps(), io)).toBe(2);
  });

  it('verify acha a revisão alterada depois do import e o módulo editado à mão', async () => {
    await run();
    await writeFile(join(root, revisionFile(ID)), DEMO.replace('Quem é chamado', 'Quem foi chamado'));
    await writeFile(join(root, REVISION_INDEX), '// editado\n');
    lines = [];
    expect(await contentVerify(deps(), io)).toBe(1);
    expect(lines.join('\n')).toContain('SHA-256 diferente do lock');
    expect(lines.join('\n')).toContain(`${REVISION_INDEX} não corresponde ao lock`);
  });

  it('export grava o dossiê; --without devolve os hashes do estado anterior à revisão', async () => {
    const out = join(root, 'briefs');
    const read = async () => JSON.parse(await readFile(join(out, 'cpp-copy-move.cerne-lesson.json'), 'utf8'));
    await revisionExport(['cpp-copy-move'], { out }, deps(), io);
    const original = (await read()).expects;
    await run();
    await revisionExport(['cpp-copy-move'], { out }, deps(), io);
    expect((await read()).revisedBy).toEqual([`${ID}@1.0.0`]);
    expect((await read()).expects.summary).not.toBe(original.summary);
    await revisionExport(['cpp-copy-move'], { out, without: ID }, deps(), io);
    expect((await read()).expects).toEqual(original);
  });

  it('o Git não converte o fim de linha dos arquivos conferidos byte a byte', () => {
    const paths = [REVISION_INDEX, REVISION_LOCK, REVISION_HISTORY, revisionFile('x'), 'examples/content/x.cerne-revision.json', 'docs/editorial/x.schema.json'];
    const attributes = execFileSync('git', ['check-attr', 'text', '--', ...paths], { encoding: 'utf8' });
    for (const path of paths) expect(attributes).toContain(`${path}: text: unset`);
  });
});
