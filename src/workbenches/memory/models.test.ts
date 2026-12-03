import { describe, expect, it } from 'vitest';
import { rng } from '../shared/rng';
import { run } from './call-stack/model';
import * as ptr from './pointers/model';
import * as heap from './heap/model';
import * as own from './ownership/model';
import * as lay from './layout/model';
import * as aos from './aos-soa/model';

describe('pilha de chamadas', () => {
  it('frame = 16 + variáveis, múltiplo de 16', () => {
    const t = run('calls', 30, 4096);
    // main: 2 int → 24 → 32; attack: 4 int → 32; applyArmor: 3 int → 28 → 32.
    const deep = t.steps.find((s) => s.frames.length === 3)!;
    expect(deep.frames.map((f) => [f.fn, f.offset, f.size])).toEqual([['main', 0, 32], ['attack', 32, 32], ['applyArmor', 64, 32]]);
    expect(t).toMatchObject({ framesCreated: 3, maxDepth: 3, peak: 96, result: 100 - 31, overflow: false });
  });
  it('recursão simples: n + 2 frames ao mesmo tempo e o mesmo número criados', () => {
    for (const n of [0, 1, 7]) expect(run('recursion', n, 1e6)).toMatchObject({ result: n + 1, maxDepth: n + 2, framesCreated: n + 2 });
  });
  it('recursão dupla: a profundidade cresce com n; as chamadas, muito mais', () => {
    const calls = (n: number): number => (n < 2 ? 1 : 1 + calls(n - 1) + calls(n - 2));
    for (const n of [0, 1, 2, 5]) {
      const t = run('fib', n, 1e6);
      expect(t.framesCreated).toBe(calls(n) + 1);
      expect(t.maxDepth).toBe(Math.max(1, n) + 1);
    }
    expect(run('fib', 5, 1e6).result).toBe(5);
  });
  it('a pilha é LIFO, contígua e volta a zero', () => {
    for (const s of ['calls', 'recursion', 'fib', 'scope'] as const) {
      const t = run(s, 4, 1e6);
      for (const step of t.steps) {
        let at = 0;
        for (const f of step.frames) {
          expect(f.offset).toBe(at);
          expect(f.size % 16).toBe(0);
          at += f.size;
          for (const v of f.slots) expect(v.offset >= f.offset + 16 && v.offset + v.size <= f.offset + f.size).toBe(true);
        }
        expect(step.used).toBe(at);
      }
      expect(t.steps.at(-1)!.used).toBe(0);
    }
  });
  it('estouro acontece exatamente quando o próximo frame não cabe', () => {
    expect(run('recursion', 3, 32 + 4 * 32).overflow).toBe(false);
    const t = run('recursion', 3, 32 + 4 * 32 - 1);
    expect(t).toMatchObject({ overflow: true, result: null });
    expect(t.steps.at(-1)!.event).toBe('overflow');
  });
  it('escopo: cada volta cria um objeto novo no mesmo lugar, sem mudar o frame', () => {
    const t = run('scope', 3, 1e6);
    const born = t.steps.filter((s) => s.event === 'local' && s.line === 4);
    expect(born).toHaveLength(3);
    expect(new Set(t.steps.filter((s) => s.frames.length).map((s) => s.frames[0].size)).size).toBe(1);
    expect(t.lifetimes).toBe(2 + 3);
    expect(run('scope', 0, 1e6)).toMatchObject({ result: 0, lifetimes: 2 });
  });
  it('endereço de local: para no comportamento indefinido, sem valor', () => {
    const t = run('local-address', 50, 1e6);
    expect(t).toMatchObject({ undefinedBehavior: true, result: null });
    expect(t.steps.at(-1)!.event).toBe('undefined');
    expect(t.steps.some((s) => s.residue?.from === 'spawn')).toBe(true);
  });
});

