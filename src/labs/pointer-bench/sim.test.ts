import { describe, expect, it } from 'vitest';
import {
  CHARACTER_SIZE,
  POINTER_SIZE,
  REF_VALUE,
  TEMP_VALUE,
  WRITE_VALUE,
  addressReused,
  applyOp,
  callCode,
  callOutcome,
  callTrace,
  initialState,
  listing,
  pointerStatus,
  replay,
  unavailable,
  type Op,
  type PassMode,
} from './sim';

const run = (...ops: Op[]) => replay(ops);

describe('pointer-bench: ponteiro', () => {
  it('começa com p nulo e r ligada a a', () => {
    const s = initialState();
    expect(pointerStatus(s)).toBe('null');
    expect(s.cells.a.value).toBe(10);
    expect(s.cells.b.value).toBe(20);
    expect(s.cells.temp.status).toBe('unborn');
  });

  it('reapontar p não altera nenhuma variável', () => {
    const { state, events } = run({ t: 'point', to: 'a' }, { t: 'point', to: 'b' });
    expect(state.p.target).toBe('b');
    expect(state.cells.a.value).toBe(10);
    expect(state.cells.b.value).toBe(20);
    expect(events.every((e) => e.changed.length === 1 && e.changed[0] === 'p')).toBe(true);
  });

  it('*p escreve no objeto apontado, não em p', () => {
    const { state, events } = run({ t: 'point', to: 'b' }, { t: 'write-through' });
    expect(state.cells.b.value).toBe(WRITE_VALUE);
    expect(state.cells.a.value).toBe(10);
    expect(state.p.target).toBe('b');
    expect(events[1].changed).toEqual(['b']);
  });

  it('&r é o endereço de a', () => {
    const { state } = run({ t: 'point', to: 'r' }, { t: 'write-through' });
    expect(state.p.target).toBe('a');
    expect(state.cells.a.value).toBe(WRITE_VALUE);
  });

  it('ler *p devolve o valor atual do alvo', () => {
    const { events } = run({ t: 'point', to: 'a' }, { t: 'inc', name: 'a' }, { t: 'read-through' });
    expect(events[2].read).toBe(11);
    expect(events[2].ub).toBe(false);
  });

  it('desreferenciar nullptr é reportado como UB e não altera o estado', () => {
    const before = initialState();
    const { state, event } = applyOp(before, { t: 'write-through' });
    expect(event.ub).toBe(true);
    expect(event.tone).toBe('danger');
    expect(state).toEqual(before);
    expect(applyOp(before, { t: 'read-through' }).event.ub).toBe(true);
  });
});

describe('pointer-bench: referência', () => {
  it('r = b copia o valor de b para a e não reassenta r', () => {
    const { state } = run({ t: 'ref-assign' });
    expect(state.cells.a.value).toBe(20);
    expect(state.cells.b.value).toBe(20);
    const after = run({ t: 'ref-assign' }, { t: 'ref-write' }).state;
    expect(after.cells.a.value).toBe(REF_VALUE);
    expect(after.cells.b.value).toBe(20);
  });

  it('depois de r = b, alterar b não afeta a', () => {
    const { state } = run({ t: 'ref-assign' }, { t: 'inc', name: 'b' });
    expect(state.cells.a.value).toBe(20);
    expect(state.cells.b.value).toBe(21);
  });
});

describe('pointer-bench: escopo e dangling', () => {
  it('p = &temp só é possível com o bloco aberto', () => {
    expect(unavailable(initialState(), { t: 'point', to: 'temp' })).not.toBeNull();
    expect(() => applyOp(initialState(), { t: 'point', to: 'temp' })).toThrow();
    const open = run({ t: 'open' }).state;
    expect(unavailable(open, { t: 'point', to: 'temp' })).toBeNull();
    expect(unavailable(open, { t: 'open' })).not.toBeNull();
    expect(unavailable(initialState(), { t: 'close' })).not.toBeNull();
  });

  it('fechar o bloco deixa p dangling sem alterar p', () => {
    const open = run({ t: 'open' }, { t: 'point', to: 'temp' });
    expect(pointerStatus(open.state)).toBe('valid');
    expect(open.state.cells.temp.value).toBe(TEMP_VALUE);
    const closed = run({ t: 'open' }, { t: 'point', to: 'temp' }, { t: 'close' });
    expect(pointerStatus(closed.state)).toBe('dangling');
    expect(closed.state.p).toEqual(open.state.p);
    expect(closed.events[2].tone).toBe('danger');
  });

  it('usar um ponteiro dangling é UB e não altera o estado', () => {
    const closed = run({ t: 'open' }, { t: 'point', to: 'temp' }, { t: 'close' }).state;
    const { state, event } = applyOp(closed, { t: 'write-through' });
    expect(event.ub).toBe(true);
    expect(state).toEqual(closed);
  });

  it('reabrir o bloco reutiliza o endereço, mas p continua dangling', () => {
    const { state } = run({ t: 'open' }, { t: 'point', to: 'temp' }, { t: 'close' }, { t: 'open' });
    expect(state.cells.temp.status).toBe('alive');
    expect(pointerStatus(state)).toBe('dangling');
    expect(addressReused(state)).toBe(true);
    const fresh = applyOp(state, { t: 'point', to: 'temp' }).state;
    expect(pointerStatus(fresh)).toBe('valid');
  });

  it('fechar o bloco sem ponteiro para temp não deixa nada pendurado', () => {
    const { state, events } = run({ t: 'point', to: 'a' }, { t: 'open' }, { t: 'close' });
    expect(pointerStatus(state)).toBe('valid');
    expect(events[2].tone).toBe('neutral');
  });
});

