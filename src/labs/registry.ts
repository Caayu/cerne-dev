import { createElement, lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { installedPackages } from '@/content/packages/installed';
import type { PackageLab } from '@/content/packages/format';
import type { LabMeta } from './types';
import { meta as cerneModernLab0 } from './cpp-templates-lab/meta';
import { meta as cerneModernLab1 } from './cpp-lambdas-callables-lab/meta';
import { meta as cerneModernLab2 } from './cpp-value-categories-lab/meta';
import { meta as cerneModernLab3 } from './cpp-error-handling-lab/meta';
import { meta as cerneModernLab4 } from './cpp-generic-design-lab/meta';
import { meta as cerneModernLab5 } from './cpp-metaprogramming-lab/meta';
import { meta as cerneModernLab6 } from './cpp-memory-layout-lab/meta';
import { meta as cerneModernLab7 } from './cpp-allocators-lab/meta';
import { meta as cerneModernLab8 } from './cpp-data-oriented-lab/meta';
import { meta as cerneModernLab9 } from './cpp-concurrency-lab/meta';
import { meta as cernePackLab0 } from './cerne-intro-types-trace/meta';
import { meta as cernePackLab1 } from './cerne-intro-conditions-trace/meta';
import { meta as cernePackLab2 } from './cerne-intro-loops-trace/meta';
import { meta as cernePackLab3 } from './cerne-intro-functions-trace/meta';
import { meta as cernePackLab4 } from './cerne-intro-scope-trace/meta';
import { meta as cernePackLab5 } from './cerne-intro-objects-trace/meta';
import { meta as cernePackLab6 } from './cerne-intro-addresses-trace/meta';
import { meta as cernePackLab7 } from './cerne-intro-files-trace/meta';
import { meta as cernePackLab8 } from './cpp-functions-overloading-trace/meta';
import { meta as cernePackLab9 } from './cpp-const-correctness-trace/meta';
import { meta as cernePackLab10 } from './cpp-raii-ownership-trace/meta';
import { meta as cernePackLab11 } from './cpp-copy-move-trace/meta';
import { meta as cernePackLab12 } from './cpp-smart-pointers-trace/meta';
import { meta as cernePackLab13 } from './perf-frame-anatomy-trace/meta';
import { meta as cernePackLab14 } from './cpp-polymorphism-deep-trace/meta';
import { meta as cernePackLab15 } from './cpp-stl-containers-trace/meta';
import { meta as cernePackLab16 } from './cpp-undefined-behavior-trace/meta';
import { meta as cernePackLab17 } from './cpp-debugging-native-trace/meta';
import { meta as cernePackLab18 } from './perf-methodology-trace/meta';
import { meta as introTrace } from './cerne-intro-trace/meta';
import { meta as buildPipeline } from './build-pipeline/meta';
import { meta as bitInspector } from './bit-inspector/meta';
import { meta as structLayout } from './struct-layout/meta';
import { meta as memoryMachine } from './memory-machine/meta';
import { meta as pointerBench } from './pointer-bench/meta';
import { meta as objectLifecycle } from './object-lifecycle/meta';
import { meta as projectExplorer } from './project-explorer/meta';
import { meta as actorComposer } from './actor-composer/meta';
import { meta as actorLifecycle } from './actor-lifecycle/meta';
import { meta as reflectionBridge } from './reflection-bridge/meta';

export interface RegisteredLab extends LabMeta {
  Component: LazyExoticComponent<ComponentType>;
}

/**
 * Registro dos laboratórios. Para adicionar um:
 *   1. crie src/labs/<id>/meta.ts (LabMeta) e src/labs/<id>/index.tsx (export default);
 *   2. acrescente uma linha abaixo;
 *   3. referencie-o em uma aula com { type: 'lab', labId: '<id>' }.
 */
export const labs: RegisteredLab[] = [
  { ...cerneModernLab0, Component: lazy(() => import('./cpp-templates-lab')) },
  { ...cerneModernLab1, Component: lazy(() => import('./cpp-lambdas-callables-lab')) },
  { ...cerneModernLab2, Component: lazy(() => import('./cpp-value-categories-lab')) },
  { ...cerneModernLab3, Component: lazy(() => import('./cpp-error-handling-lab')) },
  { ...cerneModernLab4, Component: lazy(() => import('./cpp-generic-design-lab')) },
  { ...cerneModernLab5, Component: lazy(() => import('./cpp-metaprogramming-lab')) },
  { ...cerneModernLab6, Component: lazy(() => import('./cpp-memory-layout-lab')) },
  { ...cerneModernLab7, Component: lazy(() => import('./cpp-allocators-lab')) },
  { ...cerneModernLab8, Component: lazy(() => import('./cpp-data-oriented-lab')) },
  { ...cerneModernLab9, Component: lazy(() => import('./cpp-concurrency-lab')) },
  { ...cernePackLab0, Component: lazy(() => import('./cerne-intro-types-trace')) },
  { ...cernePackLab1, Component: lazy(() => import('./cerne-intro-conditions-trace')) },
  { ...cernePackLab2, Component: lazy(() => import('./cerne-intro-loops-trace')) },
  { ...cernePackLab3, Component: lazy(() => import('./cerne-intro-functions-trace')) },
  { ...cernePackLab4, Component: lazy(() => import('./cerne-intro-scope-trace')) },
  { ...cernePackLab5, Component: lazy(() => import('./cerne-intro-objects-trace')) },
  { ...cernePackLab6, Component: lazy(() => import('./cerne-intro-addresses-trace')) },
  { ...cernePackLab7, Component: lazy(() => import('./cerne-intro-files-trace')) },
  { ...cernePackLab8, Component: lazy(() => import('./cpp-functions-overloading-trace')) },
  { ...cernePackLab9, Component: lazy(() => import('./cpp-const-correctness-trace')) },
  { ...cernePackLab10, Component: lazy(() => import('./cpp-raii-ownership-trace')) },
  { ...cernePackLab11, Component: lazy(() => import('./cpp-copy-move-trace')) },
  { ...cernePackLab12, Component: lazy(() => import('./cpp-smart-pointers-trace')) },
  { ...cernePackLab13, Component: lazy(() => import('./perf-frame-anatomy-trace')) },
  { ...cernePackLab14, Component: lazy(() => import('./cpp-polymorphism-deep-trace')) },
  { ...cernePackLab15, Component: lazy(() => import('./cpp-stl-containers-trace')) },
  { ...cernePackLab16, Component: lazy(() => import('./cpp-undefined-behavior-trace')) },
  { ...cernePackLab17, Component: lazy(() => import('./cpp-debugging-native-trace')) },
  { ...cernePackLab18, Component: lazy(() => import('./perf-methodology-trace')) },
  { ...introTrace, Component: lazy(() => import('./cerne-intro-trace')) },
  { ...buildPipeline, Component: lazy(() => import('./build-pipeline')) },
  { ...bitInspector, Component: lazy(() => import('./bit-inspector')) },
  { ...structLayout, Component: lazy(() => import('./struct-layout')) },
  { ...memoryMachine, Component: lazy(() => import('./memory-machine')) },
  { ...pointerBench, Component: lazy(() => import('./pointer-bench')) },
  { ...objectLifecycle, Component: lazy(() => import('./object-lifecycle')) },
  { ...projectExplorer, Component: lazy(() => import('./project-explorer')) },
  { ...actorComposer, Component: lazy(() => import('./actor-composer')) },
  { ...actorLifecycle, Component: lazy(() => import('./actor-lifecycle')) },
  { ...reflectionBridge, Component: lazy(() => import('./reflection-bridge')) },
  ...installedPackages.flatMap((p) => p.labs.map(packageLab)),
];

/** Laboratório de pacote: só rastreamento guiado, desenhado pelo mesmo GuidedTrace das aulas escritas aqui. */
function packageLab({ id, title, lessonId, objective, simplification, experiments, cases }: PackageLab): RegisteredLab {
  return {
    id,
    title,
    lessonId,
    objective,
    simplification,
    experiments,
    Component: lazy(async () => {
      const { GuidedTrace } = await import('./cerne-content-kit/GuidedTrace');
      return { default: () => createElement(GuidedTrace, { cases }) };
    }),
  };
}

export const labById = new Map(labs.map((l) => [l.id, l]));
