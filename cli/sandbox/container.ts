import { randomUUID } from 'node:crypto';
import { InfrastructureError, IsolationError, type ObservedIsolation } from '../../src/runtime/contract.ts';
import { dockerFailed, dockerMessage, type Docker, type DockerResult, type EngineInfo } from './docker.ts';
import type { ImageInfo } from './image.ts';
import { configProblems, createArgs, LAUNCHER, NAME_PREFIX, parseProbe, probeProblems, type ContainerSpec, type Role } from './profile.ts';
import { createTar, readTar, type TarEntry } from './tar.ts';

/** Ambiente já verificado: daemon local Linux com seccomp e a imagem do contexto atual. */
export interface SandboxEnv {
  docker: Docker;
  engine: EngineInfo;
  image: ImageInfo;
  seccompSha256: string;
}

/**
 * Containers vivos deste processo, por daemon. Se o CLI terminar (inclusive por
 * uma exceção), o `exit` os remove; o `sleep` do PID 1 e `--rm` cobrem o caso
 * de o próprio CLI ser morto à força.
 */
const live = new Map<string, Docker>();
let hooked = false;
function hook(): void {
  if (hooked) return;
  hooked = true;
  process.on('exit', () => {
    const byDocker = new Map<Docker, string[]>();
    for (const [name, docker] of live) byDocker.set(docker, [...(byDocker.get(docker) ?? []), name]);
    for (const [docker, names] of byDocker) docker.removeSync(names);
  });
}

export const liveContainers = (): string[] => [...live.keys()];

export interface ExecOptions {
  cwd: string;
  timeoutMs: number;
  stdin?: Buffer;
  maxStdoutBytes?: number;
  maxStderrBytes?: number;
}

export interface ExecResult extends DockerResult {
  /** O docker (não o comando) falhou. */
  failure?: string;
}

const INFRA_GRACE_MS = 30_000;

export class Container {
  readonly name: string;
  readonly spec: ContainerSpec;
  private readonly env: SandboxEnv;
  private readonly signal: AbortSignal | undefined;
  private removed = false;

  // Sem propriedades de parâmetro: o Node executa este TypeScript por type stripping.
  private constructor(env: SandboxEnv, spec: ContainerSpec, signal: AbortSignal | undefined) {
    this.env = env;
    this.spec = spec;
    this.signal = signal;
    this.name = spec.name;
  }

  /** Cria o container, confere que a configuração aplicada é a exigida e só então o devolve. */
  static async create(env: SandboxEnv, init: { runId: string; role: Role; index?: number; maxOutputBytes: number; lifetimeMs: number; signal?: AbortSignal }): Promise<Container> {
    hook();
    const suffix = init.index === undefined ? '' : `-${init.index}`;
    const spec: ContainerSpec = {
      name: `${NAME_PREFIX}${init.runId.slice(0, 8)}-${init.role}${suffix}-${randomUUID().slice(0, 4)}`,
      role: init.role,
      runId: init.runId,
      imageId: env.image.id,
      maxOutputBytes: init.maxOutputBytes,
      lifetimeSeconds: Math.ceil((init.lifetimeMs + INFRA_GRACE_MS) / 1000),
      expiresAt: Date.now() + init.lifetimeMs + INFRA_GRACE_MS,
    };
    const container = new Container(env, spec, init.signal);
    // Registrado antes de existir: se o CLI cair no meio, a remoção por nome é inofensiva.
    live.set(spec.name, env.docker);
    const created = await env.docker.call(createArgs(spec), { timeoutMs: 30_000, signal: init.signal });
    if (created.cancelled) {
      await container.remove();
      throw new InfrastructureError('Cancelado.');
    }
    if (created.exitCode !== 0 || created.timedOut) {
      await container.remove();
      throw new InfrastructureError(`O Docker não criou o container (${created.timedOut ? 'tempo esgotado' : dockerMessage(created) || 'sem mensagem'}).`);
    }
    const inspected = await env.docker.call(['inspect', '--format', '{{json .}}', spec.name], { timeoutMs: 20_000, maxStdoutBytes: 4 << 20, signal: init.signal });
    let problems: string[];
    try {
      problems = inspected.exitCode === 0 ? configProblems(JSON.parse(inspected.stdout.toString('utf8')), spec) : [`não foi possível inspecionar o container (${dockerMessage(inspected)})`];
    } catch {
      problems = ['a descrição do container não pôde ser lida'];
    }
    if (problems.length) {
      await container.remove();
      throw new IsolationError(`O Docker não aplicou a configuração de isolamento exigida; nada foi executado: ${problems.join('; ')}.`);
    }
    return container;
  }

  async start(): Promise<void> {
    const r = await this.env.docker.call(['start', this.name], { timeoutMs: 30_000, signal: this.signal });
    if (r.cancelled) throw new InfrastructureError('Cancelado.');
    if (r.exitCode !== 0 || r.timedOut) throw new InfrastructureError(`O Docker não iniciou o container (${r.timedOut ? 'tempo esgotado' : dockerMessage(r) || 'sem mensagem'}).`);
  }

