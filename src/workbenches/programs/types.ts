import type { Inline } from '@/content/schema';
import type { SuggestedBreakpoint } from '@/content/debugDemos';
import type { Expectation } from '../observed';

/** Programa C++ real ligado a um experimento. Compilado e depurado de verdade em `npm run verify:debugger`. */
export interface LabProgram {
  id: string;
  experiment: string;
  title: string;
  objective: Inline;
  /** Parâmetro usado quando o endereço não traz um. */
  defaultParam: string;
  /** Monta o programa para um parâmetro; `null` quando o parâmetro não é aceito. */
  build: (param: string) => ProgramSource | null;
  observe: Inline[];
  questions: Inline[];
}
export interface ProgramSource {
  files: { path: string; content: string }[];
  breakpoints: SuggestedBreakpoint[];
  /** O que o modelo (ou a regra da linguagem citada no experimento) prevê para a saída. */
  expected: Expectation[];
}

export const single = (content: string): ProgramSource['files'] => [{ path: 'main.cpp', content }];
/** Inteiro em uma faixa, ou null. */
export function intParam(param: string, min: number, max: number): number | null {
  if (!/^-?\d{1,6}$/.test(param)) return null;
  const n = Number(param);
  return n >= min && n <= max ? n : null;
}
export const fixed = (build: () => ProgramSource) => (param: string): ProgramSource | null => (param === '' ? build() : null);