describe('ponteiros e referências', () => {
  const val = (w: ptr.World) => [w.objects.hp.value, w.objects.shield.value, w.objects.copy.value];
  it('copiar valor não é apontar', () => {
    expect(val(ptr.replay([{ t: 'copy-hp' }, { t: 'set', name: 'hp', v: 5 }]))).toEqual([5, 40, 100]);
    expect(val(ptr.replay([{ t: 'point', p: 'p', to: 'hp' }, { t: 'write', p: 'p', v: 5 }]))).toEqual([5, 40, 0]);
  });
  it('atribuir a uma referência copia valor, não religa', () => {
    const w = ptr.replay([{ t: 'ref-assign' }, { t: 'ref-write', v: 1 }]);
    expect(val(w)).toEqual([1, 40, 0]);
  });
  it('q = p copia o endereço; reapontar p não muda q', () => {
    const w = ptr.replay([{ t: 'point', p: 'p', to: 'hp' }, { t: 'alias' }, { t: 'point', p: 'p', to: 'shield' }, { t: 'write', p: 'q', v: 9 }]);
    expect(val(w)).toEqual([9, 40, 0]);
    expect(ptr.aliases(w, 'hp')).toEqual(['hp', 'ref', '*q']);
    expect(ptr.aliases(w, 'shield')).toEqual(['shield', '*p']);
  });
  it('nulo e dangling interrompem sem valor', () => {
    expect(ptr.replay([{ t: 'write', p: 'p', v: 1 }, { t: 'set', name: 'hp', v: 1 }])).toMatchObject({ error: { kind: 'null', at: 0 }, objects: { hp: { value: 100 } } });
    const ops: ptr.Op[] = [{ t: 'open' }, { t: 'point', p: 'p', to: 'temp' }, { t: 'close' }];
    expect(ptr.status(ptr.replay(ops), ptr.replay(ops).p)).toBe('dangling');
    expect(ptr.replay([...ops, { t: 'read', p: 'p' }]).error?.kind).toBe('dangling');
  });
  it('outro objeto no mesmo lugar não revalida o ponteiro antigo', () => {
    const w = ptr.replay([{ t: 'open' }, { t: 'point', p: 'p', to: 'temp' }, { t: 'close' }, { t: 'open' }]);
    expect(w.objects.temp.alive).toBe(true);
    expect(ptr.status(w, w.p)).toBe('dangling');
  });
  it('apontar para um nome fora de escopo não compila', () => expect(ptr.replay([{ t: 'point', p: 'p', to: 'temp' }]).error?.kind).toBe('compile'));
});

describe('alocador', () => {
  const c = (o: Partial<heap.Config> = {}): heap.Config => ({ size: 512, policy: 'first', coalesce: true, ...o });
  const a = (size: number): heap.HeapOp => ({ t: 'alloc', size });
  const f = (id: number): heap.HeapOp => ({ t: 'free', id });
  it('tamanho reservado: cabeçalho + múltiplo de 16', () => expect([0, 1, 16, 17, 24, 100].map(heap.need)).toEqual([32, 32, 32, 48, 48, 128]));
  it('integridade em cargas aleatórias, para todas as políticas', () => {
    for (let seed = 0; seed < 60; seed++)
      for (const policy of ['first', 'best', 'worst'] as const)
        for (const coalesce of [true, false]) {
          const cfg = c({ policy, coalesce, size: 1024 });
          const ops = heap.workload(seed, 60);
          let h = heap.empty(cfg);
          for (const op of heap.runWorkload(ops, cfg).applied) {
            h = heap.step(h, op, cfg);
            expect(heap.violations(h, cfg)).toEqual([]);
            expect(h.fault).toBeNull();
          }
          const s = heap.stats(h);
          expect(s.reserved + s.free).toBe(1024);
          expect(s.external).toBeGreaterThanOrEqual(0);
        }
  });
  it('liberar tudo com fusão devolve um único bloco; sem fusão, não', () => {
    const ops = [a(24), a(24), a(24), f(2), f(1), f(3)];
    expect(heap.runOps(ops, c()).blocks).toEqual([{ at: 0, size: 512, id: null, requested: 0 }]);
    expect(heap.runOps(ops, c({ coalesce: false })).blocks.length).toBe(4);
  });
  it('fragmentação externa: há bytes livres, mas nenhum bloco serve', () => {
    // 4 × 128 ocupam 512; liberar alternados deixa 2 × 128 livres.
    const ops = [a(112), a(112), a(112), a(112), f(1), f(3), a(200)];
    const h = heap.runOps(ops, c());
    expect(heap.stats(h)).toMatchObject({ free: 256, largestFree: 128, external: 0.5, live: 2 });
    expect(h.failed).toBe(1);
  });
  it('best-fit escolhe o menor que serve; worst-fit, o maior; first-fit, o primeiro', () => {
    // Livres: 96 (em 0) e 64 (em 128) e o resto.
    const base = [a(80), a(16), a(48), a(16), f(1), f(3)];
    const at = (policy: heap.Policy) => heap.runOps([...base, a(40)], c({ policy })).blocks.find((b) => b.id === 5)!.at;
    expect(at('first')).toBe(0);
    expect(at('best')).toBe(128);
    expect(at('worst')).toBe(224);
  });
  it('sobra pequena demais fica no bloco (fragmentação interna)', () => {
    const h = heap.runOps([a(48), a(16), f(1), a(40)], c());
    expect(h.blocks[0]).toMatchObject({ size: 64, requested: 40 });
    const tight = heap.runOps([a(64), a(16), f(1), a(48)], c());
    expect(tight.blocks[0]).toMatchObject({ size: 80, requested: 48 });
  });
  it('double free para o modelo', () => {
    const h = heap.runOps([a(8), f(1), f(1), a(8)], c());
    expect(h.fault).toContain('double free');
    expect(heap.stats(h).live).toBe(0);
  });
  it('heap cheio: recusa sem corromper', () => {
    const cfg = c({ size: 64 });
    const h = heap.runOps([a(48), a(1)], cfg);
    expect(h.failed).toBe(1);
    expect(heap.violations(h, cfg)).toEqual([]);
  });
});

