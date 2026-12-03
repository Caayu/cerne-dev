import { describe, expect, it } from 'vitest';
import { Machine, int, nullPtr, pointedBy, pointerStatus, scenarioById, scenarios, STACK_TOP, type Scenario, type Snapshot } from './sim';

function scenario(id: Parameters<typeof scenarioById.get>[0]): Scenario {
  const found = scenarioById.get(id);
  if (!found) throw new Error(`cenário ${id}`);
  return found;
}

function slot(snap: Snapshot, fn: string, name: string) {
  const frame = [...snap.frames].reverse().find((f) => f.fn === fn);
  const found = frame?.slots.find((s) => s.name === name);
  if (!found) throw new Error(`${fn}::${name} não está na stack`);
  return found;
}

const last = (s: Scenario) => s.snapshots[s.snapshots.length - 1];
const faultKinds = (s: Scenario) => s.snapshots.flatMap((snap) => snap.faults.map((f) => f.kind));

describe('memory-machine: invariantes de todos os cenários', () => {
  it.each(scenarios.map((s) => [s.id, s] as const))('%s é consistente em todos os passos', (_id, s) => {
    expect(s.snapshots.length).toBeGreaterThanOrEqual(8);
    for (const snap of s.snapshots) {
      expect(snap.line).toBeGreaterThanOrEqual(1);
      expect(snap.line).toBeLessThanOrEqual(s.code.length + 1);
      expect(snap.title.length).toBeGreaterThan(3);
      expect(snap.text.length).toBeGreaterThan(20);

      // Na stack, os endereços decrescem e nenhum objeto se sobrepõe a outro.
      const slots = snap.frames.flatMap((f) => f.slots);
      for (let i = 1; i < slots.length; i++) expect(slots[i].addr + slots[i].size).toBeLessThanOrEqual(slots[i - 1].addr);
      for (const s2 of slots) expect(s2.addr % s2.size).toBe(0);
      const lowest = slots.length ? slots[slots.length - 1].addr : STACK_TOP;
      expect(snap.sp).toBe(lowest);
      expect(snap.stats.stackBytes).toBe(STACK_TOP - snap.sp);

      // Bytes antigos só existem abaixo do stack pointer.
      for (const r of snap.residue) expect(r.addr + r.size).toBeLessThanOrEqual(snap.sp);

      // No heap, blocos não se sobrepõem.
      for (let i = 1; i < snap.heap.length; i++) expect(snap.heap[i - 1].addr + snap.heap[i - 1].size).toBeLessThanOrEqual(snap.heap[i].addr);
    }
    expect(last(s).ended).toBe(true);
    expect(last(s).frames).toEqual([]);
  });
});

describe('memory-machine: chamadas e frames', () => {
  const s = scenario('frames');

  it('empilha no máximo três frames e reutiliza os mesmos endereços na segunda chamada', () => {
    expect(Math.max(...s.snapshots.map((snap) => snap.frames.length))).toBe(3);
    const inStrike = s.snapshots.filter((snap) => snap.frames.length === 2 && snap.frames[1].fn === 'strike' && snap.line === 7);
    expect(inStrike).toHaveLength(2);
    expect(slot(inStrike[0], 'strike', 'doubled').addr).toBe(slot(inStrike[1], 'strike', 'doubled').addr);
    expect(slot(inStrike[0], 'strike', 'doubled').value).toEqual(int(20));
    expect(slot(inStrike[1], 'strike', 'doubled').value).toEqual(int(40));
  });

  it('um local ainda não inicializado mostra os bytes da chamada anterior', () => {
    const entries = s.snapshots.filter((snap) => snap.frames.length === 2 && snap.line === 6);
    expect(slot(entries[0], 'strike', 'doubled')).toMatchObject({ alive: false, value: { t: 'uninit' } });
    expect(slot(entries[1], 'strike', 'doubled').value).toEqual({ t: 'uninit', stale: 20 });
    expect(slot(entries[1], 'strike', 'result').value).toEqual({ t: 'uninit', stale: 15 });
  });

  it('retornar não apaga os bytes do frame', () => {
    const afterArmor = s.snapshots.find((snap) => snap.line === 4)!;
    expect(afterArmor.frames).toHaveLength(2);
    expect(afterArmor.residue.map((r) => r.from)).toContain('reduced de armor()');
    expect(afterArmor.residue.find((r) => r.from === 'reduced de armor()')?.value).toEqual(int(15));
  });

  it('termina sem alocações nem erros', () => {
    expect(last(s).stats).toMatchObject({ allocations: 0, frees: 0, leakedBlocks: 0, stackBytes: 0 });
    expect(faultKinds(s)).toEqual([]);
    expect(last(s).tone).toBe('ok');
  });
});

