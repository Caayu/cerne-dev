import { describe, expect, it } from 'vitest';
import { rng } from '../shared/rng';
import { advance, allDone, enabled, explore, replay, runnable, start, stuck, waitCycle, type Program } from './machine';
import { complete, correct, exploration, programs, variables, type Config, type Protection } from './interleaving/model';
import * as deadlock from './deadlock/model';
import { bounds, findCycle, PRESETS, randomJobs, simulate as jobs, tails, type Job, type Queue } from './jobs/model';
import { analyze, litmus, matches, QUESTION, result, type Mode, type TestId } from './memory-order/model';
import { simulate as schedule, TASK_SETS } from './scheduling/model';

const C = (p: Partial<Config> = {}): Config => ({ scenario: 'counter', protection: 'none', threads: 2, times: 1, ...p });
const kills = (c: Config) => exploration(c).outcomes.map((o) => o.vars.kills).sort();

describe('interleaving', () => {
  it('2 threads × 3 passos: C(6,3) = 20 ordens, e só 2 dão 2', () => {
    const e = exploration(C());
    expect(e.schedules).toBe(20);
    expect(e.outcomes.map((o) => [o.vars.kills, o.schedules]).sort()).toEqual([[1, 18], [2, 2]]);
  });
  it('o menor resultado com 2 × 2 incrementos é 2; com 3 × 1 é 1', () => {
    expect(kills(C({ times: 2 }))).toEqual([2, 3, 4]);
    expect(kills(C({ threads: 3 }))).toEqual([1, 2, 3]);
  });
  it('contagem multinomial: 3 threads × 3 passos = 9!/(3!)³', () => expect(exploration(C({ threads: 3 })).schedules).toBe(1680));
  it('load e store atômicos separados perdem as mesmas atualizações', () => expect(kills(C({ protection: 'atomic' }))).toEqual([1, 2]));
  it('fetch_add, CAS e mutex: um único resultado, o certo', () => {
    for (const protection of ['fetch', 'cas', 'mutex'] as Protection[])
      for (const threads of [2, 3])
        for (const times of [1, 2]) {
          const e = exploration(C({ protection, threads, times }));
          expect([e.truncated, e.deadlocks, e.outcomes.map((o) => o.vars.kills)]).toEqual([false, null, [threads * times]]);
        }
  });
  it('compra: check-then-act vende dois; CAS e mutex vendem um', () => {
    const gold = (protection: Protection) => exploration(C({ scenario: 'gold', protection })).outcomes.map((o) => [o.vars.gold, o.vars.items]).sort();
    expect(gold('atomic')).toEqual([[-40, 2], [30, 1]]);
    expect(gold('none')).toEqual([[30, 1], [30, 2]]);
    expect(gold('cas')).toEqual([[30, 1]]);
    expect(gold('mutex')).toEqual([[30, 1]]);
  });
  it('exclusão mútua: nunca duas threads entre lock e unlock', () => {
    const c = C({ protection: 'mutex', threads: 3, times: 2 });
    const p = programs(c);
    const random = rng(7);
    for (let k = 0; k < 200; k++) {
      let m = start(p, variables(c));
      while (!allDone(p, m)) {
        const can = runnable(p, m);
        m = advance(p, m, can[Math.floor(random() * can.length)]);
        // Dentro: já fez lock (passos 1 a 4 de cada bloco de 5).
        expect(m.pc.filter((pc) => pc % 5 !== 0).length).toBeLessThanOrEqual(1);
      }
      expect(m.vars.kills).toBe(6);
    }
  });
  it('cada exemplo de ordem reproduz o resultado anunciado, e a seed é determinística', () => {
    for (const protection of ['none', 'atomic', 'cas', 'mutex'] as Protection[]) {
      const c = C({ scenario: 'gold', protection, threads: 3 });
      for (const o of exploration(c).outcomes) expect(replay(programs(c), variables(c), o.example).states.at(-1)!.vars).toEqual(o.vars);
      expect(complete(c, [1, 0], 9)).toEqual(complete(c, [1, 0], 9));
      expect(exploration(c).outcomes.some((o) => JSON.stringify(o.vars) === JSON.stringify(replay(programs(c), variables(c), complete(c, [], 9)).states.at(-1)!.vars))).toBe(true);
    }
    expect(correct(C({ scenario: 'gold' }), { gold: -40, items: 2 })).toBe(false);
  });
  it('ignora passos impossíveis e recusa avançar quem não pode', () => {
    const p: Program[] = [[{ step: { op: 'lock', m: 'm' }, text: '' }], [{ step: { op: 'lock', m: 'm' }, text: '' }]];
    expect(replay(p, {}, [0, 0, 1, 5]).used).toEqual([0]);
    expect(() => advance(p, replay(p, {}, [0]).states[1], 1)).toThrow();
    expect(() => advance([[{ step: { op: 'unlock', m: 'm' }, text: '' }]], start([[{ step: { op: 'unlock', m: 'm' }, text: '' }]], {}), 0)).toThrow();
  });
});

