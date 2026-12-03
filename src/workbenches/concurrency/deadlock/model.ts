import { pick, rng } from '../../shared/rng';
import { advance, explore, runnable, start, type Exploration, type Program } from '../machine';

export type Scene = 'trade' | 'table';
export type Strategy = 'opposite' | 'ordered' | 'together' | 'single';
export interface Config {
  scene: Scene;
  strategy: Strategy;
  /** Participantes da mesa (a troca tem sempre 2). */
  seats: number;
}
export const STRATEGIES: { value: Strategy; label: string }[] = [
  { value: 'opposite', label: 'Cada um pega primeiro o seu' },
  { value: 'ordered', label: 'Ordem global de aquisição' },
  { value: 'together', label: 'Todos de uma vez (scoped_lock)' },
  { value: 'single', label: 'Um mutex para tudo' },
];
export const resources = (c: Config): string[] => (c.strategy === 'single' ? ['geral'] : c.scene === 'trade' ? ['mochila 1', 'mochila 2'] : Array.from({ length: c.seats }, (_, i) => `garfo ${i + 1}`));

export function programs(c: Config): Program[] {
  const list = resources(c);
  const people = c.scene === 'trade' ? 2 : c.seats;
  return Array.from({ length: people }, (_, i): Program => {
    const use: Program[number] = { step: { op: 'rmw', v: 'trocas', k: 1 }, text: c.scene === 'trade' ? 'move o item' : 'usa os dois garfos' };
    if (c.strategy === 'single') return [{ step: { op: 'lock', m: 'geral' }, text: 'lock(geral)' }, use, { step: { op: 'unlock', m: 'geral' }, text: 'unlock(geral)' }];
    const a = list[i];
    const b = list[(i + 1) % list.length];
    const [first, second] = c.strategy === 'ordered' && list.indexOf(b) < list.indexOf(a) ? [b, a] : [a, b];
    const take: Program =
      c.strategy === 'together'
        ? [{ step: { op: 'lockAll', ms: [a, b] }, text: `scoped_lock(${a}, ${b})` }]
        : [
            { step: { op: 'lock', m: first }, text: `lock(${first})` },
            { step: { op: 'lock', m: second }, text: `lock(${second})` },
          ];
    return [...take, use, { step: { op: 'unlock', m: second }, text: `unlock(${second})` }, { step: { op: 'unlock', m: first }, text: `unlock(${first})` }];
  });
}
export const VARS = { trocas: 0 };

const memo = new Map<string, Exploration>();
export function exploration(c: Config): Exploration {
  const key = JSON.stringify([c.scene, c.strategy, c.scene === 'trade' ? 2 : c.seats]);
  let e = memo.get(key);
  if (!e) memo.set(key, (e = explore(programs(c), VARS)));
  return e;
}
/** Maior número de threads dentro da região protegida ao mesmo tempo, entre todos os estados alcançáveis. */
export function maxInside(c: Config): number {
  const p = programs(c);
  const seen = new Set<string>();
  const queue = [start(p, VARS)];
  let best = 0;
  for (let m = queue.pop(); m; m = queue.pop()) {
    const key = JSON.stringify([m.pc, Object.entries(m.owner).sort()]);
    if (seen.has(key)) continue;
    seen.add(key);
    best = Math.max(best, m.pc.filter((at, t) => p[t][at]?.step.op === 'rmw').length);
    for (const t of runnable(p, m)) queue.push(advance(p, m, t));
  }
  return best;
}
export function complete(c: Config, schedule: readonly number[], seed: number): number[] {
  const p = programs(c);
  const random = rng(seed);
  const out: number[] = [];
  let m = start(p, VARS);
  for (const t of schedule) {
    if (!runnable(p, m).includes(t)) continue;
    m = advance(p, m, t);
    out.push(t);
  }
  for (let can = runnable(p, m); can.length; can = runnable(p, m)) {
    const t = can[pick(random, can.length)];
    m = advance(p, m, t);
    out.push(t);
  }
  return out;
}
