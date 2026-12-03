import type { BuildResult, CaseOutcome, CaseResult, ExecutionCase, ReportStatus, SanitizerFinding } from './contract.ts';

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