describe('deadlock', () => {
  const of = (c: Partial<deadlock.Config>) => deadlock.exploration({ scene: 'trade', strategy: 'opposite', seats: 3, ...c });
  it('ordens opostas travam; as outras estratégias, nunca', () => {
    for (const scene of ['trade', 'table'] as const)
      for (const seats of [3, 4, 5])
        for (const { value } of deadlock.STRATEGIES) {
          const e = of({ scene, seats, strategy: value });
          expect([scene, seats, value, e.truncated, e.deadlocks !== null]).toEqual([scene, seats, value, false, value === 'opposite']);
        }
  });
  it('o deadlock mais curto tem um passo por participante, e o grafo tem o ciclo', () => {
    for (const seats of [3, 4, 5]) {
      const p = deadlock.programs({ scene: 'table', strategy: 'opposite', seats });
      const m = replay(p, deadlock.VARS, Array.from({ length: seats }, (_, i) => i)).states.at(-1)!;
      expect(stuck(p, m)).toBe(true);
      expect(waitCycle(p, m)).toHaveLength(seats);
    }
  });
  it('sem espera não há ciclo; esperar sem ciclo não é deadlock', () => {
    const p = deadlock.programs({ scene: 'trade', strategy: 'ordered', seats: 2 });
    const m = replay(p, deadlock.VARS, [0]).states.at(-1)!;
    expect(enabled(p, m, 1)).toBe(false);
    expect([waitCycle(p, m), stuck(p, m)]).toEqual([null, false]);
  });
  it('estado travado ⇔ ninguém anda e há ciclo, em toda ordem da troca', () => {
    const p = deadlock.programs({ scene: 'trade', strategy: 'opposite', seats: 2 });
    const visit = (m: ReturnType<typeof start>): void => {
      if (stuck(p, m)) expect(waitCycle(p, m)).not.toBeNull();
      for (const t of runnable(p, m)) visit(advance(p, m, t));
    };
    visit(start(p, deadlock.VARS));
  });
  it('paralelismo possível: 1 com mutex único; vizinhos excluídos com um por garfo', () => {
    expect(deadlock.maxInside({ scene: 'table', strategy: 'single', seats: 4 })).toBe(1);
    expect(deadlock.maxInside({ scene: 'table', strategy: 'together', seats: 4 })).toBe(2);
    expect(deadlock.maxInside({ scene: 'table', strategy: 'together', seats: 5 })).toBe(2);
    expect(deadlock.maxInside({ scene: 'table', strategy: 'together', seats: 6 })).toBe(3);
  });
});

describe('escalonador', () => {
  const run = (set: string, cores: number, quantum = 2, switchCost = 0) => schedule(TASK_SETS.find((t) => t.id === set)!.tasks, { cores, quantum, switchCost });
  it('um núcleo: 24 de fim, 4 em andamento, 1 ao mesmo tempo', () => expect(run('calculo', 1)).toMatchObject({ makespan: 24, maxInProgress: 4, maxSimultaneous: 1, busy: 24 }));
  it('quantum igual à tarefa: uma em andamento e 3 trocas', () => expect(run('calculo', 1, 6)).toMatchObject({ makespan: 24, maxInProgress: 1, switches: 3 }));
  it('dois e quatro núcleos dividem o cálculo', () => expect([run('calculo', 2).makespan, run('calculo', 4).makespan]).toEqual([12, 6]));
  it('espera: 11 com um núcleo, 8 com quatro', () => expect([run('espera', 1).makespan, run('espera', 4).makespan]).toEqual([11, 8]));
  it('custo de troca: 3 trocas com quantum 6, 23 com quantum 1', () => {
    expect(run('calculo', 1, 6, 1).makespan).toBe(27);
    expect(run('calculo', 1, 1, 1)).toMatchObject({ switches: 23, makespan: 47 });
  });
  it('invariantes: trabalho conservado e nunca mais tarefas que núcleos', () => {
    for (const s of TASK_SETS)
      for (const cores of [1, 2, 3, 4])
        for (const quantum of [1, 3, 10])
          for (const cost of [0, 2]) {
            const r = run(s.id, cores, quantum, cost);
            const work = s.tasks.reduce((t, x) => t + x.segments.filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0), 0);
            expect(r.busy).toBe(work);
            expect(r.maxSimultaneous).toBeLessThanOrEqual(cores);
            r.timeline.forEach((x) => expect(x.filter((a) => a === 'run' || a === 'switch').length).toBeLessThanOrEqual(cores));
            s.tasks.forEach((t, i) => {
              expect(r.timeline.filter((x) => x[i] === 'run').length).toBe(t.segments.filter((_, k) => k % 2 === 0).reduce((a, b) => a + b, 0));
              expect(r.finish[i]).toBeGreaterThanOrEqual(t.segments.reduce((a, b) => a + b, 0));
            });
            expect(Math.max(...r.finish)).toBe(r.makespan);
          }
  });
});

