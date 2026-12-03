/**
 * Máquina de interleaving: cada thread é uma lista de passos indivisíveis e, a cada instante, um único
 * passo de uma única thread acontece, sobre uma memória que todas veem igual (consistência sequencial).
 * É uma idealização: C++ não dá significado a um programa com data race, e atômicos mais fracos permitem
 * resultados que nenhuma ordem desta máquina produz (experimento `memory-order`).
 */
export type Step =
  | { op: 'load'; reg: string; v: string }
  | { op: 'add'; reg: string; k: number }
  | { op: 'store'; reg: string; v: string }
  /** Leitura, soma e escrita em um só passo. */
  | { op: 'rmw'; v: string; k: number }
  /** Se v == expected, grava expected + k; senão recarrega expected e volta ao passo `retry`. */
  | { op: 'cas'; v: string; expected: string; k: number; retry: number }
  /** Se reg < k, pula para `to`. */
  | { op: 'less'; reg: string; k: number; to: number }
  | { op: 'lock'; m: string }
  | { op: 'unlock'; m: string }
  /** Adquire todos de uma vez ou espera (abstração do resultado de std::scoped_lock). */
  | { op: 'lockAll'; ms: string[] };
export type Program = { step: Step; text: string }[];

export interface Machine {
  pc: number[];
  regs: Record<string, number>[];
  vars: Record<string, number>;
  /** Mutex → thread dona. Ausente: livre. */
  owner: Record<string, number>;
}
export const start = (programs: Program[], vars: Record<string, number>): Machine => ({ pc: programs.map(() => 0), regs: programs.map(() => ({})), vars: { ...vars }, owner: {} });

export const finished = (programs: Program[], m: Machine, t: number): boolean => m.pc[t] >= programs[t].length;
/** Mutexes que a thread está esperando agora (vazio se não espera). */
export function waitingFor(programs: Program[], m: Machine, t: number): string[] {
  const s = programs[t][m.pc[t]]?.step;
  const wanted = s?.op === 'lock' ? [s.m] : s?.op === 'lockAll' ? s.ms : [];
  return wanted.filter((x) => m.owner[x] !== undefined);
}
export const enabled = (programs: Program[], m: Machine, t: number): boolean => !finished(programs, m, t) && waitingFor(programs, m, t).length === 0;
export const runnable = (programs: Program[], m: Machine): number[] => programs.flatMap((_, t) => (enabled(programs, m, t) ? [t] : []));
export const allDone = (programs: Program[], m: Machine): boolean => programs.every((_, t) => finished(programs, m, t));
/** Ninguém pode andar e alguém não terminou. */
export const stuck = (programs: Program[], m: Machine): boolean => !allDone(programs, m) && runnable(programs, m).length === 0;

export function advance(programs: Program[], m: Machine, t: number): Machine {
  if (!enabled(programs, m, t)) throw new Error(`a thread ${t} não pode andar`);
  const s = programs[t][m.pc[t]].step;
  const regs = m.regs.map((r, i) => (i === t ? { ...r } : r));
  const vars = { ...m.vars };
  const owner = { ...m.owner };
  let next = m.pc[t] + 1;
  switch (s.op) {
    case 'load':
      regs[t][s.reg] = vars[s.v];
      break;
    case 'add':
      regs[t][s.reg] += s.k;
      break;
    case 'store':
      vars[s.v] = regs[t][s.reg];
      break;
    case 'rmw':
      vars[s.v] += s.k;
      break;
    case 'cas':
      if (vars[s.v] === regs[t][s.expected]) vars[s.v] += s.k;
      else {
        regs[t][s.expected] = vars[s.v];
        next = s.retry;
      }
      break;
    case 'less':
      if (regs[t][s.reg] < s.k) next = s.to;
      break;
    case 'lock':
      owner[s.m] = t;
      break;
    case 'lockAll':
      for (const x of s.ms) owner[x] = t;
      break;
    case 'unlock':
      if (owner[s.m] !== t) throw new Error(`a thread ${t} soltou um mutex que não é dela`);
      delete owner[s.m];
  }
  return { pc: m.pc.map((p, i) => (i === t ? next : p)), regs, vars, owner };
}

/** Repete uma agenda; escolhas impossíveis são ignoradas e relatadas. */
export function replay(programs: Program[], vars: Record<string, number>, schedule: readonly number[]): { states: Machine[]; used: number[] } {
  const states = [start(programs, vars)];
  const used: number[] = [];
  for (const t of schedule) {
    const m = states.at(-1)!;
    if (t < 0 || t >= programs.length || !enabled(programs, m, t)) continue;
    states.push(advance(programs, m, t));
    used.push(t);
  }
  return { states, used };
}

export interface Exploration {
  /** Estados finais distintos, com o número de agendas que levam a cada um e uma delas. */
  outcomes: { vars: Record<string, number>; schedules: number; example: number[] }[];
  deadlocks: { schedules: number; example: number[] } | null;
  schedules: number;
  states: number;
  truncated: boolean;
}
/** Enumera todas as agendas, compartilhando os estados repetidos. */
export function explore(programs: Program[], vars: Record<string, number>, limit = 60_000): Exploration {
  type Ends = Map<string, { count: number; example: number[] }>;
  const memo = new Map<string, Ends>();
  let truncated = false;
  const DEADLOCK = '!';
  const key = (m: Machine) => JSON.stringify([m.pc, m.regs, m.vars, Object.entries(m.owner).sort()]);
  const visit = (m: Machine): Ends => {
    const k = key(m);
    const known = memo.get(k);
    if (known) return known;
    if (memo.size >= limit) {
      truncated = true;
      return new Map();
    }
    const ends: Ends = new Map();
    memo.set(k, ends);
    const can = runnable(programs, m);
    if (!can.length) ends.set(allDone(programs, m) ? JSON.stringify(Object.entries(m.vars).sort()) : DEADLOCK, { count: 1, example: [] });
    for (const t of can)
      for (const [end, e] of visit(advance(programs, m, t))) {
        const old = ends.get(end);
        ends.set(end, old ? { count: old.count + e.count, example: old.example } : { count: e.count, example: [t, ...e.example] });
      }
    return ends;
  };
  const all = [...visit(start(programs, vars))];
  return {
    outcomes: all.filter(([k]) => k !== DEADLOCK).map(([k, e]) => ({ vars: Object.fromEntries(JSON.parse(k)) as Record<string, number>, schedules: e.count, example: e.example })),
    deadlocks: all.filter(([k]) => k === DEADLOCK).map(([, e]) => ({ schedules: e.count, example: e.example }))[0] ?? null,
    schedules: all.reduce((s, [, e]) => s + e.count, 0),
    states: memo.size,
    truncated,
  };
}

/** Ciclo no grafo de espera: cada thread espera a dona de um mutex que quer. */
export function waitCycle(programs: Program[], m: Machine): number[] | null {
  for (let from = 0; from < programs.length; from++) {
    const path: number[] = [];
    let t: number | undefined = from;
    while (t !== undefined && !path.includes(t)) {
      path.push(t);
      const wants: string | undefined = waitingFor(programs, m, t)[0];
      t = wants === undefined ? undefined : m.owner[wants];
    }
    if (t === from && path.length > 0 && waitingFor(programs, m, from).length) return path;
  }
  return null;
}
