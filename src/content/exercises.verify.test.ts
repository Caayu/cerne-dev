import { describe, expect, it } from 'vitest';
import { lessons } from './lessons';
import { compileAndRun, sameOutput } from '@/features/editor/compilerExplorer';

/**
 * Verificação REAL dos exercícios de C++ padrão: compila cada solução no
 * Compiler Explorer e confere a saída. Usa a rede, então só roda sob demanda:
 *
 *   npm run verify:cpp                 (todas as aulas)
 *   npm run verify:cpp -- -t "<id>"    (uma aula)
 *
 * Garante que nenhuma solução publicada deixa de compilar e que o código
 * inicial de cada exercício realmente NÃO satisfaz o enunciado.
 */
const enabled = process.env.VERIFY_CPP === '1';

describe.skipIf(!enabled)('exercícios de C++ compilam de verdade', () => {
  for (const lesson of lessons) {
    for (const ex of lesson.exercises.filter((e) => e.target === 'cpp')) {
      it(`${lesson.id} · ${ex.id}: a solução produz a saída esperada, sem warnings`, async () => {
        const run = await compileAndRun(ex.solution.code);
        expect(run.built, `não compilou:\n${run.buildOutput}`).toBe(true);
        expect(run.buildOutput, 'a solução de referência não deve gerar warnings').toBe('');
        expect(run.timedOut).toBe(false);
        expect(sameOutput(run.stdout, ex.expectedStdout ?? ''), `saída obtida:\n${run.stdout}`).toBe(true);
      }, 60_000);

      it(`${lesson.id} · ${ex.id}: o código inicial ainda não resolve o exercício`, async () => {
        const run = await compileAndRun(ex.starter);
        const solved = run.built && run.executed && sameOutput(run.stdout, ex.expectedStdout ?? '');
        expect(solved, 'o código inicial já produz a saída esperada').toBe(false);
      }, 60_000);
    }
  }
});
