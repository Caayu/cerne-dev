import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DockerResult, EngineInfo, Docker } from './docker.ts';
import { CLEANUP_TIMEOUT_MS, Container, liveContainers, type SandboxEnv } from './container.ts';
import type { ImageInfo } from './image.ts';

/**
 * Remoção de containers com um Docker FALSO e relógio virtual (nenhum daemon, nenhuma espera real).
 *
 * O cenário que importa: o container é criado com `--rm`, então ao matar o `sleep` o próprio daemon começa a removê-lo;
 * o `docker rm -f` do Runtime chega no meio e responde "removal of container … is already in progress" com o container
 * ainda listado. `remove()` só pode devolver o controle quando o container deixou de existir.
 */

const real = JSON.parse(readFileSync(new URL('./fixtures/inspect-case.json', import.meta.url), 'utf8'));
const RUN_ID = real.Config.Labels['dev.cerne.runtime.run'] as string;

type RmBehavior =
  /** `docker rm -f` remove e sai com 0. */
  | 'ok'
  /** Outro (o `--rm`) já remove: sai com 1 e "already in progress"; o container some `goneAfterMs` depois. */
  | 'in-progress'
  /** O container já não existe. */
  | 'no-such'
  /** O daemon recusa o `rm` por outro motivo. */
  | 'daemon-error'
  /** O cliente do Docker não responde dentro do prazo pedido. */
  | 'hang'
  /** Nem foi possível executar o `docker` (a promessa rejeita). */
  | 'reject';
type InspectBehavior = 'state' | 'daemon-error' | 'hang' | 'reject';

interface Scenario {
  rm: RmBehavior;
  /** Tempo virtual, depois do `rm`, em que o daemon termina de remover. `Infinity`: nunca. */
  goneAfterMs?: number;
  /** Como o `inspect` de presença responde; por omissão, pelo estado do container. */
  inspect?: InspectBehavior;
}

const result = (exitCode: number | null, stderr = '', stdout = '', extra: Partial<DockerResult> = {}): DockerResult => ({
  stdout: Buffer.from(stdout),
  stderr: Buffer.from(stderr),
  exitCode,
  timedOut: false,
  cancelled: false,
  overflow: false,
  durationMs: 0,
  ...extra,
});

class FakeDocker {
  readonly path = 'docker-falso';
  readonly calls: string[][] = [];
  /** Instante virtual em que cada container deixa de existir; ausente = existe. */
  private readonly goneAt = new Map<string, number>();
  private readonly scenarios = new Map<string, Scenario>();
  defaults: Scenario = { rm: 'ok' };

  scenario(name: string, s: Scenario): void {
    this.scenarios.set(name, s);
  }
  private forName(name: string): Scenario {
    return this.scenarios.get(name) ?? this.defaults;
  }
  exists(name: string): boolean {
    const at = this.goneAt.get(name);
    return at === undefined || performance.now() < at;
  }
  count(verb: string, name?: string): number {
    return this.calls.filter((a) => (a[0] === 'container' ? a[1] : a[0]) === verb && (!name || a.at(-1) === name)).length;
  }
  forget(name: string): void {
    this.goneAt.delete(name);
  }

  call = async (args: string[], options: { timeoutMs: number }): Promise<DockerResult> => {
    this.calls.push(args);
    const name = args.at(-1)!;
    if (args[0] === 'create') return result(0, '', 'id');
    // Verificação de configuração feita por `Container.create`.
    if (args[0] === 'inspect' && args.includes('{{json .}}')) return result(0, '', JSON.stringify(real));
    // Presença: `docker container inspect --format {{.Id}} <nome>` (ou `docker inspect`).
    if (args.includes('inspect')) return this.presence(name, options.timeoutMs);
    if (args[0] === 'rm') return this.remove(name, options.timeoutMs);
    return result(0);
  };

  private hang(timeoutMs: number): Promise<DockerResult> {
    return new Promise((resolve) => setTimeout(() => resolve(result(null, '', '', { timedOut: true })), timeoutMs));
  }

  private async presence(name: string, timeoutMs: number): Promise<DockerResult> {
    const how = this.forName(name).inspect ?? 'state';
    if (how === 'reject') throw new Error('Não foi possível executar o Docker (falso).');
    if (how === 'hang') return this.hang(timeoutMs);
    if (how === 'daemon-error') return result(1, 'error during connect: Get "http://%2F%2F.%2Fpipe%2FdockerDesktopLinuxEngine/v1.51/containers/x/json": open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified.');
    return this.exists(name) ? result(0, '', 'sha256:0123') : result(1, `Error response from daemon: No such container: ${name}`);
  }

