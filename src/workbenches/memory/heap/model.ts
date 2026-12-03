import { pick, rng } from '../../shared/rng';

/**
 * Alocador didático de lista contígua: o heap é uma sequência de blocos, cada um com cabeçalho de
 * 16 bytes, e todo bloco tem tamanho múltiplo de 16. Livre vizinho se funde ou não, conforme o parâmetro.
 */

export const HEADER = 16;
export const ALIGN = 16;
export type Policy = 'first' | 'best' | 'worst';

export interface Block {
  /** Posição do cabeçalho no heap do modelo. */
  at: number;
  /** Bytes do bloco inteiro, com cabeçalho. */
  size: number;
  /** Alocação dona, ou null quando livre. */
  id: number | null;
  requested: number;
}
export type HeapOp = { t: 'alloc'; size: number } | { t: 'free'; id: number };
export interface Config {
  size: number;
  policy: Policy;
  coalesce: boolean;
}
export interface Heap {
  blocks: Block[];
  nextId: number;
  failed: number;
  /** Último erro de uso: liberar duas vezes ou algo que nunca foi alocado. */
  fault: string | null;
  last: { text: string; block: number | null };
}

export const need = (requested: number): number => HEADER + Math.ceil(Math.max(1, requested) / ALIGN) * ALIGN;

export const empty = (c: Config): Heap => ({ blocks: [{ at: 0, size: c.size, id: null, requested: 0 }], nextId: 1, failed: 0, fault: null, last: { text: 'Heap vazio: um único bloco livre.', block: 0 } });

function choose(blocks: Block[], size: number, policy: Policy): number {
  let found = -1;
  blocks.forEach((b, i) => {
    if (b.id !== null || b.size < size) return;
    if (found < 0) found = i;
    else if (policy === 'best' && b.size < blocks[found].size) found = i;
    else if (policy === 'worst' && b.size > blocks[found].size) found = i;
  });
  return found;
}

export function step(h: Heap, op: HeapOp, c: Config): Heap {
  if (h.fault) return h;
  const blocks = h.blocks.map((b) => ({ ...b }));
  if (op.t === 'alloc') {
    const size = need(op.size);
    const i = choose(blocks, size, c.policy);
    if (i < 0) return { ...h, blocks, failed: h.failed + 1, last: { text: `Pedido de ${op.size} B (${size} B com cabeçalho e arredondamento) **recusado**: nenhum bloco livre comporta, embora haja ${freeBytes(blocks)} B livres no total.`, block: null } };
    const b = blocks[i];
    const rest = b.size - size;
    // Uma sobra que não comporta nem o menor bloco fica dentro deste.
    const split = rest >= need(1);
    blocks.splice(i, 1, { at: b.at, size: split ? size : b.size, id: h.nextId, requested: op.size }, ...(split ? [{ at: b.at + size, size: rest, id: null, requested: 0 }] : []));
    return { ...h, blocks, nextId: h.nextId + 1, last: { text: `Bloco #${h.nextId}: ${op.size} B pedidos, ${split ? size : b.size} B reservados na posição ${b.at}${split ? '' : ' (a sobra era pequena demais para virar um bloco)'}.`, block: i } };
  }
  const i = blocks.findIndex((b) => b.id === op.id);
  if (i < 0) return { ...h, blocks, fault: op.id < h.nextId ? `Liberar #${op.id} de novo é um **double free**: comportamento indefinido. O modelo para aqui.` : `#${op.id} nunca foi alocado.` };
  blocks[i] = { ...blocks[i], id: null, requested: 0 };
  let text = `Bloco #${op.id} liberado: ${blocks[i].size} B voltam a estar disponíveis.`;
  let at = i;
  if (c.coalesce) {
    if (blocks[i + 1]?.id === null) {
      blocks.splice(i, 2, { ...blocks[i], size: blocks[i].size + blocks[i + 1].size });
      text += ' Fundido com o vizinho seguinte.';
    }
    if (i > 0 && blocks[i - 1].id === null) {
      blocks.splice(i - 1, 2, { ...blocks[i - 1], size: blocks[i - 1].size + blocks[i].size });
      at = i - 1;
      text += ' Fundido com o vizinho anterior.';
    }
  }
  return { ...h, blocks, last: { text, block: at } };
}

