/**
 * Enumeração axiomática de litmus tests pequenos, com as regras do modelo de memória de C++20 no
 * fragmento usado aqui: leituras e escritas (sem RMW, sem fences), constantes e leitura condicional.
 *
 *   sw   escrita release lida por uma leitura acquire
 *   hb   (sequenced-before ∪ sw)+
 *   coerência   hb;eco? é irreflexiva, com eco = (rf ∪ mo ∪ rb)+ e rb = rf⁻¹;mo
 *   seq_cst     psc (de [seq_cst] scb [seq_cst]) é acíclica, como em C++20 (P0668) / RC11
 *   corrida     acessos conflitantes, um deles não atômico, sem hb → comportamento indefinido do programa todo
 *
 * Não há axioma contra valores "do nada": os programas só escrevem constantes, e nenhum precisa dele.
 */
export type Order = 'plain' | 'relaxed' | 'release' | 'acquire' | 'seq_cst';
export interface Instruction {
  kind: 'w' | 'r';
  loc: string;
  value?: number;
  reg?: string;
  order: Order;
  /** Só executa se este registrador, lido antes na mesma thread, tem este valor. */
  when?: { reg: string; value: number };
}
export interface Litmus {
  threads: Instruction[][];
}
export interface Event {
  id: number;
  thread: number;
  kind: 'w' | 'r';
  loc: string;
  value: number;
  reg?: string;
  order: Order;
  instruction?: Instruction;
}
export interface Execution {
  events: Event[];
  /** Leitura → escrita lida (ids). */
  rf: Map<number, number>;
  /** Ordem de modificação por posição. */
  mo: Record<string, number[]>;
  sw: [number, number][];
  racy: boolean;
  outcome: Record<string, number | null>;
}
export interface Result {
  /** undefined behavior: alguma execução consistente tem data race. */
  ub: boolean;
  race: Execution | null;
  /** Vazio quando há UB: a linguagem não garante nenhum resultado. */
  outcomes: { values: Record<string, number | null>; example: Execution }[];
  consistent: number;
  candidates: number;
}

