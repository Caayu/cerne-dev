import { isBranch, type Exec } from '../isa/model';

/**
 * Pipeline clássico de cinco estágios, em ordem, uma instrução por estágio. Recebe o traço já executado:
 * decide apenas em que ciclo cada estágio acontece. Desvios: prevê "não desvia" e resolve em EX, ou é perfeito.
 */
export const STAGES = ['IF', 'ID', 'EX', 'MEM', 'WB'] as const;
export interface PipelineConfig {
  forwarding: boolean;
  branch: 'ex' | 'perfect';
}
export interface Row {
  exec: Exec;
  /** Ciclo (1-based) em que entra em cada estágio. */
  at: [number, number, number, number, number];
  dataStalls: number;
  /** Ciclos perdidos antes de buscar esta, por um desvio tomado na anterior. */
  flush: number;
  /** Índice, no traço, da instrução que causou a espera. */
  waitsFor: number | null;
}
export interface Schedule {
  rows: Row[];
  cycles: number;
  dataStalls: number;
  controlStalls: number;
}

export function schedule(trace: readonly Exec[], c: PipelineConfig): Schedule {
  const rows: Row[] = [];
  const writer = new Map<number, number>();
  trace.forEach((exec, i) => {
    const prev = rows[i - 1];
    const flush = prev && c.branch === 'ex' && isBranch(prev.exec.instr) && prev.exec.taken ? 2 : 0;
    // Um estágio por vez: só entra em IF quando a anterior passou para ID, e assim por diante.
    const fetch = prev ? Math.max(prev.at[0] + 1, prev.at[1], flush ? prev.at[2] + 1 : 0) : 1;
    const decode = prev ? Math.max(fetch + 1, prev.at[2]) : fetch + 1;
    let ready = decode + 1;
    const free = ready;
    let waitsFor: number | null = null;
    for (const r of exec.instr.src) {
      const w = writer.get(r);
      if (w === undefined) continue;
      const p = rows[w];
      // Sem forwarding, o banco de registradores escreve na primeira metade de WB e lê na segunda: ID pode coincidir com WB.
      const need = !c.forwarding ? p.at[4] + 1 : p.exec.instr.op === 'ld' ? p.at[3] + 1 : p.at[2] + 1;
      if (need > ready) {
        ready = need;
        waitsFor = w;
      }
    }
    const ex = Math.max(ready, prev ? prev.at[2] + 1 : 0);
    rows.push({ exec, at: [fetch, decode, ex, ex + 1, ex + 2], dataStalls: Math.max(0, ex - free), flush, waitsFor });
    if (exec.instr.dst !== null) writer.set(exec.instr.dst, i);
  });
  return {
    rows,
    cycles: rows.length ? rows.at(-1)!.at[4] : 0,
    dataStalls: rows.reduce((s, r) => s + r.dataStalls, 0),
    controlStalls: rows.reduce((s, r) => s + r.flush, 0),
  };
}