  private async remove(name: string, timeoutMs: number): Promise<DockerResult> {
    const s = this.forName(name);
    switch (s.rm) {
      case 'ok':
        this.goneAt.set(name, performance.now());
        return result(0, '', name);
      case 'in-progress':
        this.goneAt.set(name, performance.now() + (s.goneAfterMs ?? 0));
        return result(1, `Error response from daemon: removal of container ${name} is already in progress`);
      case 'no-such':
        this.goneAt.set(name, performance.now());
        return result(1, `Error response from daemon: No such container: ${name}`);
      case 'daemon-error':
        return result(1, 'Error response from daemon: Docker Desktop is unable to start');
      case 'hang':
        return this.hang(timeoutMs);
      case 'reject':
        throw new Error('Não foi possível executar o Docker (falso).');
    }
  }

  asDocker(): Docker {
    return { path: this.path, call: this.call, open: () => { throw new Error('não usado'); }, removeSync: () => {} } as unknown as Docker;
  }
}

let docker: FakeDocker;
const env = (): SandboxEnv => ({ docker: docker.asDocker(), engine: {} as EngineInfo, image: { id: real.Image } as ImageInfo, seccompSha256: '' });

async function newContainer(scenario?: Scenario): Promise<Container> {
  const container = await Container.create(env(), { runId: RUN_ID, role: 'case', index: 0, maxOutputBytes: 65_536, lifetimeMs: 1000 });
  if (scenario) docker.scenario(container.name, scenario);
  return container;
}