type Rel = boolean[][];
const rel = (n: number): Rel => Array.from({ length: n }, () => Array<boolean>(n).fill(false));
function closure(r: Rel): Rel {
  const n = r.length;
  const out = r.map((row) => [...row]);
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) if (out[i][k]) for (let j = 0; j < n; j++) if (out[k][j]) out[i][j] = true;
  return out;
}
const union = (...rs: Rel[]): Rel => rs[0].map((row, i) => row.map((_, j) => rs.some((r) => r[i][j])));
const compose = (a: Rel, b: Rel): Rel => a.map((row) => row.map((_, j) => row.some((x, k) => x && b[k][j])));
const reflexive = (r: Rel): boolean => r.some((row, i) => row[i]);
function permutations<T>(items: T[]): T[][] {
  return items.length < 2 ? [items] : items.flatMap((x, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((p) => [x, ...p]));
}
function product<T>(lists: T[][]): T[][] {
  return lists.reduce<T[][]>((acc, l) => acc.flatMap((a) => l.map((x) => [...a, x])), [[]]);
}

export const isRelease = (o: Order): boolean => o === 'release' || o === 'seq_cst';
export const isAcquire = (o: Order): boolean => o === 'acquire' || o === 'seq_cst';

export function analyze(test: Litmus): Result {
  const conditionals = test.threads.flatMap((t, i) => t.flatMap((x, k) => (x.when ? [`${i}.${k}`] : [])));
  const registers = test.threads.flatMap((t) => t.flatMap((x) => (x.reg ? [x.reg] : [])));
  const found: Execution[] = [];
  let candidates = 0;
  for (const executed of product(conditionals.map(() => [true, false]))) {
    const runs = (i: number, k: number) => executed[conditionals.indexOf(`${i}.${k}`)] ?? true;
    const events: Event[] = [];
    const locs = [...new Set(test.threads.flat().map((x) => x.loc))];
    // Escritas iniciais: acontecem antes de toda thread.
    for (const loc of locs) events.push({ id: events.length, thread: -1, kind: 'w', loc, value: 0, order: 'plain' });
    test.threads.forEach((t, i) => t.forEach((x, k) => runs(i, k) && events.push({ id: events.length, thread: i, kind: x.kind, loc: x.loc, value: x.value ?? 0, reg: x.reg, order: x.order, instruction: x })));
    const n = events.length;
    const sb = rel(n);
    for (const a of events) for (const b of events) if (a.id < b.id && (a.thread === b.thread ? a.thread >= 0 : a.thread === -1 && b.thread >= 0)) sb[a.id][b.id] = true;
    const reads = events.filter((e) => e.kind === 'r');
    const writesOf = (loc: string) => events.filter((e) => e.kind === 'w' && e.loc === loc);
    const rfs = product(reads.map((r) => writesOf(r.loc).map((w) => w.id)));
    const mos = product(locs.map((loc) => permutations(writesOf(loc).filter((w) => w.thread >= 0).map((w) => w.id)).map((p) => [writesOf(loc).find((w) => w.thread < 0)!.id, ...p])));
    for (const rfChoice of rfs) {
      const value = new Map(reads.map((r, i) => [r.id, events[rfChoice[i]].value]));
      const regs: Record<string, number | null> = Object.fromEntries(registers.map((r) => [r, null]));
      for (const r of reads) regs[r.reg!] = value.get(r.id)!;
      // A leitura condicional aconteceu exatamente quando a condição valia.
      const coherentConditions = test.threads.every((t, i) => t.every((x, k) => !x.when || (regs[x.when.reg] === x.when.value) === runs(i, k)));
      if (!coherentConditions) continue;
      const rf = rel(n);
      reads.forEach((r, i) => (rf[rfChoice[i]][r.id] = true));
      const sw = rel(n);
      reads.forEach((r, i) => {
        const w = events[rfChoice[i]];
        if (w.thread >= 0 && isRelease(w.order) && isAcquire(r.order)) sw[w.id][r.id] = true;
      });
      const hb = closure(union(sb, sw));
      for (const moChoice of mos) {
        candidates++;
        const mo = rel(n);
        for (const order of moChoice) for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) mo[order[i]][order[j]] = true;
        const rb = rel(n);
        reads.forEach((r, i) => events.forEach((w) => mo[rfChoice[i]][w.id] && (rb[r.id][w.id] = true)));
        const eco = closure(union(rf, mo, rb));
        if (reflexive(hb) || reflexive(compose(hb, eco)) || reflexive(eco)) continue;
        // psc: scb = sb ∪ (sb≠loc; hb; sb≠loc) ∪ hb|loc ∪ mo ∪ rb, entre eventos seq_cst.
        const sameLoc = (a: number, b: number) => events[a].loc === events[b].loc;
        const only = (r: Rel, keep: (a: number, b: number) => boolean): Rel => r.map((row, a) => row.map((x, b) => x && keep(a, b)));
        const sbOther = only(sb, (a, b) => !sameLoc(a, b));
        const scb = union(sb, compose(compose(sbOther, hb), sbOther), only(hb, sameLoc), mo, rb);
        const psc = only(scb, (a, b) => events[a].order === 'seq_cst' && events[b].order === 'seq_cst');
        if (reflexive(closure(psc))) continue;
        const racy = events.some((a) => events.some((b) => a.id < b.id && a.thread >= 0 && b.thread >= 0 && a.thread !== b.thread && a.loc === b.loc && (a.kind === 'w' || b.kind === 'w') && (a.order === 'plain' || b.order === 'plain') && !hb[a.id][b.id] && !hb[b.id][a.id]));
        found.push({
          events: events.map((e) => (e.kind === 'r' ? { ...e, value: value.get(e.id)! } : e)),
          rf: new Map(reads.map((r, i) => [r.id, rfChoice[i]])),
          mo: Object.fromEntries(locs.map((l, i) => [l, moChoice[i]])),
          sw: events.flatMap((a) => events.flatMap((b): [number, number][] => (sw[a.id][b.id] ? [[a.id, b.id]] : []))),
          racy,
          outcome: regs,
        });
      }
    }
  }
  const race = found.find((e) => e.racy) ?? null;
  const outcomes = new Map<string, Result['outcomes'][number]>();
  if (!race) for (const e of found) if (!outcomes.has(JSON.stringify(e.outcome))) outcomes.set(JSON.stringify(e.outcome), { values: e.outcome, example: e });
  return { ub: race !== null, race, outcomes: [...outcomes.values()], consistent: found.length, candidates };
}

