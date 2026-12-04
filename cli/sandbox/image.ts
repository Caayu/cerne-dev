import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { InfrastructureError, UnsupportedError } from '../../src/runtime/contract.ts';
import { clientEnv, dockerMessage, type Docker, type DockerResult } from './docker.ts';
import { IMAGE_REPOSITORY, PROFILE_VERSION, SANDBOX_DIR } from './profile.ts';

export const CONTEXT_LABEL = 'dev.cerne.sandbox.context';
/** Arquivos que definem a imagem. O seccomp.json não entra: é aplicado a cada container, não faz parte da imagem. */
const CONTEXT_FILES = ['Dockerfile', 'launch.c'] as const;

/** Hash do contexto de construção, com fins de linha normalizados (o Git no Windows pode converter). */
export function contextHash(dir = SANDBOX_DIR): string {
  const hash = createHash('sha256');
  for (const file of CONTEXT_FILES) {
    hash.update(`${file}\0`).update(readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n')).update('\0');
  }
  return hash.digest('hex');
}

export const imageReference = (hash = contextHash()): string => `${IMAGE_REPOSITORY}:${PROFILE_VERSION}-${hash.slice(0, 12)}`;

export interface ImageInfo {
  reference: string;
  /** `sha256:…` */
  id: string;
  contextHash: string;
  os: string;
  arch: string;
  snapshot: string;
}

export const PREPARE_HINT = 'Prepare a imagem com: node cli/cerne.mjs sandbox build';

/** `docker info` e `docker image inspect` nomeiam a mesma arquitetura de formas diferentes. */
export const normalizeArch = (arch: string): string => ({ aarch64: 'arm64', x86_64: 'amd64' })[arch] ?? arch;

/** O ID que o Docker lista para exatamente essa referência; nulo se não listar um único. */
async function listedId(docker: Docker, reference: string, signal?: AbortSignal): Promise<string | null> {
  const r = await docker.call(['image', 'ls', '--no-trunc', '--quiet', '--filter', `reference=${reference}`], { timeoutMs: 20_000, signal });
  if (r.cancelled || r.exitCode !== 0) return null;
  const ids = [...new Set(r.stdout.toString('utf8').split(/\s+/).filter(Boolean))];
  return ids.length === 1 && /^sha256:[0-9a-f]{64}$/.test(ids[0]) ? ids[0] : null;
}

/** Lê uma imagem e confere que ela corresponde ao contexto pedido. Nunca a constrói nem a baixa: isso é um comando explícito. */
export async function inspectImage(docker: Docker, want: { reference: string; hash: string; label: string; context: string; hint: string }, signal?: AbortSignal): Promise<ImageInfo> {
  const { reference, hash, label, context, hint } = want;
  const inspect = (target: string) => docker.call(['image', 'inspect', '--format', '{{json .}}', target], { timeoutMs: 20_000, maxStdoutBytes: 4 << 20, signal });
  const missing = (o: DockerResult) => o.exitCode !== 0 && /no such image|not found/i.test(Buffer.concat([o.stderr, o.stdout]).toString());
  let r = await inspect(reference);
  if (!r.cancelled && missing(r)) {
    // Ocioso, o Docker Desktop chega a negar pelo nome uma imagem que existe, e ainda a lista com o ID certo. O rótulo
    // do contexto, conferido abaixo, vale igual para o que o ID encontrar.
    const id = await listedId(docker, reference, signal);
    if (id) r = await inspect(id);
  }
  if (r.cancelled) throw new InfrastructureError('Cancelado.');
  if (r.exitCode !== 0) {
    if (missing(r)) {
      throw new UnsupportedError(`A imagem ${reference} não existe nesta máquina. Nada é construído nem baixado automaticamente.\n${hint}`);
    }
    throw new UnsupportedError(`Não foi possível inspecionar a imagem ${reference}: ${dockerMessage(r) || 'sem mensagem'}.`);
  }
  let data: { Id?: string; Os?: string; Architecture?: string; Config?: { Labels?: Record<string, string> | null } };
  try {
    data = JSON.parse(r.stdout.toString('utf8'));
  } catch {
    throw new UnsupportedError(`A descrição da imagem ${reference} não pôde ser lida.`);
  }
  const labels = data.Config?.Labels ?? {};
  if (labels[label] !== hash) {
    throw new UnsupportedError(`A imagem ${reference} não foi construída a partir do contexto atual de ${context} (rótulo ${label} ausente ou diferente).\n${hint}`);
  }
  if (!data.Id || !/^sha256:[0-9a-f]{64}$/.test(data.Id)) throw new UnsupportedError(`A imagem ${reference} não tem um identificador verificável.`);
  return { reference, id: data.Id, contextHash: hash, os: data.Os ?? '?', arch: data.Architecture ?? '?', snapshot: labels['dev.cerne.sandbox.snapshot'] ?? 'desconhecido' };
}

/** Localiza a imagem do contexto atual do Sandbox. */
export async function locateImage(docker: Docker, signal?: AbortSignal): Promise<ImageInfo> {
  const hash = contextHash();
  return inspectImage(docker, { reference: imageReference(hash), hash, label: CONTEXT_LABEL, context: 'docker/sandbox', hint: PREPARE_HINT }, signal);
}

export interface BuildOptions {
  /** Data do snapshot do Ubuntu (AAAAMMDDTHHMMSSZ), ou "none" para o repositório corrente. */
  snapshot?: string;
  /** Repassa HTTP(S)_PROXY do terminal ao build, para redes que exigem proxy. */
  proxyFromEnv?: boolean;
  signal?: AbortSignal;
}

/** `docker build` com a saída no terminal. É o único ponto em que o Runtime usa a rede, e só por pedido explícito. */
export function buildImage(docker: Docker, { snapshot, proxyFromEnv, signal }: BuildOptions): Promise<number> {
  const hash = contextHash();
  const args = ['build', '--tag', imageReference(hash), '--label', `${CONTEXT_LABEL}=${hash}`];
  if (snapshot !== undefined) args.push('--build-arg', `SNAPSHOT=${snapshot === 'none' ? '' : snapshot}`);
  if (proxyFromEnv) {
    for (const name of ['http_proxy', 'https_proxy', 'no_proxy', 'HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY']) {
      if (process.env[name]) args.push('--build-arg', name);
    }
  }
  args.push(SANDBOX_DIR);
  return runBuild(docker, args, { proxyFromEnv, signal });
}

/** `docker <args>` com a saída no terminal. */
export function runBuild(docker: Docker, args: string[], { proxyFromEnv, signal }: Pick<BuildOptions, 'proxyFromEnv' | 'signal'>): Promise<number> {
  const env = { ...clientEnv() };
  if (proxyFromEnv) for (const name of ['http_proxy', 'https_proxy', 'no_proxy', 'HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY']) if (process.env[name]) env[name] = process.env[name]!;
  return new Promise((resolve, reject) => {
    const child = spawn(docker.path, args, { env, stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true, shell: false });
    const onAbort = () => child.kill('SIGTERM');
    signal?.addEventListener('abort', onAbort, { once: true });
    child.on('error', (e) => reject(new InfrastructureError(`Não foi possível executar o Docker (${e.message}).`)));
    child.on('close', (code) => {
      signal?.removeEventListener('abort', onAbort);
      resolve(code ?? 1);
    });
  });
}
