import { DEFAULT_DEBUG_PORT } from '../../src/debug/contract.ts';
import { InfrastructureError } from '../../src/runtime/contract.ts';
import { Docker, inspectEngine } from '../sandbox/docker.ts';
import { listOwned, prepareEnvironment, processAlive, removeOwned } from '../sandbox/environment.ts';
import { withContainer } from '../sandbox/container.ts';
import { locateImage } from '../sandbox/image.ts';
import { DEBUG_PROFILE_NAME } from '../sandbox/profile.ts';
import { randomUUID } from 'node:crypto';
import { buildDebugImage, locateDebugImage } from './image.ts';
import { startService, type DebugService } from './server.ts';

interface Io {
  out: (line: string) => void;
  err: (line: string) => void;
}

/** Vite: `npm run dev` e `npm run preview`. */
export const DEFAULT_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173', 'http://127.0.0.1:4173'];

export async function debugBuild(docker: Docker, proxyFromEnv: boolean, io: Io, signal: AbortSignal): Promise<void> {
  await inspectEngine(docker, signal);
  // A base precisa existir e corresponder ao contexto: não é construída de carona.
  const base = await locateImage(docker, signal);
  io.err(`Construindo a imagem do Cerne Debugger sobre ${base.reference}: o Docker vai baixar o GDB (rede).`);
  const code = await buildDebugImage(docker, base, { proxyFromEnv, signal });
  if (code !== 0) throw new InfrastructureError(`docker build terminou com código ${code}.`);
  const image = await locateDebugImage(docker, signal);
  io.out(`imagem pronta: ${image.reference}\nid: ${image.id}\nConfira com: node cli/cerne.mjs debug doctor`);
}

/** Prova em um container de debugging real: isolamento observado e versões. */
export async function debugDoctor(io: Io, signal: AbortSignal): Promise<void> {
  const env = await prepareEnvironment(signal, locateDebugImage);
  io.out(`imagem       ${env.image.reference} · ${env.image.id} · ${env.image.os}/${env.image.arch}`);
  await withContainer(env, { runId: randomUUID(), role: 'debug', maxOutputBytes: 65_536, lifetimeMs: 60_000, signal }, async (c) => {
    const seen = await c.probe();
    io.out(`isolamento   ${DEBUG_PROFILE_NAME}: uid ${seen.uid} · capabilities ${seen.capEff} · no-new-privileges ${seen.noNewPrivs ? 'sim' : 'não'} · seccomp modo ${seen.seccompMode} · interfaces de rede ativas além de lo: ${seen.foreignInterfaces}`);
    const versions = await c.exec(['cat', '/opt/cerne/versions-debugger.txt'], { cwd: '/work', timeoutMs: 20_000, maxStdoutBytes: 8192 });
    io.out('ferramentas');
    for (const line of versions.stdout.toString('utf8').split('\n').filter(Boolean)) io.out(`  ${line}`);
  });
}

/** Containers de debugging ou de benchmark de um serviço que já morreu (os de um serviço vivo ficam). */
async function removeAbandoned(docker: Docker): Promise<number> {
  const owned = await listOwned(docker);
  const abandoned = owned.filter((c) => /-(?:debug|bench)-/.test(c.name) && !processAlive(c.pid));
  return (await removeOwned(docker, abandoned)).removed;
}

export function connectionLink(origin: string, service: Pick<DebugService, 'port' | 'token'>): string {
  // No fragmento: a chave não sai do navegador nem aparece em log de servidor.
  return `${origin}/debugger#cerne-debug=${service.port}.${service.token}`;
}

export async function debugServe(docker: Docker | null, options: { port?: number; origins?: string[]; allowNative?: boolean }, io: Io, signal: AbortSignal): Promise<void> {
  const origins = options.origins?.length ? options.origins : DEFAULT_ORIGINS;
  // Docker parado não impede o serviço de abrir: a interface mostra o motivo e se recupera quando ele voltar.
  const removed = docker ? await removeAbandoned(docker).catch(() => 0) : 0;
  if (removed) io.err(`${removed} container(s) abandonado(s) por um serviço anterior foram removidos.`);
  const service = await startService({ port: options.port ?? DEFAULT_DEBUG_PORT, origins, bench: { allowNative: options.allowNative === true }, log: (line) => io.err(line) });
  io.out(`Serviço local da Cerne (debugging e benchmarks) em http://127.0.0.1:${service.port} (só nesta máquina).`);
  io.out(`Abra a plataforma por este link para conectá-la:\n\n  ${connectionLink(origins[0], service)}\n`);
  if (!docker) io.err('AVISO: o comando docker não está no PATH. Debugging e Cerne Sandbox ficam indisponíveis.');
  io.out(
    options.allowNative
      ? 'ATENÇÃO: Cerne Native permitido (--trust-host-code). Benchmarks autorizados na interface rodam sem isolamento, com as suas permissões.'
      : 'Cerne Native desligado: benchmarks só no Sandbox. Para permitir código em que você confia, reinicie com --trust-host-code.',
  );
  io.out('Ctrl+C encerra o serviço e tudo o que ele executa.');
  await new Promise<void>((resolve) => {
    if (signal.aborted) resolve();
    else signal.addEventListener('abort', () => resolve(), { once: true });
  });
  io.err('Encerrando sessões e benchmarks…');
  await service.close();
}
