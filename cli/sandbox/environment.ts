import { randomUUID } from 'node:crypto';
import { UnsupportedError } from '../../src/runtime/contract.ts';
import { withContainer, type SandboxEnv } from './container.ts';
import { Docker, dockerMessage, findDocker, inspectEngine, describeEngine, type EngineInfo } from './docker.ts';
import { locateImage, normalizeArch, PREPARE_HINT, type ImageInfo } from './image.ts';
import { LABEL, NAME_PREFIX, OWNER_VALUE, seccompProfile } from './profile.ts';

export const NO_DOCKER = 'O comando `docker` não está no PATH. O Cerne Sandbox precisa do Docker Desktop (Windows/macOS) ou do Docker Engine (Linux); a Cerne não instala nem baixa nada por conta própria.';

/** Uma imagem de outra arquitetura só rodaria emulada: o Sandbox recusa em vez de emular em silêncio. */
export function requireNativeImage(image: Pick<ImageInfo, 'reference' | 'arch'>, engine: Pick<EngineInfo, 'arch'>): void {
  if (normalizeArch(image.arch) === normalizeArch(engine.arch)) return;
  throw new UnsupportedError(`A imagem ${image.reference} é ${image.arch} e o daemon é ${engine.arch}: ela só rodaria por emulação, que o Cerne Sandbox não usa.\n${PREPARE_HINT}`);
}

/**
 * Tudo o que precisa estar de pé antes de executar: CLI do Docker, daemon Linux
 * local com seccomp e a imagem do contexto atual. Falha com `UnsupportedError`;
 * nunca cai para a execução nativa.
 */
export async function prepareEnvironment(signal?: AbortSignal, locate: (docker: Docker, signal?: AbortSignal) => Promise<ImageInfo> = locateImage): Promise<SandboxEnv> {
  const path = findDocker();
  if (!path) throw new UnsupportedError(NO_DOCKER);
  const docker = new Docker(path);
  const engine = await inspectEngine(docker, signal);
  if (!engine.seccomp) throw new UnsupportedError('O daemon do Docker não tem seccomp habilitado; o perfil de chamadas de sistema do Cerne Sandbox não pode ser aplicado.');
  const image = await locate(docker, signal);
  requireNativeImage(image, engine);
  return { docker, engine, image, seccompSha256: seccompProfile().sha256 };
}

/* ------------------------------------------------------------------ */
/* Propriedade e limpeza                                               */
/* ------------------------------------------------------------------ */

export interface Owned {
  id: string;
  name: string;
  state: string;
  runId: string;
  expires: number;
  pid: number;
}

const OWNED_NAME = /^cerne-sbx-[0-9a-f]{8}-(?:build|case|debug|bench)(?:-\d+)?-[0-9a-f]{4}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Filtra, entre linhas de `docker ps -a --format json`, os containers que o
 * Runtime criou: só com TODOS os sinais de propriedade (rótulo do Runtime,
 * nome gerado por ele e rótulos de execução bem formados). Um container de
 * outro projeto, ainda que tenha um nome parecido, nunca passa.
 */
export function parseOwned(lines: string[]): Owned[] {
  const owned: Owned[] = [];
  for (const line of lines) {
    let row: { ID?: string; Names?: string; State?: string; Labels?: string };
    try {
      row = JSON.parse(line);
    } catch {
      continue;
    }
    const labels = new Map((row.Labels ?? '').split(',').map((kv) => [kv.slice(0, kv.indexOf('=')), kv.slice(kv.indexOf('=') + 1)] as const));
    const expires = Number(labels.get(LABEL.expires));
    const pid = Number(labels.get(LABEL.pid));
    const run = labels.get(LABEL.run) ?? '';
    if (labels.get(LABEL.owner) !== OWNER_VALUE || !UUID.test(run) || !Number.isSafeInteger(expires) || !Number.isSafeInteger(pid)) continue;
    if (!row.ID || !/^[0-9a-f]{12,64}$/.test(row.ID) || !row.Names || !OWNED_NAME.test(row.Names) || !run.startsWith(row.Names.slice(NAME_PREFIX.length, NAME_PREFIX.length + 8))) continue;
    owned.push({ id: row.ID, name: row.Names, state: row.State ?? '', runId: run, expires, pid });
  }
  return owned;
}

/** O processo do CLI que criou o container ainda existe? `EPERM` quer dizer que existe e é de outro usuário. */
export function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/**
 * Órfão: criado pelo Runtime e já sem uso — prazo vencido, terminado, ou parado sem o CLI que o criou.
 * Fica o que está em uso: rodando dentro do prazo, ou ainda iniciando (`created`) por um CLI vivo.
 */