describe('pointer-bench: replay e listagem', () => {
  it('desfazer é reaplicar a lista sem a última operação', () => {
    const ops: Op[] = [{ t: 'point', to: 'a' }, { t: 'write-through' }, { t: 'ref-assign' }];
    expect(replay(ops.slice(0, 2)).state.cells.a.value).toBe(WRITE_VALUE);
    expect(replay(ops).state.cells.a.value).toBe(20);
    expect(replay([]).state).toEqual(initialState());
  });

  it('gera o programa equivalente, indentando o bloco e marcando UB', () => {
    const { events } = run({ t: 'open' }, { t: 'point', to: 'temp' }, { t: 'close' }, { t: 'read-through' });
    const out = listing(events);
    const lines = out.code.split('\n');
    expect(lines.slice(-4)).toEqual([
      '{ int temp = 99;',
      '    p = &temp;',
      '}',
      "std::cout << *p << '\\n';   // comportamento indefinido",
    ]);
    expect(out.lastLine).toBe(lines.length);
    expect(out.ubLines).toEqual([lines.length]);
    expect(listing([]).lastLine).toBeNull();
  });
});

describe('pointer-bench: chamada de função', () => {
  const outcome = (mode: PassMode, passNull = false) => callOutcome({ mode, passNull });

  it('por valor: copia o objeto e o chamador não vê a alteração', () => {
    expect(outcome('value')).toEqual({ bytesCopied: CHARACTER_SIZE, heroAfter: 100, ending: 'returns' });
    const steps = callTrace({ mode: 'value', passNull: false });
    expect(steps[2].frame).toEqual({ kind: 'copy', health: 90, bytes: CHARACTER_SIZE });
    expect(steps[2].hero).toBe(100);
  });

  it('por referência e por ponteiro: copia um endereço e o chamador vê 90', () => {
    expect(outcome('reference')).toEqual({ bytesCopied: POINTER_SIZE, heroAfter: 90, ending: 'returns' });
    expect(outcome('pointer')).toEqual({ bytesCopied: POINTER_SIZE, heroAfter: 90, ending: 'returns' });
  });

  it('por const referência: a escrita não compila', () => {
    expect(outcome('const-reference').ending).toBe('compile-error');
    const steps = callTrace({ mode: 'const-reference', passNull: false });
    expect(steps[steps.length - 1].error?.kind).toBe('compile');
    expect(steps.every((s) => s.hero === 100)).toBe(true);
  });

  it('ponteiro nulo: compila e falha na desreferência', () => {
    expect(outcome('pointer', true)).toEqual({ bytesCopied: POINTER_SIZE, heroAfter: null, ending: 'crash' });
    expect(callCode({ mode: 'pointer', passNull: true })).toContain('applyPoison(nullptr);');
  });

  it('cada passo aponta para uma linha existente do código mostrado', () => {
    const modes: PassMode[] = ['value', 'reference', 'const-reference', 'pointer'];
    for (const mode of modes) {
      for (const passNull of [false, true]) {
        const cfg = { mode, passNull };
        const total = callCode(cfg).split('\n').length;
        for (const step of callTrace(cfg)) {
          expect(step.line).toBeGreaterThanOrEqual(1);
          expect(step.line).toBeLessThanOrEqual(total);
        }
      }
    }
  });

  it('as linhas em foco contêm o que a narração descreve', () => {
    const lineOf = (mode: PassMode, i: number, passNull = false) => {
      const cfg = { mode, passNull };
      return callCode(cfg).split('\n')[callTrace(cfg)[i].line - 1];
    };
    expect(lineOf('value', 0)).toContain('Character hero');
    expect(lineOf('value', 1)).toContain('void applyPoison(Character c)');
    expect(lineOf('value', 2)).toContain('c.health -= 10');
    expect(lineOf('value', 3)).toContain('hero.health == ?');
    expect(lineOf('pointer', 2)).toContain('c->health');
    expect(lineOf('const-reference', 1)).toContain('c.health = after');
  });
});