describe('memory-machine: new e delete', () => {
  const s = scenario('new-delete');

  it('o ponteiro vive na stack e o objeto no heap', () => {
    const snap = s.snapshots.find((x) => x.line === 4)!;
    const hp = slot(snap, 'main', 'hp');
    expect(hp.size).toBe(8);
    expect(pointerStatus(snap, hp.value)).toMatchObject({ status: 'valid', region: 'heap' });
    expect(snap.heap[0]).toMatchObject({ state: 'live', value: int(70), requested: 4, size: 16, reachable: true });
    expect(pointedBy(snap, snap.heap[0].addr)).toEqual(['hp']);
  });

  it('delete não altera o ponteiro: ele fica dangling até ser anulado', () => {
    const afterDelete = s.snapshots.find((x) => x.line === 5)!;
    expect(afterDelete.heap[0].state).toBe('freed');
    expect(pointerStatus(afterDelete, slot(afterDelete, 'main', 'hp').value)).toMatchObject({ status: 'dangling', reason: 'freed-block' });
    const afterNull = s.snapshots.find((x) => x.line === 6)!;
    expect(pointerStatus(afterNull, slot(afterNull, 'main', 'hp').value)).toEqual({ status: 'null' });
  });

  it('não vaza e não comete erros', () => {
    expect(faultKinds(s)).toEqual([]);
    expect(last(s).stats).toMatchObject({ allocations: 1, frees: 1, heapLiveBytes: 0 });
  });
});

describe('memory-machine: leak', () => {
  const s = scenario('leak');

  it('o bloco fica inalcançável no instante em que o frame retorna', () => {
    const firstReturn = s.snapshots.find((x) => x.line === 4)!;
    expect(firstReturn.heap).toHaveLength(1);
    expect(firstReturn.heap[0]).toMatchObject({ state: 'live', reachable: false, value: int(6) });
    expect(firstReturn.stats.leakedBlocks).toBe(1);
  });

  it('sobrescrever o único ponteiro também vaza', () => {
    const before = s.snapshots.find((x) => x.line === 9)!;
    const after = s.snapshots.find((x) => x.line === 10)!;
    expect(before.stats.leakedBlocks).toBe(2);
    expect(after.stats.leakedBlocks).toBe(3);
  });

  it('termina com três blocos vazados e reporta o leak', () => {
    expect(last(s).stats).toMatchObject({ allocations: 4, frees: 1, leakedBlocks: 3 });
    expect(last(s).faults.map((f) => f.kind)).toEqual(['leak']);
    expect(last(s).tone).toBe('danger');
  });
});

describe('memory-machine: endereço de um local', () => {
  const s = scenario('dangling-stack');

  it('o local morto e o local da função seguinte ocupam o mesmo endereço', () => {
    const weakest = slot(s.snapshots.find((x) => x.line === 2)!, 'findWeakest', 'weakest');
    const roll = slot(s.snapshots.find((x) => x.line === 7)!, 'rollDice', 'roll');
    expect(roll.addr).toBe(weakest.addr);
  });

  it('o ponteiro nasce dangling e depois aponta para outro objeto', () => {
    const born = s.snapshots.find((x) => x.line === 12 && x.frames.length === 1)!;
    expect(pointerStatus(born, slot(born, 'main', 'target').value)).toMatchObject({ status: 'dangling', reason: 'dead-frame' });
    const reused = s.snapshots.find((x) => x.line === 7)!;
    expect(pointerStatus(reused, slot(reused, 'main', 'target').value)).toMatchObject({ status: 'dangling', reason: 'reused' });
  });

  it('a mesma leitura devolve 12 e depois 6', () => {
    expect(slot(s.snapshots.find((x) => x.line === 13)!, 'main', 'before').value).toEqual(int(12));
    expect(slot(s.snapshots.find((x) => x.line === 15)!, 'main', 'after').value).toEqual(int(6));
    expect(faultKinds(s)).toEqual(['dangling-read', 'dangling-read']);
    expect(last(s).tone).toBe('warn');
  });
});

