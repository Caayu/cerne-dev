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
  /**
   * Previsão para a plataforma em que o programa de fato rodou, quando ela depende da ABI (por exemplo, `long` tem
   * 8 bytes em LP64 e 4 no Windows x64). Sem ela, vale `expected`.
   */
  expectedFor?: (target: string) => Expectation[];
}

/** A previsão que deve ser comparada com uma execução neste alvo (`win32 x64`, `linux x86_64`, `x86-64 Linux`…). */
export const expectationsFor = (source: ProgramSource, target: string): Expectation[] => source.expectedFor?.(target) ?? source.expected;

/**
 * ABI de dados de 64 bits de um alvo descrito em texto. Windows x64 usa LLP64; Linux e macOS de 64 bits, LP64.
 * Os alvos que a Cerne executa são todos de 64 bits.
 */
export const dataModelOf = (target: string): 'lp64' | 'llp64' => (/win32|windows|msvc/i.test(target) ? 'llp64' : 'lp64');

export const single = (content: string): ProgramSource['files'] => [{ path: 'main.cpp', content }];
/** Inteiro em uma faixa, ou null. */
export function intParam(param: string, min: number, max: number): number | null {
  if (!/^-?\d{1,6}$/.test(param)) return null;
  const n = Number(param);
  return n >= min && n <= max ? n : null;
}
export const fixed = (build: () => ProgramSource) => (param: string): ProgramSource | null => (param === '' ? build() : null);
