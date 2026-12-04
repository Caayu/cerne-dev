import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { allStubs, areas, recommendedPath } from '@/content/curriculum';
import { concepts } from '@/content/concepts';
import { authoredLessons, lessons } from '@/content/lessons';
import { activities } from '@/content/activities';
import { baseline } from '@/content/baseline';
import { labs } from '@/labs/registry';
import { interviewQuestions } from '@/content/career';
import { contextFrom } from '@/content/packages/context';
import { installedPackages } from '@/content/packages/installed';
import type { ContentPackage } from '@/content/packages/format';
import type { ExecutionReport, Executor } from '../src/runtime/contract.ts';
import { contentImport, contentVerify, type ContentDeps, type Verifier } from './content/command.ts';
import type { Platform } from './content/platform.ts';
import { generateRevisionIndex, REVISION_INDEX } from './content/revisionStore.ts';
import { generateIndex, HISTORY, INDEX, installedFile, LOCK, readLock } from './content/store.ts';

/**
 * A transação do Content Manager em uma pasta temporária: o que é escrito, o que é desfeito e o que nunca é tocado.
 * A plataforma vem dos registros reais (com os pacotes "instalados" na pasta temporária); o compilador e a verificação
 * são substituídos por versões controladas — a compilação real é coberta pelo import do pacote de demonstração.
 */
const DEMO = readFileSync('examples/content/math-vectors-demo.cerne-package.json', 'utf8');
let root: string;
let lines: string[];
const io = { out: (l: string) => lines.push(l), err: (l: string) => lines.push(l) };

/** Os registros sem o que os pacotes instalados no repositório trazem: a pasta temporária decide o que está instalado. */
const ofPackages = (pick: (p: ContentPackage) => { id: string }[]) => new Set(installedPackages.flatMap((p) => pick(p).map((x) => x.id)));
const base = {
  lessons: lessons.filter((l) => !ofPackages((p) => p.lessons).has(l.id)),
  concepts: concepts.filter((c) => !ofPackages((p) => p.concepts).has(c.id)),
  labs: labs.filter((l) => !ofPackages((p) => p.labs).has(l.id)),
  interview: interviewQuestions.filter((q) => !ofPackages((p) => p.interview).has(q.id)),
};

async function platformAt(dir: string): Promise<Platform> {
  const lock = await readLock(dir);
  const packages: ContentPackage[] = await Promise.all(lock.packages.map(async (p) => JSON.parse(await readFile(join(dir, installedFile(p.id)), 'utf8'))));
  const r = { stubs: allStubs, lessons: [...base.lessons, ...packages.flatMap((p) => p.lessons)] as never, concepts: [...base.concepts, ...packages.flatMap((p) => p.concepts)], labs: [...base.labs, ...packages.flatMap((p) => p.labs)], activities, interview: [...base.interview, ...packages.flatMap((p) => p.interview)], packages, unrealVersion: baseline.unreal.version };
  return { ...r, areas, recommendedPath, authored: authoredLessons, revisions: [], ctx: contextFrom(r) } as unknown as Platform;
}

const report = (status: ExecutionReport['status']): ExecutionReport => ({ status, build: { status: 'ok', warnings: 0, diagnostics: [], output: '', durationMs: 1 }, cases: [], toolchain: { family: 'gcc', name: 'gcc de teste' } }) as unknown as ExecutionReport;
/** Executor controlado: a solução passa; o código inicial não. */
const executor = (fail?: string): Executor => ({ origin: 'cerne-runtime', run: async (subject) => report(subject.id === fail ? 'failed' : subject.id.endsWith('-inicial') ? 'failed' : 'passed') });
const passing: Verifier = async () => ({ ok: true, summary: 'verificação de teste aprovada' });
const failing: Verifier = async () => ({ ok: false, summary: 'verificação de teste reprovada' });

function deps(change: Partial<ContentDeps> = {}): ContentDeps {
  return { root, loadPlatform: platformAt, verify: passing, executor: async () => executor(), now: () => new Date('2026-12-04T06:00:00Z'), ...change };
}

async function snapshot() {
  const files = [LOCK, INDEX, HISTORY, installedFile('math-vectors-demo')];
  return Object.fromEntries(await Promise.all(files.map(async (f) => [f, existsSync(join(root, f)) ? await readFile(join(root, f), 'utf8') : null])));
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'cerne-content-'));
  lines = [];
  await mkdir(join(root, 'src/content/packages'), { recursive: true });
  await writeFile(join(root, INDEX), generateIndex({ format: 'cerne-content-lock', version: 1, packages: [] }));
  // `content verify` confere também as revisões: a pasta temporária começa com o módulo gerado vazio delas.
  await mkdir(join(root, 'src/content/revisions'), { recursive: true });
  await writeFile(join(root, REVISION_INDEX), generateRevisionIndex({ format: 'cerne-revision-lock', version: 1, revisions: [] }));
  await writeFile(join(root, 'pacote.json'), DEMO);
});
afterEach(() => rm(root, { recursive: true, force: true }));

