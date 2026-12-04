/** Onde um benchmark compila e executa: a própria máquina ou um container do Sandbox. O motor não sabe qual dos dois. */
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { availableParallelism, homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { InfrastructureError, type SourceFile } from '../../src/runtime/contract.ts';
import { windowsTermination } from '../../src/runtime/diagnostics.ts';
import type { BenchModality, Environment } from '../../src/performance/contract.ts';
import { BENCH_LIMITS } from '../../src/performance/contract.ts';
import { sweepDescendants, type ProcessSpan } from '../descendants.ts';
import { runProcess } from '../process.ts';
import { Container, type SandboxEnv } from '../sandbox/container.ts';
import { describeEngine, dockerMessage } from '../sandbox/docker.ts';
import { ioBytes, LAUNCHER, LIMITS } from '../sandbox/profile.ts';
import { parseStatus, signalName } from '../sandbox/sandboxExecutor.ts';
import { baseEnv, type LocalToolchain } from '../toolchains.ts';
import type { Compiler } from './flags.ts';

export interface ToolRun {
  exitCode: number | null;
  text: string;
  timedOut: boolean;
  cancelled: boolean;
  overflow: boolean;
}
export interface ProgramRun {
  exitCode: number | null;
  /** Nome do sinal ou da exceção que encerrou o programa. */
  signal: string | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  outputLimited: boolean;
  cancelled: boolean;
  memoryLimited: boolean;
  wallMs: number;
}

export interface BenchHost {
  modality: BenchModality;
  compiler: Compiler;
  windows: boolean;
  /** Threads que cabem sem dividir processador: acima disto, o pedido é recusado. */
  maxThreads: number;
  container?: Environment['container'];
  /** Nome do executável dentro de uma pasta. */
  exe: string;
  /** Grava fontes em uma pasta nova do workspace. */
  write: (dir: string, files: SourceFile[]) => Promise<void>;
  tool: (which: 'compiler' | 'linker', args: string[], dir: string, timeoutMs: number) => Promise<ToolRun>;
  run: (program: string, stdin: string, timeoutMs: number, onSpawn?: (pid: number) => void) => Promise<ProgramRun>;
  read: (path: string, maxBytes: number) => Promise<Buffer | null>;
  /** Processos que não puderam ser encerrados ou confirmados. */
  problems: string[];
  dispose: () => Promise<void>;
}

const TOOL_OUTPUT = 512 * 1024;
const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* ------------------------------------------------------------------ */

/** Executa NA MÁQUINA, com as permissões do usuário. Quem chama já conferiu a autorização. */
export async function createNativeHost(toolchain: LocalToolchain, signal: AbortSignal): Promise<BenchHost> {
  const windows = process.platform === 'win32';
  const root = await realpath(await mkdtemp(join(tmpdir(), 'cerne-bench-')));
  const spans: ProcessSpan[] = [];
  const problems: string[] = [];
  const variants = (path: string) => [path, path.replace(/\\/g, '/')].map(escapeRegExp).join('|');
  const own = new RegExp(`(?:${variants(root)})[\\\\/]?`, 'gi');
  const home = new RegExp(variants(homedir()), 'gi');
  // O que sai daqui vai para um resultado transferível: sem caminhos da máquina.
  const redact = (text: string) => text.replace(own, '').replace(home, '<home>');
  const at = (path: string) => join(root, ...path.split('/'));
  await mkdir(at('run'));

  const sweep = async () => {
    const { killed, unconfirmed, incomplete } = await sweepDescendants(spans.splice(0), root);
    if (killed.length) problems.push(`O programa deixou ${killed.length} processo(s) em execução, encerrado(s): ${killed.map((p) => p.name).join(', ')}.`);
    if (unconfirmed.length) problems.push(`Pode ter restado em execução: ${unconfirmed.map((p) => `${p.name} (PID ${p.pid})`).join(', ')}.`);
    if (incomplete) problems.push('Não foi possível confirmar que nenhum processo do programa continua em execução.');
  };

  return {
    modality: 'native',
    compiler: { family: toolchain.family, name: toolchain.name, target: toolchain.target ?? null },
    windows,
    maxThreads: Math.min(availableParallelism(), BENCH_LIMITS.threads),
    exe: windows ? 'program.exe' : 'program',
    problems,
    async write(dir, files) {
      for (const f of files) {
        const target = at(`${dir}/${f.path}`);
        await mkdir(dirname(target), { recursive: true });
        await writeFile(target, f.content, { flag: 'wx' });
      }
    },
    async tool(which, args, dir, timeoutMs) {
      const cwd = at(dir);
      const env = { ...toolchain.env, TMP: cwd, TEMP: cwd, TMPDIR: cwd };
      const r = await runProcess({ command: which === 'compiler' ? toolchain.compiler : toolchain.linker, args, cwd, env, timeoutMs, maxOutputBytes: TOOL_OUTPUT, signal });
      return { exitCode: r.exitCode, text: redact(`${r.stdout}\n${r.stderr}`), timedOut: r.timedOut, cancelled: r.cancelled, overflow: r.outputLimited };
    },
    async run(program, stdin, timeoutMs, onSpawn) {
      const cwd = at('run');
      const begun = performance.now();
      const r = await runProcess({ command: at(program), args: [], cwd, env: { ...baseEnv(), TMP: cwd, TEMP: cwd, TMPDIR: cwd }, stdin, timeoutMs, maxOutputBytes: BENCH_LIMITS.outputBytes, signal, ownsDescendants: true, onSpawn });
      const wallMs = performance.now() - begun;
      if (r.span) spans.push(r.span);
      if (r.leftover === 'process') problems.push('Um programa não terminou depois de encerrado e pode continuar em execução.');
      if (r.leftover === 'pipes') await sweep();
      return {
        exitCode: r.exitCode,
        signal: r.signal ?? (windows ? (windowsTermination(r.exitCode) ?? null) : null),
        stdout: r.stdout,
        stderr: redact(r.stderr),
        timedOut: r.timedOut,
        outputLimited: r.outputLimited,
        cancelled: r.cancelled,
        memoryLimited: false,
        wallMs,
      };
    },
    async read(path, maxBytes) {
      const size = await stat(at(path)).then((s) => s.size, () => null);
      return size === null || size > maxBytes ? null : readFile(at(path));
    },
    async dispose() {
      await sweep();
      // Falhar ao apagar não invalida a medição, mas não pode passar calado: vira aviso no resultado.
      await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch((err: NodeJS.ErrnoException) =>
        problems.push(`A pasta temporária da medição (cerne-bench-…, na pasta temporária do sistema) não pôde ser apagada (${err.code ?? 'erro'}); apague-a quando nenhum programa a estiver usando.`),
      );
    },
  };
}

/* ------------------------------------------------------------------ */

const SUPERVISOR_GRACE_MS = 20_000;

/** Compila e executa em um container com o perfil do Sandbox. Nada do host é montado e o programa não vê a rede. */
export async function createSandboxHost(env: SandboxEnv, family: 'gcc' | 'clang', lifetimeMs: number, signal: AbortSignal): Promise<BenchHost> {
  const command = family === 'gcc' ? 'g++' : 'clang++';
  const container = await Container.create(env, { runId: randomUUID(), role: 'bench', maxOutputBytes: BENCH_LIMITS.outputBytes, lifetimeMs, signal });
  try {
    await container.start();
    await container.probe();
    const ask = async (args: string[]) => {
      const r = await container.exec([command, ...args], { cwd: '/work', timeoutMs: 20_000, maxStdoutBytes: 8192 });
      if (r.failure || r.exitCode !== 0) throw new InfrastructureError(`O compilador ${command} não respondeu no container: ${r.failure ?? dockerMessage(r)}`);
      return r.stdout.toString('utf8').split('\n')[0].trim();
    };
    const name = await ask(['--version']);
    const target = await ask(['-dumpmachine']);
    const cpus = await container.exec(['nproc'], { cwd: '/work', timeoutMs: 20_000, maxStdoutBytes: 64 });
    const visible = Number(cpus.stdout.toString('utf8').trim()) || 1;
    const redact = (text: string) => text.replaceAll('/work/', '');
    let runs = 0;

    return {
      modality: 'sandbox',
      compiler: { family, name: `${name} (${target})`, target },
      windows: false,
      maxThreads: Math.min(LIMITS.bench.cpus, visible),
      container: { image: env.image.reference, imageId: env.image.id, engine: describeEngine(env.engine), cpus: LIMITS.bench.cpus, memoryBytes: LIMITS.bench.memoryBytes },
      exe: 'program',
      problems: [],
      async write(dir, files) {
        const dirs = new Set<string>();
        for (const f of [dir, ...files.map((x) => `${dir}/${dirname(x.path) === '.' ? '' : dirname(x.path)}`)]) {
          const parts = f.split('/').filter(Boolean);
          parts.forEach((_, i) => dirs.add(parts.slice(0, i + 1).join('/')));
        }
        await container.put([...[...dirs].map((path) => ({ path, mode: 0o755 })), ...files.map((f) => ({ path: `${dir}/${f.path}`, mode: 0o644, content: Buffer.from(f.content) }))]);
      },
      async tool(_which, args, dir, timeoutMs) {
        const r = await container.exec([command, ...args], { cwd: `/work/${dir}`, timeoutMs, maxStdoutBytes: TOOL_OUTPUT, maxStderrBytes: TOOL_OUTPUT });
        if (r.failure) throw new InfrastructureError(`Ferramenta no container: ${r.failure}`);
        return { exitCode: r.exitCode, text: redact(`${r.stdout.toString('utf8')}\n${r.stderr.toString('utf8')}`), timedOut: r.timedOut, cancelled: r.cancelled, overflow: r.overflow };
      },
      async run(program, stdin, timeoutMs) {
        const id = `r${runs++}`;
        const io = `/work/io/${id}`;
        // Os arquivos de saída ficam em um tmpfs pequeno: os antigos saem antes que ele encha.
        if (runs % 200 === 0) await container.exec(['find', '/work/io', '-mindepth', '1', '-delete'], { cwd: '/work', timeoutMs: 20_000 });
        await container.put([
          { path: `io/${id}`, mode: 0o700 },
          { path: `io/${id}/stdin`, mode: 0o600, content: Buffer.from(stdin) },
        ]);
        const r = await container.exec([LAUNCHER, 'run', String(timeoutMs), String(BENCH_LIMITS.outputBytes), io, '/work', `/work/${program}`], { cwd: '/work', timeoutMs: timeoutMs + SUPERVISOR_GRACE_MS, maxStdoutBytes: 8192, maxStderrBytes: 8192 });
        if (r.cancelled) return { exitCode: null, signal: null, stdout: '', stderr: '', timedOut: false, outputLimited: false, cancelled: true, memoryLimited: false, wallMs: 0 };
        if (r.failure || r.timedOut) throw new InfrastructureError(`Execução no container: ${r.failure ?? 'o supervisor não respondeu dentro do prazo'}`);
        const status = r.exitCode === 0 ? parseStatus(r.stdout.toString('utf8')) : null;
        if (!status?.complete) {
          if (!(await container.isRunning())) throw new InfrastructureError('O container terminou durante a execução.');
          return { exitCode: null, signal: 'supervisor encerrado pelo programa', stdout: '', stderr: '', timedOut: false, outputLimited: false, cancelled: false, memoryLimited: false, wallMs: 0 };
        }
        if (status.error) throw new InfrastructureError(`O supervisor não conseguiu iniciar o programa: ${status.error}`);
        const files = await container.fetch(io, ['stdout', 'stderr'], ioBytes(BENCH_LIMITS.outputBytes));
        const text = (n: string) => (files.get(n) ?? Buffer.alloc(0)).toString('utf8');
        return {
          exitCode: status.exit ?? null,
          signal: status.signal === undefined ? null : signalName(status.signal),
          stdout: text('stdout'),
          stderr: redact(text('stderr')),
          timedOut: status.timeout,
          outputLimited: status.outputLimit,
          cancelled: false,
          memoryLimited: status.oomKills > 0,
          wallMs: status.elapsedMs,
        };
      },
      async read(path, maxBytes) {
        const i = path.lastIndexOf('/');
        return (await container.fetch(`/work/${path.slice(0, i)}`, [path.slice(i + 1)], maxBytes)).get(path.slice(i + 1)) ?? null;
      },
      dispose: () => container.remove(),
    };
  } catch (err) {
    await container.remove();
    throw err;
  }
}
