import type { Value } from './types';

/**
 * Resultado observado em execução real. Os programas dos Workbenches escrevem linhas `chave = valor`;
 * esta é a única interpretação feita da saída, e ela nunca é produzida pela plataforma.
 */

export type Modality = 'debugger' | 'compiler-explorer' | 'cerne-sandbox' | 'cerne-native';
export const MODALITY: Record<Modality, string> = { debugger: 'Debugger Workbench', 'compiler-explorer': 'Compiler Explorer', 'cerne-sandbox': 'Cerne Sandbox', 'cerne-native': 'Cerne Native' };

export interface ObservedRun {
  program: string;
  param: string;
  modality: Modality;
  stdout: string;
  exitCode: number | null;
  compiler: string;
  target: string;
  flags: string;
  /** O código executado foi editado pelo aluno: a comparação com o modelo não vale. */
  edited: boolean;
  at: number;
}

export interface Expectation {
  key: string;
  label: string;
  value: number | string;
  /** Diferença aceita entre números (impressão arredondada). */
  tolerance?: number;
}

export function parseObserved(stdout: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of stdout.split('\n')) {
    const m = line.match(/^([A-Za-z][\w .>→-]*?) = (.*)$/);
    if (m) out.set(m[1], m[2].trim());
  }
  return out;
}

export interface Comparison {
  key: string;
  label: string;
  expected: Value;
  observed: string | null;
  verdict: 'equal' | 'different' | 'missing';
}
export function compare(expected: Expectation[], stdout: string): Comparison[] {
  const seen = parseObserved(stdout);
  return expected.map(({ key, label, value, tolerance = 0 }) => {
    const observed = seen.get(key) ?? null;
    if (observed === null) return { key, label, expected: value, observed, verdict: 'missing' };
    const same = typeof value === 'number' ? observed !== '' && Math.abs(Number(observed) - value) <= tolerance + 1e-12 : observed === value;
    return { key, label, expected: value, observed, verdict: same ? 'equal' : 'different' };
  });
}
/** Linhas que o programa escreveu e o modelo não previu. */
export const unpredicted = (expected: Expectation[], stdout: string): [string, string][] => [...parseObserved(stdout)].filter(([k]) => !expected.some((e) => e.key === k));
