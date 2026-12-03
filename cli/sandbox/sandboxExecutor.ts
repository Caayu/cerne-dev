import { randomUUID } from 'node:crypto';
import {
  CancelledError,
  CEILING,
  InfrastructureError,
  UnsupportedError,
  type Artifact,
  type BuildConfig,
  type BuildResult,
  type BuildStatus,
  type CaseResult,
  type Diagnostic,
  type ExecutionCase,
  type Executor,
  type ObservedIsolation,
  type Sanitizer,
} from '../../src/runtime/contract.ts';
import { assembleReport } from '../../src/runtime/assemble.ts';
import { controlFailure, POSITIVE_CONTROL } from '../../src/runtime/controls.ts';
import { parseDiagnostics, sanitizerFinding } from '../../src/runtime/diagnostics.ts';
import { isTranslationUnit, pathProblem } from '../../src/runtime/manifest.ts';
import { caseResultFrom, notRunCase } from '../../src/runtime/verdict.ts';
import { assemblyArgs, assemblyName, compileArgs, flagsFor, linkArgs, objectName } from '../toolchains.ts';
import { BudgetError, Container, withContainer, type SandboxEnv } from './container.ts';
import { describeEngine, dockerMessage } from './docker.ts';
import { ioBytes, limitsFor, PROFILE_NAME, LAUNCHER } from './profile.ts';
import type { TarEntry } from './tar.ts';

const BUILD_OUTPUT_BYTES = 256 * 1024;
const REPORTED_OUTPUT_CHARS = 512 * 1024;
/** Margem do Runtime sobre o prazo do supervisor: a resposta do Docker não conta como tempo do programa. */
const SUPERVISOR_GRACE_MS = 20_000;

export type SandboxFamily = 'gcc' | 'clang';
const COMPILER: Record<SandboxFamily, string> = { gcc: 'g++', clang: 'clang++' };

export interface SandboxExecutorOptions {
  env: SandboxEnv;
  family: SandboxFamily;
  onArtifact?: (file: string, content: Buffer) => Promise<void>;
  onNotice?: (message: string) => void;
}

const SIGNALS: Record<number, string> = {
  1: 'SIGHUP', 2: 'SIGINT', 3: 'SIGQUIT', 4: 'SIGILL', 5: 'SIGTRAP', 6: 'SIGABRT', 7: 'SIGBUS', 8: 'SIGFPE', 9: 'SIGKILL', 10: 'SIGUSR1', 11: 'SIGSEGV', 12: 'SIGUSR2',
  13: 'SIGPIPE', 14: 'SIGALRM', 15: 'SIGTERM', 24: 'SIGXCPU', 25: 'SIGXFSZ', 31: 'SIGSYS',
};
export const signalName = (n: number): string => SIGNALS[n] ?? `SIG${n}`;

/** O que o supervisor (launch.c) relatou. */
export interface SupervisorStatus {
  exit?: number;
  signal?: number;
  timeout: boolean;
  outputLimit: boolean;
  error?: string;
  elapsedMs: number;
  leftover: number;
  oomKills: number;
  complete: boolean;
}

export function parseStatus(text: string): SupervisorStatus {
  const v = new Map<string, string>();
  for (const line of text.split('\n')) {
    const i = line.indexOf('=');
    if (i > 0) v.set(line.slice(0, i), line.slice(i + 1));
  }
  const num = (k: string): number | undefined => (v.has(k) && /^-?\d+$/.test(v.get(k)!) ? Number(v.get(k)) : undefined);
  return {
    exit: num('exit'),
    signal: num('signal'),
    timeout: v.get('timeout') === '1',
    outputLimit: v.get('output_limit') === '1',
    error: v.get('error'),
    elapsedMs: num('elapsed_ms') ?? 0,
    leftover: num('leftover') ?? 0,
    oomKills: num('oom_kills') ?? -1,
    complete: v.get('end') === '1' && v.get('version') === '1',
  };
}

interface Ran {
  status: SupervisorStatus | null;
  stdout: Buffer;
  stderr: Buffer;
  cancelled: boolean;
  /** Tempo medido no host, para quando o supervisor não pôde medir. */
  hostMs: number;
}

/**
 * Compila e executa em containers Docker restritos. Toda a compilação e toda a
 * execução acontecem dentro deles; o host só envia as fontes e o stdin de cada
 * caso, recebe de volta o binário, os artefatos e as saídas, e julga o resultado
 * por conta própria — a saída esperada nunca entra no container.
 */