export type TestId = 'mp' | 'sb' | 'lb' | 'corr' | 'iriw';
export type Mode = 'plain' | 'relaxed' | 'relacq' | 'seqcst';
export const MODES: { value: Mode; label: string }[] = [
  { value: 'plain', label: 'int comum' },
  { value: 'relaxed', label: 'relaxed' },
  { value: 'relacq', label: 'release / acquire' },
  { value: 'seqcst', label: 'seq_cst' },
];
export const TESTS: { id: TestId; title: string; about: string }[] = [
  { id: 'mp', title: 'Publicar um dado (message passing)', about: 'A thread 1 grava o dado e levanta a bandeira; a 2 só lê o dado se viu a bandeira.' },
  { id: 'sb', title: 'Avisar e olhar (store buffering)', about: 'Cada thread avisa que entrou e olha se a outra avisou.' },
  { id: 'lb', title: 'Ler e depois gravar (load buffering)', about: 'Cada thread lê uma posição e depois grava na outra.' },
  { id: 'corr', title: 'Uma posição, dois leitores (coerência)', about: 'Duas threads gravam na mesma posição; outras duas leem duas vezes.' },
  { id: 'iriw', title: 'Duas posições, dois leitores (IRIW)', about: 'Escritas independentes observadas por dois leitores em ordens opostas.' },
];
const writeOrder: Record<Mode, Order> = { plain: 'plain', relaxed: 'relaxed', relacq: 'release', seqcst: 'seq_cst' };
const readOrder: Record<Mode, Order> = { plain: 'plain', relaxed: 'relaxed', relacq: 'acquire', seqcst: 'seq_cst' };

/** `mode` vale para as posições de sincronização; `data`, só para o dado publicado em `mp`. */
export function litmus(test: TestId, mode: Mode, data: 'plain' | 'relaxed'): Litmus {
  const w = (loc: string, value: number, order = writeOrder[mode]): Instruction => ({ kind: 'w', loc, value, order });
  const r = (loc: string, reg: string, order = readOrder[mode]): Instruction => ({ kind: 'r', loc, reg, order });
  switch (test) {
    case 'mp':
      return { threads: [[w('data', 42, data), w('ready', 1)], [r('ready', 'r1'), { ...r('data', 'r2', data), when: { reg: 'r1', value: 1 } }]] };
    case 'sb':
      return { threads: [[w('x', 1), r('y', 'r1')], [w('y', 1), r('x', 'r2')]] };
    case 'lb':
      return { threads: [[r('x', 'r1'), w('y', 1)], [r('y', 'r2'), w('x', 1)]] };
    case 'corr':
      return { threads: [[w('x', 1)], [w('x', 2)], [r('x', 'r1'), r('x', 'r2')], [r('x', 'r3'), r('x', 'r4')]] };
    case 'iriw':
      return { threads: [[w('x', 1)], [w('y', 1)], [r('x', 'r1'), r('y', 'r2')], [r('y', 'r3'), r('x', 'r4')]] };
  }
}
/** O resultado que cada teste pergunta se é possível. */
export const QUESTION: Record<TestId, Record<string, number>> = {
  mp: { r1: 1, r2: 0 },
  sb: { r1: 0, r2: 0 },
  lb: { r1: 1, r2: 1 },
  corr: { r1: 1, r2: 2, r3: 2, r4: 1 },
  iriw: { r1: 1, r2: 0, r3: 1, r4: 0 },
};
export const matches = (values: Record<string, number | null>, want: Record<string, number>): boolean => Object.entries(want).every(([k, v]) => values[k] === v);

const memo = new Map<string, Result>();
export function result(test: TestId, mode: Mode, data: 'plain' | 'relaxed'): Result {
  const key = `${test}/${mode}/${test === 'mp' ? data : ''}`;
  let r = memo.get(key);
  if (!r) memo.set(key, (r = analyze(litmus(test, mode, data))));
  return r;
}

export function cpp(x: Instruction): string {
  const atomic = x.order !== 'plain';
  const op = x.kind === 'w' ? (atomic ? `${x.loc}.store(${x.value}, ${x.order})` : `${x.loc} = ${x.value}`) : atomic ? `${x.reg} = ${x.loc}.load(${x.order})` : `${x.reg} = ${x.loc}`;
  return x.when ? `if (${x.when.reg} == ${x.when.value}) ${op}` : op;
}
