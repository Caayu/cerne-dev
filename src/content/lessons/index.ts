import type { Lesson } from '../schema';
import { recommendedPath } from '../curriculum';
import { lesson as cppBuildPipeline } from './cpp-build-pipeline/lesson';
import { lesson as cppTypesMemory } from './cpp-types-memory/lesson';
import { lesson as cppStackHeapLifetime } from './cpp-stack-heap-lifetime/lesson';
import { lesson as cppPointersReferences } from './cpp-pointers-references/lesson';
import { lesson as cppClassesObjects } from './cpp-classes-objects/lesson';
import { lesson as ueProjectAnatomy } from './ue-project-anatomy/lesson';
import { lesson as ueActorsComponents } from './ue-actors-components/lesson';
import { lesson as ueBlueprintCppBridge } from './ue-blueprint-cpp-bridge/lesson';

/**
 * Registro das aulas produzidas. Uma aula do currículo (curriculum.ts) só é
 * considerada disponível se estiver aqui.
 *
 * Para registrar uma aula nova: crie src/content/lessons/<id>/lesson.ts
 * exportando `lesson`, importe-a acima e acrescente-a à lista.
 */
const registered: Lesson[] = [
  cppBuildPipeline,
  cppTypesMemory,
  cppStackHeapLifetime,
  cppPointersReferences,
  cppClassesObjects,
  ueProjectAnatomy,
  ueActorsComponents,
  ueBlueprintCppBridge,
];

/** Aulas na ordem da trilha recomendada. */
export const lessons: Lesson[] = [...registered].sort((a, b) => order(a.id) - order(b.id));

function order(id: string): number {
  const i = recommendedPath.indexOf(id);
  return i === -1 ? Number.MAX_SAFE_INTEGER : i;
}

export const lessonById = new Map(lessons.map((l) => [l.id, l]));

export function getLesson(id: string): Lesson | undefined {
  return lessonById.get(id);
}

export function isAvailable(id: string): boolean {
  return lessonById.has(id);
}
