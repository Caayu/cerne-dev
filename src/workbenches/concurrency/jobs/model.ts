import { pick, rng } from '../../shared/rng';

/**
 * Fila de jobs com dependências: list scheduling sem preempção, workers iguais, custo zero de distribuição.
 * Não é o job system de nenhuma engine.
 */
export interface Job {
  name: string;
  duration: number;
  /** Índices dos jobs que precisam terminar antes. */
  deps: number[];
}
export type Queue = 'fifo' | 'lifo' | 'critical';
export interface Span {
  job: number;
  worker: number;
  start: number;
  end: number;
}
export interface Result {
  spans: Span[];
  makespan: number;
  work: number;
  /** Maior caminho de dependências; null se há ciclo. */
  path: number[] | null;
  span: number | null;
  /** Um ciclo de dependências, se existe. */
  cycle: number[] | null;
  /** Jobs que nunca ficaram prontos. */
  blocked: number[];
  /** Por job, quando ficou pronto. */
  ready: (number | null)[];
}

export function findCycle(jobs: readonly Job[]): number[] | null {
  const color = jobs.map(() => 0);
  const path: number[] = [];
  const visit = (i: number): number[] | null => {
    color[i] = 1;
    path.push(i);
    for (const d of jobs[i].deps) {
      if (color[d] === 1) return path.slice(path.indexOf(d)).reverse();
      if (color[d] === 0) {
        const c = visit(d);
        if (c) return c;
      }
    }
    color[i] = 2;
    path.pop();
    return null;
  };
  for (let i = 0; i < jobs.length; i++) if (color[i] === 0) {
    const c = visit(i);
    if (c) return c;
  }
  return null;
}
/** Para cada job, a duração do maior caminho que começa nele (inclusive). Só em grafos sem ciclo. */
export function tails(jobs: readonly Job[]): number[] {
  const out: (number | undefined)[] = jobs.map(() => undefined);
  const next = jobs.map((_, i) => jobs.flatMap((j, k) => (j.deps.includes(i) ? [k] : [])));
  const of = (i: number): number => (out[i] ??= jobs[i].duration + Math.max(0, ...next[i].map(of)));
  return jobs.map((_, i) => of(i));
}

export function simulate(jobs: readonly Job[], workers: number, queue: Queue): Result {
  const cycle = findCycle(jobs);
  const tail = cycle ? jobs.map((j) => j.duration) : tails(jobs);
  const pending = jobs.map((j) => new Set(j.deps).size);
  const ready: (number | null)[] = jobs.map(() => null);
  const line: number[] = [];
  const free = Array.from({ length: workers }, (_, i) => i);
  const running: Span[] = [];
  const spans: Span[] = [];
  jobs.forEach((_, i) => {
    if (pending[i] === 0) {
      ready[i] = 0;
      line.push(i);
    }
  });
  let time = 0;
  for (;;) {
    while (free.length && line.length) {
      const at = queue === 'fifo' ? 0 : queue === 'lifo' ? line.length - 1 : line.reduce((best, j, i) => (tail[j] > tail[line[best]] ? i : best), 0);
      const [job] = line.splice(at, 1);
      free.sort((a, b) => a - b);
      const span = { job, worker: free.shift()!, start: time, end: time + jobs[job].duration };
      running.push(span);
      spans.push(span);
    }
    if (!running.length) break;
    time = Math.min(...running.map((s) => s.end));
    const ended = running.filter((s) => s.end === time).sort((a, b) => a.job - b.job);
    const fresh: number[] = [];
    for (const s of ended) {
      running.splice(running.indexOf(s), 1);
      free.push(s.worker);
      jobs.forEach((j, k) => {
        if (j.deps.includes(s.job) && --pending[k] === 0) fresh.push(k);
      });
    }
    // Os que ficam prontos no mesmo instante entram na ordem em que foram declarados.
    for (const k of fresh.sort((x, y) => x - y)) {
      ready[k] = time;
      line.push(k);
    }
  }
  let path: number[] | null = null;
  if (!cycle && jobs.length) {
    let at = tail.indexOf(Math.max(...tail));
    path = [at];
    for (;;) {
      const nexts = jobs.flatMap((j, k) => (j.deps.includes(at) ? [k] : []));
      if (!nexts.length) break;
      at = nexts.reduce((best, k) => (tail[k] > tail[best] ? k : best));
      path.push(at);
    }
  }
  const done = new Set(spans.map((s) => s.job));
  return { spans, makespan: time, work: jobs.reduce((s, j) => s + j.duration, 0), path, span: path ? path.reduce((s, i) => s + jobs[i].duration, 0) : null, cycle, blocked: jobs.flatMap((_, i) => (done.has(i) ? [] : [i])), ready };
}

/** Limites de Graham para list scheduling: max(T1/p, T∞) ≤ Tp ≤ T1/p + T∞·(p−1)/p. */
export const bounds = (work: number, span: number, p: number): { lower: number; upper: number } => ({ lower: Math.max(Math.ceil(work / p), span), upper: work / p + (span * (p - 1)) / p });

const g = (list: [string, number, number[]?][]): Job[] => list.map(([name, duration, deps = []]) => ({ name, duration, deps }));
export interface Preset {
  id: string;
  title: string;
  jobs: Job[];
}
export const PRESETS: Preset[] = [
  {
    id: 'frame',
    title: 'Um frame de jogo',
    jobs: g([
      ['Input', 1],
      ['IA', 5, [0]],
      ['Física', 4, [0]],
      ['Animação', 6, [1, 2]],
      ['Partículas', 3, [2]],
      ['Áudio', 2, [0]],
      ['Culling', 2, [3]],
      ['Render', 5, [4, 6]],
    ]),
  },
  { id: 'lotes', title: 'Oito lotes de NPCs e uma fusão', jobs: g([...Array.from({ length: 8 }, (_, i): [string, number] => [`Lote ${i + 1}`, 3]), ['Fusão', 2, [0, 1, 2, 3, 4, 5, 6, 7]]]) },
  { id: 'cadeia', title: 'Cadeia: um depende do outro', jobs: g(Array.from({ length: 6 }, (_, i): [string, number, number[]] => [`Etapa ${i + 1}`, 2, i ? [i - 1] : []])) },
  {
    id: 'prioridade',
    title: 'Um job longo no fim da fila',
    jobs: g([...Array.from({ length: 6 }, (_, i): [string, number] => [`Curto ${i + 1}`, 2]), ['Longo', 8]]),
  },
  {
    // Exemplo clássico de Graham (1969), com 3 workers.
    id: 'anomalia',
    title: 'Grafo com anomalia (Graham)',
    jobs: g([['J1', 3], ['J2', 2], ['J3', 2], ['J4', 2], ['J5', 4, [3]], ['J6', 4, [3]], ['J7', 4, [3]], ['J8', 4, [3]], ['J9', 9, [0]]]),
  },
];
/** Grafo sorteado: cada job só depende de anteriores, então nunca há ciclo. */
export function randomJobs(seed: number): Job[] {
  const random = rng(seed);
  return Array.from({ length: 10 }, (_, i) => ({ name: `J${i + 1}`, duration: 1 + pick(random, 6), deps: Array.from({ length: i }, (_, k) => k).filter(() => random() < 0.22) }));
}
