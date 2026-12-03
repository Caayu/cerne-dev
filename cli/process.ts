import { spawn, type ChildProcess } from 'node:child_process';
import { join } from 'node:path';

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
}

/** Espera pelos pipes depois que o processo termina: um neto pode tê-los herdado. */
const PIPE_GRACE_MS = 1_000;

/** Encerra o processo e seus descendentes. Um neto cujo pai já morreu pode escapar no Windows. */
function killTree(child: ChildProcess): void {
  if (child.pid === undefined) return;
  if (process.platform === 'win32') {
    const taskkill = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe');
    spawn(taskkill, ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, shell: false })
      .on('error', () => child.kill('SIGKILL'))
      .on('close', (code) => code !== 0 && child.kill('SIGKILL'));
    return;
  }
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    child.kill('SIGKILL');
  }
}

export function runProcess(request: ProcessRequest): Promise<ProcessResult> {
  const { signal, maxOutputBytes } = request;
  const started = performance.now();
  const outcome = { timedOut: false, outputLimited: false, cancelled: false };
  if (signal?.aborted) {
    return Promise.resolve({ stdout: '', stderr: '', exitCode: null, signal: null, ...outcome, cancelled: true, durationMs: 0 });
  }

  return new Promise((resolve, reject) => {
    const child = spawn(request.command, request.args, {
      cwd: request.cwd,
      env: request.env,
      shell: false,
      windowsHide: true,
      // Em POSIX, um grupo próprio permite encerrar a árvore inteira.
      detached: process.platform !== 'win32',
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let finished = false;
    let grace: NodeJS.Timeout | undefined;
    const stop = (reason: keyof typeof outcome) => {
      if (finished || outcome.timedOut || outcome.outputLimited || outcome.cancelled) return;
      const exited = child.exitCode !== null || child.signalCode !== null;
      // Depois do fim só resta drenar os pipes: não há o que encerrar, e o PID pode já ser de outro processo.
      if (exited && reason !== 'outputLimited') return;
      outcome[reason] = true;
      if (!exited) killTree(child);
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
      clearTimeout(timer);
      clearTimeout(grace);
      signal?.removeEventListener('abort', onAbort);
      child.stdout.destroy();
      child.stderr.destroy();
    };
    const finish = () => {
      if (finished) return;
      cleanup();
      resolve({ stdout: stdout(), stderr: stderr(), exitCode: child.exitCode, signal: child.signalCode, ...outcome, durationMs: Math.round(performance.now() - started) });
    };

    child.on('error', (err) => {
      if (finished) return;
      cleanup();
      reject(err);
    });
    child.on('exit', () => {
      grace = setTimeout(finish, PIPE_GRACE_MS);
    });
    child.on('close', finish);
    // O programa pode terminar sem ler a entrada.
    child.stdin.on('error', () => {});
    child.stdin.end(request.stdin ?? '');
  });
}
