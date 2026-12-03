import type { Inline } from '../schema';

/** Breakpoint sugerido: a linha é achada pelo trecho, que aparece uma única vez no arquivo. */
export interface SuggestedBreakpoint {
  file: string;
  at: string;
  why: Inline;
}

/** Programa demonstrativo do Debugger Workbench. Independe das aulas e não gera domínio. */
export interface DebugDemo {
  id: string;
  title: string;
  objective: Inline;
  files: { path: string; content: string }[];
  stdin?: string;
  breakpoints: SuggestedBreakpoint[];
  observe: Inline[];
  questions: Inline[];
}

/** Linha (1-based) de um breakpoint sugerido. */
export function suggestedLine(demo: Pick<DebugDemo, 'id' | 'files'>, b: SuggestedBreakpoint): number {
  const file = demo.files.find((f) => f.path === b.file);
  if (!file) throw new Error(`${demo.id}: ${b.file} não existe`);
  const hits = file.content.split('\n').flatMap((text, i) => (text.includes(b.at) ? [i + 1] : []));
  if (hits.length !== 1) throw new Error(`${demo.id}: “${b.at}” aparece ${hits.length} vezes em ${b.file}`);
  return hits[0];
}
