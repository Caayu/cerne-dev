/** As execuções de benchmark do serviço local: uma por vez, com retrato, eventos e cancelamento. */
import { randomUUID } from 'node:crypto';
import type { ServerResponse } from 'node:http';
import { CancelledError } from '../../src/runtime/contract.ts';
import { BENCH_LIMITS, BENCH_PROTOCOL, isFinal, type BenchRequest, type BenchResult, type BenchStatus, type RunEvent, type RunStatus, type RunSync, type ToolchainInfo, type VariantResult } from '../../src/performance/contract.ts';
import { describeEngine } from '../sandbox/docker.ts';
import { prepareEnvironment } from '../sandbox/environment.ts';
import type { SandboxEnv } from '../sandbox/container.ts';
import { LIMITS } from '../sandbox/profile.ts';
import { findToolchains, type LocalToolchain } from '../toolchains.ts';
import { capabilities } from './capabilities.ts';
import { runBenchmark } from './engine.ts';
import { canDisableVectorizer, levelsOf, type Compiler } from './flags.ts';
import { detectMachine } from './machine.ts';
import { NATIVE_OFF, opener } from './open.ts';
import { availableParallelism } from 'node:os';

const MAX_BACKLOG = 8 << 20;
/** Resultados mantidos para quem ainda vai lê-los; o histórico fica no navegador. */
const KEPT = 4;

export interface BenchServiceOptions {
  allowNative: boolean;
  prepare?: () => Promise<SandboxEnv>;
  toolchains?: () => Promise<LocalToolchain[]>;
  disconnectedMs?: number;
  log?: (line: string) => void;
}

export class BenchRun {
  readonly id = randomUUID();
  readonly request: BenchRequest;
  readonly controller = new AbortController();
  readonly listeners = new Set<ServerResponse>();
  status: RunStatus = { state: 'preparing', done: 0, total: null, estimatedMs: null };
  readonly variants = new Map<string, VariantResult>();
  result: BenchResult | null = null;
  finished: Promise<void> = Promise.resolve();
  orphan?: NodeJS.Timeout;
  constructor(request: BenchRequest) {
    this.request = request;
  }
  sync(): RunSync {
    return { id: this.id, subject: this.request.subject, status: this.status, variants: [...this.variants.values()], result: this.result };
  }
  emit(event: RunEvent): void {
    const line = `${JSON.stringify(event)}\n`;
    for (const res of this.listeners) {
      if (res.writableLength > MAX_BACKLOG) res.destroy();
      else res.write(line);
    }
  }
  get dead(): boolean {
    return isFinal(this.status.state);
  }
}

const info = (c: Compiler): ToolchainInfo => ({ family: c.family, name: c.name, target: c.target, optimizations: levelsOf(c.family), canDisableVectorizer: canDisableVectorizer(c.family) });

export class BenchService {
  private readonly options: BenchServiceOptions;
  private readonly runs = new Map<string, BenchRun>();
  private tools: Promise<LocalToolchain[]> | null = null;
  private last: BenchStatus | null = null;
  constructor(options: BenchServiceOptions) {
    this.options = options;
  }

  get busy(): boolean {
    return [...this.runs.values()].some((r) => !r.dead);
  }
  get(id: string): BenchRun | undefined {
    return this.runs.get(id);
  }

  private toolchains(): Promise<LocalToolchain[]> {
    return (this.tools ??= (this.options.toolchains ?? findToolchains)());
  }

  async status(debugSessions: number): Promise<BenchStatus> {
    // Durante uma medição nada é consultado (docker, sysctl): a resposta é a última, com o que mudou.
    if (this.busy && this.last) return { ...this.last, busy: true, debugSessions };
    return (this.last = await this.read(debugSessions));
  }