describe('posse', () => {
  const go = (...ops: own.Op[]) => own.replay(ops);
  it('unique: mover transfere sem destruir; sobrescrever destrói', () => {
    const w = go({ t: 'u-make', to: 'u1' }, { t: 'u-move', from: 'u1', to: 'u2' });
    expect(w).toMatchObject({ u1: null, u2: 1, destroyed: 0 });
    expect(go({ t: 'u-make', to: 'u1' }, { t: 'u-make', to: 'u2' }, { t: 'u-move', from: 'u1', to: 'u2' })).toMatchObject({ u2: 1, destroyed: 1 });
    expect(go({ t: 'u-copy' }).error?.kind).toBe('compile');
  });
  it('shared: copiar soma, mover não, o último destrói', () => {
    const w = go({ t: 's-make', to: 's1' }, { t: 's-copy', from: 's1', to: 's2' }, { t: 's-move', from: 's2', to: 's3' });
    expect(w.objects[0]).toMatchObject({ strong: 2, alive: true });
    expect(go({ t: 's-make', to: 's1' }, { t: 's-copy', from: 's1', to: 's2' }, { t: 's-reset', on: 's1' }, { t: 's-reset', on: 's2' })).toMatchObject({ destroyed: 1 });
  });
  it('weak: não mantém vivo; a memória de make_shared só sai com o último observador', () => {
    const w = go({ t: 's-make', to: 's1' }, { t: 'w-from', from: 's1' }, { t: 's-reset', on: 's1' });
    expect(w.objects[0]).toMatchObject({ alive: false, released: false, weak: 1 });
    expect(own.replay([{ t: 's-make', to: 's1' }, { t: 'w-from', from: 's1' }, { t: 's-reset', on: 's1' }, { t: 'w-lock', to: 's2' }]).s2).toBeNull();
    expect(go({ t: 's-make', to: 's1' }, { t: 'w-from', from: 's1' }, { t: 's-reset', on: 's1' }, { t: 'w-reset' }).objects[0].released).toBe(true);
  });
  it('ciclo de shared_ptr vaza; com weak_ptr em um lado, não', () => {
    const base: own.Op[] = [{ t: 's-make', to: 's1' }, { t: 's-make', to: 's2' }, { t: 'link', from: 's1', to: 's2', strong: true }];
    const cycle = go(...base, { t: 'link', from: 's2', to: 's1', strong: true }, { t: 'scope-end' });
    expect(own.leaked(cycle).map((o) => o.id)).toEqual([1, 2]);
    expect(cycle.destroyed).toBe(0);
    const weak = go(...base, { t: 'link', from: 's2', to: 's1', strong: false }, { t: 'scope-end' });
    expect(own.leaked(weak)).toEqual([]);
    expect(weak).toMatchObject({ destroyed: 2 });
    expect(weak.objects.every((o) => o.released)).toBe(true);
  });
  it('ponteiro cru: zerar vaza, liberar duas vezes para o modelo', () => {
    expect(own.leaked(go({ t: 'raw-new' }, { t: 'raw-null' }))).toHaveLength(1);
    expect(go({ t: 'raw-new' }, { t: 'raw-delete' }, { t: 'raw-delete' }).error?.kind).toBe('ub');
    expect(own.leaked(go({ t: 'raw-new' }, { t: 'scope-end' }))).toHaveLength(1);
    expect(own.leaked(go({ t: 'raw-new' }, { t: 'raw-delete' }, { t: 'scope-end' }))).toEqual([]);
  });
  it('contadores batem com quem aponta, em sequências aleatórias', () => {
    const S = ['s1', 's2', 's3'] as const;
    for (let seed = 0; seed < 300; seed++) {
      const r = rng(seed);
      const s = () => S[Math.floor(r() * 3)];
      const u = () => (r() < 0.5 ? 'u1' : 'u2') as own.UName;
      const ops: own.Op[] = [];
      for (let i = 0; i < 25; i++) {
        const k = Math.floor(r() * 11);
        const op: own.Op = k === 0 ? { t: 's-make', to: s() } : k === 1 ? { t: 's-copy', from: s(), to: s() } : k === 2 ? { t: 's-move', from: s(), to: s() } : k === 3 ? { t: 's-reset', on: s() } : k === 4 ? { t: 'w-from', from: s() } : k === 5 ? { t: 'w-lock', to: s() } : k === 6 ? { t: 'w-reset' } : k === 7 ? { t: 'link', from: s(), to: s(), strong: r() < 0.6 } : k === 8 ? { t: 'u-make', to: u() } : k === 9 ? { t: 'u-move', from: u(), to: u() } : { t: 'u-reset', on: u() };
        ops.push(op);
        const w = own.replay(ops);
        expect(own.violations(w), `seed ${seed}: ${ops.map(own.toCode).join(' ')}`).toEqual([]);
        if (w.error) ops.pop();
      }
      const end = own.replay([...ops, { t: 'scope-end' }]);
      expect(own.violations(end)).toEqual([]);
      // Só sobra vivo quem pertence a um ciclo de donos.
      expect(end.objects.filter((o) => o.alive).every((o) => own.leaked(end).includes(o) && o.strong > 0)).toBe(true);
    }
  });
});

