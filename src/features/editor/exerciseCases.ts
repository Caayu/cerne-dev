import type { CodeExercise, CppTestCase } from '@/content/schema';
import { compileAndRun, sameOutput, type RunResult } from './compilerExplorer';
export interface ExerciseCaseRun { test: CppTestCase; result: RunResult; passed: boolean; }
/** Legacy exercises still use their original single expected output. */
export function casesFor(exercise: CodeExercise): CppTestCase[] {
  return exercise.testCases?.length ? exercise.testCases : [{label:'Caso original',stdin:'',expectedStdout:exercise.expectedStdout ?? ''}];
}
export function casePassed(run: RunResult, test: CppTestCase): boolean {
  return run.built && run.executed && !run.timedOut && run.exitCode === 0 && !run.buildOutput.trim() && sameOutput(run.stdout,test.expectedStdout);
}
/** Executa os casos em sequência, cada um em um processo novo; para no primeiro build que falha. */
export async function runCases(cases: CppTestCase[], run: (stdin: string) => Promise<RunResult>, signal?: AbortSignal): Promise<ExerciseCaseRun[]> {
  const results:ExerciseCaseRun[]=[];
  for(const test of cases){
    if(signal?.aborted)throw new Error('Verificação cancelada');
    const result=await run(test.stdin);
    if(signal?.aborted)throw new Error('Verificação cancelada');
    results.push({test,result,passed:casePassed(result,test)});
    // Erro de build independe da entrada: não envie o mesmo código inválido de novo.
    if(!result.built)break;
  }
  return results;
}
export async function runExerciseCases(exercise: CodeExercise, source: string, signal?: AbortSignal, runner = compileAndRun): Promise<ExerciseCaseRun[]> {
  if(exercise.target!=='cpp'||exercise.expectedStdout===undefined) throw new Error('Exercício sem contrato de saída C++');
  return runCases(casesFor(exercise),(stdin)=>runner(source,stdin,signal),signal);
}
export function allCasesPassed(exercise:CodeExercise,runs:ExerciseCaseRun[]):boolean {
  return runs.length===casesFor(exercise).length && runs.length>0 && runs.every(r=>r.passed);
}
