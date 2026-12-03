import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Um relatório local é um arquivo fornecido pelo usuário. Nada no caminho da
 * importação pode alcançar o progresso ou as evidências de domínio.
 */
const importPath = [
  ...['LocalRuntime.tsx', 'ExecutionResult.tsx', 'exerciseRequest.ts', 'exerciseCases.ts', 'latestRun.ts'].map((f) => `src/features/editor/${f}`),
  ...['src/runtime', 'cli', 'cli/sandbox'].flatMap((dir) => readdirSync(dir).filter((f) => /\.ts$/.test(f) && !f.endsWith('.test.ts') && !f.endsWith('.verify.test.ts')).map((f) => `${dir}/${f}`)),
];

describe('relatório local e evidências', () => {
  it.each(importPath)('%s não importa armazenamento nem motor de aprendizagem', (file) => {
    const imports = [...readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)].map((m) => m[1]);
    expect(imports.filter((i) => /(^|\/)(storage|learning)(\/|$)/.test(i) || /\/app\/progress/.test(i))).toEqual([]);
  });

  it('o exercício só é registrado pela compilação remota e pela autoavaliação', () => {
    const source = readFileSync('src/features/editor/ExerciseView.tsx', 'utf8');
    const calls = [...source.matchAll(/recordExercise\(lessonId, exercise\.id, \{ status: ([^,}]+)/g)].map((m) => m[1].trim());
    expect(calls).toEqual(["report.status === 'passed' ? 'verified' : 'attempted'", "'self'"]);
    // O primeiro depende do relatório devolvido pelo Compiler Explorer nessa mesma função; o importado só alimenta a exibição.
    expect(source).toMatch(/const report = await compilerExplorer\.run\([\s\S]{0,400}recordExercise\(lessonId, exercise\.id, \{ status: report\.status/);
    expect(source).toContain('onReport={setLocal}');
    expect(source.match(/recordExercise\(/g)).toHaveLength(2);
  });
});
