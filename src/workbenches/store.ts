import { create } from 'zustand';
import type { Progress } from './investigation';
import type { ObservedRun } from './observed';
import type { Observation } from './types';

/**
 * Estado efêmero dos Workbenches: sobrevive à navegação (ir ao Debugger e voltar), e não ao
 * recarregamento. Não entra no IndexedDB, não altera progresso e não gera domínio.
 */
interface WorkbenchStore {
  states: Record<string, object>;
  /** Por `experimento/investigação`. */
  progress: Record<string, Progress>;
  active: Record<string, string>;
  pinned: Record<string, Observation>;
  runs: ObservedRun[];
  setState: (experiment: string, state: object) => void;
  setProgress: (key: string, progress: Progress) => void;
  setActive: (experiment: string, investigation: string) => void;
  pin: (experiment: string, observation: Observation | null) => void;
  addRun: (run: ObservedRun) => void;
}

const MAX_RUNS = 24;
export const sameRun = (a: ObservedRun, b: ObservedRun): boolean => a.program === b.program && a.param === b.param && a.modality === b.modality && a.target === b.target && a.flags === b.flags && a.compiler === b.compiler;

export const useWorkbench = create<WorkbenchStore>()((set) => ({
  states: {},
  progress: {},
  active: {},
  pinned: {},
  runs: [],
  setState: (experiment, state) => set((s) => ({ states: { ...s.states, [experiment]: state } })),
  setProgress: (key, progress) => set((s) => ({ progress: { ...s.progress, [key]: progress } })),
  setActive: (experiment, investigation) => set((s) => ({ active: { ...s.active, [experiment]: investigation } })),
  pin: (experiment, observation) =>
    set((s) => {
      const pinned = { ...s.pinned };
      if (observation) pinned[experiment] = observation;
      else delete pinned[experiment];
      return { pinned };
    }),
  // Repetir a mesma execução substitui a anterior; execuções diferentes ficam lado a lado.
  addRun: (run) => set((s) => ({ runs: [run, ...s.runs.filter((r) => !sameRun(r, run))].slice(0, MAX_RUNS) })),
}));
