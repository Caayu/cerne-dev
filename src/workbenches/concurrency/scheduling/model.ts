/**
 * Escalonador didático: round-robin com uma fila única, núcleos iguais e tempo em unidades inteiras.
 * Tarefas alternam computar e esperar (I/O, streaming). Não é o escalonador de nenhum sistema operacional.
 */
export interface Task {
  name: string;
  /** Alterna computar (índices pares) e esperar (ímpares), em unidades. */
  segments: number[];
}
export interface Config {
  cores: number;
  quantum: number;
  /** Unidades que um núcleo gasta para passar a outra tarefa. */
  switchCost: number;
}
export type Activity = 'run' | 'ready' | 'wait' | 'switch' | 'done';
export interface Result {
  /** Por instante, a atividade de cada tarefa. */
  timeline: Activity[][];
  /** Por instante e núcleo, a tarefa (−1 ocioso) e se está trocando. */
  cores: { task: number; switching: boolean }[][];
  makespan: number;
  maxInProgress: number;
  maxSimultaneous: number;
  switches: number;
  busy: number;
  finish: number[];
}
export const TASK_SETS: { id: string; title: string; tasks: Task[] }[] = [
  { id: 'calculo', title: 'Quatro tarefas de cálculo', tasks: ['Física', 'Animação', 'IA', 'Áudio'].map((name) => ({ name, segments: [6] })) },
  { id: 'espera', title: 'Quatro tarefas que esperam o disco', tasks: ['Textura A', 'Textura B', 'Malha', 'Som'].map((name) => ({ name, segments: [1, 6, 1] })) },
  { id: 'misto', title: 'Carga de um nível', tasks: [{ name: 'Descompactar', segments: [5] }, { name: 'Ler disco', segments: [1, 8, 1] }, { name: 'Montar NPCs', segments: [3, 2, 3] }, { name: 'Navmesh', segments: [8] }, { name: 'Salvar', segments: [1, 4, 1] }] },
];
export const LIMIT = 400;

export function simulate(tasks: readonly Task[], c: Config): Result {
  const left = tasks.map((t) => [...t.segments]);
  const ready = tasks.map((_, i) => i);
  const waiting = new Set<number>();
  type Core = { task: number; used: number; last: number; switching: number };
  const cores: Core[] = Array.from({ length: c.cores }, () => ({ task: -1, used: 0, last: -1, switching: 0 }));
  const started = new Set<number>();
  const finish = tasks.map(() => 0);
  const timeline: Activity[][] = [];
  const coreLine: Result['cores'] = [];
  let switches = 0;
  let busy = 0;
  let maxInProgress = 0;
  let maxSimultaneous = 0;
  const alive = () => left.some((l) => l.length > 0);
  let time = 0;
  while (alive() && time < LIMIT) {
    // Núcleos livres pegam a próxima da fila, na ordem dos núcleos.
    for (const core of cores) {
      if (core.task >= 0 || !ready.length) continue;
      core.task = ready.shift()!;
      core.used = 0;
      if (core.last !== core.task) {
        if (core.last >= 0) {
          switches++;
          core.switching = c.switchCost;
        }
        core.last = core.task;
      }
    }
    for (const core of cores) if (core.task >= 0 && core.switching === 0) started.add(core.task);
    const running = cores.filter((k) => k.task >= 0 && k.switching === 0).map((k) => k.task);
    const switching = cores.filter((k) => k.task >= 0 && k.switching > 0).map((k) => k.task);
    timeline.push(tasks.map((_, i) => (!left[i].length ? 'done' : running.includes(i) ? 'run' : switching.includes(i) ? 'switch' : waiting.has(i) ? 'wait' : 'ready')));
    coreLine.push(cores.map((k) => ({ task: k.task, switching: k.switching > 0 })));
    maxSimultaneous = Math.max(maxSimultaneous, running.length);
    maxInProgress = Math.max(maxInProgress, [...started].filter((i) => left[i].length > 0).length);
    busy += running.length;
    // Quem já esperava avança; quem começa a esperar agora só conta no próximo instante.
    const woke: number[] = [];
    for (const i of [...waiting].sort((a, b) => a - b)) {
      left[i][0]--;
      if (left[i][0] === 0) {
        left[i].shift();
        waiting.delete(i);
        if (left[i].length) woke.push(i);
        else finish[i] = time + 1;
      }
    }
    const preempted: number[] = [];
    for (const core of cores) {
      if (core.task < 0) continue;
      if (core.switching > 0) {
        core.switching--;
        continue;
      }
      const i = core.task;
      left[i][0]--;
      core.used++;
      if (left[i][0] === 0) {
        left[i].shift();
        if (left[i].length) waiting.add(i);
        else finish[i] = time + 1;
        core.task = -1;
      } else if (core.used >= c.quantum) {
        preempted.push(i);
        core.task = -1;
      }
    }
    ready.push(...woke, ...preempted);
    time++;
  }
  return { timeline, cores: coreLine, makespan: time, maxInProgress, maxSimultaneous, switches, busy, finish };
}
