import type { ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { InfrastructureError, IsolationError, UnsupportedError, type Diagnostic } from '../../src/runtime/contract.ts';
import { parseDiagnostics } from '../../src/runtime/diagnostics.ts';
import { isTranslationUnit } from '../../src/runtime/manifest.ts';
import {
  canRun,
  DEBUG_LIMITS,
  isLive,
  type Breakpoint,
  type BreakpointRequest,
  type BuildInfo,
  type CommandRequest,
  type CommandResult,
  type ConsoleChunk,
  type Disassembly,
  type ExitInfo,
  type Frame,
  type FrameView,
  type LaunchRequest,
  type Location,
  type MemoryRead,
  type MemoryRegion,
  type Processes,
  type Register,
  type SessionEvent,
  type SessionState,
  type SessionStatus,
  type SessionSync,
  type Snapshot,
  type StartupTimings,
  type StopInfo,
  type StopReason,
  type TargetInfo,
  type VariableSet,
} from '../../src/debug/contract.ts';
import { compileArgs, flagsFor, linkArgs, objectName } from '../toolchains.ts';
import { Container, type SandboxEnv } from '../sandbox/container.ts';
import { describeEngine, dockerMessage } from '../sandbox/docker.ts';
import { Gdb, GdbError, GdbGone, type AsyncRecord } from './gdb.ts';
import { list, num, quote, str, tuple, tuples, type MiTuple } from './mi.ts';
import { RelayReader } from './relay.ts';

const SRC = '/work/src/';
const PROGRAM = '/work/build/program';
const BUILD_OUTPUT_BYTES = 256 * 1024;
const COMPILER = { gcc: 'g++', clang: 'clang++' } as const;

/** Só o que muda nos testes: os tetos do contrato valem como padrão. */
export type SessionLimits = { [K in 'runTimeoutMs' | 'idleMs' | 'sessionMs' | 'commandTimeoutMs']: number };

export interface SessionOptions {
  env: SandboxEnv;
  launch: LaunchRequest;
  emit: (event: SessionEvent) => void;
  limits?: Partial<SessionLimits>;
}

/** Breakpoint como o GDB o conhece. */
interface Placed extends Breakpoint {
  number: string;
}

const REGISTERS: Record<string, { general: RegExp; pointer: string[]; status: string[] }> = {
  aarch64: { general: /^x(?:[0-9]|[12][0-9]|30)$/, pointer: ['sp', 'pc'], status: ['cpsr', 'fpsr', 'fpcr'] },
  'x86-64': { general: /^(?:r[a-d]x|r[sd]i|rbp|r(?:8|9|1[0-5]))$/, pointer: ['rsp', 'rip'], status: ['eflags', 'mxcsr'] },
};

/** Quanto esperar o programa obedecer a uma interrupção. */
const INTERRUPT_MS = 5_000;

/**
 * Uma sessão de debugging: um container, um GDB e um programa. É dona do ciclo de
 * vida dos três e a única que monta comandos do GDB.
 *
 * Concorrência: `pause` e `stop` são atendidos na hora; todo o resto passa por uma
 * fila. A troca de estado de uma operação de execução acontece no momento em que o
 * pedido é aceito, então um segundo clique encontra o estado já mudado e é recusado.
 */
export class DebugSession {
  readonly id = randomUUID();
  readonly launch: LaunchRequest;
  private readonly env: SandboxEnv;
  private readonly emit: (event: SessionEvent) => void;
  private readonly limits: SessionLimits;
  private readonly abort = new AbortController();

  private state: SessionState = 'preparing';
  private message: string | undefined;
  private closing = false;
  private processes: Processes = { debugger: null, program: null };
  private exit: ExitInfo | undefined;
  private build: BuildInfo | null = null;
  private target: TargetInfo | null = null;
  private startup: StartupTimings | null = null;
  private stop: StopInfo | null = null;
  private snapshot: Snapshot | null = null;
  private console: ConsoleChunk[] = [];
  private consoleBytes = 0;

  private creating: Promise<Container> | null = null;
  private container: Container | null = null;
  private gdb: Gdb | null = null;
  private relay: ChildProcess | null = null;
  private terminals: { stdout: string; stderr: string } | null = null;
  private tail: Promise<unknown> = Promise.resolve();

  private placed: Placed[] = [];
  private wanted: BreakpointRequest[];
  private breakpointsDirty = false;
  private expanded: string[] = [];
  private watch: { address: string; count: number } | null = null;
  private registerNames: { name: string; number: number; group: Register['group'] }[] | null = null;
  private functions: { start: bigint; end: bigint; instructions: Disassembly['instructions']; truncated: boolean }[] = [];

  private run = 0;
  private stops = 0;
  /** O programa foi iniciado e ainda não terminou. */
  private programAlive = false;
  /** O programa está parado (ou nem começou): o GDB já informou a parada. */
  private halted = true;
  private pauseRequested = false;
  private runLimitHit = false;
  /** Enquanto uma reinicialização interrompe o programa, as paradas são internas. */
  private internalStop: (() => void) | null = null;
  private runTimer: NodeJS.Timeout | undefined;
  private idleTimer: NodeJS.Timeout | undefined;
  private lifeTimer: NodeJS.Timeout | undefined;
  private ended: Promise<void> | null = null;
  /** O encerramento terminou: não há mais container, GDB nem programa. */
  dead = false;

  constructor({ env, launch, emit, limits }: SessionOptions) {
    this.env = env;
    this.launch = launch;
    this.emit = emit;
    this.limits = { ...DEBUG_LIMITS, ...limits };
    this.wanted = launch.breakpoints;
  }

  get status(): SessionStatus {
    return { state: this.state, ...(this.message ? { message: this.message } : {}), closing: this.closing, processes: this.processes, ...(this.exit ? { exit: this.exit } : {}) };
  }

  get live(): boolean {
    return !this.closing && !this.dead && isLive(this.state);
  }

  sync(): SessionSync {
    return { id: this.id, subject: this.launch.subject, status: this.status, build: this.build, target: this.target, breakpoints: this.breakpoints(), console: this.console, stop: this.stop, snapshot: this.snapshot, startup: this.startup };
  }

  private setState(state: SessionState, message?: string): void {
    // Depois de encerrada, uma resposta atrasada não ressuscita a sessão.
    if (!isLive(this.state)) return;
    this.state = state;
    this.message = message;
    this.emit({ type: 'status', status: this.status });
  }

  /* ---------------------------------------------------------------- */
  /* Preparação                                                        */
  /* ---------------------------------------------------------------- */

  async prepare(): Promise<void> {
    const started = performance.now();
    // A duração máxima conta desde o pedido; a inatividade, só depois de a sessão ficar pronta: preparar não é
    // ficar inativo, e a preparação leva tempos muito diferentes conforme a máquina e o Docker.
    this.lifeTimer = setTimeout(() => void this.close('cancelled', 'A sessão atingiu a duração máxima e foi encerrada.'), this.limits.sessionMs);
    try {
      this.creating = Container.create(this.env, { runId: this.id, role: 'debug', maxOutputBytes: DEBUG_LIMITS.outputBytes, lifetimeMs: this.limits.sessionMs, signal: this.abort.signal });
      const container = await this.creating;
      this.container = container;
      if (this.closing || this.dead) return;
      await container.start();
      await container.probe();
      const containerMs = performance.now() - started;

      this.setState('compiling');
      const compileStarted = performance.now();
      const built = await this.compile(container);
      this.build = built.info;
      this.emit({ type: 'build', build: built.info });
      const compileMs = performance.now() - compileStarted;
      if (built.info.status !== 'ok') {
        await this.close('error', BUILD_PROBLEM[built.info.status]);
        return;
      }

      const debuggerStarted = performance.now();
      await this.openRelay(container);
      await this.openGdb(container, built);
      await this.place();
      const round = (n: number) => Math.round(n);
      this.startup = { containerMs: round(containerMs), compileMs: round(compileMs), debuggerMs: round(performance.now() - debuggerStarted), totalMs: round(performance.now() - started) };
      this.emit({ type: 'target', target: this.target!, startup: this.startup });
      this.setState('ready');
      if (!this.closing) this.touch();
    } catch (err) {
      if (this.closing || this.dead) return;
      await this.close('error', explain(err));
    }
  }

  private async compile(c: Container): Promise<{ info: BuildInfo; compiler: string; machine: string; flags: string[] }> {
    const { files, toolchain: family, optimization } = this.launch;
    const compiler = COMPILER[family];
    const ask = async (argv: string[]) => {
      const r = await c.exec(argv, { cwd: '/work', timeoutMs: 20_000, maxStdoutBytes: 8192 });
      if (r.failure || r.exitCode !== 0) throw new InfrastructureError(`${argv.join(' ')} não respondeu no container: ${r.failure ?? dockerMessage(r)}`);
      return r.stdout.toString('utf8').split('\n')[0].trim();
    };
    const [version, machine] = await Promise.all([ask([compiler, '--version']), ask([compiler, '-dumpmachine'])]);
    await c.put([
      ...['src', 'build', 'run'].map((path) => ({ path, mode: 0o755 })),
      ...files.map((f) => ({ path: `src/${f.path}`, mode: 0o644, content: Buffer.from(f.content) })),
      { path: 'io/stdin', mode: 0o600, content: Buffer.from(this.launch.stdin) },
    ]);

    const base = flagsFor({ family }, { standard: 'c++20', optimization, sanitizers: [], assembly: false }, false);
    // -fstandalone-debug: o Clang omite por padrão a descrição de tipos da biblioteca padrão, e sem ela o GDB não abre um std::string.
    const compileFlags = [...base.compile, '-g', '-fno-omit-frame-pointer', ...(family === 'clang' ? ['-fstandalone-debug'] : [])];
    const started = performance.now();
    const diagnostics: Diagnostic[] = [];
    const output: string[] = [];
    const redact = (text: string) => text.replaceAll(SRC, '').replaceAll('/work/build/', '');
    let status: BuildInfo['status'] = 'ok';
    const step = async (stage: Diagnostic['stage'], argv: string[]) => {
      const left = Math.floor(DEBUG_LIMITS.buildTimeoutMs - (performance.now() - started));
      if (left <= 0) return void (status = 'timeout');
      const r = await c.exec(argv, { cwd: '/work/src', timeoutMs: left, maxStdoutBytes: BUILD_OUTPUT_BYTES, maxStderrBytes: BUILD_OUTPUT_BYTES });
      if (r.cancelled) throw new InfrastructureError('Cancelado.');
      if (r.failure) throw new InfrastructureError(`Compilação no container: ${r.failure}`);
      const text = redact(`${r.stdout.toString('utf8')}\n${r.stderr.toString('utf8')}`).split(/\r?\n/).filter((l) => l.trim()).join('\n');
      if (text) output.push(text);
      diagnostics.push(...parseDiagnostics(text).map((d) => ({ ...d, stage })));
      if (r.timedOut) status = 'timeout';
      else if (r.exitCode !== 0) status = stage === 'compile' ? 'compile-error' : 'link-error';
    };
    const objects: string[] = [];
    for (const [i, file] of files.filter((f) => isTranslationUnit(f.path)).entries()) {
      const object = `/work/build/${objectName({ family }, i)}`;
      objects.push(object);
      await step('compile', [compiler, ...compileArgs({ family }, compileFlags, file.path, object)]);
      if ((status as BuildInfo['status']) === 'timeout') break;
    }
    if (status === 'ok') await step('link', [compiler, ...linkArgs({ family }, base.link, objects, PROGRAM)]);
    return {
      compiler: version,
      machine,
      flags: compileFlags,
      info: { status, warnings: diagnostics.filter((d) => d.severity === 'warning').length, diagnostics: diagnostics.slice(0, 200), output: output.join('\n').slice(0, BUILD_OUTPUT_BYTES), durationMs: Math.round(performance.now() - started) },
    };
  }

  private async openRelay(c: Container): Promise<void> {
    const child = c.open(['/opt/cerne/bin/cerne-relay', String(DEBUG_LIMITS.outputBytes)], '/work');
    this.relay = child;
    child.stdin!.on('error', () => {});
    child.on('error', () => {});
    let problem = '';
    child.stderr!.on('data', (chunk: Buffer) => (problem += chunk.toString('utf8').slice(0, 400)));
    const reader = new RelayReader();
    this.terminals = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new InfrastructureError('A ponte de entrada e saída não respondeu a tempo.')), 20_000);
      reader.onReady = (t) => {
        clearTimeout(timer);
        resolve(t);
      };
      reader.onChunk = (chunk) => this.print(chunk);
      child.stdout!.on('data', (chunk: Buffer) => {
        try {
          reader.push(chunk);
        } catch (err) {
          void this.close('error', (err as Error).message);
        }
      });
      child.on('close', () => {
        clearTimeout(timer);
        reject(new InfrastructureError(`A ponte de entrada e saída terminou: ${problem || 'sem mensagem'}`));
        if (!this.closing && this.terminals) void this.close('error', 'A ponte de entrada e saída do programa terminou inesperadamente.');
      });
    });
  }

  private async openGdb(c: Container, built: { compiler: string; machine: string; flags: string[] }): Promise<void> {
    const gdb = new Gdb(c.open(['gdb', '-nx', '-q', '--interpreter=mi3', '-x', '/opt/cerne/debugger/cerne_inspect.py'], '/work/run'), {
      timeoutMs: this.limits.commandTimeoutMs,
      onAsync: (record) => this.onAsync(record),
      onEnd: (message) => {
        if (!this.closing) void this.close('error', `O debugger (GDB) terminou inesperadamente: ${message}.`);
      },
    });
    this.gdb = gdb;
    const t = this.terminals!;
    const setup = [
      '-gdb-set confirm off',
      '-gdb-set pagination off',
      '-gdb-set width 0',
      '-gdb-set debuginfod enabled off',
      // Comandos continuam respondendo enquanto o programa executa: é o que permite pausar.
      '-gdb-set mi-async on',
      // Desligar o ASLR exigiria liberar `personality` no seccomp; os endereços ficam os reais, e mudam a cada início.
      '-gdb-set disable-randomization off',
      '-gdb-set print thread-events off',
      '-gdb-set print static-members off',
      '-gdb-set print asm-demangle on',
      '-enable-pretty-printing',
      // Step Into entra no código do aluno, não nas entranhas da biblioteca padrão.
      `-interpreter-exec console ${quote('skip -rfu ^std::')}`,
      `-interpreter-exec console ${quote('skip -rfu ^__gnu_cxx::')}`,
      `-file-exec-and-symbols ${PROGRAM}`,
      // Texto inteiramente fixo: os caminhos são os que o próprio relay criou.
      `-exec-arguments < /work/io/stdin > ${t.stdout} 2> ${t.stderr}`,
    ];
    for (const command of setup) await gdb.send(command);
    const info = await gdb.inspect<{ gdb: string; debuggerPid: number; machine: string; bits: number; byteOrder: 'little' | 'big' }>('-cerne-target');
    this.processes = { ...this.processes, debugger: info.debuggerPid };
    this.target = {
      gdb: info.gdb,
      machine: info.machine,
      bits: info.bits,
      byteOrder: info.byteOrder,
      compiler: built.compiler,
      target: built.machine,
      flags: built.flags,
      image: { reference: this.env.image.reference, id: this.env.image.id },
      engine: describeEngine(this.env.engine),
    };
  }

  /* ---------------------------------------------------------------- */
  /* Comandos                                                          */
  /* ---------------------------------------------------------------- */

  async command(request: CommandRequest): Promise<CommandResult> {
    const started = performance.now();
    if (this.closing || this.dead || !canRun(this.state, request.op)) {
      return { ok: false, error: { code: this.live ? 'state' : 'gone', message: `A operação não é possível no estado atual da sessão (${this.state}).` } };
    }
    this.touch();
    try {
      const extra = await this.dispatch(request);
      // A inatividade recomeça quando o comando termina, não quando começa: um comando demorado não é inatividade.
      if (!this.closing) this.touch();
      return { ok: true, ...extra, tookMs: Math.round((performance.now() - started) * 10) / 10 };
    } catch (err) {
      if (err instanceof GdbGone || this.closing || this.dead) return { ok: false, error: { code: 'gone', message: 'A sessão terminou.' } };
      if (err instanceof GdbError) return { ok: false, error: { code: 'debugger', message: err.message } };
      throw err;
    }
  }

  private async dispatch(request: CommandRequest): Promise<{ view?: FrameView; memory?: MemoryRead | null }> {
    switch (request.op) {
      case 'stop':
        await this.close(this.state === 'finished' ? 'finished' : 'cancelled', this.state === 'finished' ? this.message : 'Sessão encerrada por você.');
        return {};
      case 'pause':
        this.pauseRequested = true;
        await this.gdb!.send('-exec-interrupt --all');
        return {};
      case 'start':
      case 'restart': {
        this.enterRunning();
        await this.enqueue(async () => {
          // Decidido só na vez deste pedido: o que estava na fila antes pode ter posto o programa para correr ou parado.
          if (this.programAlive && !this.halted) await this.interruptSilently();
          if (this.state === 'paused') this.enterRunning();
          await this.startProgram();
        });
        return {};
      }
      case 'continue':
        await this.resume('-exec-continue');
        return {};
      case 'stepInto':
        await this.resume('-exec-step');
        return {};
      case 'stepOver':
        await this.resume('-exec-next');
        return {};
      case 'stepOut':
        await this.resume('-exec-finish');
        return {};
      case 'stepInstruction':
        await this.resume('-exec-step-instruction');
        return {};
      case 'setBreakpoints':
        this.assertFiles(request.breakpoints);
        this.wanted = request.breakpoints;
        // Com o programa em execução, entram na próxima parada.
        if (this.state !== 'running') await this.enqueue(() => this.place());
        return {};
      case 'selectFrame':
        return this.enqueue(async () => {
          const snapshot = this.requirePaused();
          if (request.level >= snapshot.frames.length) throw new GdbError('Este frame não existe na pilha atual.');
          const view = await this.readView(request.level, snapshot.frames[request.level].address);
          this.snapshot = { ...snapshot, view };
          return { view };
        });
      case 'expand':
        return this.enqueue(async () => {
          const snapshot = this.requirePaused();
          this.expanded = request.keys;
          const view = { ...snapshot.view, variables: await this.readVariables(snapshot.view.level) };
          this.snapshot = { ...snapshot, view };
          return { view };
        });
      case 'readMemory':
        return this.enqueue(async () => {
          const snapshot = this.requirePaused();
          this.watch = request.range;
          const memory = this.watch ? await this.readMemory(this.watch) : null;
          this.snapshot = { ...snapshot, memory };
          return { memory };
        });
    }
  }

  private requirePaused(): Snapshot {
    if (this.state !== 'paused' || !this.snapshot) throw new GdbError('O programa não está pausado.');
    return this.snapshot;
  }

  private assertFiles(breakpoints: BreakpointRequest[]): void {
    const known = new Set(this.launch.files.map((f) => f.path));
    const unknown = breakpoints.find((b) => !known.has(b.file));
    if (unknown) throw new GdbError(`${unknown.file} não faz parte do programa compilado.`);
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.tail.then(fn);
    this.tail = next.catch(() => {});
    return next;
  }

  private enterRunning(): void {
    this.setState('running');
    clearTimeout(this.runTimer);
    this.runTimer = setTimeout(() => {
      if (this.state !== 'running' || !this.programAlive) return;
      this.runLimitHit = true;
      this.gdb?.send('-exec-interrupt --all').catch(() => {});
    }, this.limits.runTimeoutMs);
  }

  private resume(command: string): Promise<void> {
    this.enterRunning();
    return this.enqueue(async () => {
      this.halted = false;
      try {
        await this.gdb!.send(command);
      } catch (err) {
        this.halted = true;
        // O GDB recusou: o programa continua parado onde estava.
        if (err instanceof GdbError && this.state === 'running') this.setState('paused');
        throw err;
      }
    });
  }

  private async startProgram(): Promise<void> {
    this.run++;
    this.exit = undefined;
    this.stop = null;
    this.snapshot = null;
    this.functions = [];
    this.pauseRequested = false;
    this.runLimitHit = false;
    this.console = [];
    this.consoleBytes = 0;
    this.emit({ type: 'console-clear' });
    this.relay?.stdin!.write('r');
    await this.place();
    const anchored = this.placed.some((b) => b.resolved);
    try {
      this.programAlive = true;
      this.halted = false;
      // Sem breakpoint resolvido, a execução para na entrada de main em vez de atravessar o programa.
      await this.gdb!.send(anchored ? '-exec-run' : '-exec-run --start');
    } catch (err) {
      this.programAlive = false;
      this.halted = true;
      if (err instanceof GdbError && this.state === 'running') this.setState('finished', 'O programa não pôde ser iniciado.');
      throw err;
    }
  }

  private async interruptSilently(): Promise<void> {
    const stopped = new Promise<void>((resolve) => (this.internalStop = resolve));
    await this.gdb!.send('-exec-interrupt --all');
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new GdbError('O programa não pôde ser interrompido para reiniciar.')), INTERRUPT_MS)));
    try {
      await Promise.race([stopped, late]);
    } finally {
      clearTimeout(timer);
      this.internalStop = null;
    }
  }

  /* ---------------------------------------------------------------- */
  /* Breakpoints                                                       */
  /* ---------------------------------------------------------------- */

  private breakpoints(): Breakpoint[] {
    return this.placed.map(({ number: _number, ...b }) => b);
  }

  /** Leva o GDB ao conjunto desejado: remove o que saiu, insere o que entrou. */
  private async place(): Promise<void> {
    const key = (b: BreakpointRequest) => `${b.file}:${b.line}`;
    const wanted = new Map(this.wanted.map((b) => [key(b), b]));
    for (const old of this.placed.filter((b) => !wanted.has(key(b)))) {
      if (old.number) await this.gdb!.send(`-break-delete ${old.number}`);
      this.placed = this.placed.filter((b) => b !== old);
    }
    const have = new Set(this.placed.map(key));
    for (const b of this.wanted) {
      if (have.has(key(b))) continue;
      try {
        const r = await this.gdb!.send(`-break-insert -f --source ${quote(SRC + b.file)} --line ${b.line}`);
        const raw = tuple(r.bkpt) ?? {};
        this.placed.push(describeBreakpoint(b, raw));
      } catch (err) {
        if (!(err instanceof GdbError)) throw err;
        this.placed.push({ ...b, number: '', actualLine: null, locations: 0, resolved: false, hits: 0, message: err.message });
      }
    }
    this.emit({ type: 'breakpoints', breakpoints: this.breakpoints() });
  }

  /* ---------------------------------------------------------------- */
  /* Eventos do GDB                                                    */
  /* ---------------------------------------------------------------- */

  private onAsync(record: AsyncRecord): void {
    const r = record.results;
    if (record.channel === 'exec' && record.class === 'stopped') this.onStopped(r);
    else if (record.class === 'thread-group-started') this.processes = { ...this.processes, program: num(r.pid) ?? null };
    else if (record.class === 'thread-group-exited') this.processes = { ...this.processes, program: null };
    else if (record.class === 'breakpoint-modified') {
      const raw = tuple(r.bkpt) ?? {};
      const i = this.placed.findIndex((b) => b.number === str(raw.number));
      if (i >= 0) {
        this.placed[i] = describeBreakpoint(this.placed[i], raw);
        this.breakpointsDirty = true;
      }
    }
  }

  private onStopped(r: MiTuple): void {
    this.halted = true;
    const reason = str(r.reason) ?? '';
    const exited = reason.startsWith('exited');
    if (exited) {
      this.programAlive = false;
      this.processes = { ...this.processes, program: null };
    }
    if (this.internalStop) {
      this.internalStop();
      return;
    }
    clearTimeout(this.runTimer);
    const at = performance.now();
    if (this.breakpointsDirty) {
      this.breakpointsDirty = false;
      this.emit({ type: 'breakpoints', breakpoints: this.breakpoints() });
    }
    if (exited) {
      const signal = str(r['signal-name']) ?? null;
      const octal = str(r['exit-code']);
      const code = reason === 'exited-signalled' ? null : octal === undefined ? 0 : parseInt(octal, 8);
      this.exit = { code, signal };
      const text = signal ? `O programa foi encerrado pelo sinal ${signal}.` : `O programa terminou com código ${code}.`;
      this.print({ stream: 'system', text: `${text}\n` });
      this.setState('finished', text);
      return;
    }

    const frame = tuple(r.frame) ?? {};
    const signal = str(r['signal-name']);
    const interrupted = reason === 'signal-received' && signal === 'SIGINT' && (this.pauseRequested || this.runLimitHit);
    let kind: StopReason = 'other';
    if (interrupted) kind = this.runLimitHit ? 'run-limit' : 'paused';
    else if (reason === 'breakpoint-hit') kind = str(r.disp) === 'del' ? 'entry' : 'breakpoint';
    else if (reason === 'end-stepping-range') kind = 'step';
    else if (reason === 'function-finished') kind = 'function-finished';
    else if (reason === 'signal-received') kind = 'signal';
    if (interrupted) this.pauseRequested = this.runLimitHit = false;

    const stop: StopInfo = {
      n: ++this.stops,
      run: this.run,
      reason: kind,
      thread: num(r['thread-id']) ?? 1,
      location: this.location(frame),
      ...(kind === 'signal' ? { signal: { name: signal ?? '?', meaning: str(r['signal-meaning']) ?? '' } } : {}),
      ...(str(r['return-value']) !== undefined ? { returnValue: str(r['return-value']) } : {}),
    };
    this.stop = stop;
    this.setState('paused', STOP_MESSAGE[kind]?.(stop));
    this.emit({ type: 'stopped', stop });
    void this.enqueue(async () => {
      if (!this.programAlive || this.stop?.n !== stop.n) return;
      // Uma parada nova é a hora de aplicar o que mudou enquanto o programa corria.
      if (!sameBreakpoints(this.wanted, this.placed)) await this.place();
      const snapshot = await this.observe(stop, at);
      this.snapshot = snapshot;
      this.emit({ type: 'snapshot', snapshot });
    }).catch((err: unknown) => {
      if (this.closing || this.stop?.n !== stop.n) return;
      const text = `Não foi possível ler o estado desta parada: ${explain(err)}`;
      this.print({ stream: 'system', text: `${text}\n` });
      if (this.state === 'paused') this.setState('paused', text);
    });
  }

  /* ---------------------------------------------------------------- */
  /* Leitura do estado                                                 */
  /* ---------------------------------------------------------------- */

  private location(frame: MiTuple): Location {
    const fullname = str(frame.fullname);
    const own = fullname?.startsWith(SRC) ? fullname.slice(SRC.length) : null;
    const file = own !== null && this.launch.files.some((f) => f.path === own) ? own : null;
    const module = str(frame.from) ?? (file === null ? fullname : undefined);
    return { func: str(frame.func) ?? '??', file, line: num(frame.line) ?? null, address: normalizeAddress(str(frame.addr)), ...(module ? { module } : {}) };
  }

  private async observe(stop: StopInfo, at: number): Promise<Snapshot> {
    const gdb = this.gdb!;
    const last = DEBUG_LIMITS.frames - 1;
    const [depth, frames, args, registers, view, memory] = await Promise.all([
      gdb.send('-stack-info-depth 2000'),
      gdb.send(`-stack-list-frames 0 ${last}`),
      gdb.send(`-stack-list-arguments --simple-values 0 ${last}`),
      this.readRegisters(),
      this.readView(0, stop.location.address),
      this.watch ? this.readMemory(this.watch) : null,
    ]);
    const argsOf = new Map(tuples(args['stack-args']).map((f) => [num(f.level), tuples(f.args).map((a) => ({ name: str(a.name) ?? '?', value: str(a.value) ?? null }))]));
    const stack: Frame[] = tuples(frames.stack).map((f) => {
      const level = num(f.level) ?? 0;
      return { ...this.location(f), level, args: argsOf.get(level) ?? [] };
    });
    return { stop, depth: num(depth.depth) ?? stack.length, frames: stack, view, registers, memory, tookMs: Math.round((performance.now() - at) * 10) / 10 };
  }

  private async readView(level: number, address: string): Promise<FrameView> {
    const [variables, disassembly] = await Promise.all([this.readVariables(level), this.disassemble(address)]);
    return { level, variables, disassembly };
  }

  private readVariables(level: number): Promise<VariableSet> {
    return this.gdb!.inspect<VariableSet>('-cerne-variables', { level, expanded: this.expanded, exact: this.launch.optimization === 'O0' });
  }

  private async readRegisters(): Promise<Register[]> {
    const gdb = this.gdb!;
    const known = REGISTERS[this.target!.machine];
    if (!known) return [];
    if (!this.registerNames) {
      const names = list((await gdb.send('-data-list-register-names'))['register-names']).map((n) => str(n) ?? '');
      this.registerNames = names.flatMap((name, number) => {
        const group = known.general.test(name) ? 'general' : known.pointer.includes(name) ? 'pointer' : known.status.includes(name) ? 'status' : null;
        return group ? [{ name, number, group } as const] : [];
      });
    }
    const numbers = this.registerNames.map((r) => r.number).join(' ');
    const status = this.registerNames.filter((r) => r.group === 'status').map((r) => r.number).join(' ');
    const [hex, natural] = await Promise.all([gdb.send(`-data-list-register-values --skip-unavailable x ${numbers}`), gdb.send(`-data-list-register-values --skip-unavailable N ${status}`)]);
    const read = (r: MiTuple) => new Map(tuples(r['register-values']).map((v) => [num(v.number), str(v.value)]));
    const values = read(hex);
    const described = read(natural);
    return this.registerNames.map(({ name, number, group }) => {
      const value = values.get(number);
      const description = described.get(number);
      return { name, group, value: value && /^0x[0-9a-f]+$/.test(value) ? value : null, ...(description?.startsWith('[') ? { description } : {}) };
    });
  }

  private async disassemble(address: string): Promise<Disassembly | null> {
    const pc = BigInt(address);
    // O código de máquina não muda durante um início do programa: cada função é desmontada uma vez.
    let found = this.functions.find((f) => pc >= f.start && pc < f.end);
    if (!found) {
      let items: MiTuple[];
      try {
        items = tuples((await this.gdb!.send(`-data-disassemble -a ${address} -- 5`)).asm_insns);
      } catch (err) {
        if (!(err instanceof GdbError)) throw err;
        try {
          // Sem limites de função conhecidos (código sem símbolos): só o que vem a seguir.
          items = tuples((await this.gdb!.send(`-data-disassemble -s ${address} -e ${address}+64 -- 2`)).asm_insns);
        } catch (inner) {
          if (inner instanceof GdbError) return null;
          throw inner;
        }
      }
      const instructions = items.flatMap((item) => {
        const nested = item.line_asm_insn;
        const fullname = str(item.fullname);
        const file = fullname?.startsWith(SRC) ? fullname.slice(SRC.length) : null;
        return (nested !== undefined ? tuples(nested) : [item]).map((i) => this.instruction(i, file, nested !== undefined ? (num(item.line) ?? null) : null));
      });
      if (!instructions.length) return null;
      const end = instructions.at(-1)!;
      const index = instructions.findIndex((i) => i.address === normalizeAddress(address));
      const truncated = instructions.length > DEBUG_LIMITS.instructions;
      const from = truncated ? Math.max(0, Math.min(index - Math.floor(DEBUG_LIMITS.instructions / 2), instructions.length - DEBUG_LIMITS.instructions)) : 0;
      found = { start: BigInt(instructions[0].address), end: BigInt(end.address) + BigInt(Math.max(1, end.bytes.length / 2)), instructions: truncated ? instructions.slice(from, from + DEBUG_LIMITS.instructions) : instructions, truncated };
      // Uma função cortada depende de onde se está: não é reaproveitada.
      if (!truncated) this.functions.push(found);
      if (this.functions.length > 40) this.functions.shift();
    }
    return { instructions: found.instructions, current: normalizeAddress(address), truncated: found.truncated };
  }

  private instruction(i: MiTuple, file: string | null, line: number | null): Disassembly['instructions'][number] {
    const [mnemonic, ...rest] = (str(i.inst) ?? '').split(/\s+/);
    return { address: normalizeAddress(str(i.address)), bytes: (str(i.opcodes) ?? '').replace(/\s+/g, ''), mnemonic, operands: rest.join(' '), func: str(i['func-name']) ?? null, offset: num(i.offset) ?? null, file, line };
  }

  private async readMemory({ address, count }: { address: string; count: number }): Promise<MemoryRead> {
    const bytes: (number | null)[] = new Array<number | null>(count).fill(null);
    let message: string | undefined;
    try {
      const r = await this.gdb!.send(`-data-read-memory-bytes ${address} ${count}`);
      for (const block of tuples(r.memory)) {
        const offset = Number(BigInt(str(block.begin) ?? address) - BigInt(address));
        const data = Buffer.from(str(block.contents) ?? '', 'hex');
        data.forEach((b, i) => {
          if (offset + i >= 0 && offset + i < count) bytes[offset + i] = b;
        });
      }
    } catch (err) {
      if (!(err instanceof GdbError)) throw err;
      message = err.message;
    }
    const { regions } = await this.gdb!.inspect<{ regions: (MemoryRegion | null)[] }>('-cerne-regions', { addresses: [address] });
    return { address, count, bytes, region: regions[0], ...(message ? { message } : {}) };
  }

  /* ---------------------------------------------------------------- */
  /* Console, prazos e encerramento                                    */
  /* ---------------------------------------------------------------- */

  private print(chunk: ConsoleChunk): void {
    const last = this.console.at(-1);
    // Um trecho por fluxo, para uma reconexão não receber milhares de pedaços.
    if (last && last.stream === chunk.stream && last.text.length < 4096) last.text += chunk.text;
    else this.console.push({ ...chunk });
    this.consoleBytes += chunk.text.length;
    if (this.consoleBytes > DEBUG_LIMITS.outputBytes * 2) this.console = this.console.slice(-200);
    this.emit({ type: 'console', chunk });
  }

  private touch(): void {
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => void this.close('cancelled', 'A sessão ficou inativa por tempo demais e foi encerrada.'), this.limits.idleMs);
  }

  /** Encerra programa, GDB e container. Idempotente: todos esperam o mesmo encerramento. */
  close(state: Extract<SessionState, 'finished' | 'cancelled' | 'error'>, message?: string): Promise<void> {
    this.ended ??= this.shutdown(state, message);
    return this.ended;
  }

  private async shutdown(state: SessionState, message?: string): Promise<void> {
    this.closing = true;
    this.setState(state, message);
    clearTimeout(this.runTimer);
    clearTimeout(this.idleTimer);
    clearTimeout(this.lifeTimer);
    this.abort.abort();
    this.gdb?.close();
    this.relay?.kill('SIGKILL');
    // O encerramento pode chegar com o container ainda sendo criado.
    const container = this.container ?? (await this.creating?.catch(() => null)) ?? null;
    await container?.remove();
    this.processes = { debugger: null, program: null };
    this.closing = false;
    this.dead = true;
    this.emit({ type: 'status', status: this.status });
  }
}

