import { spawn, spawnSync } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { join } from 'node:path';

/**
 * Execução das ferramentas da engine (UnrealBuildTool, UnrealEditor-Cmd, UnrealInsights). Sem shell. A engine lê a
 * linha de comando crua (`-Opcao="valor"`), então a linha é montada aqui com `windowsVerbatimArguments` a partir de
 * argumentos já citados por `quoteArg`/`option`, e o executável vai entre aspas em `argv0`. Toda a saída vai para um
 * log em disco; só o fim fica em memória.
 */

export interface ToolRequest {
  command: string;
  /** Já citados (`quoteArg`/`option`): nenhuma aspa vem de fora. */
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  logFile: string;
  timeoutMs: number;
  signal?: AbortSignal;
  onLine?: (line: string) => void;
}

export interface ToolResult {
  exitCode: number | null;
  timedOut: boolean;
  cancelled: boolean;
  durationMs: number;
  /** Saída completa até 16 MiB (o log em disco tem tudo). */
  output: string;
}

const KEEP = 16 * 1024 * 1024;

export function runTool(request: ToolRequest): Promise<ToolResult> {
  const started = performance.now();
  return new Promise((resolvePromise, reject) => {
    if (request.signal?.aborted) return resolvePromise({ exitCode: null, timedOut: false, cancelled: true, durationMs: 0, output: '' });
    const log = createWriteStream(request.logFile);
    const child = spawn(request.command, request.args, {
      cwd: request.cwd,
      env: request.env,
      shell: false,
      windowsHide: true,
      windowsVerbatimArguments: true,
      argv0: `"${request.command}"`,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    let pending = '';
    let timedOut = false;
    let cancelled = false;
    const take = (chunk: Buffer) => {
      log.write(chunk);
      const text = chunk.toString('utf8');
      if (output.length < KEEP) output += text;
      pending += text;
      const lines = pending.split(/\r?\n/);
      pending = lines.pop() ?? '';
      for (const line of lines) request.onLine?.(line);
    };
    child.stdout.on('data', take);
    child.stderr.on('data', take);
    const kill = () => {
      if (child.pid === undefined || child.exitCode !== null) return;
      if (process.platform === 'win32') spawnSync(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe'), ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 10_000 });
      else child.kill('SIGKILL');
    };
    const timer = setTimeout(() => {
      timedOut = true;
      kill();
    }, request.timeoutMs);
    const onAbort = () => {
      cancelled = true;
      kill();
    };
    request.signal?.addEventListener('abort', onAbort, { once: true });
    child.on('error', (err) => {
      clearTimeout(timer);
      request.signal?.removeEventListener('abort', onAbort);
      log.end();
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      request.signal?.removeEventListener('abort', onAbort);
      if (pending) request.onLine?.(pending);
      log.end(() => resolvePromise({ exitCode: code, timedOut, cancelled, durationMs: Math.round(performance.now() - started), output }));
    });
  });
}
