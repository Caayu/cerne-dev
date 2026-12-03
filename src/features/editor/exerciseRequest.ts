import type { CodeExercise } from '@/content/schema';
import { globalId } from '@/content/helpers';
import { DEFAULT_BUILD, DEFAULT_LIMITS, type ExecutionReport, type ExecutionRequest, type Subject } from '@/runtime/contract';
import { createManifest, type RuntimeManifest } from '@/runtime/manifest';
import { sha256 } from '@/runtime/report';
import { sameOutput } from '@/runtime/verdict';
import { casesFor } from './exerciseCases';

export function exerciseSubject(lessonId: string, exercise: CodeExercise): Subject {
  return { id: globalId(lessonId, exercise.id), title: exercise.title };
}

export function exerciseRequest(exercise: CodeExercise, source: string): ExecutionRequest {
  if (exercise.target !== 'cpp' || exercise.expectedStdout === undefined) throw new Error('Exercício sem contrato de saída C++');
  return {
    files: [{ path: 'main.cpp', content: source }],
    build: DEFAULT_BUILD,
    cases: casesFor(exercise).map(({ label, stdin, expectedStdout }) => ({ label, stdin, expectedStdout })),
    limits: DEFAULT_LIMITS,
  };
}

export function exerciseManifest(lessonId: string, exercise: CodeExercise, source: string): RuntimeManifest {
  return createManifest(exerciseSubject(lessonId, exercise), exerciseRequest(exercise, source));
}

export interface ReportMatch {
  /** O hash das fontes é o do código no editor; null quando não dá para calcular. */
  sameSource: boolean | null;
  /** Casos públicos do exercício ausentes do relatório ou com entrada/saída alteradas. */
  missingCases: string[];
}

/** Confronta um relatório local com o exercício. Recusa o que é de outro exercício. */
export async function matchReport(lessonId: string, exercise: CodeExercise, source: string, report: ExecutionReport): Promise<ReportMatch> {
  const subject = exerciseSubject(lessonId, exercise);
  if (report.origin !== 'cerne-runtime') throw new Error('O arquivo não foi produzido pelo Cerne Runtime.');
  if (report.subject.id !== subject.id) throw new Error(`O relatório é de “${report.subject.id}”, e este exercício é “${subject.id}”.`);
  const hash = await sha256(source);
  const only = report.sources.length === 1 ? report.sources[0] : undefined;
  return {
    sameSource: hash === null || (only && only.sha256 === null) ? null : only?.sha256 === hash,
    missingCases: casesFor(exercise)
      .filter((c) => !report.cases.some((r) => r.label === c.label && r.stdin === c.stdin && r.expectedStdout !== undefined && sameOutput(r.expectedStdout, c.expectedStdout)))
      .map((c) => c.label),
  };
}
