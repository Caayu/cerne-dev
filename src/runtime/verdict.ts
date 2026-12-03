import type { BuildResult, CaseOutcome, CaseResult, ExecutionCase, ReportStatus, Sanitizer, SanitizerFinding } from './contract.ts';
import { sanitizerFinding } from './diagnostics.ts';

/** Compara saídas ignorando espaços no fim das linhas e linhas vazias finais. */
export function sameOutput(actual: string, expected: string): boolean {
  const norm = (s: string) =>
    s
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((l) => l.trimEnd())
      .join('\n')
      .trimEnd();
  return norm(actual) === norm(expected);
}

/** Fatos observados na execução de um caso. */
export interface CaseFacts {
  stdout: string;
  exitCode: number | null;
  timedOut: boolean;
  outputLimited?: boolean;
  cancelled?: boolean;
  termination?: string;
  finding?: SanitizerFinding;
}

export function judgeCase(test: ExecutionCase, facts: CaseFacts): CaseOutcome {
  if (facts.cancelled) return 'cancelled';
  if (facts.timedOut) return 'timeout';
  if (facts.outputLimited) return 'output-limit';
  if (facts.finding) return 'sanitizer';
  if (facts.termination) return 'crash';
  if (facts.exitCode !== 0) return 'nonzero-exit';
  if (test.expectedStdout === undefined) return 'executed';
  return sameOutput(facts.stdout, test.expectedStdout) ? 'passed' : 'wrong-output';
}

/** O estado do relatório é sempre derivado dos fatos, nunca declarado à parte. */
export function deriveStatus(build: Pick<BuildResult, 'status' | 'warnings'>, cases: Pick<CaseResult, 'outcome'>[]): ReportStatus {
  if (build.status === 'cancelled' || cases.some((c) => c.outcome === 'cancelled')) return 'cancelled';
  if (build.status !== 'ok') return 'build-failed';
  if (!cases.length || build.warnings > 0) return 'failed';
  if (cases.every((c) => c.outcome === 'passed')) return 'passed';
  return cases.every((c) => c.outcome === 'passed' || c.outcome === 'executed') ? 'executed' : 'failed';
}

/** O que um executor observou de um caso, qualquer que seja o ambiente em que o processo rodou. */
export interface ObservedCase {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  /** Sinal (POSIX) ou nome do NTSTATUS, quando o processo foi derrubado. */
  termination?: string;
  timedOut: boolean;
  outputLimited: boolean;
  cancelled: boolean;
  durationMs: number | null;
}

/** Transforma a observação de um caso no resultado do relatório. Compartilhado por todos os executores locais. */
export function caseResultFrom(test: ExecutionCase, seen: ObservedCase, sanitizers: Sanitizer[], redact: (text: string) => string): CaseResult {
  const finding = sanitizerFinding(seen.stderr, sanitizers);
  const stopped = seen.timedOut || seen.outputLimited || seen.cancelled;
  // Um processo que o Runtime encerrou não tem código de saída nem causa de queda próprios.
  const termination = stopped ? undefined : seen.termination;
  return {
    ...test,
    outcome: judgeCase(test, { ...seen, finding, termination }),
    stdout: seen.stdout.replace(/\r\n/g, '\n'),
    stderr: redact(seen.stderr.replace(/\r\n/g, '\n')),
    exitCode: stopped ? null : seen.exitCode,
    ...(termination ? { termination } : {}),
    ...(finding ? { finding } : {}),
    durationMs: seen.durationMs,
  };
}

export function notRunCase(test: ExecutionCase): CaseResult {
  return { ...test, outcome: 'not-run', stdout: '', stderr: '', exitCode: null, durationMs: null };
}
