import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';
import { InfrastructureError, UnsupportedError } from '../../src/runtime/contract.ts';

const WINDOWS = process.platform === 'win32';

/**
 * Variáveis que o CLI do Docker precisa para achar o daemon e a configuração
 * dele. Vão só para o processo `docker` do host: o container recebe apenas o
 * que o Runtime lista com `-e`, nunca o ambiente do usuário.
 */
const CLIENT_ENV = [
  'PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'windir', 'USERPROFILE', 'HOME', 'APPDATA', 'LOCALAPPDATA', 'ProgramData', 'TEMP', 'TMP', 'XDG_RUNTIME_DIR', 'XDG_CONFIG_HOME',
  'DOCKER_HOST', 'DOCKER_CONTEXT', 'DOCKER_CONFIG', 'DOCKER_CERT_PATH', 'DOCKER_TLS_VERIFY',
] as const;

export function clientEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const name of CLIENT_ENV) {
    const value = process.env[name];
    if (value !== undefined) env[name] = value;
  }
  return env;
}

/** Caminho absoluto do `docker` no PATH. Nada é instalado nem procurado fora dele. */
export function findDocker(): string | null {
  for (const dir of (process.env.PATH ?? process.env.Path ?? '').split(delimiter)) {
    if (!dir || !isAbsolute(dir)) continue;
    const file = join(dir, WINDOWS ? 'docker.exe' : 'docker');
    if (existsSync(file)) return file;
  }
  return null;
}

export interface DockerCall {
  stdin?: Buffer;
  timeoutMs: number;
  maxStdoutBytes?: number;
  maxStderrBytes?: number;
  signal?: AbortSignal;
}

export interface DockerResult {
  stdout: Buffer;
  stderr: Buffer;
  exitCode: number | null;
  timedOut: boolean;
  cancelled: boolean;
  /** stdout ou stderr passou do limite pedido; o processo `docker` foi encerrado. */
  overflow: boolean;
  durationMs: number;
}

const text = (b: Buffer): string => b.toString('utf8');

/** Início da saída de erro do próprio Docker (não de um programa executado por ele). */
const DOCKER_FAILURE = /^(?:Error response from daemon|OCI runtime exec failed|Error: No such container|Cannot connect to the Docker daemon|error during connect|failed to connect to the docker API|request returned|docker: )/;

/** `true` quando quem falou foi o Docker, não o comando executado dentro do container. */
export function dockerFailed(r: Pick<DockerResult, 'stderr' | 'exitCode'>): boolean {
  return DOCKER_FAILURE.test(text(r.stderr.subarray(0, 400)).trimStart());
}

/** O que o Docker disse, em uma linha, para mensagens de erro. */
export function dockerMessage(r: Pick<DockerResult, 'stderr' | 'stdout'>): string {
  const line = text(r.stderr).split(/\r?\n/).find((l) => l.trim()) ?? text(r.stdout).split(/\r?\n/).find((l) => l.trim()) ?? '';
  return line.trim().slice(0, 300);
}

export class Docker {
  readonly path: string;
  constructor(path: string) {
    this.path = path;
  }

  /** Executa `docker <args>` sem shell. Não lança: quem chama interpreta o resultado. */
  call(args: string[], { stdin, timeoutMs, maxStdoutBytes = 1 << 20, maxStderrBytes = 1 << 20, signal }: DockerCall): Promise<DockerResult> {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        resolve({ stdout: Buffer.alloc(0), stderr: Buffer.alloc(0), exitCode: null, timedOut: false, cancelled: true, overflow: false, durationMs: 0 });
        return;
      }
      const started = performance.now();
      // Em POSIX, grupo próprio: o Ctrl+C do terminal sinaliza o grupo do CLI e mataria um `create` ou `rm`
      // em andamento. Quem cancela é o Runtime, pelo `signal`.
      const child = spawn(this.path, args, { env: clientEnv(), stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, shell: false, detached: !WINDOWS });
      const out: Buffer[] = [];
      const err: Buffer[] = [];
      let outBytes = 0;
      let errBytes = 0;
      let timedOut = false;
      let cancelled = false;
      let overflow = false;
      let settled = false;
      const stop = () => {
        // Só o cliente: quem chama encerra o container, que é o que importa.
        child.kill('SIGKILL');
      };
      const timer = setTimeout(() => {
        timedOut = true;
        stop();
      }, Math.max(1, timeoutMs));
      const onAbort = () => {
        cancelled = true;
        stop();
      };
      signal?.addEventListener('abort', onAbort, { once: true });
      child.stdout.on('data', (chunk: Buffer) => {
        outBytes += chunk.length;
        if (outBytes > maxStdoutBytes) {
          overflow = true;
          stop();
        } else out.push(chunk);
      });
      child.stderr.on('data', (chunk: Buffer) => {
        errBytes += chunk.length;
        if (errBytes > maxStderrBytes) {
          overflow = true;
          stop();
        } else err.push(chunk);
      });
      const finish = (exitCode: number | null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
        resolve({ stdout: Buffer.concat(out), stderr: Buffer.concat(err), exitCode, timedOut, cancelled, overflow, durationMs: Math.round(performance.now() - started) });
      };
      child.on('error', (e) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
        reject(new InfrastructureError(`Não foi possível executar o Docker (${e.message}).`));
      });
      child.on('close', (code) => finish(code));
      child.stdin.on('error', () => {});
      child.stdin.end(stdin);
    });
  }

  /** Abre um `docker <args>` interativo, sem shell. Quem chama lê e encerra o processo. */
  open(args: string[]): ChildProcess {
    return spawn(this.path, args, { env: clientEnv(), stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, shell: false, detached: !WINDOWS });
  }

  /** Remoção síncrona, para o encerramento do próprio CLI (o loop de eventos já não roda). */
  removeSync(names: string[]): void {
    if (!names.length) return;
    try {
      spawnSync(this.path, ['rm', '-f', ...names], { env: clientEnv(), stdio: 'ignore', windowsHide: true, timeout: 20_000 });
    } catch {
      // Sem o que fazer: a limpeza de órfãos (`sandbox clean`) cobre este caso.
    }
  }
}

