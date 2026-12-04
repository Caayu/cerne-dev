import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { minorLabel, type EngineVersion } from './detect.ts';

/**
 * O projeto educacional da ponte (`unreal/CerneBridge` no repositório) é copiado para uma pasta só da Cerne, uma por
 * versão da engine. A pasta leva um marcador; sem ele, nada é escrito: um projeto pessoal nunca é tocado, mesmo que
 * tenha o mesmo nome. Só os arquivos do modelo são reescritos; `Binaries`, `Intermediate` e `Saved` (gerados pela
 * engine) ficam como estão.
 */

export const MARKER = '.cerne-bridge.json';
export const PROJECT = 'CerneBridge';
export const MARKER_FORMAT = 'cerne-unreal-workspace';

export interface Marker {
  format: typeof MARKER_FORMAT;
  version: 1;
  engine: string;
  templateSha256: string;
}

export class WorkspaceError extends Error {}

export const PROBE = 'CerneProbe';
export const workspaceDir = (base: string, engine: EngineVersion, project = PROJECT) => join(base, minorLabel(engine), project);
export const uprojectPath = (dir: string, project = PROJECT) => join(dir, `${project}.uproject`);

/** Lista os arquivos do modelo em ordem estável, com barras normais. */
export async function templateFiles(template: string): Promise<string[]> {
  const out: string[] = [];
  const walk = async (dir: string) => {
    for (const entry of (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.isFile()) out.push(relative(template, full).split(sep).join('/'));
    }
  };
  await walk(template);
  return out;
}

/** O `.uproject` do modelo traz `{{ENGINE}}` no lugar da versão: a associação é a da engine usada de verdade. */
export function renderTemplateFile(path: string, content: string, engine: EngineVersion): string {
  return path.endsWith('.uproject') ? content.replaceAll('{{ENGINE}}', minorLabel(engine)) : content;
}

export async function templateDigest(template: string): Promise<string> {
  const hash = createHash('sha256');
  for (const file of await templateFiles(template)) hash.update(file).update('\0').update(await readFile(join(template, file))).update('\0');
  return hash.digest('hex');
}

export type PrepareOutcome = 'criado' | 'atualizado' | 'sem-mudancas';

export async function prepareWorkspace(template: string, base: string, engine: EngineVersion, project = PROJECT): Promise<{ dir: string; outcome: PrepareOutcome; files: number }> {
  const dir = workspaceDir(base, engine, project);
  const markerFile = join(dir, MARKER);
  const digest = await templateDigest(template);
  let outcome: PrepareOutcome = 'criado';
  if (existsSync(dir)) {
    if (!existsSync(markerFile)) throw new WorkspaceError(`A pasta ${dir} existe e não foi criada pela Cerne (sem ${MARKER}). Nada foi escrito; ela não é tocada.`);
    let marker: Partial<Marker>;
    try {
      marker = JSON.parse(await readFile(markerFile, 'utf8'));
    } catch {
      throw new WorkspaceError(`${markerFile} está ilegível. Nada foi escrito.`);
    }
    if (marker.format !== MARKER_FORMAT || marker.engine !== minorLabel(engine)) throw new WorkspaceError(`${markerFile} não corresponde a este projeto da Cerne para a engine ${minorLabel(engine)}. Nada foi escrito.`);
    outcome = marker.templateSha256 === digest ? 'sem-mudancas' : 'atualizado';
  }
  const files = await templateFiles(template);
  if (outcome !== 'sem-mudancas') {
    for (const file of files) {
      const target = join(dir, ...file.split('/'));
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, renderTemplateFile(file, await readFile(join(template, file), 'utf8'), engine));
    }
    const marker: Marker = { format: MARKER_FORMAT, version: 1, engine: minorLabel(engine), templateSha256: digest };
    await writeFile(markerFile, `${JSON.stringify(marker, null, 2)}\n`);
  }
  return { dir, outcome, files: files.length };
}
