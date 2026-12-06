import type { ChildProcess } from 'node:child_process';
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
/** Prazo da remoção, separado de qualquer orçamento: a limpeza precisa acontecer mesmo com o orçamento esgotado. */
export const CLEANUP_TIMEOUT_MS = 30_000;
/** Teto do `docker create`, que nunca é interrompido (ver `create`). */
const CREATE_TIMEOUT_MS = 30_000;
/** Teto de cada consulta de presença durante a remoção (sempre limitado também pelo que resta de `CLEANUP_TIMEOUT_MS`). */
const PRESENCE_TIMEOUT_MS = 15_000;
/** Intervalo entre consultas de presença: começa curto (o daemon costuma terminar em dezenas de ms) e dobra até o teto. */
const PRESENCE_POLL_MIN_MS = 25;
const PRESENCE_POLL_MAX_MS = 250;

/** Respostas do Docker para "este container não existe" (`rm`: "No such container"; `inspect`: "No such container/object"). */
const NO_SUCH_CONTAINER = /No such (?:container|object)/i;
/** `rm -f` de um container que outro (o `--rm` do próprio daemon) já está removendo. */
const REMOVAL_IN_PROGRESS = /already in progress/i;

/** O orçamento de tempo de quem criou o container acabou durante uma operação do Docker. */
export class BudgetError extends Error {
  override name = 'BudgetError';
}

export class Container {
  readonly name: string;
  readonly spec: ContainerSpec;
  private readonly env: SandboxEnv;
  private readonly signal: AbortSignal | undefined;
  /** Remoção em curso ou concluída; `null` até a primeira chamada de `remove()` e de novo depois de uma falha. */
  private removal: Promise<void> | null = null;
  /** Instante (`performance.now()`) em que acaba o orçamento das operações; ausente, vale o prazo de cada uma. */
  private readonly deadline: number | undefined;

  // Sem propriedades de parâmetro: o Node executa este TypeScript por type stripping.
  private constructor(env: SandboxEnv, spec: ContainerSpec, signal: AbortSignal | undefined, deadline: number | undefined) {
    this.deadline = deadline;
    this.env = env;
    this.spec = spec;
    this.signal = signal;
    this.name = spec.name;
  }