const BUILD_PROBLEM: Record<Exclude<BuildInfo['status'], 'ok'>, string> = {
  'compile-error': 'O programa não compilou. Corrija os erros e inicie de novo.',
  'link-error': 'As unidades compilaram, mas o linker não conseguiu montar o programa.',
  timeout: 'A compilação passou do tempo limite.',
};

const STOP_MESSAGE: Partial<Record<StopReason, (stop: StopInfo) => string>> = {
  'run-limit': () => 'O programa executou sem parar por tempo demais e foi pausado. Ele não foi encerrado: continue, ou investigue onde está.',
  signal: (s) => `O programa recebeu ${s.signal!.name}${s.signal!.meaning ? ` (${s.signal!.meaning})` : ''} e está parado no ponto do erro.`,
};

function explain(err: unknown): string {
  if (err instanceof UnsupportedError || err instanceof IsolationError || err instanceof InfrastructureError || err instanceof GdbError || err instanceof GdbGone) return err.message;
  return err instanceof Error ? `Falha inesperada do serviço: ${err.message}` : String(err);
}

/** O GDB escreve endereços com zeros à esquerda; o contrato usa a forma curta. */
export function normalizeAddress(address: string | undefined): string {
  return address && /^0x[0-9a-fA-F]+$/.test(address) ? `0x${BigInt(address).toString(16)}` : '0x0';
}

const sameBreakpoints = (a: BreakpointRequest[], b: BreakpointRequest[]): boolean => a.length === b.length && a.every((x) => b.some((y) => y.file === x.file && y.line === x.line));

function describeBreakpoint(asked: BreakpointRequest, raw: MiTuple): Placed {
  const locations = tuples(raw.locations);
  const addr = str(raw.addr) ?? '';
  const resolved = /^0x/.test(addr) || locations.length > 0;
  return {
    file: asked.file,
    line: asked.line,
    number: str(raw.number) ?? '',
    actualLine: num(raw.line) ?? num(locations[0]?.line) ?? null,
    locations: locations.length || (resolved ? 1 : 0),
    resolved,
    hits: num(raw.times) ?? 0,
    ...(resolved ? {} : { message: 'Nenhuma instrução foi gerada para esta linha.' }),
  };
}
