import { pick, rng, shuffled } from '../../shared/rng';

/**
 * Cache associativa por conjunto, um nível, alocando em leitura e em escrita. Conta acertos e faltas;
 * não tem latência, prefetch, TLB, hierarquia nem coerência.
 */
export type Policy = 'lru' | 'fifo' | 'random';
export interface CacheConfig {
  /** Bytes por linha (potência de dois). */
  line: number;
  sets: number;
  ways: number;
  policy: Policy;
  /** Só a política aleatória usa. */
  seed: number;
}
export interface Access {
  address: number;
  label: string;
}
export type MissKind = 'compulsory' | 'capacity' | 'conflict';
export interface Step {
  access: Access;
  /** Número da linha de memória (endereço ÷ linha). */
  block: number;
  set: number;
  tag: number;
  way: number;
  hit: boolean;
  evicted: number | null;
  kind: MissKind | null;
}
export interface Slot {
  block: number;
  /** Instante do último uso (LRU) e da entrada (FIFO). */
  used: number;
  entered: number;
}
export interface Simulation {
  steps: Step[];
  /** Conteúdo depois do último passo. */
  sets: (Slot | null)[][];
}

export const capacity = (c: CacheConfig): number => c.line * c.sets * c.ways;
export const locate = (c: CacheConfig, address: number): { block: number; set: number; tag: number; offset: number } => {
  const block = Math.floor(address / c.line);
  return { block, set: block % c.sets, tag: Math.floor(block / c.sets), offset: address % c.line };
};

export function simulate(c: CacheConfig, accesses: readonly Access[]): Simulation {
  const random = rng(c.seed);
  const sets: (Slot | null)[][] = Array.from({ length: c.sets }, () => Array.from({ length: c.ways }, () => null));
  const seen = new Set<number>();
  // Sombra totalmente associativa com LRU e a mesma capacidade: separa capacidade de conflito (3C).
  const shadow = new Map<number, true>();
  const lines = c.sets * c.ways;
  const steps = accesses.map((access, time): Step => {
    const { block, set, tag } = locate(c, access.address);
    const slots = sets[set];
    const inShadow = shadow.delete(block);
    shadow.set(block, true);
    if (shadow.size > lines) shadow.delete(shadow.keys().next().value!);
    const at = slots.findIndex((s) => s?.block === block);
    if (at >= 0) {
      slots[at]!.used = time;
      return { access, block, set, tag, way: at, hit: true, evicted: null, kind: null };
    }
    const kind: MissKind = !seen.has(block) ? 'compulsory' : inShadow ? 'conflict' : 'capacity';
    seen.add(block);
    let way = slots.indexOf(null);
    let evicted: number | null = null;
    if (way < 0) {
      const oldest = (by: 'used' | 'entered') => slots.reduce((best, s, i) => (s![by] < slots[best]![by] ? i : best), 0);
      way = c.policy === 'random' ? pick(random, c.ways) : oldest(c.policy === 'lru' ? 'used' : 'entered');
      evicted = slots[way]!.block;
    }
    slots[way] = { block, used: time, entered: time };
    return { access, block, set, tag, way, hit: false, evicted, kind };
  });
  return { steps, sets };
}

export interface Totals {
  accesses: number;
  hits: number;
  misses: number;
  compulsory: number;
  capacity: number;
  conflict: number;
  lines: number;
}
export function totals(steps: readonly Step[]): Totals {
  const count = (k: MissKind) => steps.filter((s) => s.kind === k).length;
  const hits = steps.filter((s) => s.hit).length;
  return { accesses: steps.length, hits, misses: steps.length - hits, compulsory: count('compulsory'), capacity: count('capacity'), conflict: count('conflict'), lines: new Set(steps.map((s) => s.block)).size };
}

/** Versão sem histórico nem classificação, para varreduras longas. */
export function countMisses(c: CacheConfig, addresses: Iterable<number>): { accesses: number; misses: number } {
  const random = rng(c.seed);
  const tags = new Int32Array(c.sets * c.ways).fill(-1);
  const stamp = new Float64Array(c.sets * c.ways);
  let accesses = 0;
  let misses = 0;
  for (const address of addresses) {
    accesses++;
    const block = Math.floor(address / c.line);
    const base = (block % c.sets) * c.ways;
    let way = -1;
    let victim = base;
    let free = -1;
    for (let w = base; w < base + c.ways; w++) {
      if (tags[w] === block) {
        way = w;
        break;
      }
      if (tags[w] < 0) {
        if (free < 0) free = w;
      } else if (stamp[w] < stamp[victim]) victim = w;
    }
    if (way >= 0) {
      if (c.policy === 'lru') stamp[way] = accesses;
      continue;
    }
    misses++;
    const to = free >= 0 ? free : c.policy === 'random' ? base + pick(random, c.ways) : victim;
    tags[to] = block;
    stamp[to] = accesses;
  }
  return { accesses, misses };
}

export type TraceKind = 'sequential' | 'shuffled' | 'stride' | 'rows' | 'columns' | 'repeat' | 'conflict' | 'aos' | 'soa';
export interface TraceConfig {
  trace: TraceKind;
  /** Elementos acessados (ou linhas do conjunto, em `repeat`). */
  n: number;
  /** Passo em elementos (`stride`). */
  stride: number;
  /** Linhas e colunas da matriz. */
  rows: number;
  cols: number;
  /** Repetições (`repeat`, `conflict`). */
  passes: number;
  /** Quantos arrays se alternam (`conflict`) e a distância entre eles. */
  arrays: number;
  distance: number;
  seed: number;
}
/** Bytes de um elemento `int32_t`, e de uma entidade no traço AoS. */
export const ELEMENT = 4;
export const ENTITY = 64;

export function trace(t: TraceConfig, line = 64): Access[] {
  const list = (n: number, f: (i: number) => Access) => Array.from({ length: n }, (_, i) => f(i));
  const element = (i: number): Access => ({ address: i * ELEMENT, label: `hp[${i}]` });
  switch (t.trace) {
    case 'sequential':
      return list(t.n, element);
    case 'shuffled':
      return shuffled(list(t.n, element), rng(t.seed));
    case 'stride':
      return list(t.n, (i) => element(i * t.stride));
    case 'rows':
      return list(t.rows * t.cols, (i) => ({ address: i * ELEMENT, label: `m[${Math.floor(i / t.cols)}][${i % t.cols}]` }));
    case 'columns':
      return list(t.rows * t.cols, (i) => {
        const c = Math.floor(i / t.rows);
        const r = i % t.rows;
        return { address: (r * t.cols + c) * ELEMENT, label: `m[${r}][${c}]` };
      });
    case 'repeat':
      // Um elemento por linha: cada volta toca `n` linhas distintas.
      return list(t.n * t.passes, (i) => ({ address: (i % t.n) * line, label: `bloco ${i % t.n}` }));
    case 'conflict':
      return list(t.arrays * t.passes, (i) => ({ address: (i % t.arrays) * t.distance, label: `${'ABCDEFGH'[i % t.arrays]}[0]` }));
    case 'aos':
      return list(t.n, (i) => ({ address: i * ENTITY, label: `npc[${i}].hp` }));
    case 'soa':
      return list(t.n, (i) => ({ address: i * ELEMENT, label: `npcs.hp[${i}]` }));
  }
}
