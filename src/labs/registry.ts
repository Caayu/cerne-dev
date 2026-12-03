import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { LabMeta } from './types';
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
];

export const labById = new Map(labs.map((l) => [l.id, l]));
