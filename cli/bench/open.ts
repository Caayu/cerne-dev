/** Escolhe o lugar da execução e confere a autorização antes de qualquer compilação. */
import { createHash } from 'node:crypto';
import { UnsupportedError } from '../../src/runtime/contract.ts';
import { BENCH_LIMITS, trustText, type BenchRequest, type Family } from '../../src/performance/contract.ts';
import type { SandboxEnv } from '../sandbox/container.ts';
import { prepareEnvironment } from '../sandbox/environment.ts';
import { findToolchains, type LocalToolchain } from '../toolchains.ts';
import { createNativeHost, createSandboxHost, type BenchHost } from './host.ts';

export const trustDigest = (c: Pick<BenchRequest, 'shared' | 'variants'>): string => createHash('sha256').update(trustText(c), 'utf8').digest('hex');

export const NATIVE_OFF = 'O Cerne Native está desligado neste serviço: ele executa o código com as permissões da sua conta, sem isolamento. Para permitir, inicie com --trust-host-code e autorize cada execução.';

export interface OpenOptions {
  /** Quem iniciou o processo aceitou executar código sem isolamento. */
  allowNative: boolean;
  toolchains?: () => Promise<LocalToolchain[]>;
  prepare?: () => Promise<SandboxEnv>;
}

/** Recusas que não dependem de compilar nada. */
export function checkTrust(request: BenchRequest, allowNative: boolean): void {
  if (request.modality !== 'native') return;
  if (!allowNative) throw new UnsupportedError(NATIVE_OFF);
  if (request.trust !== trustDigest(request)) throw new UnsupportedError('A autorização não corresponde às fontes enviadas: confira o código e autorize de novo. Nada foi executado.');
}

export const pickToolchain = (list: LocalToolchain[], family: Family): LocalToolchain => {
  const found = list.find((t) => t.family === family);
  if (!found) throw new UnsupportedError(`Nenhum ${family.toUpperCase()} instalado nesta máquina${list.length ? `; há ${list.map((t) => t.name).join(', ')}` : ''}. Nada é instalado por conta própria.`);
  return found;
};

export function opener(request: BenchRequest, options: OpenOptions): (signal: AbortSignal) => Promise<BenchHost> {
  checkTrust(request, options.allowNative);
  return async (signal) => {
    if (request.modality === 'native') return createNativeHost(pickToolchain(await (options.toolchains ?? findToolchains)(), request.toolchain), signal);
    if (request.toolchain === 'msvc') throw new UnsupportedError('O Sandbox tem GCC e Clang; o MSVC só existe no Windows, pelo Cerne Native.');
    const env = await (options.prepare ?? (() => prepareEnvironment(signal)))();
    return createSandboxHost(env, request.toolchain, request.limits.totalTimeoutMs + BENCH_LIMITS.buildTimeoutMs, signal);
  };
}
