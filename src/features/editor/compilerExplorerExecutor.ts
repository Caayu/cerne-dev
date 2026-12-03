import {
  CONTRACT_VERSION,
  DEFAULT_BUILD,
  REPORT_FORMAT,
  UnsupportedError,
  type BuildConfig,
  type CaseResult,
  type Executor,
  type ExecutionRequest,
} from '@/runtime/contract';
import { failedStage, parseDiagnostics, sanitizerFinding } from '@/runtime/diagnostics';
import { hashSources } from '@/runtime/report';
import { deriveStatus, judgeCase } from '@/runtime/verdict';
import { COMPILER_FLAGS, compileAndRun } from './compilerExplorer';
import { runCases } from './exerciseCases';

function flagsFor(build: BuildConfig): string {
  let flags = COMPILER_FLAGS.replace('-O1', `-${build.optimization}`);
  if (build.sanitizers.length) flags += ` -g -fsanitize=${build.sanitizers.join(',')}`;
  if (build.sanitizers.includes('undefined')) flags += ' -fno-sanitize-recover=undefined';
  return flags;
}

function requireSupported({ files, build, cases }: ExecutionRequest): void {
  if (files.length !== 1) throw new UnsupportedError('O executor do Compiler Explorer recebe um único arquivo-fonte; projetos com vários arquivos rodam no Cerne Runtime.');
  if (build.assembly) throw new UnsupportedError('O Assembly deste código se abre no próprio Compiler Explorer.');
  if (cases.some((c) => c.expectedStdout === undefined)) throw new UnsupportedError('Exercício sem contrato de saída C++');
}

/** Compiler Explorer por trás do contrato de execução. Compila de novo a cada caso, como o serviço exige. */
export function createCompilerExplorerExecutor(runner = compileAndRun): Executor {
  return {
    origin: 'compiler-explorer',
    async run(subject, request, signal) {
      requireSupported(request);
      const { files, build: config } = request;
      const flags = flagsFor(config);
      const tests = request.cases.map((c) => ({ ...c, expectedStdout: c.expectedStdout ?? '' }));
      const runs = await runCases(tests, (stdin) => runner(files[0].content, stdin, signal, flags), signal);

      // O build é o mesmo em todos os casos; se algum falhou, é ele que explica o resultado.
      const reference = (runs.find((r) => !r.result.built) ?? runs[0])?.result;
      if (!reference) throw new Error('Nenhum caso foi executado');
      const diagnostics = parseDiagnostics(reference.buildOutput).map((d) => (d.file === '<source>' ? { ...d, file: files[0].path } : d));
      const reported = diagnostics.filter((d) => d.severity === 'warning').length;
      const build = {
        status: reference.built ? ('ok' as const) : failedStage(diagnostics),
        // Qualquer saída do build impede a aprovação, mesmo que não seja um formato reconhecido.
        warnings: reference.built && reference.buildOutput.trim() ? Math.max(1, reported) : reported,
        diagnostics,
        output: reference.buildOutput,
        durationMs: null,
      };

      const cases = tests.map((test, i): CaseResult => {
        const result = runs[i]?.result;
        if (!result || !reference.built) return { ...test, outcome: 'not-run', stdout: '', stderr: '', exitCode: null, durationMs: null };
        const finding = sanitizerFinding(result.stderr, config.sanitizers);
        return {
          ...test,
          outcome: judgeCase(test, { stdout: result.stdout, exitCode: result.exitCode, timedOut: result.timedOut, finding }),
          stdout: result.stdout,
          stderr: result.stderr,
          exitCode: result.exitCode,
          ...(finding ? { finding } : {}),
          durationMs: null,
        };
      });

      return {
        format: REPORT_FORMAT,
        version: CONTRACT_VERSION,
        origin: 'compiler-explorer',
        isolation: 'service-sandbox',
        producedAt: new Date().toISOString(),
        platform: null,
        subject,
        sources: await hashSources(files),
        toolchain: { family: 'gcc', name: reference.compiler.name },
        config: { ...DEFAULT_BUILD, ...config },
        limits: null,
        flags: { compile: reference.flags.split(' '), link: [] },
        build,
        cases,
        artifacts: [],
        status: deriveStatus(build, cases),
      };
    },
  };
}
