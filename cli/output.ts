import { randomUUID } from 'node:crypto';
import { lstat, mkdir, readdir, rename, rm, rmdir, unlink, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { ARTIFACT_FILE, CEILING, REPORT_FORMAT, type Artifact, type ExecutionReport } from '../src/runtime/contract.ts';
import { readLimited } from './project.ts';

/** O destino não pode ser usado sem risco para um arquivo que não é do Runtime. */
export class OutputError extends Error {}

const RESERVED = /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i;

const code = (err: unknown) => (err as NodeJS.ErrnoException).code;
const message = (err: unknown) => (err as Error).message;

/** `lstat` não segue symlinks nem junctions: descreve a entrada, não o alvo. */
async function entry(path: string) {
  try {
    return await lstat(path);
  } catch (err) {
    if (code(err) === 'ENOENT') return null;
    throw new OutputError(`Não é possível usar ${path}: ${message(err)}`);
  }
}

/** Artefatos que o relatório já existente declara; `null` se não há relatório. */
async function previousArtifacts(out: string): Promise<Pick<Artifact, 'file' | 'bytes'>[] | null> {
  const stat = await entry(out);
  if (!stat) return null;
  if (stat.isSymbolicLink()) throw new OutputError(`${out} é um link; o relatório só é gravado em um arquivo comum.`);
  if (!stat.isFile()) throw new OutputError(`${out} já existe e não é um arquivo comum.`);
  let document: { format?: unknown; artifacts?: unknown } | null;
  try {
    document = JSON.parse(await readLimited(out, CEILING.reportBytes)) as { format?: unknown; artifacts?: unknown } | null;
  } catch (err) {
    document = null;
    if (!(err instanceof SyntaxError)) throw new OutputError(`${out} já existe e não pôde ser conferido (${message(err)}); escolha outro --out.`);
  }
  if (document?.format !== REPORT_FORMAT) throw new OutputError(`${out} já existe e não é um relatório do Cerne Runtime; escolha outro --out.`);
  const listed = Array.isArray(document.artifacts) ? (document.artifacts as (Partial<Artifact> | null)[]) : [];
  return listed.flatMap((a) => (typeof a?.file === 'string' && ARTIFACT_FILE.test(a.file) && typeof a.bytes === 'number' ? [{ file: a.file, bytes: a.bytes }] : []));
}

/** Grava ao lado, em um arquivo novo, e troca o nome: nunca abre o destino para escrita. */
async function replace(path: string, content: string | Buffer): Promise<void> {
  const temporary = join(dirname(path), `.${basename(path)}.${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, content, { flag: 'wx' });
    await rename(temporary, path);
  } catch (err) {
    await rm(temporary, { force: true }).catch(() => {});
    throw new OutputError(`Não foi possível gravar ${path}: ${message(err)}`);
  }
}

export interface Output {
  directory: string;
  writeArtifact(file: string, content: Buffer): Promise<void>;
  writeReport(report: ExecutionReport): Promise<void>;
}

/**
 * Confere o destino antes de executar e de novo a cada gravação. Só substitui o
 * que um relatório anterior, no mesmo caminho, declara ser dele.
 */
export async function openOutput(out: string, withArtifacts: boolean): Promise<Output> {
  const name = basename(out);
  if (/[<>:"|?*\u0000-\u001f]/.test(name) || RESERVED.test(name) || /^\\\\[.?]\\/.test(out)) throw new OutputError(`Nome de relatório inválido: ${name}`);
  if (!out.endsWith('.json')) throw new OutputError('--out deve terminar em .json.');
  const parent = await entry(dirname(out));
  if (!parent) throw new OutputError(`A pasta ${dirname(out)} não existe.`);
  const directory = out.replace(/\.json$/, '-artifacts');
  const written = new Set<string>();

  async function realDirectory(): Promise<boolean> {
    const stat = await entry(directory);
    if (!stat) return false;
    // Uma junction também responde como link.
    if (stat.isSymbolicLink() || !stat.isDirectory()) throw new OutputError(`${directory} já existe e não é uma pasta comum; escolha outro --out.`);
    return true;
  }

  /** O arquivo foi gravado por uma execução anterior e não foi alterado de tamanho desde então. */
  async function owned(file: string, previous: Pick<Artifact, 'file' | 'bytes'>[] | null): Promise<boolean> {
    const listed = previous?.find((a) => a.file === file);
    const stat = await entry(join(directory, file));
    return listed !== undefined && stat !== null && stat.isFile() && !stat.isSymbolicLink() && stat.size === listed.bytes;
  }

  const initial = await previousArtifacts(out);
  if (withArtifacts && (await realDirectory())) {
    for (const file of (await readdir(directory)).filter((f) => ARTIFACT_FILE.test(f))) {
      if (!(await owned(file, initial))) throw new OutputError(`${join(directory, file)} já existe e não pertence ao relatório anterior; escolha outro --out ou remova-o.`);
    }
  }

  return {
    directory,

    async writeArtifact(file, content) {
      if (!ARTIFACT_FILE.test(file)) throw new OutputError(`Nome de artefato inválido: ${file}`);
      try {
        if (!(await realDirectory())) await mkdir(directory);
      } catch (err) {
        if (err instanceof OutputError || code(err) !== 'EEXIST') throw err instanceof OutputError ? err : new OutputError(`Não foi possível criar ${directory}: ${message(err)}`);
        await realDirectory();
      }
      const path = join(directory, file);
      if ((await entry(path)) && !(await owned(file, initial))) throw new OutputError(`${path} já existe e não pertence ao relatório anterior.`);
      await replace(path, content);
      written.add(file);
    },

    async writeReport(report) {
      // O destino pode ter mudado durante a execução.
      await previousArtifacts(out);
      await replace(out, `${JSON.stringify(report, null, 2)}\n`);
      // O relatório que declarava os artefatos antigos acabou de ser substituído.
      const stale = (initial ?? []).map((a) => a.file).filter((f) => !written.has(f));
      if (!stale.length || !(await realDirectory())) return;
      for (const file of stale) if (await owned(file, initial)) await unlink(join(directory, file)).catch(() => {});
      await rmdir(directory).catch(() => {});
    },
  };
}