export interface EngineInfo {
  clientVersion: string;
  serverVersion: string;
  os: string;
  arch: string;
  cgroupVersion: string;
  /** Endpoint do daemon (`unix:///var/run/docker.sock`, `npipe:////./pipe/…`). */
  endpoint: string;
  seccomp: boolean;
  rootless: boolean;
  /** `docker info` não avisou falta de suporte a limite de memória ou swap. */
  warnings: string[];
}

const LOCAL_ENDPOINT = /^(unix|npipe):/;

const USE_DOCKER = 'Instale o Docker Desktop (Windows/macOS) ou o Docker Engine (Linux) e deixe-o em execução; a Cerne não instala nem baixa nada por conta própria.';

/** Confere, antes de qualquer execução, que há um daemon Linux local capaz de aplicar as proteções. */
export async function inspectEngine(docker: Docker, signal?: AbortSignal): Promise<EngineInfo> {
  const info = await docker.call(['info', '--format', '{{json .}}'], { timeoutMs: 20_000, maxStdoutBytes: 4 << 20, signal });
  if (info.cancelled) throw new InfrastructureError('Cancelado.');
  if (info.exitCode !== 0 || info.timedOut) {
    throw new UnsupportedError(`O Docker não respondeu${info.timedOut ? ' a tempo' : ''}: ${dockerMessage(info) || 'sem mensagem'}.\n${USE_DOCKER}`);
  }
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text(info.stdout)) as Record<string, unknown>;
  } catch {
    throw new UnsupportedError('A resposta de `docker info` não pôde ser lida; o Docker não pôde ser verificado.');
  }
  if (typeof data.ServerErrors !== 'undefined' && Array.isArray(data.ServerErrors) && data.ServerErrors.length) {
    throw new UnsupportedError(`O daemon do Docker não está disponível: ${String(data.ServerErrors[0]).slice(0, 300)}\n${USE_DOCKER}`);
  }
  const os = String(data.OSType ?? '');
  if (os !== 'linux') throw new UnsupportedError(`O Cerne Sandbox usa containers Linux; este Docker está em modo "${os || 'desconhecido'}". No Docker Desktop para Windows, selecione containers Linux (WSL 2).`);

  // Onde o daemon está: um endpoint remoto receberia o código do aluno fora desta máquina.
  let endpoint = process.env.DOCKER_HOST ?? '';
  if (!endpoint) {
    const ctx = await docker.call(['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'], { timeoutMs: 20_000, signal });
    endpoint = ctx.exitCode === 0 ? text(ctx.stdout).trim() : '';
  }
  if (!LOCAL_ENDPOINT.test(endpoint)) {
    throw new UnsupportedError(`O Cerne Sandbox só usa um daemon local (unix: ou npipe:); o endpoint atual é "${endpoint || 'desconhecido'}". Um daemon remoto receberia o código do aluno e não pode ser verificado como isolamento local.`);
  }

  const options = Array.isArray(data.SecurityOptions) ? (data.SecurityOptions as string[]) : [];
  const seccomp = options.some((o) => /(^|,)name=seccomp(,|$)/.test(o));
  const rootless = options.some((o) => /(^|,)name=rootless(,|$)/.test(o));
  const warnings = Array.isArray(data.Warnings) ? (data.Warnings as string[]) : [];
  const version = await docker.call(['version', '--format', '{{.Client.Version}}'], { timeoutMs: 20_000, signal });
  return {
    clientVersion: text(version.stdout).trim() || 'desconhecida',
    serverVersion: String(data.ServerVersion ?? 'desconhecida'),
    os,
    arch: String(data.Architecture ?? 'desconhecida'),
    cgroupVersion: String(data.CgroupVersion ?? '?'),
    endpoint,
    seccomp,
    rootless,
    warnings,
  };
}

export const describeEngine = (e: EngineInfo): string => `Docker Engine ${e.serverVersion} · ${e.os}/${e.arch}`;
