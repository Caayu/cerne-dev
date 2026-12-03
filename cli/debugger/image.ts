import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Docker } from '../sandbox/docker.ts';
import { contextHash, inspectImage, runBuild, type BuildOptions, type ImageInfo } from '../sandbox/image.ts';

export const DEBUGGER_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'docker', 'debugger');
export const DEBUG_CONTEXT_LABEL = 'dev.cerne.debugger.context';
const CONTEXT_FILES = ['Dockerfile', 'relay.c', 'cerne_inspect.py'] as const;
export const DEBUG_PREPARE_HINT = 'Prepare a imagem com: node cli/cerne.mjs debug build';

/** Contexto do debugger combinado com o do Sandbox: se a base muda, a derivada precisa ser refeita. */
export function debugContextHash(dir = DEBUGGER_DIR, base = contextHash()): string {
  const hash = createHash('sha256').update(`base\0${base}\0`);
  for (const file of CONTEXT_FILES) hash.update(`${file}\0`).update(readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n')).update('\0');
  return hash.digest('hex');
}

export const debugImageReference = (hash = debugContextHash()): string => `cerne-debugger:1-${hash.slice(0, 12)}`;

export function locateDebugImage(docker: Docker, signal?: AbortSignal): Promise<ImageInfo> {
  const hash = debugContextHash();
  return inspectImage(docker, { reference: debugImageReference(hash), hash, label: DEBUG_CONTEXT_LABEL, context: 'docker/debugger', hint: DEBUG_PREPARE_HINT }, signal);
}

/** Constrói sobre a imagem do Sandbox já verificada (por referência local; nada do Sandbox é reconstruído). */
export function buildDebugImage(docker: Docker, base: ImageInfo, { proxyFromEnv, signal }: Pick<BuildOptions, 'proxyFromEnv' | 'signal'>): Promise<number> {
  const hash = debugContextHash();
  const args = ['build', '--tag', debugImageReference(hash), '--label', `${DEBUG_CONTEXT_LABEL}=${hash}`, '--build-arg', `BASE=${base.reference}`];
  if (proxyFromEnv) for (const name of ['http_proxy', 'https_proxy', 'no_proxy', 'HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY']) if (process.env[name]) args.push('--build-arg', name);
  return runBuild(docker, [...args, DEBUGGER_DIR], { proxyFromEnv, signal });
}