describe('ordem de memória', () => {
  const status = (t: TestId, m: Mode, d: 'plain' | 'relaxed' = 'relaxed') => {
    const r = result(t, m, d);
    return r.ub ? 'UB' : r.outcomes.some((o) => matches(o.values, QUESTION[t])) ? 'permitido' : 'proibido';
  };
  // Vereditos conhecidos do modelo de C++20 para cada teste.
  it.each<[TestId, Mode, string]>([
    ['mp', 'relaxed', 'permitido'], ['mp', 'relacq', 'proibido'], ['mp', 'seqcst', 'proibido'],
    ['sb', 'relaxed', 'permitido'], ['sb', 'relacq', 'permitido'], ['sb', 'seqcst', 'proibido'],
    ['lb', 'relaxed', 'permitido'], ['lb', 'relacq', 'proibido'], ['lb', 'seqcst', 'proibido'],
    ['corr', 'relaxed', 'proibido'], ['corr', 'relacq', 'proibido'], ['corr', 'seqcst', 'proibido'],
    ['iriw', 'relaxed', 'permitido'], ['iriw', 'relacq', 'permitido'], ['iriw', 'seqcst', 'proibido'],
  ])('%s com %s: %s', (t, m, want) => expect(status(t, m)).toBe(want));
  it('int comum na sincronização é data race em todos', () => (['mp', 'sb', 'lb', 'corr', 'iriw'] as TestId[]).forEach((t) => expect([t, status(t, 'plain')]).toEqual([t, 'UB'])));
  it('dado comum: UB com bandeira relaxed, seguro com release/acquire', () => {
    expect(status('mp', 'relaxed', 'plain')).toBe('UB');
    expect(result('mp', 'relaxed', 'plain').outcomes).toEqual([]);
    const safe = result('mp', 'relacq', 'plain');
    expect(safe.ub).toBe(false);
    expect(safe.outcomes.map((o) => o.values)).toEqual(expect.arrayContaining([{ r1: 0, r2: null }, { r1: 1, r2: 42 }]));
    expect(safe.outcomes).toHaveLength(2);
  });
  it('ordens mais fortes só removem resultados', () => {
    for (const t of ['mp', 'sb', 'lb', 'corr', 'iriw'] as TestId[]) {
      const set = (m: Mode) => new Set(result(t, m, 'relaxed').outcomes.map((o) => JSON.stringify(o.values)));
      for (const o of set('seqcst')) expect(set('relacq').has(o)).toBe(true);
      for (const o of set('relacq')) expect(set('relaxed').has(o)).toBe(true);
    }
  });
  it('seq_cst coincide com a enumeração de ordens (DRF-SC), em SB', () => {
    const e = explore(
      [
        [{ step: { op: 'rmw', v: 'x', k: 1 }, text: '' }, { step: { op: 'load', reg: 'r', v: 'y' }, text: '' }, { step: { op: 'store', reg: 'r', v: 'r1' }, text: '' }],
        [{ step: { op: 'rmw', v: 'y', k: 1 }, text: '' }, { step: { op: 'load', reg: 'r', v: 'x' }, text: '' }, { step: { op: 'store', reg: 'r', v: 'r2' }, text: '' }],
      ],
      { x: 0, y: 0, r1: 0, r2: 0 },
    );
    const sc = e.outcomes.map((o) => `${o.vars.r1}${o.vars.r2}`).sort();
    expect(result('sb', 'seqcst', 'relaxed').outcomes.map((o) => `${o.values.r1}${o.values.r2}`).sort()).toEqual(sc);
  });
  it('a testemunha respeita o valor lido', () => {
    for (const o of result('iriw', 'relaxed', 'relaxed').outcomes) for (const [r, w] of o.example.rf) expect(o.example.events[r].value).toBe(o.example.events[w].value);
  });
  it('uma thread só lê o que gravou', () => {
    const r = analyze({ threads: [[{ kind: 'w', loc: 'x', value: 7, order: 'plain' }, { kind: 'r', loc: 'x', reg: 'r1', order: 'plain' }]] });
    expect([r.ub, r.outcomes.map((o) => o.values)]).toEqual([false, [{ r1: 7 }]]);
    expect(litmus('mp', 'relacq', 'plain').threads[1][1].when).toEqual({ reg: 'r1', value: 1 });
  });
});

