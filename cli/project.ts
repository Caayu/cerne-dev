import { open, realpath } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { CEILING, type ExecutionRequest, type SourceFile, type Subject } from '../src/runtime/contract.ts';
import { parseManifest } from '../src/runtime/manifest.ts';
import { InvalidDocument } from '../src/runtime/validate.ts';

export interface Project {
  subject: Subject;
  request: ExecutionRequest;
}

/** Lê um arquivo comum até o limite; o tamanho é conferido no arquivo já aberto. */
export async function readLimited(path: string, maxBytes: number): Promise<string> {
  const file = await open(path, 'r');
  try {
    const stat = await file.stat();
    if (!stat.isFile()) throw new Error('não é um arquivo comum');
    if (stat.size > maxBytes) throw new Error(`passa do limite de ${maxBytes} bytes`);
    const buffer = Buffer.alloc(maxBytes + 1);
    let size = 0;
    for (;;) {
      const { bytesRead } = await file.read(buffer, size, buffer.length - size);
      if (!bytesRead) break;
      size += bytesRead;
      if (size > maxBytes) throw new Error(`passa do limite de ${maxBytes} bytes`);
    }
    return buffer.toString('utf8', 0, size);
  } finally {
    await file.close();
  }
}

function inside(root: string, path: string): boolean {
  const rel = relative(root, path);
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
}

/** Carrega e valida um manifesto do disco, resolvendo os arquivos que ele não traz embutidos. */
export async function loadProject(manifestPath: string): Promise<Project> {
  const path = resolve(manifestPath);
  let text: string;
  try {
    text = await readLimited(path, CEILING.manifestBytes);
  } catch (err) {
    throw new InvalidDocument('Manifesto inválido', [{ path: '', message: `não foi possível ler ${path} (${(err as Error).message})` }]);
  }
  const manifest = parseManifest(text);
  const root = await realpath(dirname(path));

  const files: SourceFile[] = [];
  let total = 0;
  for (const [i, file] of manifest.files.entries()) {
    let content = file.content;
    if (content === undefined) {
      try {
        // Resolve symlinks e junctions antes de conferir: o caminho final é o que importa.
        const real = await realpath(join(root, file.path));
        if (!inside(root, real)) throw new Error('o arquivo fica fora da pasta do projeto');
        content = await readLimited(real, CEILING.fileBytes);
      } catch (err) {
        const missing = (err as NodeJS.ErrnoException).code === 'ENOENT';
        throw new InvalidDocument('Manifesto inválido', [{ path: `files[${i}].path`, message: `${file.path}: ${missing ? 'arquivo não encontrado' : (err as Error).message}` }]);
      }
    }
    total += Buffer.byteLength(content);
    if (total > CEILING.totalSourceBytes) throw new InvalidDocument('Manifesto inválido', [{ path: 'files', message: `as fontes passam de ${CEILING.totalSourceBytes} bytes` }]);
    files.push({ path: file.path, content });
  }

  return {
    subject: { id: manifest.id, title: manifest.title },
    request: { files, build: manifest.build, cases: manifest.cases, limits: manifest.limits },
  };
}