export const runOps = (ops: HeapOp[], c: Config): Heap => ops.reduce((h, op) => step(h, op, c), empty(c));

const free = (blocks: Block[]) => blocks.filter((b) => b.id === null);
const freeBytes = (blocks: Block[]) => free(blocks).reduce((s, b) => s + b.size, 0);

export interface Stats {
  live: number;
  freeBlocks: number;
  free: number;
  largestFree: number;
  requested: number;
  reserved: number;
  /** Cabeçalho, arredondamento e sobras dentro de blocos ocupados. */
  internal: number;
  /** 1 − maior livre ÷ livre total: quanto do espaço livre não serve a um pedido grande. */
  external: number;
}
export function stats(h: Heap): Stats {
  const used = h.blocks.filter((b) => b.id !== null);
  const total = freeBytes(h.blocks);
  const largest = Math.max(0, ...free(h.blocks).map((b) => b.size));
  const requested = used.reduce((s, b) => s + b.requested, 0);
  const reserved = used.reduce((s, b) => s + b.size, 0);
  return { live: used.length, freeBlocks: free(h.blocks).length, free: total, largestFree: largest, requested, reserved, internal: reserved - requested, external: total === 0 ? 0 : 1 - largest / total };
}

/** Violações da integridade do heap; vazio quando tudo está certo. */
export function violations(h: Heap, c: Config): string[] {
  const out: string[] = [];
  let at = 0;
  const ids = new Set<number>();
  h.blocks.forEach((b, i) => {
    if (b.at !== at) out.push(`bloco ${i} começa em ${b.at}, esperado ${at}`);
    if (b.size <= 0 || b.size % ALIGN !== 0) out.push(`bloco ${i} tem ${b.size} bytes`);
    if (b.id !== null) {
      if (ids.has(b.id)) out.push(`#${b.id} repetido`);
      ids.add(b.id);
      if (b.requested + HEADER > b.size) out.push(`#${b.id} não cabe no próprio bloco`);
    }
    if (c.coalesce && b.id === null && h.blocks[i + 1]?.id === null) out.push(`livres vizinhos em ${i}`);
    at += b.size;
  });
  if (at !== c.size) out.push(`os blocos somam ${at}, o heap tem ${c.size}`);
  return out;
}

/** Carga de jogo: projéteis (24 B), efeitos (56 B), inventários (120 B), com mortes aleatórias. */
export function workload(seed: number, count: number): HeapOp[] {
  const random = rng(seed);
  const sizes = [24, 24, 24, 56, 56, 120];
  const ops: HeapOp[] = [];
  const live: number[] = [];
  let id = 1;
  for (let i = 0; i < count; i++) {
    if (live.length > 2 && random() < 0.42) ops.push({ t: 'free', id: live.splice(pick(random, live.length), 1)[0] });
    else {
      ops.push({ t: 'alloc', size: sizes[pick(random, sizes.length)] });
      live.push(id++);
    }
  }
  return ops;
}

/**
 * Executa uma carga ignorando liberações do que foi recusado (a carga não sabe o que coube):
 * os ids da carga são os dos pedidos, e não os do heap.
 */
export function runWorkload(ops: HeapOp[], c: Config): { heap: Heap; applied: HeapOp[] } {
  let h = empty(c);
  let request = 0;
  const actual = new Map<number, number>();
  const applied: HeapOp[] = [];
  for (const op of ops) {
    if (op.t === 'alloc') {
      request++;
      const before = h.nextId;
      h = step(h, op, c);
      applied.push(op);
      if (h.nextId > before) actual.set(request, before);
    } else {
      const real = actual.get(op.id);
      if (real === undefined) continue;
      const mapped: HeapOp = { t: 'free', id: real };
      h = step(h, mapped, c);
      applied.push(mapped);
    }
  }
  return { heap: h, applied };
}