describe('jobs', () => {
  const of = (id: string) => PRESETS.find((p) => p.id === id)!.jobs;
  it('frame: T₁ = 28, T∞ = 19; 1 worker faz 28, 8 fazem 19', () => {
    expect(jobs(of('frame'), 1, 'fifo')).toMatchObject({ makespan: 28, work: 28, span: 19, cycle: null });
    expect(jobs(of('frame'), 8, 'fifo').makespan).toBe(19);
    expect([2, 3].map((w) => jobs(of('frame'), w, 'fifo').makespan)).toEqual([20, 19]);
    expect(jobs(of('frame').map((j) => (j.name === 'IA' ? { ...j, duration: 2 } : j)), 8, 'fifo').makespan).toBe(18);
  });
  it('anomalia de Graham: 12 com 3 workers, 15 com 4, 13 com durações menores', () => {
    expect(jobs(of('anomalia'), 3, 'fifo').makespan).toBe(12);
    expect(jobs(of('anomalia'), 4, 'fifo').makespan).toBe(15);
    expect(jobs(of('anomalia').map((j) => ({ ...j, duration: j.duration - 1 })), 3, 'fifo').makespan).toBe(13);
  });
  it('prioridade: FIFO 14, caminho restante 10', () => {
    expect(jobs(of('prioridade'), 2, 'fifo').makespan).toBe(14);
    expect(jobs(of('prioridade'), 2, 'critical').makespan).toBe(10);
    expect(jobs(of('prioridade'), 4, 'critical').makespan).toBe(8);
  });
  it('cadeia não paraleliza; lotes independentes sim', () => {
    expect(jobs(of('cadeia'), 8, 'fifo').makespan).toBe(12);
    expect(jobs(of('lotes'), 4, 'fifo').makespan).toBe(3 + 3 + 2);
  });
  it('ciclo: detectado, e só os presos não executam', () => {
    const g: Job[] = [{ name: 'a', duration: 1, deps: [] }, { name: 'b', duration: 1, deps: [0, 2] }, { name: 'c', duration: 1, deps: [1] }];
    expect(findCycle(g)!.slice().sort()).toEqual([1, 2]);
    expect(jobs(g, 2, 'fifo')).toMatchObject({ blocked: [1, 2], span: null });
    expect(findCycle([{ name: 'a', duration: 1, deps: [0] }])).toEqual([0]);
  });
  it('dependência repetida conta uma vez', () => expect(jobs([{ name: 'a', duration: 1, deps: [] }, { name: 'b', duration: 1, deps: [0, 0] }], 1, 'fifo').blocked).toEqual([]));
  it('invariantes em grafos sorteados: dependências, exclusividade e limites de Graham', () => {
    for (let seed = 0; seed < 60; seed++) {
      const g = randomJobs(seed);
      expect(findCycle(g)).toBeNull();
      for (const workers of [1, 2, 3, 8])
        for (const queue of ['fifo', 'lifo', 'critical'] as Queue[]) {
          const r = jobs(g, workers, queue);
          const span = (i: number) => r.spans.find((s) => s.job === i)!;
          expect(r.spans).toHaveLength(g.length);
          g.forEach((j, i) => j.deps.forEach((d) => expect(span(d).end).toBeLessThanOrEqual(span(i).start)));
          for (const a of r.spans) for (const b of r.spans) if (a !== b && a.worker === b.worker) expect(a.end <= b.start || b.end <= a.start).toBe(true);
          const b = bounds(r.work, r.span!, workers);
          expect(r.makespan).toBeGreaterThanOrEqual(b.lower);
          expect(r.makespan).toBeLessThanOrEqual(b.upper + 1e-9);
          expect(r.span).toBe(Math.max(...tails(g)));
        }
    }
  });
});