  private async read(debugSessions: number): Promise<BenchStatus> {
    const { os, machine } = await detectMachine();
    const local = await this.toolchains();
    const families = new Set<string>();
    const nativeTools = local.filter((t) => !families.has(t.family) && families.add(t.family)).map((t) => info({ family: t.family, name: t.name, target: t.target ?? null }));
    const { allowNative } = this.options;
    const sandbox: BenchStatus['sandbox'] = await (this.options.prepare ?? (() => prepareEnvironment()))().then(
      (env) => ({ ready: true, problem: null, toolchains: (['gcc', 'clang'] as const).map((family) => info({ family, name: family === 'gcc' ? 'GCC da imagem' : 'Clang da imagem', target: env.engine.arch })), maxThreads: LIMITS.bench.cpus, image: env.image.reference, engine: describeEngine(env.engine) }),
      (err: unknown) => ({ ready: false, problem: (err as Error).message, toolchains: [], maxThreads: 0, image: null, engine: null }),
    );
    return {
      protocol: BENCH_PROTOCOL,
      os,
      machine,
      native: { allowed: allowNative, problem: !allowNative ? NATIVE_OFF : nativeTools.length ? null : 'Nenhum compilador C++ foi encontrado nesta máquina.', toolchains: nativeTools, maxThreads: Math.min(availableParallelism(), BENCH_LIMITS.threads) },
      sandbox,
      capabilities: await capabilities(),
      busy: this.busy,
      debugSessions,
    };
  }

  /** Recusa antes de existir (autorização, alvo) ou devolve a execução já em andamento. */
  start(request: BenchRequest): BenchRun {
    const open = opener(request, { allowNative: this.options.allowNative, prepare: this.options.prepare, toolchains: () => this.toolchains() });
    for (const [id, r] of this.runs) if (r.dead && !r.listeners.size && this.runs.size >= KEPT) this.runs.delete(id);
    const run = new BenchRun(request);
    this.runs.set(run.id, run);
    const log = this.options.log ?? (() => {});
    log(`benchmark ${run.id.slice(0, 8)}: ${request.subject.id} (${request.modality}, ${request.toolchain}, ${request.variants.length} variante(s), ${request.points.length} ponto(s))`);
    const setStatus = (status: RunStatus) => {
      run.status = status;
      run.emit({ type: 'status', status });
    };
    const { trust: _trust, protocol: _protocol, ...config } = request;
    run.finished = runBenchmark({
      config,
      open,
      signal: run.controller.signal,
      events: {
        status: setStatus,
        variant: (variant) => {
          run.variants.set(variant.id, variant);
          run.emit({ type: 'variant', variant });
        },
        samples: (point, variant, samples) => run.emit({ type: 'samples', point, variant, samples }),
      },
    })
      .then((result) => {
        run.result = result;
        run.emit({ type: 'result', result });
        setStatus({ ...run.status, state: result.outcome === 'failed' ? 'failed' : 'done', ...(result.outcome === 'failed' ? { message: 'Nenhuma comparação foi possível: veja o estado de cada variante.' } : {}) });
      })
      .catch((err: unknown) => {
        const cancelled = run.controller.signal.aborted || err instanceof CancelledError;
        setStatus({ ...run.status, state: cancelled ? 'cancelled' : 'failed', message: cancelled ? 'Cancelado: os processos foram encerrados e nada foi registrado.' : (err as Error).message });
        if (!cancelled) log(`benchmark ${run.id.slice(0, 8)}: ${(err as Error).message}`);
      })
      .finally(() => {
        clearTimeout(run.orphan);
      });
    this.arm(run);
    return run;
  }

  /** Sem ninguém ouvindo, não há por que ocupar a máquina. */
  arm(run: BenchRun): void {
    clearTimeout(run.orphan);
    if (run.listeners.size || run.dead) return;
    run.orphan = setTimeout(() => run.controller.abort(), this.options.disconnectedMs ?? BENCH_LIMITS.disconnectedMs);
  }

  async cancel(run: BenchRun): Promise<void> {
    run.controller.abort();
    await run.finished;
  }

  async close(): Promise<void> {
    await Promise.all([...this.runs.values()].map((r) => (r.dead ? Promise.resolve() : this.cancel(r))));
    for (const r of this.runs.values()) {
      clearTimeout(r.orphan);
      for (const res of r.listeners) res.end();
    }
  }
}
