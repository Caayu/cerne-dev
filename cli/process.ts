import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { join } from 'node:path';
import type { ProcessSpan } from './descendants.ts';

export interface ProcessRequest {
  /** Caminho absoluto do executável. Nunca passa por shell. */
  command: string;
  args: string[];
  cwd: string;
  /** Ambiente completo do processo: nada do ambiente do usuário é herdado. */
  env: Record<string, string>;
  stdin?: string;
  timeoutMs: number;
  /** Por stream. Ao passar do limite, o processo é encerrado. */
  maxOutputBytes: number;
  signal?: AbortSignal;
  /**
   * Programa do exercício: o que ele deixar rodando deve ser encerrado. Não vale
   * para compiladores, que podem compartilhar um serviço com outras ferramentas.
   */
  ownsDescendants?: boolean;
}

export interface ProcessResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  signal: string | null;
  timedOut: boolean;
  outputLimited: boolean;
  cancelled: boolean;
  durationMs: number;
  /** Ausente se nenhum processo chegou a existir. */
  span?: ProcessSpan;
  /** `pipes`: o processo terminou, mas outro ainda segurava a saída dele. `process`: ele não terminou quando encerrado. */
  leftover?: 'pipes' | 'process';
}

/** Espera pelos pipes depois que o processo termina: um neto pode tê-los herdado. */
const PIPE_GRACE_MS = 1_000;
/** Depois de mandar encerrar, o resultado sai neste prazo mesmo que o processo resista. */
const KILL_DEADLINE_MS = 5_000;

const WINDOWS = process.platform === 'win32';
const taskkill = () => join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe');

/** Encerra o grupo de processos (POSIX). Um processo que chamou `setsid` já saiu do grupo. */
function killGroup(pid: number): boolean {
  try {
    process.kill(-pid, 'SIGKILL');
    return true;
  } catch {
    return false;
  }
}

/** Encerra o processo e os descendentes que ainda se ligam a ele; resolve quando o pedido foi concluído. */
function killTree(child: ChildProcess): Promise<void> {
  const { pid } = child;
  if (pid === undefined) return Promise.resolve();
  if (!WINDOWS) {
    if (!killGroup(pid)) child.kill('SIGKILL');
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const direct = () => {
      child.kill('SIGKILL');
      resolve();
    };
    spawn(taskkill(), ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, shell: false, timeout: KILL_DEADLINE_MS })
      .on('error', direct)
      .on('close', (code) => (code === 0 ? resolve() : direct()));
  });
}

/** Se o próprio CLI terminar antes, o que estiver rodando vai junto. Não cobre o CLI ser morto à força. */
const active = new Set<ChildProcess>();
process.on('exit', () => {
  for (const child of active) {
    if (child.pid === undefined || child.exitCode !== null || child.signalCode !== null) continue;
    if (WINDOWS) spawnSync(taskkill(), ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: KILL_DEADLINE_MS });
    else killGroup(child.pid);
  }
});

export function runProcess(request: ProcessRequest): Promise<ProcessResult> {
  const { signal, maxOutputBytes } = request;
  const started = performance.now();
  const startedAt = Date.now();
  const outcome = { timedOut: false, outputLimited: false, cancelled: false };
  const empty = { stdout: '', stderr: '', exitCode: null, signal: null, durationMs: 0 };
  if (signal?.aborted) return Promise.resolve({ ...empty, ...outcome, cancelled: true });
  // Orçamento esgotado: não vale a pena nem iniciar.
  if (request.timeoutMs <= 0) return Promise.resolve({ ...empty, ...outcome, timedOut: true });

  return new Promise((resolve, reject) => {
    const child = spawn(request.command, request.args, {
      cwd: request.cwd,
      env: request.env,
      shell: false,
      windowsHide: true,
      // Em POSIX, um grupo próprio permite encerrar a árvore inteira.
      detached: !WINDOWS,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    active.add(child);

    let finished = false;
    let endedAt: number | undefined;
    let leftover: ProcessResult['leftover'];
    let killing: Promise<void> = Promise.resolve();
    let grace: NodeJS.Timeout | undefined;
    let deadline: NodeJS.Timeout | undefined;
    const stop = (reason: keyof typeof outcome) => {
      if (finished || outcome.timedOut || outcome.outputLimited || outcome.cancelled) return;
      const exited = child.exitCode !== null || child.signalCode !== null;
      // Depois do fim só resta drenar os pipes: não há o que encerrar, e o PID pode já ser de outro processo.
      if (exited && reason !== 'outputLimited') return;
      outcome[reason] = true;
      if (exited) return;
      killing = killTree(child);
      deadline = setTimeout(() => {
        child.kill('SIGKILL');
        // Só é um processo que resistiu se ele não terminou; os pipes têm o próprio prazo.
        if (endedAt === undefined) leftover = 'process';
        child.unref();
        finish();
      }, KILL_DEADLINE_MS);
    };

    const collect = (stream: NodeJS.ReadableStream) => {
      const chunks: Buffer[] = [];
      let size = 0;
      stream.on('data', (chunk: Buffer) => {
        const room = maxOutputBytes - size;
        if (room > 0) chunks.push(chunk.subarray(0, room));
        size += chunk.length;
        if (size > maxOutputBytes) stop('outputLimited');
      });
      return () => Buffer.concat(chunks).toString('utf8');
    };
    const stdout = collect(child.stdout);
    const stderr = collect(child.stderr);

    const timer = setTimeout(() => stop('timedOut'), request.timeoutMs);
    const onAbort = () => stop('cancelled');
    signal?.addEventListener('abort', onAbort, { once: true });

    const cleanup = () => {
      finished = true;
      active.delete(child);
      clearTimeout(timer);
      clearTimeout(grace);
      clearTimeout(deadline);
      signal?.removeEventListener('abort', onAbort);
      child.stdout.destroy();
      child.stderr.destroy();
    };
    const finish = () => {
      if (finished) return;
      cleanup();
      const span = child.pid === undefined ? undefined : { pid: child.pid, startedAt, endedAt: endedAt ?? Date.now() };
      resolve({
        stdout: stdout(),
        stderr: stderr(),
        exitCode: child.exitCode,
        signal: child.signalCode,
        ...outcome,
        durationMs: Math.round(performance.now() - started),
        ...(span ? { span } : {}),
        ...(leftover ? { leftover } : {}),
      });
    };
    /** O resultado só sai depois que o pedido de encerramento terminou (ou do prazo acima). */
    const settle = () => void killing.then(finish);

    child.on('error', (err) => {
      // Com PID, o erro é de um pedido de encerramento recusado: o prazo acima resolve.
      if (finished || child.pid !== undefined) return;
      cleanup();
      reject(err);
    });
    child.on('exit', () => {
      endedAt = Date.now();
      // O grupo continua existindo enquanto algum membro estiver vivo.
      if (!WINDOWS && request.ownsDescendants && child.pid !== undefined) killGroup(child.pid);
      grace = setTimeout(() => {
        leftover = 'pipes';
        settle();
      }, PIPE_GRACE_MS);
    });
    child.on('close', settle);
    // O programa pode terminar sem ler a entrada.
    child.stdin.on('error', () => {});
    child.stdin.end(request.stdin ?? '');
  });
}
