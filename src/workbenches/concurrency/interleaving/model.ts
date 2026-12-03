import { rng, pick } from '../../shared/rng';
import { advance, explore, runnable, start, type Exploration, type Program } from '../machine';

export type Scenario = 'counter' | 'gold';
export type Protection = 'none' | 'atomic' | 'fetch' | 'cas' | 'mutex';
export interface Config {
  scenario: Scenario;
  protection: Protection;
  threads: number;
  /** Incrementos por thread (contador). */
  times: number;
}
export const GOLD = 100;
export const PRICE = 70;

export const PROTECTIONS: Record<Scenario, { value: Protection; label: string }[]> = {
  counter: [
    { value: 'none', label: 'int, sem proteção' },
    { value: 'atomic', label: 'atomic, load() e store() separados' },
    { value: 'fetch', label: 'atomic, fetch_add' },
    { value: 'cas', label: 'atomic, compare_exchange' },
    { value: 'mutex', label: 'std::mutex' },
  ],
  gold: [
    { value: 'none', label: 'int, sem proteção' },
    { value: 'atomic', label: 'atomic: load(), if, fetch_sub' },
    { value: 'cas', label: 'atomic, compare_exchange' },
    { value: 'mutex', label: 'std::mutex' },
  ],
};

function thread(c: Config): Program {
  const p: Program = [];
  if (c.scenario === 'counter') {
    for (let i = 0; i < c.times; i++) {
      const base = p.length;
      switch (c.protection) {
        case 'fetch':
          p.push({ step: { op: 'rmw', v: 'kills', k: 1 }, text: 'kills.fetch_add(1)' });
          break;
        case 'cas':
          p.push({ step: { op: 'load', reg: 'r', v: 'kills' }, text: 'r = kills.load()' }, { step: { op: 'cas', v: 'kills', expected: 'r', k: 1, retry: base + 1 }, text: 'compare_exchange(r, r + 1)' });
          break;
        case 'mutex':
          p.push({ step: { op: 'lock', m: 'm' }, text: 'm.lock()' }, { step: { op: 'load', reg: 'r', v: 'kills' }, text: 'r = kills' }, { step: { op: 'add', reg: 'r', k: 1 }, text: 'r = r + 1' }, { step: { op: 'store', reg: 'r', v: 'kills' }, text: 'kills = r' }, { step: { op: 'unlock', m: 'm' }, text: 'm.unlock()' });
          break;
        default: {
          const a = c.protection === 'atomic';
          p.push({ step: { op: 'load', reg: 'r', v: 'kills' }, text: a ? 'r = kills.load()' : 'r = kills' }, { step: { op: 'add', reg: 'r', k: 1 }, text: 'r = r + 1' }, { step: { op: 'store', reg: 'r', v: 'kills' }, text: a ? 'kills.store(r)' : 'kills = r' });
        }
      }
    }
    return p;
  }
  const load = (text: string): Program[number] => ({ step: { op: 'load', reg: 'r', v: 'gold' }, text });
  const check = (to: number): Program[number] => ({ step: { op: 'less', reg: 'r', k: PRICE, to }, text: `se r < ${PRICE}: desiste` });
  const bought: Program[number] = { step: { op: 'rmw', v: 'items', k: 1 }, text: 'items.fetch_add(1)' };
  switch (c.protection) {
    case 'none':
      return [load('r = gold'), check(5), { step: { op: 'add', reg: 'r', k: -PRICE }, text: `r = r - ${PRICE}` }, { step: { op: 'store', reg: 'r', v: 'gold' }, text: 'gold = r' }, bought];
    case 'mutex':
      return [{ step: { op: 'lock', m: 'm' }, text: 'm.lock()' }, load('r = gold'), check(6), { step: { op: 'add', reg: 'r', k: -PRICE }, text: `r = r - ${PRICE}` }, { step: { op: 'store', reg: 'r', v: 'gold' }, text: 'gold = r' }, bought, { step: { op: 'unlock', m: 'm' }, text: 'm.unlock()' }];
    case 'cas':
      return [load('r = gold.load()'), check(4), { step: { op: 'cas', v: 'gold', expected: 'r', k: -PRICE, retry: 1 }, text: `compare_exchange(r, r - ${PRICE})` }, bought];
    default:
      return [load('r = gold.load()'), check(4), { step: { op: 'rmw', v: 'gold', k: -PRICE }, text: `gold.fetch_sub(${PRICE})` }, bought];
  }
}
export const programs = (c: Config): Program[] => Array.from({ length: c.threads }, () => thread(c));
export const variables = (c: Config): Record<string, number> => (c.scenario === 'counter' ? { kills: 0 } : { gold: GOLD, items: 0 });
export const correct = (c: Config, vars: Record<string, number>): boolean => (c.scenario === 'counter' ? vars.kills === c.threads * c.times : vars.gold >= 0 && vars.gold === GOLD - PRICE * vars.items);

const memo = new Map<string, Exploration>();
export function exploration(c: Config): Exploration {
  const key = JSON.stringify([c.scenario, c.protection, c.threads, c.scenario === 'counter' ? c.times : 1]);
  let e = memo.get(key);
  if (!e) memo.set(key, (e = explore(programs(c), variables(c))));
  return e;
}
/** Completa a agenda com escolhas sorteadas pela seed. */
export function complete(c: Config, schedule: readonly number[], seed: number): number[] {
  const p = programs(c);
  const random = rng(seed);
  let m = start(p, variables(c));
  const out: number[] = [];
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