export function createSandboxExecutor({ env, family, onArtifact, onNotice }: SandboxExecutorOptions): Executor {
  return {
    origin: 'cerne-runtime',
    async run(subject, request, signal) {
      for (const file of request.files) {
        const problem = pathProblem(file.path);
        if (problem) throw new UnsupportedError(`${file.path}: ${problem}`);
      }
      const runId = randomUUID();
      /** O alvo é perguntado ao compilador do container antes de qualquer compilação. */
      const toolchain: { family: SandboxFamily; target?: string } = { family };
      const flags = flagsFor(toolchain, request.build, false);
      // Um só prazo para container, controles de sanitizer, compilação, linking, Assembly e extração.
      const started = performance.now();
      const remaining = () => Math.floor(request.limits.buildTimeoutMs - (performance.now() - started));
      const cancelled = () => signal?.aborted === true;
      /** Antes de observar o isolamento e o alvo não há relatório possível: não é um erro do código do aluno. */
      const noEnvironment = () => new InfrastructureError(`O orçamento de build (${request.limits.buildTimeoutMs} ms) acabou antes de o container ficar pronto; nada foi compilado. O Docker está lento ou o limite é curto demais.`);
      // Só os prefixos que o próprio Runtime cria; um texto do aluno que mencione /work/ fica como está.
      const redact = (text: string) => text.replaceAll('/work/src/', '').replaceAll('/work/build/', '').replaceAll('/work/bin/', 'bin/');
      const compiler = COMPILER[family];
      const maxOut = request.limits.maxOutputBytes;

      /* ---------------- build ---------------- */
      let observed: ObservedIsolation | undefined;
      let toolchainName = compiler;
      let binary: Buffer | null = null;
      const artifacts: Artifact[] = [];

      const build = await (async (): Promise<BuildResult> => {
        let container: Container;
        try {
          container = await Container.create(env, { runId, role: 'build', maxOutputBytes: maxOut, lifetimeMs: request.limits.buildTimeoutMs, signal, deadline: started + request.limits.buildTimeoutMs });
        } catch (err) {
          if (cancelled()) throw new CancelledError('Cancelado antes de compilar: nada foi executado.');
          if (err instanceof BudgetError) throw noEnvironment();
          throw err;
        }
        try {
          await container.start();
          observed = await container.probe();
          const version = await container.exec([compiler, '--version'], { cwd: '/work', timeoutMs: 20_000, maxStdoutBytes: 8192 });
          if (version.timedOut && container.expired()) throw noEnvironment();
          if (version.failure || version.exitCode !== 0) throw new InfrastructureError(`O compilador ${compiler} não respondeu no container: ${version.failure ?? dockerMessage(version)}`);
          const machine = await container.exec([compiler, '-dumpmachine'], { cwd: '/work', timeoutMs: 20_000, maxStdoutBytes: 256 });
          const target = machine.stdout.toString('utf8').trim();
          if (machine.timedOut && container.expired()) throw noEnvironment();
          if (machine.failure || machine.exitCode !== 0 || !target) throw new InfrastructureError(`O compilador ${compiler} não informou o alvo no container: ${machine.failure ?? dockerMessage(machine)}`);
          toolchain.target = target;
          toolchainName = `${version.stdout.toString('utf8').split('\n')[0].trim()} (${target})`;
          return await buildIn(container);
        } catch (err) {
          if (cancelled()) {
            // Sem o isolamento observado e o alvo do compilador, nenhum relatório de container tem o que afirmar.
            if (!observed || !toolchain.target) throw new CancelledError('Cancelado antes de compilar: nada foi executado.');
            return { status: 'cancelled', warnings: 0, diagnostics: [], output: '', durationMs: Math.round(performance.now() - started) };
          }
          if (err instanceof BudgetError) {
            if (!observed || !toolchain.target) throw noEnvironment();
            return { status: 'timeout', warnings: 0, diagnostics: [], output: '', durationMs: Math.round(performance.now() - started) };
          }
          throw err;
        } finally {
          await container.remove();
        }
      })();

      /** Compila e linka dentro do container de build. */
      async function buildIn(c: Container): Promise<BuildResult> {
        const dirs: TarEntry[] = [{ path: 'src', mode: 0o755 }, { path: 'build', mode: 0o755 }];
        const sources: TarEntry[] = request.files.map((f) => ({ path: `src/${f.path}`, mode: 0o644, content: Buffer.from(f.content) }));
        await c.put([...dirs, ...sources]);

        let blocked: BuildStatus | null = null;
        for (const s of request.build.sanitizers) blocked ??= await confirmSanitizer(c, s);

        const diagnostics: Diagnostic[] = [];
        const output: string[] = [];
        const begun = performance.now();
        const result = (status: BuildStatus): BuildResult => ({
          status,
          warnings: diagnostics.filter((d) => d.severity === 'warning').length,
          diagnostics: diagnostics.slice(0, CEILING.diagnostics),
          output: output.join('\n').slice(0, REPORTED_OUTPUT_CHARS),
          durationMs: Math.round(performance.now() - begun),
        });
        // Sem a confirmação de um sanitizer, o código do exercício não é compilado nem executado.
        if (blocked) return { ...result(blocked), durationMs: Math.round(performance.now() - started) };

        const exec = await compile(c, '/work/src', '/work/build', request.files.map((f) => f.path), request.build, diagnostics, output);
        if (exec.status === 'ok') {
          const files = await c.fetch('/work/build', ['program'], CEILING.binaryBytes);
          binary = files.get('program') ?? null;
          if (!binary) throw new InfrastructureError('O container não devolveu o executável que acabou de linkar.');
          if (request.build.assembly) {
            // O binário já está fora do container: o prazo que acaba aqui custa só o Assembly.
            await collectAssembly(c, exec.objects).catch((err: unknown) => {
              if (!(err instanceof BudgetError)) throw err;
              onNotice?.('Assembly não gerado por completo: o tempo de build esgotou.');
            });
          }
        }
        return result(exec.status);
      }

      /** Compila cada unidade separadamente e só então linka: a etapa que falhou é um fato, não uma leitura do texto. */
      async function compile(c: Container, src: string, out: string, paths: string[], config: BuildConfig, diagnostics: Diagnostic[], output: string[]): Promise<{ status: BuildStatus; objects: string[] }> {
        const cflags = flagsFor(toolchain, config, false);
        const objects: string[] = [];
        const step = async (stage: Diagnostic['stage'], argv: string[]): Promise<BuildStatus> => {
          const ms = remaining();
          if (ms <= 0) return 'timeout';
          const r = await c.exec(argv, { cwd: src, timeoutMs: ms, maxStdoutBytes: BUILD_OUTPUT_BYTES, maxStderrBytes: BUILD_OUTPUT_BYTES });
          if (r.cancelled) return 'cancelled';
          if (r.failure) throw new InfrastructureError(`${stage === 'compile' ? 'Compilação' : 'Linking'} no container: ${r.failure}`);
          // A saída do compilador é texto do programa do aluno: o fim dela decide o estado só pelo código de saída.
          const text = redact(`${r.stdout.toString('utf8')}\n${r.stderr.toString('utf8')}`).split(/\r?\n/).filter((l) => l.trim()).join('\n');
          if (text) output.push(text);
          diagnostics.push(...parseDiagnostics(text).map((d) => ({ ...d, stage })));
          if (r.timedOut) return 'timeout';
          if (r.overflow) return 'build-error';
          // Um comando que falhou porque o container sumiu não diz nada sobre o código do aluno.
          if (r.exitCode !== 0 && !(await c.isRunning())) throw new InfrastructureError(`O container de build terminou durante ${stage === 'compile' ? 'a compilação' : 'o linking'} (código ${r.exitCode}).`);
          return r.exitCode === 0 ? 'ok' : stage === 'compile' ? 'compile-error' : 'link-error';
        };

        let status: BuildStatus = 'ok';
        for (const [i, path] of paths.filter(isTranslationUnit).entries()) {
          const object = `${out}/${objectName(toolchain, i)}`;
          const result = await step('compile', [compiler, ...compileArgs(toolchain, cflags.compile, path, object)]);
          objects.push(object);
          if (result !== 'ok' && status === 'ok') status = result;
          // Erros de compilação de outras unidades ainda interessam; cancelamento e tempo esgotado, não.
          if (result === 'cancelled' || result === 'timeout') {
            status = result;
            break;
          }
        }
        if (status === 'ok') status = await step('link', [compiler, ...linkArgs(toolchain, cflags.link, objects, `${out}/program`)]);
        return { status, objects };
      }

      async function collectAssembly(c: Container, objects: string[]): Promise<void> {
        const units = request.files.filter((f) => isTranslationUnit(f.path));
        for (const [i, file] of units.entries()) {
          const name = assemblyName(toolchain, i);
          const ms = remaining();
          if (ms <= 0 || cancelled()) break;
          const r = await c.exec([compiler, ...assemblyArgs(toolchain, flags.compile, file.path, `/work/build/${name}`, objects[i])], { cwd: '/work/src', timeoutMs: ms, maxStdoutBytes: BUILD_OUTPUT_BYTES, maxStderrBytes: BUILD_OUTPUT_BYTES });
          if (r.cancelled) break;
          if (r.failure) throw new InfrastructureError(`Geração de Assembly no container: ${r.failure}`);
          const content = r.exitCode === 0 && !r.timedOut ? (await c.fetch('/work/build', [name], CEILING.artifactBytes)).get(name) : undefined;
          if (!content) {
            onNotice?.(`Assembly de ${file.path} não gerado: ${r.timedOut ? 'o tempo de build esgotou' : 'o compilador não o produziu ou passa do tamanho aceito'}.`);
            if (r.timedOut) break;
            continue;
          }
          await onArtifact?.(name, content);
          artifacts.push({ kind: 'assembly', source: file.path, file: name, bytes: content.length });
        }
      }

      /** `null` quando confirmado; o estado do build quando o prazo acabou ou houve cancelamento antes disso. */
      async function confirmSanitizer(c: Container, sanitizer: Sanitizer): Promise<'timeout' | 'cancelled' | null> {
        const dir = `control-${sanitizer}`;
        await c.put([
          { path: dir, mode: 0o755 },
          { path: `${dir}/src`, mode: 0o755 },
          { path: `${dir}/build`, mode: 0o755 },
          { path: `${dir}/src/control.cpp`, mode: 0o644, content: Buffer.from(POSITIVE_CONTROL[sanitizer]) },
        ]);
        const config: BuildConfig = { ...request.build, optimization: 'O0', assembly: false };
        const buildOutput: string[] = [];
        const built = await compile(c, `/work/${dir}/src`, `/work/${dir}/build`, ['control.cpp'], config, [], buildOutput);
        if (built.status === 'cancelled' || built.status === 'timeout') return built.status;
        const budget = remaining();
        if (built.status === 'ok' && budget <= 0) return 'timeout';
        const ran = built.status === 'ok' ? await runProgram(c, `/work/${dir}/build/program`, `/work/${dir}`, `ctl-${sanitizer}`, '', Math.min(request.limits.runTimeoutMs, budget), maxOut) : null;
        if (ran?.cancelled) return 'cancelled';
        if (ran?.status?.timeout && budget <= request.limits.runTimeoutMs) return 'timeout';
        if (!ran || !sanitizerFinding(ran.stderr.toString('utf8'), [sanitizer])) {
          const status = ran?.status;
          throw new UnsupportedError(controlFailure(sanitizer, toolchainName, ran ? { exitCode: status?.exit ?? null, ...(status?.signal ? { termination: signalName(status.signal) } : {}), stderr: ran.stderr.toString('utf8') } : { buildOutput: buildOutput.join('\n') }));
        }
        return null;
      }

      /** Executa um binário que já está no container pelo supervisor e traz a saída de volta. */
      async function runProgram(c: Container, program: string, cwd: string, id: string, stdin: string, timeoutMs: number, maxOutputBytes: number): Promise<Ran> {
        const io = `/work/io/${id}`;
        const begun = performance.now();
        const lost = (cancelled_: boolean): Ran => ({ status: null, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0), cancelled: cancelled_, hostMs: Math.round(performance.now() - begun) });
        await c.put([
          { path: `io/${id}`, mode: 0o700 },
          { path: `io/${id}/stdin`, mode: 0o600, content: Buffer.from(stdin) },
        ]);
        const r = await c.exec([LAUNCHER, 'run', String(Math.max(1, timeoutMs)), String(maxOutputBytes), io, cwd, program], { cwd: '/work', timeoutMs: timeoutMs + SUPERVISOR_GRACE_MS, maxStdoutBytes: 8192, maxStderrBytes: 8192 });
        if (r.cancelled) return lost(true);
        if (r.failure) throw new InfrastructureError(`Execução no container: ${r.failure}`);
        if (r.timedOut && c.expired()) throw new BudgetError('O orçamento de build acabou durante o controle do sanitizer.');
        if (r.timedOut) throw new InfrastructureError('O supervisor do container não respondeu dentro do prazo; o container foi encerrado.');
        const status = r.exitCode === 0 ? parseStatus(r.stdout.toString('utf8')) : null;
        if (!status?.complete) {
          // O programa pode ter encerrado o supervisor (mesmo usuário): isso é do programa. Container morto, não: é do Docker.
          if (await c.isRunning()) return lost(false);
          throw new InfrastructureError(`O container terminou durante a execução (${dockerMessage(r) || `código ${r.exitCode}`}).`);
        }
        if (status.error) throw new InfrastructureError(`O supervisor não conseguiu iniciar o programa: ${status.error}`);
        const files = await c.fetch(io, ['stdout', 'stderr'], ioBytes(maxOutputBytes));
        return { status, stdout: files.get('stdout') ?? Buffer.alloc(0), stderr: files.get('stderr') ?? Buffer.alloc(0), cancelled: false, hostMs: Math.round(performance.now() - begun) };
      }

      /* ---------------- casos ---------------- */
      const cases: CaseResult[] = [];
      for (const [i, test] of request.cases.entries()) {
        if (build.status !== 'ok') cases.push(notRunCase(test));
        else if (cancelled()) cases.push(cancelledCase(test));
        else cases.push(await runCase(test, i));
      }

      /** Cada caso é um container novo: nada sobrevive de um para o outro. */
      async function runCase(test: ExecutionCase, index: number): Promise<CaseResult> {
        try {
          const ran = await withContainer(env, { runId, role: 'case', index, maxOutputBytes: maxOut, lifetimeMs: request.limits.runTimeoutMs, signal }, async (c) => {
            await c.probe();
            await c.put([
              { path: 'bin', mode: 0o755 },
              { path: 'run', mode: 0o755 },
              { path: 'bin/program', mode: 0o500, content: binary! },
            ]);
            return runProgram(c, '/work/bin/program', '/work/run', 'case', test.stdin, request.limits.runTimeoutMs, maxOut);
          });
          if (ran.cancelled) return cancelledCase(test);
          return observe(test, ran);
        } catch (err) {
          if (cancelled()) return cancelledCase(test);
          throw err;
        }
      }

      function cancelledCase(test: ExecutionCase): CaseResult {
        return caseResultFrom(test, { stdout: '', stderr: '', exitCode: null, timedOut: false, outputLimited: false, cancelled: true, durationMs: 0 }, request.build.sanitizers, redact);
      }

      /** Traduz o relato do supervisor para o que o julgamento compartilhado entende. */
      function observe(test: ExecutionCase, ran: Ran): CaseResult {
        const s = ran.status;
        const limited = !!s && (s.outputLimit || Math.max(ran.stdout.length, ran.stderr.length) > maxOut);
        const clip = (b: Buffer) => b.subarray(0, maxOut).toString('utf8');
        if (!s) {
          // Supervisor encerrado de dentro do container: o programa matou quem o vigia.
          return caseResultFrom(test, { stdout: '', stderr: '', exitCode: null, termination: 'SIGKILL (o programa encerrou o supervisor do container)', timedOut: false, outputLimited: false, cancelled: false, durationMs: ran.hostMs }, request.build.sanitizers, redact);
        }
        if (s.leftover > 0) onNotice?.(`O programa deixou ${s.leftover} processo(s) em execução; foram encerrados com o container.`);
        const killedByMemory = s.signal === 9 && s.oomKills > 0;
        const termination = s.signal === undefined ? undefined : `${signalName(s.signal)}${killedByMemory ? ' (limite de memória do container excedido)' : ''}`;
        return caseResultFrom(
          test,
          { stdout: clip(ran.stdout), stderr: clip(ran.stderr), exitCode: s.exit ?? null, termination, timedOut: s.timeout, outputLimited: limited, cancelled: false, durationMs: s.elapsedMs },
          request.build.sanitizers,
          redact,
        );
      }

      if (!observed) throw new InfrastructureError('O isolamento não foi observado antes da execução.');
      const engine = describeEngine(env.engine);
      return assembleReport({
        isolation: 'container',
        // A arquitetura é a do alvo do compilador que produziu o binário.
        platform: `linux ${toolchain.target!.split('-')[0]}`,
        subject,
        request,
        toolchain: { family, name: toolchainName },
        flags,
        build,
        cases,
        artifacts,
        sandbox: {
          runId,
          engine,
          image: { reference: env.image.reference, id: env.image.id, contextHash: env.image.contextHash },
          seccomp: { profile: PROFILE_NAME, sha256: env.seccompSha256 },
          user: '10001:10001',
          build: limitsFor('build', maxOut),
          run: limitsFor('case', maxOut),
          observed,
        },
      });
    },
  };
}
