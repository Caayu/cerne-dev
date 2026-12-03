import type { GlossaryTerm } from './schema';
import { lessons } from './lessons';

export interface IndexedTerm extends GlossaryTerm {
  lessonId: string;
  lessonTitle: string;
}

let cache: { list: IndexedTerm[]; byId: Map<string, IndexedTerm> } | null = null;

/**
 * O glossário é derivado das aulas: cada aula declara os termos que ensina.
 * Calculado sob demanda para não depender da ordem de avaliação dos módulos.
 */
function build() {
  if (cache) return cache;
  const byId = new Map<string, IndexedTerm>();
  for (const lesson of lessons) {
    for (const term of lesson.glossary) {
      if (!byId.has(term.id)) byId.set(term.id, { ...term, lessonId: lesson.id, lessonTitle: lesson.title });
    }
  }
  const list = [...byId.values()].sort((a, b) => a.term.localeCompare(b.term, 'pt-BR', { sensitivity: 'base' }));
  cache = { list, byId };
  return cache;
}

export function glossaryTerms(): IndexedTerm[] {
  return build().list;
}

export function getTerm(id: string): IndexedTerm | undefined {
  return build().byId.get(id);
}