describe('content import', () => {
  it('dry-run valida, planeja e compila, e não escreve nada', async () => {
    const before = await snapshot();
    expect(await contentImport(join(root, 'pacote.json'), { dryRun: true }, deps(), io)).toBe(0);
    expect(await snapshot()).toEqual(before);
    expect(existsSync(join(root, '.cerne'))).toBe(false);
    expect(lines.join('\n')).toContain('Dry-run: validação, plano e compilação aprovados; nada foi escrito.');
  });

  it('sem modalidade de execução o import não compila nem escreve (código 4)', async () => {
    expect(await contentImport(join(root, 'pacote.json'), { dryRun: false }, deps({ executor: undefined }), io)).toBe(4);
    expect(existsSync(join(root, LOCK))).toBe(false);
  });

  it('instala: pacote byte a byte, lock com SHA-256, módulo gerado, histórico e backup', async () => {
    expect(await contentImport(join(root, 'pacote.json'), { dryRun: false }, deps(), io)).toBe(0);
    expect(await readFile(join(root, installedFile('math-vectors-demo')), 'utf8')).toBe(DEMO);
    const lock = await readLock(root);
    expect(lock.packages).toHaveLength(1);
    expect(lock.packages[0]).toMatchObject({ id: 'math-vectors-demo', release: '1.0.0', lessons: ['math-vectors'], labs: ['math-vectors-trace'] });
    expect(await readFile(join(root, INDEX), 'utf8')).toBe(generateIndex(lock));
    const history = JSON.parse(await readFile(join(root, HISTORY), 'utf8'));
    expect(history).toEqual([expect.objectContaining({ packageId: 'math-vectors-demo', action: 'install', to: '1.0.0', sha256: lock.packages[0].sha256 })]);
    expect(existsSync(join(root, history[0].backup, 'manifest.json'))).toBe(true);
    expect(existsSync(join(root, 'src/content/packages/.import.lock'))).toBe(false);
    expect(await contentVerify(deps(), io)).toBe(0);
  });

  it('reimportar o mesmo pacote não muda nada', async () => {
    await contentImport(join(root, 'pacote.json'), { dryRun: false }, deps(), io);
    const after = await snapshot();
    lines = [];
    expect(await contentImport(join(root, 'pacote.json'), { dryRun: false }, deps(), io)).toBe(0);
    expect(lines.join('\n')).toContain('NADA A FAZER');
    expect(await snapshot()).toEqual(after);
  });

  it('a mesma release com outro conteúdo é recusada sem escrever', async () => {
    await contentImport(join(root, 'pacote.json'), { dryRun: false }, deps(), io);
    const after = await snapshot();
    await writeFile(join(root, 'pacote.json'), DEMO.replace('"summary": "Pacote de demonstração', '"summary": "Outro texto do pacote de demonstração'));
    expect(await contentImport(join(root, 'pacote.json'), { dryRun: false }, deps(), io)).toBe(2);
    expect(await snapshot()).toEqual(after);
  });

  it('compilação reprovada: nada é escrito', async () => {
    const before = await snapshot();
    expect(await contentImport(join(root, 'pacote.json'), { dryRun: false }, deps({ executor: async () => executor('math-vectors/ex-cone-solucao') }), io)).toBe(1);
    expect(await snapshot()).toEqual(before);
    expect(lines.join('\n')).toContain('[--] math-vectors/ex-cone-solucao');
  });

  it('um código inicial que já resolve o exercício é recusado', async () => {
    const solved: Executor = { origin: 'cerne-runtime', run: async () => report('passed') };
    expect(await contentImport(join(root, 'pacote.json'), { dryRun: true }, deps({ executor: async () => solved }), io)).toBe(1);
    expect(lines.join('\n')).toContain('o código inicial já resolve o exercício');
  });

  it('verificação reprovada depois de escrever: tudo volta ao estado anterior, e o backup fica', async () => {
    const before = await snapshot();
    expect(await contentImport(join(root, 'pacote.json'), { dryRun: false }, deps({ verify: failing }), io)).toBe(1);
    expect(await snapshot()).toEqual(before);
    expect(lines.join('\n')).toMatch(/Tudo foi restaurado ao estado anterior; o backup continua em/);
    expect(existsSync(join(root, '.cerne', 'content-backups'))).toBe(true);
  });

  it('uma atualização reprovada restaura a release anterior intacta', async () => {
    await contentImport(join(root, 'pacote.json'), { dryRun: false }, deps(), io);
    const installed = await snapshot();
    await writeFile(join(root, 'pacote.json'), DEMO.replace('"release": "1.0.0"', '"release": "1.0.1"'));
    expect(await contentImport(join(root, 'pacote.json'), { dryRun: false }, deps({ verify: failing, now: () => new Date('2026-12-04T07:00:00Z') }), io)).toBe(1);
    expect(await snapshot()).toEqual(installed);
  });

  it('um import por vez', async () => {
    await writeFile(join(root, 'src/content/packages/.import.lock'), 'outro');
    const before = await snapshot();
    await expect(contentImport(join(root, 'pacote.json'), { dryRun: false }, deps(), io)).rejects.toThrow('Outro import está em andamento');
    expect(await snapshot()).toEqual(before);
  });
});

describe('fim de linha', () => {
  it('o git não converte o que o lock confere byte a byte (core.autocrlf=true quebraria o SHA-256 e o módulo gerado)', () => {
    const paths = [INDEX, LOCK, HISTORY, installedFile('qualquer-pacote'), 'examples/content/math-vectors-demo.cerne-package.json'];
    const out = execFileSync('git', ['check-attr', 'text', '--', ...paths], { encoding: 'utf8' });
    for (const path of paths) expect(out).toContain(`${path}: text: unset`);
  });
});

describe('content verify', () => {
  it('aponta pacote alterado depois do import e módulo gerado editado à mão', async () => {
    await contentImport(join(root, 'pacote.json'), { dryRun: false }, deps(), io);
    await writeFile(join(root, installedFile('math-vectors-demo')), DEMO.replace('Vetores, dot e cross', 'Vetores'));
    await writeFile(join(root, INDEX), '// editado\n');
    lines = [];
    expect(await contentVerify(deps(), io)).toBe(1);
    const text = lines.join('\n');
    expect(text).toContain('foi alterado depois do import');
    expect(text).toContain('não corresponde ao lock');
  });
});
