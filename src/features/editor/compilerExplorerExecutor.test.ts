import { describe, expect, it } from 'vitest';
import type { CodeExercise } from '@/content/schema';
import { DEFAULT_BUILD, UnsupportedError, type ExecutionReport } from '@/runtime/contract';
import { sha256 } from '@/runtime/report';
import type { RunResult } from './compilerExplorer';
import { createCompilerExplorerExecutor } from './compilerExplorerExecutor';
import { allCasesPassed, runExerciseCases } from './exerciseCases';
import { exerciseManifest, exerciseRequest, exerciseSubject, matchReport } from './exerciseRequest';

const result: RunResult = { compiler: { id: 'mock', name: 'mock gcc' }, flags: '-std=c++20 -O1', built: true, buildOutput: '', executed: true, stdout: '4\n', stderr: '', exitCode: 0, timedOut: false };
const exercise: CodeExercise = {
  id: 'x', title: 'Teste', kind: 'implement', target: 'cpp', concepts: [], prompt: '', requirements: [], starter: '', expectedStdout: '4\n', hints: [], solution: { code: '', explanation: '' },
  testCases: [{ label: 'A', stdin: '2\n', expectedStdout: '4\n' }, { label: 'B', stdin: '3\n', expectedStdout: '6\n' }],
};
const subject = exerciseSubject('aula', exercise);
const run = (change: (stdin: string) => Partial<RunResult>, source = 'fonte') =>
  createCompilerExplorerExecutor(async (_s, stdin) => ({ ...result, ...change(stdin ?? '') })).run(subject, exerciseRequest(exercise, source));
const right = (stdin: string) => ({ stdout: stdin === '2\n' ? '4\n' : '6\n' });

describe('Compiler Explorer pelo contrato de execução', () => {
  it('preserva o veredito da verificação por casos', async () => {
    const changes: ((stdin: string) => Partial<RunResult>)[] = [
      right,
      () => ({}),
      (s) => ({ ...right(s), buildOutput: '<source>:1:2: warning: x' }),
      (s) => ({ ...right(s), buildOutput: 'formato desconhecido' }),
      (s) => ({ ...right(s), exitCode: 139 }),
      (s) => ({ ...right(s), timedOut: true }),
      (s) => ({ ...right(s), executed: false, exitCode: null }),
      () => ({ built: false, buildOutput: '<source>:1:2: error: x', executed: false, exitCode: null }),
    ];
    for (const change of changes) {
      const legacy = allCasesPassed(exercise, await runExerciseCases(exercise, 'fonte', undefined, async (_s, stdin) => ({ ...result, ...change(stdin ?? '') })));
      expect((await run(change)).status === 'passed').toBe(legacy);
    }
  });

  it('identifica origem, compilador, flags e fontes', async () => {
    const r = await run(right);
    expect(r).toMatchObject({ origin: 'compiler-explorer', isolation: 'service-sandbox', limits: null, subject: { id: 'aula/x' }, toolchain: { name: 'mock gcc' }, flags: { compile: ['-std=c++20', '-O1'] } });
    expect(r.sources).toEqual([{ path: 'main.cpp', sha256: await sha256('fonte') }]);
  });

  it('distingue compilação de linking e não executa os demais casos', async () => {
    const compile = await run(() => ({ built: false, executed: false, exitCode: null, buildOutput: '<source>:3:5: error: x' }));
    expect(compile.build).toMatchObject({ status: 'compile-error', diagnostics: [{ file: 'main.cpp', line: 3, column: 5 }] });
    const link = await run(() => ({ built: false, executed: false, exitCode: null, buildOutput: "main.cpp:(.text+0x5): undefined reference to `f()'\ncollect2: error: ld returned 1 exit status" }));
    expect(link.build.status).toBe('link-error');
    expect(link.cases.map((c) => c.outcome)).toEqual(['not-run', 'not-run']);
  });

  it('um segundo caso que não executa não aproveita o resultado do primeiro', async () => {
    const r = await run((s) => (s === '2\n' ? { stdout: '4\n' } : { stdout: '', exitCode: 1 }));
    expect(r.cases.map((c) => c.outcome)).toEqual(['passed', 'nonzero-exit']);
  });

  it('traduz só a configuração autorizada em flags', async () => {
    const seen: (string | undefined)[] = [];
    const executor = createCompilerExplorerExecutor(async (_s, stdin, _signal, flags) => {
      seen.push(flags);
      return { ...result, ...right(stdin ?? '') };
    });
    const request = exerciseRequest(exercise, 'fonte');
    await executor.run(subject, request);
    await executor.run(subject, { ...request, build: { ...DEFAULT_BUILD, optimization: 'O0', sanitizers: ['address', 'undefined'] } });
    expect(seen[0]).toBe('-std=c++20 -O1 -Wall -Wextra -pthread -fdiagnostics-color=never');
    expect(seen[2]).toContain('-O0 ');
    expect(seen[2]).toContain('-fsanitize=address,undefined');
  });

  it('recusa o que não consegue atender', async () => {
    const executor = createCompilerExplorerExecutor(async () => result);
    const request = exerciseRequest(exercise, 'fonte');
    await expect(executor.run(subject, { ...request, files: [...request.files, { path: 'b.cpp', content: '' }] })).rejects.toThrow(UnsupportedError);
    await expect(executor.run(subject, { ...request, build: { ...DEFAULT_BUILD, assembly: true } })).rejects.toThrow(UnsupportedError);
  });

  it('cancela entre casos', async () => {
    const controller = new AbortController();
    let calls = 0;
    const executor = createCompilerExplorerExecutor(async () => {
      calls++;
      controller.abort();
      return result;
    });
    await expect(executor.run(subject, exerciseRequest(exercise, 'fonte'), controller.signal)).rejects.toThrow('cancelada');
    expect(calls).toBe(1);
  });
});

describe('relatório local confrontado com o exercício', () => {
  const local = async (source: string): Promise<ExecutionReport> => ({ ...(await run(right, source)), origin: 'cerne-runtime', isolation: 'none' });

  it('reconhece o mesmo código e os mesmos casos', async () => {
    expect(await matchReport('aula', exercise, 'fonte', await local('fonte'))).toEqual({ sameSource: true, missingCases: [] });
  });
  it('acusa código diferente e casos alterados ou ausentes', async () => {
    const r = await local('outra');
    r.cases[1] = { ...r.cases[1], expectedStdout: '7\n' };
    expect(await matchReport('aula', exercise, 'fonte', r)).toEqual({ sameSource: false, missingCases: ['B'] });
  });
  it('recusa outro exercício e outra origem', async () => {
    const r = await local('fonte');
    await expect(matchReport('outra', exercise, 'fonte', r)).rejects.toThrow('aula/x');
    await expect(matchReport('aula', exercise, 'fonte', { ...r, origin: 'compiler-explorer' })).rejects.toThrow('Cerne Runtime');
  });
  it('um relatório editado que muda os arquivos não casa com o editor', async () => {
    const r = await local('fonte');
    r.sources.push({ path: 'extra.cpp', sha256: null });
    expect((await matchReport('aula', exercise, 'fonte', r)).sameSource).toBe(false);
  });
  it('o manifesto leva o código do editor e todos os casos', () => {
    const m = exerciseManifest('aula', exercise, 'fonte');
    expect(m).toMatchObject({ id: 'aula/x', files: [{ path: 'main.cpp', content: 'fonte' }] });
    expect(m.cases).toEqual(exercise.testCases);
  });
});