export function selectOrphans(owned: Owned[], now: number, all: boolean, alive: (pid: number) => boolean = processAlive): { remove: Owned[]; keep: Owned[] } {
  const remove: Owned[] = [];
  const keep: Owned[] = [];
  for (const c of owned) {
    const orphan = all || c.expires < now || c.state === 'exited' || c.state === 'dead' || (c.state !== 'running' && !alive(c.pid));
    (orphan ? remove : keep).push(c);
  }
  return { remove, keep };
}

export async function listOwned(docker: Docker): Promise<Owned[]> {
  const r = await docker.call(['container', 'ls', '--all', '--no-trunc', '--filter', `label=${LABEL.owner}=${OWNER_VALUE}`, '--format', '{{json .}}'], { timeoutMs: 30_000, maxStdoutBytes: 8 << 20 });
  if (r.exitCode !== 0) throw new UnsupportedError(`Não foi possível listar os containers: ${dockerMessage(r) || 'sem mensagem'}.`);
  return parseOwned(r.stdout.toString('utf8').split('\n').filter(Boolean));
}

export async function removeOwned(docker: Docker, containers: Owned[]): Promise<{ removed: number; failed: string[] }> {
  let removed = 0;
  const failed: string[] = [];
  for (const c of containers) {
    // Por ID: o nome pode ser reaproveitado; o ID não.
    const r = await docker.call(['rm', '-f', '--volumes', c.id], { timeoutMs: 30_000 });
    if (r.exitCode === 0) removed++;
    else failed.push(`${c.name}: ${dockerMessage(r)}`);
  }
  return { removed, failed };
}

/* ------------------------------------------------------------------ */
/* Diagnóstico                                                         */
/* ------------------------------------------------------------------ */

/** Verifica de verdade: sobe um container com o perfil completo, lê o isolamento de dentro e as versões das ferramentas. */
export async function diagnose(out: (line: string) => void, signal?: AbortSignal): Promise<boolean> {
  const path = findDocker();
  if (!path) {
    out(`docker       NÃO ENCONTRADO\n             ${NO_DOCKER}`);
    return false;
  }
  const docker = new Docker(path);
  out(`docker       ${path}`);
  let env: SandboxEnv;
  try {
    const engine = await inspectEngine(docker, signal);
    out(`engine       ${describeEngine(engine)} · cliente ${engine.clientVersion} · cgroup v${engine.cgroupVersion}${engine.rootless ? ' · rootless' : ''}`);
    out(`endpoint     ${engine.endpoint} (local)`);
    out(`seccomp      ${engine.seccomp ? 'suportado pelo daemon' : 'NÃO suportado: o Cerne Sandbox recusa executar'}`);
    for (const w of engine.warnings) out(`aviso        ${w.split('\n')[0]}`);
    if (!engine.seccomp) return false;
    const image = await locateImage(docker, signal).catch((err: unknown) => {
      out(`imagem       NÃO PREPARADA\n             ${(err as Error).message.split('\n').join('\n             ')}`);
      return null;
    });
    if (!image) return false;
    out(`imagem       ${image.reference} · ${image.id} · ${image.os}/${image.arch} · snapshot ${image.snapshot}`);
    requireNativeImage(image, engine);
    env = { docker, engine, image, seccompSha256: seccompProfile().sha256 };
  } catch (err) {
    out(`docker       INDISPONÍVEL\n             ${(err as Error).message.split('\n').join('\n             ')}`);
    return false;
  }

  try {
    await withContainer(env, { runId: randomUUID(), role: 'build', maxOutputBytes: 65_536, lifetimeMs: 60_000, signal }, async (c) => {
      const seen = await c.probe();
      out(`isolamento   verificado de dentro de um container real: uid ${seen.uid} · capabilities ${seen.capEff} · no-new-privileges ${seen.noNewPrivs ? 'sim' : 'não'} · seccomp modo ${seen.seccompMode} · interfaces de rede ativas além de lo: ${seen.foreignInterfaces}`);
      const versions = await c.exec(['cat', '/opt/cerne/versions.txt'], { cwd: '/work', timeoutMs: 20_000, maxStdoutBytes: 8192 });
      out('ferramentas');
      for (const line of versions.stdout.toString('utf8').split('\n').filter(Boolean)) out(`  ${line}`);
    });
  } catch (err) {
    out(`container    FALHOU: ${(err as Error).message}`);
    return false;
  }
  out(`seccomp      perfil ${env.seccompSha256.slice(0, 16)}… (sha256)`);
  return true;
}

export { PREPARE_HINT };