describe('layout', () => {
  const size = (types: lay.TypeId[], abi: lay.Abi = 'lp64') => lay.layout(types.map((type, i) => ({ type, name: `m${i}` })), abi);
  it('casos calculados à mão', () => {
    expect(size(['char', 'int32', 'char'])).toMatchObject({ size: 12, align: 4, offsets: [0, 4, 8], padding: 6 });
    expect(size(['int32', 'char', 'char'])).toMatchObject({ size: 8, padding: 2 });
    expect(size(['bool', 'double'])).toMatchObject({ size: 16, offsets: [0, 8] });
    expect(size(['char', 'vec3f'])).toMatchObject({ size: 16, align: 4, offsets: [0, 4] });
    expect(size([])).toMatchObject({ size: 1, align: 1 });
  });
  it('as ABIs diferem onde devem', () => {
    expect(size(['bool', 'double'], 'ilp32')).toMatchObject({ size: 12, align: 4, offsets: [0, 4] });
    expect(size(['pointer', 'long', 'int16'], 'lp64').size).toBe(24);
    expect(size(['pointer', 'long', 'int16'], 'llp64').size).toBe(16);
    expect(size(['pointer', 'long', 'int16'], 'ilp32').size).toBe(12);
  });
  it('invariantes em structs aleatórios', () => {
    for (let seed = 0; seed < 400; seed++) {
      const r = rng(seed);
      const fields = Array.from({ length: Math.floor(r() * 7) }, (_, i): lay.Field => ({ name: `m${i}`, type: lay.TYPES[Math.floor(r() * lay.TYPES.length)].id }));
      for (const { id } of lay.ABIS) {
        expect(lay.violations(fields, id)).toEqual([]);
        if (fields.length <= 5) {
          const best = lay.bestOrder(fields, id);
          expect(best.size).toBeLessThanOrEqual(lay.layout(fields, id).size);
          // Para estes tipos, alinhamento decrescente já é ótimo.
          const sorted = [...fields].sort((a, b) => lay.sizeAlign(b.type, id).align - lay.sizeAlign(a.type, id).align);
          expect(lay.layout(sorted, id).size).toBe(best.size);
        }
      }
    }
  });
  it('arrays: elementos que cruzam linhas', () => {
    const l = size(['double', 'double', 'double']); // 24 bytes
    // 64/24: os elementos 2 (48–71) e 5 (120–143) cruzam; o 8 começa em 192 = 3 × 64.
    expect(lay.arrayStats(l, 8, 64)).toEqual({ bytes: 192, padding: 0, straddling: 2 });
    expect(lay.arrayStats(size(['double', 'double']), 100, 64).straddling).toBe(0);
  });
  it('o parâmetro do programa vai e volta, e recusa o que não é struct', () => {
    for (const p of lay.PRESETS) expect(lay.decode(lay.encode(p.fields))).toEqual(p.fields);
    for (const bad of ['', 'int:', 'int32:1a', 'int32:a;b', 'nope:a', 'int32:a,int32:a', 'int32:a}; int x']) expect(lay.decode(bad)).toBeNull();
  });
});