describe('memory-machine: use-after-free', () => {
  const s = scenario('use-after-free');

  it('o allocator devolve o endereço recém-liberado', () => {
    const potion = s.snapshots.find((x) => x.line === 2)!.heap[0];
    const afterArrow = s.snapshots.find((x) => x.line === 5)!;
    expect(afterArrow.heap).toHaveLength(1);
    expect(afterArrow.heap[0].addr).toBe(potion.addr);
    expect(afterArrow.heap[0].id).not.toBe(potion.id);
    expect(pointerStatus(afterArrow, slot(afterArrow, 'main', 'alias').value)).toMatchObject({ status: 'dangling', reason: 'reused' });
    expect(pointerStatus(afterArrow, slot(afterArrow, 'main', 'arrow').value)).toMatchObject({ status: 'valid' });
  });

  it('a escrita pelo ponteiro antigo corrompe o objeto novo', () => {
    const snap = s.snapshots.find((x) => x.line === 7)!;
    expect(slot(snap, 'main', 'shots').value).toEqual(int(0));
  });

  it('registra corrupção, liberação por ponteiro dangling e double free, nesta ordem', () => {
    expect(faultKinds(s)).toEqual(['corruption', 'dangling-free', 'double-free']);
  });
});

describe('memory-machine: static', () => {
  const s = scenario('static');

  it('variáveis estáticas existem antes de main e fora da stack', () => {
    expect(s.snapshots[0].frames).toEqual([]);
    expect(s.snapshots[0].statics.map((x) => [x.name, x.value])).toEqual([
      ['counter', int(0)],
      ['g_wave', int(1)],
    ]);
  });

  it('o local recomeça a cada chamada; a static acumula', () => {
    const end = s.snapshots[s.snapshots.length - 2];
    expect(slot(end, 'main', 'a').value).toEqual(int(11));
    expect(slot(end, 'main', 'b').value).toEqual(int(21));
    expect(end.statics.map((x) => x.value)).toEqual([int(2), int(2)]);
  });
});

describe('memory-machine: a máquina', () => {
  it('delete de nullptr não faz nada', () => {
    const m = new Machine();
    m.call('main', { locals: [['p', 'int*']] });
    m.declare('p', nullPtr);
    m.free('p');
    m.step(1, 'passo', 'delete de nullptr é permitido pela linguagem.');
    expect(m.snapshots[0].faults).toEqual([]);
    expect(m.snapshots[0].stats.frees).toBe(0);
  });

  it('desreferenciar nullptr é um erro', () => {
    const m = new Machine();
    m.call('main', { locals: [['p', 'int*']] });
    m.declare('p', nullPtr);
    m.load('p');
    m.step(1, 'passo', 'leitura através de um ponteiro nulo.');
    expect(m.snapshots[0].faults.map((f) => f.kind)).toEqual(['null-deref']);
  });

  it('ler um bloco liberado é use-after-free e devolve os bytes antigos', () => {
    const m = new Machine();
    m.call('main', { locals: [['p', 'int*']] });
    m.declare('p', m.alloc('int', int(42)));
    m.free('p');
    expect(m.load('p')).toEqual(int(42));
    m.step(1, 'passo', 'leitura de um bloco que já voltou ao allocator.');
    expect(m.snapshots[0].faults.map((f) => f.kind)).toEqual(['use-after-free']);
  });

  it('um ponteiro para um local de um frame vivo é válido', () => {
    const m = new Machine();
    m.call('main', { locals: [['x', 'int'], ['p', 'int*']] });
    m.declare('x', int(5));
    m.declare('p', m.addressOf('x'));
    m.store('p', int(9));
    m.step(1, 'passo', 'escrita através de um ponteiro para um local vivo.');
    const snap = m.snapshots[0];
    expect(snap.faults).toEqual([]);
    expect(snap.frames[0].slots[0].value).toEqual(int(9));
    expect(pointerStatus(snap, snap.frames[0].slots[1].value)).toMatchObject({ status: 'valid', region: 'stack' });
  });
});
