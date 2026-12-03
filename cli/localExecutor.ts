import { mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import {
  CEILING,
  CONTRACT_VERSION,
  REPORT_FORMAT,
  UnsupportedError,
  type Artifact,
  type BuildConfig,
  type BuildResult,
  type BuildStatus,
  type CaseResult,
  type Diagnostic,
  type ExecutionCase,
  type ExecutionReport,
  type ExecutionRequest,
  type Executor,
  type Sanitizer,
} from '../src/runtime/contract.ts';
import { parseDiagnostics, sanitizerFinding, windowsTermination } from '../src/runtime/diagnostics.ts';
import { isTranslationUnit, pathProblem } from '../src/runtime/manifest.ts';
import { hashSources } from '../src/runtime/report.ts';
import { deriveStatus, judgeCase } from '../src/runtime/verdict.ts';
import { runProcess, type ProcessResult } from './process.ts';
import { assemblyArgs, assemblyName, baseEnv, compileArgs, flagsFor, linkArgs, objectName, type LocalToolchain } from './toolchains.ts';

const BUILD_OUTPUT_BYTES = 256 * 1024;
/** Tetos do que vai para o relatório; a contagem de warnings usa a lista inteira. */
const REPORTED_DIAGNOSTICS = 500;
const REPORTED_OUTPUT_CHARS = 512 * 1024;
const EXE = process.platform === 'win32' ? 'program.exe' : 'program';

/** Defeitos propositais: um sanitizer só é usado depois de acusar o seu. */
const POSITIVE_CONTROL: Record<Sanitizer, string> = {
  address: 'int main() { int* p = new int(1); delete p; volatile int* q = p; return *q; }\n',
  undefined: 'int main() { volatile int x = 2147483647; x = x + 1; return 0; }\n',
};

export interface LocalExecutorOptions {
  toolchain: LocalToolchain;
  /** Recebe cada artefato antes de o workspace ser apagado. */
  onArtifact?: (file: string, content: Buffer) => Promise<void>;
  /** Raiz dos workspaces temporários. */
  tmpRoot?: string;
}

interface BuildOutcome extends BuildResult {
  exe: string;
  objects: string[];
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Troca caminhos locais por rótulos: o relatório pode sair da máquina. */
function redactor(workspace: string): (text: string) => string {
  const variants = (path: string) => [path, path.replace(/\\/g, '/')].map(escapeRegExp).join('|');
  const work = new RegExp(`(?:${variants(workspace)})(?:[\\\\/]src)?[\\\\/]?`, 'gi');
  const home = new RegExp(variants(homedir()), 'gi');
  return (text) => text.replace(work, '').replace(home, '<home>');
}

/**
 * Compila e executa NA MÁQUINA, sem isolamento: o processo tem as permissões
 * do usuário. Quem chama é responsável por só entregar código confiável.
 */
export function createLocalExecutor({ toolchain, onArtifact, tmpRoot = tmpdir() }: LocalExecutorOptions): Executor {
  return {
    origin: 'cerne-runtime',
    async run(subject, request, signal) {
      for (const file of request.files) {
        const problem = pathProblem(file.path);
        if (problem) throw new UnsupportedError(`${file.path}: ${problem}`);
      }
      const missing = request.build.sanitizers.filter((s) => !toolchain.sanitizers.includes(s));
      if (missing.length) throw new UnsupportedError(`${toolchain.name} não oferece: ${missing.join(', ')}. Nada foi executado.`);

      const workspace = await realpath(await mkdtemp(join(tmpRoot, 'cerne-runtime-')));
      try {
        return await execute(workspace);
      } finally {
        // No Windows, o antivírus pode segurar o executável por instantes.
        await rm(workspace, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {});
      }

      async function execute(root: string): Promise<ExecutionReport> {
        const redact = redactor(root);
        for (const s of request.build.sanitizers) await confirmSanitizer(root, s);

        const { exe, objects, ...build } = await compile(join(root, 'src'), join(root, 'build'), request.files, request.build, request.limits.buildTimeoutMs, redact);
        const cases: CaseResult[] = [];
        for (const [i, test] of request.cases.entries()) {
          cases.push(build.status === 'ok' ? await runCase(root, exe, test, i, redact) : notRun(test));
        }
        const artifacts = request.build.assembly && build.status === 'ok' ? await assembly(join(root, 'src'), join(root, 'build'), objects) : [];

        return {
          format: REPORT_FORMAT,
          version: CONTRACT_VERSION,
          origin: 'cerne-runtime',
          isolation: 'none',
          producedAt: new Date().toISOString(),
          platform: `${process.platform} ${process.arch}`,
          subject,
          sources: await hashSources(request.files),
          toolchain: { family: toolchain.family, name: toolchain.name },
          config: request.build,
          limits: request.limits,
          flags: flagsFor(toolchain, request.build),
          build,
          cases,
          artifacts,
          status: deriveStatus(build, cases),
        };
      }

      function tool(command: string, args: string[], cwd: string, timeoutMs: number): Promise<ProcessResult> {
        const env = { ...toolchain.env, TMP: cwd, TEMP: cwd, TMPDIR: cwd };
        return runProcess({ command, args, cwd, env, timeoutMs: Math.max(1, timeoutMs), maxOutputBytes: BUILD_OUTPUT_BYTES, signal });
      }

      /** Compila cada unidade separadamente e só então linka: a etapa que falhou é um fato, não uma leitura do texto. */
      async function compile(src: string, out: string, files: ExecutionRequest['files'], config: BuildConfig, budgetMs: number, redact: (text: string) => string): Promise<BuildOutcome> {
        await mkdir(out, { recursive: true });
        for (const file of files) {
          const target = join(src, ...file.path.split('/'));
          await mkdir(dirname(target), { recursive: true });
          await writeFile(target, file.content, { flag: 'wx' });
        }
        const flags = flagsFor(toolchain, config);
        const exe = join(out, EXE);
        const objects: string[] = [];
        const diagnostics: Diagnostic[] = [];
        const output: string[] = [];
        const started = performance.now();
        const elapsed = () => Math.round(performance.now() - started);

        const step = async (stage: Diagnostic['stage'], command: string, args: string[], echo: string | null): Promise<BuildStatus> => {
          const r = await tool(command, args, src, budgetMs - elapsed());
          // O cl.exe repete o nome do arquivo que está compilando.
          const text = redact(`${r.stdout}\n${r.stderr}`)
            .split(/\r?\n/)
            .filter((line) => line.trim() && line.trim() !== echo)
            .join('\n');
          if (text) output.push(text);
          diagnostics.push(...parseDiagnostics(text).map((d) => ({ ...d, stage, ...(d.file ? { file: d.file.replace(/\\/g, '/') } : {}) })));
          if (r.cancelled) return 'cancelled';
          if (r.timedOut) return 'timeout';
          if (r.outputLimited) return 'build-error';
          return r.exitCode === 0 ? 'ok' : stage === 'compile' ? 'compile-error' : 'link-error';
        };

        let status: BuildStatus = 'ok';
        for (const [i, file] of files.filter((f) => isTranslationUnit(f.path)).entries()) {
          const object = join(out, objectName(toolchain, i));
          const result = await step('compile', toolchain.compiler, compileArgs(toolchain, flags.compile, file.path, object), file.path.split('/').at(-1) ?? null);
          objects.push(object);
          if (result !== 'ok' && status === 'ok') status = result;
          // Erros de compilação de outras unidades ainda interessam; cancelamento e tempo esgotado, não.
          if (result === 'cancelled' || result === 'timeout') {
            status = result;
            break;
          }
        }
        if (status === 'ok') status = await step('link', toolchain.linker, linkArgs(toolchain, flags.link, objects, exe), null);
        return {
          status,
          warnings: diagnostics.filter((d) => d.severity === 'warning').length,
          diagnostics: diagnostics.slice(0, REPORTED_DIAGNOSTICS),
          output: output.join('\n').slice(0, REPORTED_OUTPUT_CHARS),
          durationMs: elapsed(),
          exe,
          objects,
        };
      }

      async function confirmSanitizer(root: string, sanitizer: Sanitizer): Promise<void> {
        const dir = join(root, `control-${sanitizer}`);
        const config: BuildConfig = { ...request.build, optimization: 'O0', assembly: false };
        const built = await compile(join(dir, 'src'), join(dir, 'build'), [{ path: 'control.cpp', content: POSITIVE_CONTROL[sanitizer] }], config, request.limits.buildTimeoutMs, (t) => t);
        if (signal?.aborted) return;
        const r = built.status === 'ok' ? await program(built.exe, dir, '') : null;
        if (signal?.aborted) return;
        if (!r || !sanitizerFinding(r.stderr, [sanitizer])) {
          throw new UnsupportedError(`O sanitizer "${sanitizer}" não acusou o defeito de controle com ${toolchain.name}; sem essa confirmação, nada foi executado.`);
        }
      }

      function program(exe: string, cwd: string, stdin: string): Promise<ProcessResult> {
        const instrumented = request.build.sanitizers.length > 0;
        const env: Record<string, string> = { ...baseEnv(instrumented && toolchain.sanitizerRuntime ? [toolchain.sanitizerRuntime] : []), TMP: cwd, TEMP: cwd, TMPDIR: cwd };
        return runProcess({ command: exe, args: [], cwd, env, stdin, timeoutMs: request.limits.runTimeoutMs, maxOutputBytes: request.limits.maxOutputBytes, signal });
      }

      /** Cada caso é um processo novo, em uma pasta própria e vazia. */
      async function runCase(root: string, exe: string, test: ExecutionCase, index: number, redact: (text: string) => string): Promise<CaseResult> {
        const cwd = join(root, `case-${index}`);
        await mkdir(cwd);
        const r = await program(exe, cwd, test.stdin);
        const finding = sanitizerFinding(r.stderr, request.build.sanitizers);
        const stopped = r.timedOut || r.outputLimited || r.cancelled;
        const termination = stopped ? undefined : (r.signal ?? (process.platform === 'win32' ? windowsTermination(r.exitCode) : undefined));
        const facts = { ...r, finding, termination };
        return {
          ...test,
          outcome: judgeCase(test, facts),
          stdout: r.stdout.replace(/\r\n/g, '\n'),
          stderr: redact(r.stderr.replace(/\r\n/g, '\n')),
          // Um processo que o Runtime encerrou não tem código de saída próprio.
          exitCode: stopped ? null : r.exitCode,
          ...(termination ? { termination } : {}),
          ...(finding ? { finding } : {}),
          durationMs: r.durationMs,
        };
      }

      async function assembly(src: string, out: string, objects: string[]): Promise<Artifact[]> {
        const flags = flagsFor(toolchain, request.build);
        const artifacts: Artifact[] = [];
        for (const [i, file] of request.files.filter((f) => isTranslationUnit(f.path)).entries()) {
          if (signal?.aborted) break;
          const name = assemblyName(toolchain, i);
          const target = join(out, name);
          const r = await tool(toolchain.compiler, assemblyArgs(toolchain, flags.compile, file.path, target, objects[i]), src, request.limits.buildTimeoutMs);
          if (r.exitCode !== 0 || (await stat(target)).size > CEILING.artifactBytes) continue;
          const content = await readFile(target);
          await onArtifact?.(name, content);
          artifacts.push({ kind: 'assembly', source: file.path, file: name, bytes: content.length });
        }
        return artifacts;
      }
    },
  };
}

function notRun(test: ExecutionCase): CaseResult {
  return { ...test, outcome: 'not-run', stdout: '', stderr: '', exitCode: null, durationMs: null };
}