describe('AoS × SoA', () => {
  const c = (o: Partial<aos.Config>): aos.Config => ({ layout: 'aos', count: 64, used: ['hp'], pattern: 'all', line: 64, block: 8, entity: 0, ...o });
  it('um campo de todas as entidades: SoA toca só o próprio array', () => {
    expect(aos.AOS_STRIDE).toBe(64);
    expect(aos.evaluate(c({})).lines.size).toBe(64);
    expect(aos.evaluate(c({ layout: 'soa' })).lines.size).toBe(4);
    expect(aos.evaluate(c({ layout: 'soa' }))).toMatchObject({ useful: 256, loaded: 256 });
  });
  it('contraexemplo: uma entidade inteira favorece AoS', () => {
    const used = aos.MEMBERS.map((m) => m.name);
    expect(aos.evaluate(c({ used, pattern: 'one' })).lines.size).toBe(1);
    expect(aos.evaluate(c({ used, pattern: 'one', layout: 'soa' })).lines.size).toBe(5);
  });
  it('endereços não se sobrepõem e cabem no total, nos três layouts', () => {
    for (const layout of ['aos', 'soa', 'aosoa'] as const)
      for (const count of [1, 7, 33]) {
        const cfg = c({ layout, count, used: aos.MEMBERS.map((m) => m.name) });
        const seen = new Set<number>();
        for (const a of aos.accesses(cfg))
          for (let b = a.address; b < a.address + a.size; b++) {
            expect(seen.has(b)).toBe(false);
            seen.add(b);
            expect(b).toBeLessThan(aos.totalBytes(cfg));
          }
        for (const a of aos.accesses(cfg)) expect(a.address % aos.MEMBERS.find((m) => m.name === a.member)!.align).toBe(0);
      }
  });
  it('fronteiras: nenhuma entidade, nenhum campo, entidade fora do array', () => {
    expect(aos.evaluate(c({ count: 0 }))).toMatchObject({ useful: 0, loaded: 0 });
    expect(aos.evaluate(c({ used: [] })).lines.size).toBe(0);
    expect(aos.evaluate(c({ pattern: 'one', entity: 64 })).lines.size).toBe(0);
  });
});
