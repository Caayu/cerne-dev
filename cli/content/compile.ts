/**
 * Validação do código de um pacote por compilação REAL (Cerne Sandbox ou Cerne Native), nunca simulada:
 *  - a solução de todo exercício `cpp` compila sem warnings e passa em todos os casos;
 *  - o código inicial NÃO passa em todos os casos (um starter que já resolve o exercício é recusado);
 *  - cada caso de rastreamento guiado imprime exatamente a saída que o laboratório mostra como "verificada";
 *  - numa revisão de aula, os exercícios que ela acrescenta ou substitui e os exemplos que declara.
 */
import { DEFAULT_BUILD, DEFAULT_LIMITS, type ExecutionReport, type Executor } from '../../src/runtime/contract.ts';
import type { ContentPackage } from '../../src/content/packages/format.ts';
import type { ContentRevision } from '../../src/content/revisions/format.ts';
import type { CodeExercise } from '../../src/content/schema.ts';

export interface CodeCheck {
  subject: string;
  expectation: 'passes' | 'does-not-pass';
  ok: boolean;
  status: ExecutionReport['status'];
  detail: string;
  toolchain: string;
}

function casesOf(ex: CodeExercise) {
  return ex.testCases?.length ? ex.testCases : [{ label: 'Caso original', stdin: '', expectedStdout: ex.expectedStdout ?? '' }];
}

function describe(r: ExecutionReport): string {
  if (r.build.status !== 'ok') return `build: ${r.build.status}${r.build.output ? ` — ${r.build.output.split('\n').slice(0, 4).join(' | ')}` : ''}`;
  if (r.build.warnings) return `${r.build.warnings} warning(s)`;
  const bad = r.cases.filter((c) => c.outcome !== 'passed');
  return bad.length ? bad.map((c) => `${c.label}: ${c.outcome}${c.outcome === 'wrong-output' ? ` (obtido ${JSON.stringify(c.stdout.slice(0, 80))})` : ''}`).join('; ') : 'todos os casos passaram';
}

export interface CodeJob {
  subject: string;
  title: string;
  source: string;
  cases: { label: string; stdin: string; expectedStdout: string }[];
  expectation: CodeCheck['expectation'];
}

function exerciseJobs(lessonId: string, exercises: CodeExercise[]): CodeJob[] {
  return exercises.filter((e) => e.target === 'cpp').flatMap((ex) => {
    const cases = casesOf(ex);
    return [
      { subject: `${lessonId}/${ex.id}-solucao`, title: ex.title, source: ex.solution.code, cases, expectation: 'passes' as const },
      { subject: `${lessonId}/${ex.id}-inicial`, title: ex.title, source: ex.starter, cases, expectation: 'does-not-pass' as const },
    ];
  });
}

export function packageJobs(pkg: ContentPackage): CodeJob[] {
  return [
    ...pkg.lessons.flatMap((l) => exerciseJobs(l.id, l.exercises)),
    ...pkg.labs.flatMap((lab) => lab.cases.map((c, i) => ({ subject: `${lab.id}/caso-${i + 1}`, title: c.title, source: c.code, cases: [{ label: c.title, stdin: '', expectedStdout: c.output }], expectation: 'passes' as const }))),
  ];
}

export function revisionJobs(revision: ContentRevision): CodeJob[] {
  return [
    ...revision.lessons.flatMap((l) => exerciseJobs(l.lessonId, l.exercises ?? [])),
    ...(revision.examples ?? []).map((x, i) => ({ subject: `${x.lessonId}/exemplo-${i + 1}`, title: x.title, source: x.code, cases: [{ label: x.title, stdin: x.stdin ?? '', expectedStdout: x.stdout }], expectation: 'passes' as const })),
  ];
}

export async function checkCode(jobs: CodeJob[], executor: Executor, onProgress: (line: string) => void, signal?: AbortSignal): Promise<CodeCheck[]> {
  const out: CodeCheck[] = [];
  for (const job of jobs) {
    if (signal?.aborted) break;
    onProgress(`compilando ${job.subject}…`);
    const report = await executor.run({ id: job.subject, title: job.title }, { files: [{ path: 'main.cpp', content: job.source }], build: DEFAULT_BUILD, cases: job.cases, limits: DEFAULT_LIMITS }, signal);
    const passed = report.status === 'passed';
    out.push({
      subject: job.subject,
      expectation: job.expectation,
      ok: job.expectation === 'passes' ? passed : !passed && report.status !== 'cancelled',
      status: report.status,
      detail: job.expectation === 'does-not-pass' && passed ? 'o código inicial já resolve o exercício' : describe(report),
      toolchain: report.toolchain.name,
    });
  }
  return out;
}