  /** Cria o container, confere que a configuração aplicada é a exigida e só então o devolve. */
  static async create(env: SandboxEnv, init: { runId: string; role: Role; index?: number; maxOutputBytes: number; lifetimeMs: number; signal?: AbortSignal; deadline?: number }): Promise<Container> {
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
    const container = new Container(env, spec, init.signal, init.deadline);
    // Registrado antes de existir: se o CLI cair no meio, a remoção por nome é inofensiva.
    live.set(spec.name, env.docker);
    if (init.signal?.aborted) {
      live.delete(spec.name);
      throw new InfrastructureError('Cancelado.');
    }
    // Nunca interrompido: matar o cliente no meio deixa o daemon criar o container DEPOIS da remoção,
    // e ele fica abandonado. Cancelamento e orçamento são conferidos sem derrubar o `create`.
    const creating = env.docker.call(createArgs(spec), { timeoutMs: CREATE_TIMEOUT_MS });
    const created = await container.withinBudget(creating);
    if (!created) {
      // O orçamento acabou: quem chama segue já; a remoção acontece quando o `create` responder.
      void creating.then(() => container.remove(), () => container.remove());
      throw new BudgetError('O orçamento acabou enquanto o container era criado.');
    }
    if (init.signal?.aborted) {
      await container.remove();
      throw new InfrastructureError('Cancelado.');
    }
    if (created.exitCode !== 0 || created.timedOut) {
      await container.remove();
      throw new InfrastructureError(`O Docker não criou o container (${created.timedOut ? 'tempo esgotado' : dockerMessage(created) || 'sem mensagem'}).`);
    }
    const inspected = await container.call(['inspect', '--format', '{{json .}}', spec.name], { timeoutMs: 20_000, maxStdoutBytes: 4 << 20 });
    if (inspected.cancelled || (inspected.timedOut && container.expired())) {
      await container.remove();
      if (inspected.cancelled) throw new InfrastructureError('Cancelado.');
      throw new BudgetError('O orçamento acabou durante a verificação do container.');
    }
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

  /** `true` quando há um orçamento e ele acabou. */
  expired(): boolean {
    return this.deadline !== undefined && performance.now() >= this.deadline;
  }

  /** O resultado de `pending`, ou `null` se o orçamento acabar antes. */
  private async withinBudget<T>(pending: Promise<T>): Promise<T | null> {
    if (this.deadline === undefined) return pending;
    let timer: NodeJS.Timeout | undefined;
    const expiry = new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), Math.max(0, this.deadline! - performance.now()))));
    try {
      return await Promise.race([pending, expiry]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** Toda operação do Docker deste container (menos criação e remoção) respeita o orçamento e o cancelamento. */
  private call(args: string[], options: Parameters<Docker['call']>[1]): Promise<DockerResult> {
    const left = this.deadline === undefined ? options.timeoutMs : Math.floor(this.deadline - performance.now());
    if (left <= 0) return Promise.resolve({ stdout: Buffer.alloc(0), stderr: Buffer.alloc(0), exitCode: null, timedOut: true, cancelled: false, overflow: false, durationMs: 0 });
    return this.env.docker.call(args, { ...options, timeoutMs: Math.min(options.timeoutMs, left), signal: this.signal });
  }

  async start(): Promise<void> {
    const r = await this.call(['start', this.name], { timeoutMs: 30_000 });
    if (r.cancelled) throw new InfrastructureError('Cancelado.');
    if (r.timedOut && this.expired()) throw new BudgetError('O orçamento acabou enquanto o container iniciava.');
    if (r.exitCode !== 0 || r.timedOut) throw new InfrastructureError(`O Docker não iniciou o container (${r.timedOut ? 'tempo esgotado' : dockerMessage(r) || 'sem mensagem'}).`);
  }

  /** Executa um comando (argv, nunca shell) dentro do container. Prazo estourado ou cancelamento removem o container. */
  async exec(argv: string[], { cwd, timeoutMs, stdin, maxStdoutBytes = 1 << 20, maxStderrBytes = 1 << 20 }: ExecOptions): Promise<ExecResult> {
    const args = ['exec', ...(stdin ? ['-i'] : []), '--workdir', cwd, this.name, ...argv];
    const r = await this.call(args, { stdin, timeoutMs, maxStdoutBytes, maxStderrBytes });
    if (r.timedOut || r.cancelled || r.overflow) await this.remove();
    const failure = !r.timedOut && !r.cancelled && !r.overflow && dockerFailed(r) ? dockerMessage(r) : undefined;
    return { ...r, ...(failure ? { failure } : {}) };
  }

  /** Processo interativo (argv, nunca shell) dentro do container; encerra com ele. */
  open(argv: string[], cwd: string): ChildProcess {
    return this.env.docker.open(['exec', '-i', '--workdir', cwd, this.name, ...argv]);
  }

  /** Falha de infraestrutura quando o resultado indica que o Docker (e não o programa) falhou. */
  private ensure(r: ExecResult, what: string): void {
    if (r.cancelled) throw new InfrastructureError('Cancelado.');
    if (r.failure) throw new InfrastructureError(`${what}: ${r.failure}`);
    if (r.timedOut && this.expired()) throw new BudgetError(`${what}: o orçamento acabou.`);
    if (r.timedOut) throw new InfrastructureError(`${what}: o Docker não respondeu a tempo.`);
    if (r.overflow) throw new InfrastructureError(`${what}: a resposta passou do limite.`);
  }

  /** Lê o estado de isolamento de dentro do container e recusa se ele contradiz o perfil. */
  async probe(): Promise<ObservedIsolation> {
    const r = await this.exec([LAUNCHER, 'probe'], { cwd: '/work', timeoutMs: 20_000, maxStdoutBytes: 4096, maxStderrBytes: 4096 });
    this.ensure(r, 'Verificação do isolamento');
    const probe = r.exitCode === 0 ? parseProbe(r.stdout.toString('utf8')) : null;
    if (!probe) throw new IsolationError(`Não foi possível confirmar o isolamento dentro do container; nada foi executado (${dockerMessage(r) || `código ${r.exitCode}`}).`);
    const problems = probeProblems(probe);
    if (problems.length) throw new IsolationError(`O container não está isolado como exigido; nada foi executado: ${problems.join('; ')}.`);
    return probe;
  }

  /** Grava arquivos em /work por um tar entregue ao `tar -x` de dentro do container. Nada do host é montado. */
  async put(entries: TarEntry[], timeoutMs = 60_000): Promise<void> {
    const r = await this.exec(['tar', '-x', '--no-same-owner', '-C', '/work', '-f', '-'], { cwd: '/work', timeoutMs, stdin: createTar(entries) });
    this.ensure(r, 'Transferência para o container');
    if (r.exitCode !== 0) throw new InfrastructureError(`Transferência para o container: tar terminou com código ${r.exitCode} (${dockerMessage(r)}).`);
  }

  /** Traz de volta arquivos regulares de `dir`, só os nomes pedidos e no máximo `maxBytes` cada um. */
  async fetch(dir: string, names: readonly string[], maxBytes: number, timeoutMs = 60_000): Promise<Map<string, Buffer>> {
    const r = await this.exec(['tar', '-c', '--format=ustar', '--ignore-failed-read', '-C', dir, '-f', '-', ...names], { cwd: '/work', timeoutMs, maxStdoutBytes: names.length * (maxBytes + 1024) + 4096 });
    this.ensure(r, 'Leitura de arquivos do container');
    if (r.exitCode !== 0) throw new InfrastructureError(`Leitura de arquivos do container: tar terminou com código ${r.exitCode} (${dockerMessage(r)}).`);
    return readTar(r.stdout, names, maxBytes);
  }

  async isRunning(): Promise<boolean> {
    const r = await this.env.docker.call(['inspect', '--format', '{{.State.Running}}', this.name], { timeoutMs: 15_000 });
    return r.exitCode === 0 && r.stdout.toString('utf8').trim() === 'true';
  }

  /**
   * Encerra o container e tudo o que roda nele. Idempotente; nunca lança. Só devolve o controle quando o container
   * deixou de existir (confirmado pelo daemon) ou depois de `CLEANUP_TIMEOUT_MS`. Chamadas simultâneas esperam a mesma
   * remoção; depois de uma falha, uma nova chamada tenta de novo.
   */
  remove(): Promise<void> {
    this.removal ??= this.removeUntilGone().then((gone) => {
      // `live` continua com o nome em caso de falha: o hook de saída tenta de novo.
      if (gone) live.delete(this.name);
      else this.removal = null;
    });
    return this.removal;
  }

  /** `true` quando o container não existe mais. Nunca lança nem espera além de `CLEANUP_TIMEOUT_MS`. */
  private async removeUntilGone(): Promise<boolean> {
    const deadline = performance.now() + CLEANUP_TIMEOUT_MS;
    try {
      const r = await this.env.docker.call(['rm', '-f', '--volumes', this.name], { timeoutMs: CLEANUP_TIMEOUT_MS });
      if (r.exitCode === 0) return true;
      if (r.timedOut || r.cancelled || r.overflow) return false;
      const message = r.stderr.toString('utf8');
      // Sem o container: não há mais o que fazer.
      if (NO_SUCH_CONTAINER.test(message)) return true;
      // Removido por quem chegou antes (o `--rm` do daemon): o `rm` volta antes de a remoção terminar, e o container
      // ainda é listado até lá. Só o daemon confirma que acabou.
      if (REMOVAL_IN_PROGRESS.test(message)) return await this.waitUntilGone(deadline);
      return false;
    } catch {
      return false;
    }
  }

  /** Consulta o daemon até o container sumir. `false` se o prazo acabar ou se o Docker não puder responder. */
  private async waitUntilGone(deadline: number): Promise<boolean> {
    let pause = PRESENCE_POLL_MIN_MS;
    for (;;) {
      const left = deadline - performance.now();
      if (left <= 0) return false;
      const presence = await this.presence(Math.min(PRESENCE_TIMEOUT_MS, left));
      if (presence === 'absent') return true;
      // Falha de comunicação não é ausência: não se declara removido o que não foi confirmado, nem se insiste em vão.
      if (presence === 'unknown') return false;
      const wait = Math.min(pause, deadline - performance.now());
      if (wait <= 0) return false;
      await new Promise<void>((resolve) => setTimeout(resolve, wait));
      pause = Math.min(pause * 2, PRESENCE_POLL_MAX_MS);
    }
  }

  /** `present`: o daemon conhece o container · `absent`: o daemon disse que ele não existe · `unknown`: sem resposta confiável. */
  private async presence(timeoutMs: number): Promise<'present' | 'absent' | 'unknown'> {
    try {
      const r = await this.env.docker.call(['container', 'inspect', '--format', '{{.Id}}', this.name], { timeoutMs, maxStdoutBytes: 4096, maxStderrBytes: 4096 });
      if (r.timedOut || r.cancelled || r.overflow) return 'unknown';
      if (r.exitCode === 0) return 'present';
      return NO_SUCH_CONTAINER.test(r.stderr.toString('utf8')) ? 'absent' : 'unknown';
    } catch {
      return 'unknown';
    }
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
