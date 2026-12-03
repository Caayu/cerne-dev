import { describe, expect, it } from 'vitest';
import { lessons } from './lessons';
import { compileAndRun, sameOutput } from '@/features/editor/compilerExplorer';
import { casesFor, casePassed } from '@/features/editor/exerciseCases';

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
        for (const test of casesFor(ex)) {
          const run = await compileAndRun(ex.solution.code, test.stdin);
          expect(run.built, `não compilou (${test.label}):\n${run.buildOutput}`).toBe(true);
          expect(run.buildOutput, 'a solução de referência não deve gerar warnings').toBe('');
          expect(run.executed).toBe(true);
          expect(run.timedOut).toBe(false);
          expect(run.exitCode).toBe(0);
          expect(casePassed(run, test), `${test.label}: saída obtida:\n${run.stdout}`).toBe(true);
        }
      }, 240_000);

      it(`${lesson.id} · ${ex.id}: o código inicial ainda não resolve o exercício`, async () => {
        let solved = true;
        for (const test of casesFor(ex)) {
          const run = await compileAndRun(ex.starter, test.stdin);
          // Mesmo se houver warnings, um starter que já imprime todas as saídas não constitui exercício.
          if (!(run.built && run.executed && sameOutput(run.stdout, test.expectedStdout))) { solved = false; break; }
        }
        expect(solved, 'o código inicial já produz todas as saídas esperadas').toBe(false);
      }, 240_000);
    }
  }
});