/** Inicia `remove()` e diz, em qualquer momento, se já devolveu o controle. */
function startRemoval(container: Container): { settled: () => boolean; done: Promise<void> } {
  let settled = false;
  const done = container.remove().then(() => {
    settled = true;
  });
  return { settled: () => settled, done };
}
const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  docker = new FakeDocker();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('Container.remove (Docker falso, relógio virtual)', () => {
  it('o relógio virtual cobre `performance.now` e `setTimeout` (premissa dos testes de prazo)', async () => {
    const before = performance.now();
    await advance(500);
    expect(performance.now() - before).toBe(500);
  });

  it('remoção imediata: `rm` sai com 0, uma única chamada, sem consultar o daemon de novo', async () => {
    const c = await newContainer({ rm: 'ok' });
    await c.remove();
    expect(docker.count('rm', c.name)).toBe(1);
    expect(docker.count('inspect', c.name)).toBe(1); // só o `inspect` de configuração do `create`
    expect(docker.exists(c.name)).toBe(false);
    expect(liveContainers()).not.toContain(c.name);
  });

  it('remoção já em andamento: não devolve o controle enquanto o container ainda existe (regressão principal)', async () => {
    const c = await newContainer({ rm: 'in-progress', goneAfterMs: 400 });
    const removal = startRemoval(c);
    await advance(100);
    // O `rm` já respondeu "already in progress", mas o daemon ainda não terminou: a limpeza NÃO pode ter acabado.
    expect(docker.exists(c.name)).toBe(true);
    expect(removal.settled()).toBe(false);
    expect(liveContainers()).toContain(c.name);
    await advance(300); // o daemon termina em 400 ms
    expect(docker.exists(c.name)).toBe(false);
    await advance(300); // a próxima consulta (intervalo máximo de 250 ms) confirma
    await removal.done;
    expect(removal.settled()).toBe(true);
    expect(liveContainers()).not.toContain(c.name);
  });

  it('já em andamento e existente no primeiro `inspect`, ausente no terceiro: consulta até sumir e para', async () => {
    const c = await newContainer({ rm: 'in-progress', goneAfterMs: 60 });
    const removal = startRemoval(c);
    await advance(30_000);
    await removal.done;
    expect(removal.settled()).toBe(true);
    const polls = docker.count('inspect', c.name) - 1; // menos o `inspect` de configuração
    expect(polls).toBeGreaterThanOrEqual(2);
    expect(polls).toBeLessThanOrEqual(6);
    const callsAtEnd = docker.calls.length;
    await advance(120_000);
    expect(docker.calls.length).toBe(callsAtEnd); // nenhuma consulta depois de confirmado
  });

  it('já em andamento, mas o container já sumiu quando o `inspect` olha: resolve na primeira consulta', async () => {
    const c = await newContainer({ rm: 'in-progress', goneAfterMs: 0 });
    await c.remove();
    expect(docker.count('inspect', c.name) - 1).toBe(1);
    expect(liveContainers()).not.toContain(c.name);
  });

  it('container inexistente: "No such container" no `rm` vale como removido, sem consultas extras', async () => {
    const c = await newContainer({ rm: 'no-such' });
    await c.remove();
    expect(docker.count('rm', c.name)).toBe(1);
    expect(docker.count('inspect', c.name)).toBe(1);
    expect(liveContainers()).not.toContain(c.name);
  });

  it('é idempotente: depois de removido, remover de novo não chama o Docker', async () => {
    const c = await newContainer({ rm: 'in-progress', goneAfterMs: 50 });
    const first = startRemoval(c);
    await advance(1000);
    await first.done;
    const calls = docker.calls.length;
    await c.remove();
    await c.remove();
    expect(docker.calls.length).toBe(calls);
  });

  it('prazo: container que nunca some devolve o controle em CLEANUP_TIMEOUT_MS, sem lançar e sem consultar para sempre', async () => {
    const c = await newContainer({ rm: 'in-progress', goneAfterMs: Number.POSITIVE_INFINITY });
    const t0 = performance.now();
    const removal = startRemoval(c);
    await advance(CLEANUP_TIMEOUT_MS - 1);
    expect(removal.settled()).toBe(false);
    await advance(2);
    await removal.done;
    expect(performance.now() - t0).toBeLessThanOrEqual(CLEANUP_TIMEOUT_MS + 1);
    // Não foi removido: continua registrado para o hook de saída tentar de novo.
    expect(liveContainers()).toContain(c.name);
    const calls = docker.calls.length;
    await advance(10 * CLEANUP_TIMEOUT_MS);
    expect(docker.calls.length).toBe(calls);
    // Número de consultas limitado por recuo (e não uma a cada milissegundo).
    expect(docker.count('inspect', c.name) - 1).toBeLessThan(200);
  });

  it('prazo: um `inspect` que não responde é cortado no que resta do prazo', async () => {
    const c = await newContainer({ rm: 'in-progress', goneAfterMs: Number.POSITIVE_INFINITY, inspect: 'hang' });
    const t0 = performance.now();
    const removal = startRemoval(c);
    await advance(CLEANUP_TIMEOUT_MS + 1);
    await removal.done;
    expect(performance.now() - t0).toBeLessThanOrEqual(CLEANUP_TIMEOUT_MS + 1);
    expect(liveContainers()).toContain(c.name);
  });

  it('prazo: o `rm` que não responde também não prende a limpeza além de CLEANUP_TIMEOUT_MS', async () => {
    const c = await newContainer({ rm: 'hang' });
    const t0 = performance.now();
    const removal = startRemoval(c);
    await advance(CLEANUP_TIMEOUT_MS + 1);
    await removal.done;
    expect(performance.now() - t0).toBeLessThanOrEqual(CLEANUP_TIMEOUT_MS + 1);
    expect(liveContainers()).toContain(c.name);
  });

  it('falha do Docker na consulta não é confundida com container inexistente', async () => {
    const c = await newContainer({ rm: 'in-progress', goneAfterMs: 0, inspect: 'daemon-error' });
    await c.remove(); // não lança
    expect(liveContainers()).toContain(c.name); // não declarou removido o que não pôde confirmar
    expect(docker.count('inspect', c.name) - 1).toBe(1); // falha de comunicação encerra a espera: sem laço
  });

  it('falha inesperada (o `docker` nem executa) na consulta ou no `rm`: não lança e não declara removido', async () => {
    const a = await newContainer({ rm: 'in-progress', goneAfterMs: 0, inspect: 'reject' });
    await a.remove();
    expect(liveContainers()).toContain(a.name);
    const b = await newContainer({ rm: 'reject' });
    await b.remove();
    expect(liveContainers()).toContain(b.name);
    const c = await newContainer({ rm: 'daemon-error' });
    await c.remove();
    expect(liveContainers()).toContain(c.name);
  });

  it('depois de uma falha, uma nova chamada tenta de novo e pode concluir', async () => {
    const c = await newContainer({ rm: 'daemon-error' });
    await c.remove();
    expect(liveContainers()).toContain(c.name);
    docker.scenario(c.name, { rm: 'ok' });
    await c.remove();
    expect(docker.count('rm', c.name)).toBe(2);
    expect(liveContainers()).not.toContain(c.name);
  });

  it('encerramentos simultâneos do mesmo container compartilham uma só remoção e todos esperam por ela', async () => {
    const c = await newContainer({ rm: 'in-progress', goneAfterMs: 300 });
    const first = startRemoval(c);
    const second = startRemoval(c);
    const third = startRemoval(c);
    await advance(100);
    expect([first.settled(), second.settled(), third.settled()]).toEqual([false, false, false]);
    await advance(300);
    await Promise.all([first.done, second.done, third.done]);
    expect(docker.count('rm', c.name)).toBe(1);
    expect(docker.exists(c.name)).toBe(false);
  });

  it('encerramentos simultâneos de containers diferentes são independentes', async () => {
    const slow = await newContainer({ rm: 'in-progress', goneAfterMs: 800 });
    const fast = await newContainer({ rm: 'ok' });
    const stuck = await newContainer({ rm: 'in-progress', goneAfterMs: Number.POSITIVE_INFINITY });
    const removals = [startRemoval(slow), startRemoval(fast), startRemoval(stuck)];
    await advance(100);
    expect(removals.map((r) => r.settled())).toEqual([false, true, false]);
    await advance(800);
    expect(removals.map((r) => r.settled())).toEqual([true, true, false]);
    await advance(CLEANUP_TIMEOUT_MS);
    await Promise.all(removals.map((r) => r.done));
    expect(liveContainers()).toContain(stuck.name);
    expect(liveContainers()).not.toContain(slow.name);
    expect(liveContainers()).not.toContain(fast.name);
  });
});