  /** Executa um comando (argv, nunca shell) dentro do container. Prazo estourado ou cancelamento removem o container. */
  async exec(argv: string[], { cwd, timeoutMs, stdin, maxStdoutBytes = 1 << 20, maxStderrBytes = 1 << 20 }: ExecOptions): Promise<ExecResult> {
    const args = ['exec', ...(stdin ? ['-i'] : []), '--workdir', cwd, this.name, ...argv];
    const r = await this.env.docker.call(args, { stdin, timeoutMs, maxStdoutBytes, maxStderrBytes, signal: this.signal });
    if (r.timedOut || r.cancelled || r.overflow) await this.remove();
    const failure = !r.timedOut && !r.cancelled && !r.overflow && dockerFailed(r) ? dockerMessage(r) : undefined;
    return { ...r, ...(failure ? { failure } : {}) };
  }

  /** Falha de infraestrutura quando o resultado indica que o Docker (e não o programa) falhou. */
  private static ensure(r: ExecResult, what: string): void {
    if (r.cancelled) throw new InfrastructureError('Cancelado.');
    if (r.failure) throw new InfrastructureError(`${what}: ${r.failure}`);
    if (r.timedOut) throw new InfrastructureError(`${what}: o Docker não respondeu a tempo.`);
    if (r.overflow) throw new InfrastructureError(`${what}: a resposta passou do limite.`);
  }

  /** Lê o estado de isolamento de dentro do container e recusa se ele contradiz o perfil. */
  async probe(): Promise<ObservedIsolation> {
    const r = await this.exec([LAUNCHER, 'probe'], { cwd: '/work', timeoutMs: 20_000, maxStdoutBytes: 4096, maxStderrBytes: 4096 });
    Container.ensure(r, 'Verificação do isolamento');
    const probe = r.exitCode === 0 ? parseProbe(r.stdout.toString('utf8')) : null;
    if (!probe) throw new IsolationError(`Não foi possível confirmar o isolamento dentro do container; nada foi executado (${dockerMessage(r) || `código ${r.exitCode}`}).`);
    const problems = probeProblems(probe);
    if (problems.length) throw new IsolationError(`O container não está isolado como exigido; nada foi executado: ${problems.join('; ')}.`);
    return probe;
  }

  /** Grava arquivos em /work por um tar entregue ao `tar -x` de dentro do container. Nada do host é montado. */
  async put(entries: TarEntry[], timeoutMs = 60_000): Promise<void> {
    const r = await this.exec(['tar', '-x', '--no-same-owner', '-C', '/work', '-f', '-'], { cwd: '/work', timeoutMs, stdin: createTar(entries) });
    Container.ensure(r, 'Transferência para o container');
    if (r.exitCode !== 0) throw new InfrastructureError(`Transferência para o container: tar terminou com código ${r.exitCode} (${dockerMessage(r)}).`);
  }

  /** Traz de volta arquivos regulares de `dir`, só os nomes pedidos e no máximo `maxBytes` cada um. */
  async fetch(dir: string, names: readonly string[], maxBytes: number, timeoutMs = 60_000): Promise<Map<string, Buffer>> {
    const r = await this.exec(['tar', '-c', '--format=ustar', '--ignore-failed-read', '-C', dir, '-f', '-', ...names], { cwd: '/work', timeoutMs, maxStdoutBytes: names.length * (maxBytes + 1024) + 4096 });
    Container.ensure(r, 'Leitura de arquivos do container');
    if (r.exitCode !== 0) throw new InfrastructureError(`Leitura de arquivos do container: tar terminou com código ${r.exitCode} (${dockerMessage(r)}).`);
    return readTar(r.stdout, names, maxBytes);
  }

  async isRunning(): Promise<boolean> {
    const r = await this.env.docker.call(['inspect', '--format', '{{.State.Running}}', this.name], { timeoutMs: 15_000 });
    return r.exitCode === 0 && r.stdout.toString('utf8').trim() === 'true';
  }

  /** Encerra o container e tudo o que roda nele. Idempotente; nunca lança. */
  async remove(): Promise<void> {
    if (this.removed) return;
    this.removed = true;
    try {
      const r = await this.env.docker.call(['rm', '-f', '--volumes', this.name], { timeoutMs: 30_000 });
      // Sem o container ou removido por quem chegou antes (--rm): não há mais o que fazer.
      const gone = r.exitCode === 0 || /No such container|already in progress/i.test(r.stderr.toString('utf8'));
      if (!gone) {
        // `live` continua com o nome: o hook de saída tenta de novo.
        this.removed = false;
        return;
      }
    } catch {
      this.removed = false;
      return;
    }
    live.delete(this.name);
  }
}

/** Aplica `fn` a um container novo e o remove em qualquer desfecho. */
export async function withContainer<T>(env: SandboxEnv, init: Parameters<typeof Container.create>[1], fn: (c: Container) => Promise<T>): Promise<T> {
  const container = await Container.create(env, init);
  try {
    await container.start();
    return await fn(container);
  } finally {
    await container.remove();
  }
}
