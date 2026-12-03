import type { Lesson } from '../schema';
import { stubById } from '../curriculum';

export const PLACEHOLDER_MARK = '__placeholder__';

/**
 * Aula ainda não escrita. Existe apenas para o registro compilar enquanto uma
 * aula está em produção; o teste de integridade (content.test.ts) falha se
 * alguma aula registrada ainda for um placeholder.
 */
export function placeholderLesson(id: string): Lesson {
  const stub = stubById.get(id);
  if (!stub) throw new Error(`Aula ${id} não existe no currículo`);
  return {
    id,
    areaId: stub.areaId,
    title: stub.title,
    subtitle: PLACEHOLDER_MARK,
    tier: stub.tier,
    layers: stub.layers,
    duration: 0,
    objectives: [],
    prerequisites: [],
    concepts: [],
    sections: [],
    mistakes: [],
    comprehension: [],
    exercises: [],
    unrealTasks: [],
    challenges: [],
    mastery: [],
    summary: [],
    flashcards: [],
    glossary: [],
    references: [],
  };
}
