import type { Lesson } from '../schema';
import { lesson as cerneModernLesson0 } from './cpp-templates/lesson';
import { lesson as cerneModernLesson1 } from './cpp-lambdas-callables/lesson';
import { lesson as cerneModernLesson2 } from './cpp-value-categories/lesson';
import { lesson as cerneModernLesson3 } from './cpp-error-handling/lesson';
import { lesson as cerneModernLesson4 } from './cpp-generic-design/lesson';
import { lesson as cerneModernLesson5 } from './cpp-metaprogramming/lesson';
import { lesson as cerneModernLesson6 } from './cpp-memory-layout/lesson';
import { lesson as cerneModernLesson7 } from './cpp-allocators/lesson';
import { lesson as cerneModernLesson8 } from './cpp-data-oriented/lesson';
import { lesson as cerneModernLesson9 } from './cpp-concurrency/lesson';
import { lesson as cernePackLesson0 } from './cerne-intro-types/lesson';
import { lesson as cernePackLesson1 } from './cerne-intro-conditions/lesson';
import { lesson as cernePackLesson2 } from './cerne-intro-loops/lesson';
import { lesson as cernePackLesson3 } from './cerne-intro-functions/lesson';
import { lesson as cernePackLesson4 } from './cerne-intro-scope/lesson';
import { lesson as cernePackLesson5 } from './cerne-intro-objects/lesson';
import { lesson as cernePackLesson6 } from './cerne-intro-addresses/lesson';
import { lesson as cernePackLesson7 } from './cerne-intro-files/lesson';
import { lesson as cernePackLesson8 } from './cpp-functions-overloading/lesson';
import { lesson as cernePackLesson9 } from './cpp-const-correctness/lesson';
import { lesson as cernePackLesson10 } from './cpp-raii-ownership/lesson';
import { lesson as cernePackLesson11 } from './cpp-copy-move/lesson';
import { lesson as cernePackLesson12 } from './cpp-smart-pointers/lesson';
import { lesson as cernePackLesson13 } from './perf-frame-anatomy/lesson';
import { lesson as cernePackLesson14 } from './cpp-polymorphism-deep/lesson';
import { lesson as cernePackLesson15 } from './cpp-stl-containers/lesson';
import { lesson as cernePackLesson16 } from './cpp-undefined-behavior/lesson';
import { lesson as cernePackLesson17 } from './cpp-debugging-native/lesson';
import { lesson as cernePackLesson18 } from './perf-methodology/lesson';
import { lesson as cerneIntroFirstProgram } from './cerne-intro-first-program/lesson';
import { recommendedPath } from '../curriculum';
import { installedPackages } from '../packages/installed';
import { figureComponent, materializeLesson } from '../packages/materialize';
import { composeRevisions } from '../revisions/apply';
import { installedRevisions } from '../revisions/revised';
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
export const authoredLessons: Lesson[] = [
  cerneModernLesson0,
  cerneModernLesson1,
  cerneModernLesson2,
  cerneModernLesson3,
  cerneModernLesson4,
  cerneModernLesson5,
  cerneModernLesson6,
  cerneModernLesson7,
  cerneModernLesson8,
  cerneModernLesson9,
  cernePackLesson0,
  cernePackLesson1,
  cernePackLesson2,
  cernePackLesson3,
  cernePackLesson4,
  cernePackLesson5,
  cernePackLesson6,
  cernePackLesson7,
  cernePackLesson8,
  cernePackLesson9,
  cernePackLesson10,
  cernePackLesson11,
  cernePackLesson12,
  cernePackLesson13,
  cernePackLesson14,
  cernePackLesson15,
  cernePackLesson16,
  cernePackLesson17,
  cernePackLesson18,
  cerneIntroFirstProgram,
  cppBuildPipeline,
  cppTypesMemory,
  cppStackHeapLifetime,
  cppPointersReferences,
  cppClassesObjects,
  ueProjectAnatomy,
  ueActorsComponents,
  ueBlueprintCppBridge,
];

const registered: Lesson[] = [
  // Aulas escritas em TypeScript, com as revisões editoriais instaladas por cima (src/content/revisions).
  ...composeRevisions(authoredLessons, installedRevisions, figureComponent).lessons,
  // Aulas instaladas por pacotes editoriais (src/content/packages): dados validados, figuras declarativas.
  ...installedPackages.flatMap((p) => p.lessons.map(materializeLesson)),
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
