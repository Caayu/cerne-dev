import { describe, expect, it } from 'vitest';
import { rng } from '../shared/rng';
import { capacity, countMisses, locate, simulate, totals, trace, type Access, type CacheConfig, type Policy, type TraceConfig } from './cache/model';
import { experiment as cacheX } from './cache/experiment';
import { counts, execute, parse, preset, PRESETS, sameResult, WORDS } from './isa/model';
import { experiment as isaX } from './isa/experiment';
import { addresses, KERNELS, missRatio } from './locality/model';
import { schedule, type PipelineConfig } from './pipeline/model';
import { experiment as pipeX } from './pipeline/experiment';
import { ISAS, lanes, run, type Config as Simd } from './simd/model';

const cfg = (p: Partial<CacheConfig> = {}): CacheConfig => ({ line: 64, sets: 4, ways: 1, policy: 'lru', seed: 1, ...p });
const at = (...list: number[]): Access[] => list.map((address) => ({ address, label: String(address) }));
const T: TraceConfig = { trace: 'sequential', n: 16, stride: 1, rows: 4, cols: 4, passes: 2, arrays: 2, distance: 256, seed: 1 };
const pattern = (c: CacheConfig, ...list: number[]) => simulate(c, at(...list)).steps.map((s) => (s.hit ? 'H' : 'M')).join('');

describe('cache', () => {
  it('decompõe o endereço em linha, conjunto, tag e deslocamento', () => {
    // 0x1234 = 4660; linha 72 (4660 ÷ 64), resto 52; conjunto 72 mod 4 = 0; tag 18.
    expect(locate(cfg(), 0x1234)).toEqual({ block: 72, set: 0, tag: 18, offset: 52 });
    expect(capacity(cfg({ ways: 2 }))).toBe(512);
  });
  it('uma linha atende os vizinhos: 1 miss a cada 16 int32', () => {
    expect(totals(simulate(cfg(), trace({ ...T, n: 64 })).steps)).toMatchObject({ accesses: 64, hits: 60, misses: 4, compulsory: 4 });
  });
  it('separa conflito de capacidade (3C)', () => {
    // 0 e 256 caem no conjunto 0; a cache de 4 linhas tem espaço de sobra.
    expect(simulate(cfg(), at(0, 256, 0, 256)).steps.map((s) => s.kind)).toEqual(['compulsory', 'compulsory', 'conflict', 'conflict']);
    // 5 linhas em círculo em 4 posições totalmente associativas: não cabem.
    expect(simulate(cfg({ sets: 1, ways: 4 }), at(0, 64, 128, 192, 256, 0)).steps.at(-1)!.kind).toBe('capacity');
  });
  it('LRU, FIFO e aleatória expulsam linhas diferentes', () => {
    const c = cfg({ sets: 1, ways: 2 });
    // A B A C A: em LRU, C expulsa B; em FIFO, expulsa A.
    expect(pattern(c, 0, 64, 0, 128, 0)).toBe('MMHMH');
    expect(pattern({ ...c, policy: 'fifo' }, 0, 64, 0, 128, 0)).toBe('MMHMM');
    const random = (seed: number) => pattern({ ...c, policy: 'random', seed }, 0, 64, 0, 128, 0, 64, 128, 0, 64, 128);
    expect(random(3)).toBe(random(3));
    expect(new Set([1, 2, 3, 4, 5, 6].map(random)).size).toBeGreaterThan(1);
  });
  it('com 1 way a política não muda nada', () => {
    const list = trace({ ...T, trace: 'shuffled', n: 200 });
    const results = (['lru', 'fifo', 'random'] as Policy[]).map((policy) => totals(simulate(cfg({ policy }), list).steps).misses);
    expect(new Set(results).size).toBe(1);
  });
  it('FIFO tem a anomalia de Belady; LRU não (propriedade de pilha)', () => {
    const order = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5].map((b) => b * 64);
    const misses = (policy: Policy, ways: number) => totals(simulate(cfg({ sets: 1, ways, policy }), at(...order)).steps).misses;
    expect([misses('fifo', 3), misses('fifo', 4)]).toEqual([9, 10]);
    expect(misses('lru', 4)).toBeLessThanOrEqual(misses('lru', 3));
  });
  it('invariantes em traços sorteados: soma, posição única e contagem rápida igual', () => {
    const random = rng(42);
    for (let k = 0; k < 40; k++) {
      const c = cfg({ line: [16, 32, 64][k % 3], sets: 2 ** (k % 5), ways: 1 + (k % 4), policy: (['lru', 'fifo', 'random'] as Policy[])[k % 3], seed: k });
      const list = at(...Array.from({ length: 300 }, () => Math.floor(random() * 200) * 8));
      const s = simulate(c, list);
      const t = totals(s.steps);
      expect(t.hits + t.misses).toBe(300);
      expect(t.compulsory + t.capacity + t.conflict).toBe(t.misses);
      expect(t.compulsory).toBe(t.lines);
      const live = s.sets.flatMap((ways, set) => ways.flatMap((w) => (w ? [{ set, block: w.block }] : [])));
      expect(new Set(live.map((l) => l.block)).size).toBe(live.length);
      expect(live.every((l) => l.block % c.sets === l.set)).toBe(true);
      expect(countMisses(c, list.map((a) => a.address)).misses).toBe(t.misses);
    }
  });
  it('matriz por linhas e por colunas visitam os mesmos endereços', () => {
    const sorted = (k: 'rows' | 'columns') => trace({ ...T, trace: k, rows: 5, cols: 7 }).map((a) => a.address).sort((x, y) => x - y);
    expect(sorted('rows')).toEqual(sorted('columns'));
  });
  it('AoS toca uma linha por entidade; SoA, uma a cada 16', () => {
    const misses = (k: 'aos' | 'soa') => totals(simulate(cfg({ sets: 64 }), trace({ ...T, trace: k, n: 64 })).steps).misses;
    expect([misses('aos'), misses('soa')]).toEqual([64, 4]);
  });
  it('traço vazio', () => expect(totals(simulate(cfg(), []).steps)).toMatchObject({ accesses: 0, misses: 0 }));
  it('a seed padrão da investigação de políticas tem contraexemplo', () => {
    const o = cacheX.observe({ ...cacheX.initial, trace: 'repeat', sets: 1, ways: 4, n: 5, passes: 8, policy: 'random' });
    expect(Number(o.misses)).toBeLessThan(40);
  });
});

describe('localidade', () => {
  const c = { elem: 8, block: 8, cache: cfg({ sets: 16, ways: 8 }) } as const;
  it('cabe na cache: 1 miss por linha, em qualquer ordem', () => {
    expect(missRatio('rows', 16, c)).toBe(0.125);
    expect(missRatio('columns', 16, c)).toBe(0.125);
  });
  it('coluna com passo múltiplo dos conjuntos falta sempre; 48 cabe por conjunto', () => {
    expect(missRatio('columns', 64, c)).toBe(1);
    expect(missRatio('columns', 48, c)).toBe(0.125);
  });
  it('a blocagem visita os mesmos endereços e falta menos', () => {
    const set = (k: 'transpose' | 'blocked') => [...addresses(k, 20, 8, 8)].sort((a, b) => a - b);
    expect(set('blocked')).toEqual(set('transpose'));
    expect(missRatio('blocked', 128, c)).toBeLessThan(missRatio('transpose', 128, c) * 0.75);
  });
  it('bloco do tamanho da matriz é a transposta direta', () => expect([...addresses('blocked', 16, 8, 16)]).toEqual([...addresses('transpose', 16, 8, 16)]));
  it('taxas entre 0 e 1', () => KERNELS.forEach((k) => expect(missRatio(k, 24, c)).toSatisfy((v: number) => v > 0 && v <= 1)));
});

const exec = (source: string, memory: number[] = []) => execute(parse(source).program, memory);

describe('máquina didática', () => {
  it('executa aritmética, memória e desvio', () => {
    const r = exec('li r1, 3\nli r2, 4\nmul r3, r1, r2\nst r3, [r0+8]\nld r4, [r0+8]\nmax r5, r4, r1\nsub r6, r1, r2\nhalt');
    expect(r.end).toBe('halt');
    expect(r.regs).toEqual([0, 3, 4, 12, 12, 12, -1, 0]);
    expect(r.memory[2]).toBe(12);
  });
  it('a soma dá 100 nas duas versões, com 9 e 24 acessos à memória', () => {
    const of = (id: string) => {
      const run = exec(preset(id).text, preset(id).memory);
      const k = counts(run.trace);
      return [run.memory[16], k.loads + k.stores, k.executed];
    };
    expect(of('registrador')).toEqual([100, 9, 38]);
    expect(of('memoria')).toEqual([100, 24, 52]);
  });
  it('as duas versões de maior dano dão 30, com 16 e 8 desvios', () => {
    const of = (id: string) => [exec(preset(id).text, preset(id).memory).memory[16], counts(exec(preset(id).text, preset(id).memory).trace).branches];
    expect(of('maximo-desvio')).toEqual([30, 16]);
    expect(of('maximo-sem-desvio')).toEqual([30, 8]);
  });
  it('aponta erros de escrita por linha e não executa', () => {
    const { errors } = parse('li r9, 1\nfoo r1\nadd r1, r2\nld r1, r2\njmp nada\nli r1, x\na: halt\na: halt');
    expect(errors.map((e) => e.line).sort()).toEqual([1, 2, 3, 4, 5, 6, 8]);
    expect(parse('toString r1').errors).toHaveLength(1);
  });
  it('detecta endereço inválido, laço sem fim e falta de halt', () => {
    expect(exec('li r1, 2\nld r2, [r1]\nhalt').end).toBe('fault');
    expect(exec(`li r1, ${WORDS * 4}\nst r1, [r1]\nhalt`).end).toBe('fault');
    expect(exec('li r1, -4\nld r2, [r1]').end).toBe('fault');
    expect(exec('a: jmp a').end).toBe('limit');
    expect(exec('li r1, 1').end).toBe('fault');
    expect(exec('').end).toBe('empty');
  });
  it('a aritmética é de 32 bits', () => expect(exec('li r1, 99999\nmul r2, r1, r1\nhalt').regs[2]).toBe(Math.imul(99999, 99999)));
  it('todos os exemplos terminam', () => PRESETS.forEach((p) => expect([p.id, parse(p.text).errors, exec(p.text, p.memory).end]).toEqual([p.id, [], 'halt'])));
  it('um desenrolar por 2 satisfaz a investigação; apagar o laço não', () => {
    const source = 'li r1, 0\nli r2, 32\nli r3, 0\nlaco: ld r4, [r1]\nld r6, [r1+4]\nadd r3, r3, r4\nadd r3, r3, r6\naddi r1, r1, 8\nblt r1, r2, laco\nli r5, 64\nst r3, [r5]\nhalt';
    const inv = isaX.investigations.find((i) => i.id === 'desenrolar')!;
    const check = (s: string) => {
      const state = { ...isaX.initial, source: s };
      return inv.reached(isaX.observe(state), state);
    };
    expect(sameResult(source, 'registrador')).toBe(true);
    expect(check(source)).toBe(true);
    expect(check('li r3, 100\nst r3, [r0+64]\nhalt')).toBe(false);
  });
});

const plan = (source: string, c: Partial<PipelineConfig> = {}, memory: number[] = []) => schedule(exec(source, memory).trace, { forwarding: false, branch: 'ex', ...c });

describe('pipeline', () => {
  it('sem dependências: n + 4 ciclos', () => {
    const p = plan(preset('sem-dependencia').text);
    expect([p.cycles, p.dataStalls, p.controlStalls]).toEqual([6 + 4, 0, 0]);
  });
  it('dependência vizinha: 2 stalls sem forwarding, 0 com', () => {
    const s = 'li r1, 1\nadd r2, r1, r1\nhalt';
    expect(plan(s).dataStalls).toBe(2);
    expect(plan(s, { forwarding: true }).dataStalls).toBe(0);
  });
  it('a uma e a duas instruções de distância: 1 e 0 stalls sem forwarding', () => {
    expect(plan('li r1, 1\nli r3, 1\nadd r2, r1, r1\nhalt').dataStalls).toBe(1);
    expect(plan('li r1, 1\nli r3, 1\nli r4, 1\nadd r2, r1, r1\nhalt').dataStalls).toBe(0);
  });
  it('load-use: 1 stall mesmo com forwarding', () => expect(plan('ld r1, [r0]\nadd r2, r1, r1\nhalt', { forwarding: true }).dataStalls).toBe(1));
  it('desvio tomado custa 2; não tomado, 0; perfeito, 0', () => {
    expect(plan('jmp a\na: halt').controlStalls).toBe(2);
    expect(plan('bne r0, r0, a\na: halt').controlStalls).toBe(0);
    expect(plan('jmp a\na: halt', { branch: 'perfect' }).controlStalls).toBe(0);
    expect(plan('jmp a\na: halt').cycles).toBe(2 + 4 + 2);
  });
  it('o laço da soma perde 14 ciclos em desvios', () => expect(plan(preset('registrador').text, {}, preset('registrador').memory).controlStalls).toBe(14));
  it('invariantes: estágios crescentes, um por ciclo, e ciclos = n + 4 + esperas', () => {
    for (const p of PRESETS)
      for (const forwarding of [true, false])
        for (const branch of ['ex', 'perfect'] as const) {
          const s = schedule(exec(p.text, p.memory).trace, { forwarding, branch });
          for (let stage = 0; stage < 5; stage++) expect(new Set(s.rows.map((r) => r.at[stage])).size).toBe(s.rows.length);
          s.rows.forEach((r) => r.at.slice(1).forEach((c, i) => expect(c).toBeGreaterThan(r.at[i])));
          expect(s.cycles).toBe(s.rows.length + 4 + s.dataStalls + s.controlStalls);
        }
  });
  it('reordenar o load zera os stalls e satisfaz a investigação', () => {
    const source = 'li r1, 0\nld r2, [r1]\nld r3, [r1+4]\nld r5, [r1+8]\nadd r4, r2, r3\nst r4, [r1+64]\nadd r6, r2, r5\nst r6, [r1+68]\nhalt';
    const state = { ...pipeX.initial, forwarding: true, source };
    const inv = pipeX.investigations.find((i) => i.id === 'reordenar')!;
    expect(inv.reached(pipeX.observe(state), state)).toBe(true);
    expect(inv.reached(pipeX.observe({ ...state, source: preset('load-use').text }), { ...state, source: preset('load-use').text })).toBe(false);
  });
});

describe('SIMD', () => {
  const s = (p: Partial<Simd> = {}): Simd => ({ isa: 'neon', n: 16, tail: 'scalar', padded: false, layout: 'soa', shift: 0, ...p });
  it('lanes por extensão', () => expect([lanes('neon'), lanes('sse'), lanes('avx')]).toEqual([4, 4, 8]));
  it('NEON é AArch64; SSE e AVX são x86-64', () => expect([ISAS.neon.arch, ISAS.sse.arch, ISAS.avx.arch]).toEqual(['AArch64', 'x86-64', 'x86-64']));
  it('19 elementos: 4+3 com 128 bits, 2+3 com 256', () => {
    expect([run(s({ n: 19 })).vectorOps, run(s({ n: 19 })).scalarOps]).toEqual([4, 3]);
    expect([run(s({ n: 19, isa: 'avx' })).vectorOps, run(s({ n: 19, isa: 'avx' })).scalarOps]).toEqual([2, 3]);
  });
  it('resto escalar está sempre certo e dentro dos limites', () => {
    for (let n = 0; n <= 40; n++)
      for (const isa of ['neon', 'avx'] as const) {
        const r = run(s({ n, isa }));
        expect([r.wrong, r.outOfBounds]).toEqual([[], false]);
        expect(r.vectorOps * lanes(isa) + r.scalarOps).toBe(n);
      }
  });
  it('sobreposição aplica o dano duas vezes exatamente na interseção', () => {
    expect(run(s({ n: 19, tail: 'overlap' })).wrong).toEqual([15]);
    expect(run(s({ n: 18, tail: 'overlap' })).wrong).toEqual([14, 15]);
    expect(run(s({ n: 16, tail: 'overlap' })).wrong).toEqual([]);
    expect(run(s({ n: 3, tail: 'overlap' }))).toMatchObject({ wrong: [], vectorOps: 0, scalarOps: 3 });
  });
  it('além do fim: certo nos valores, fora dos limites sem folga', () => {
    expect(run(s({ n: 19, tail: 'past' }))).toMatchObject({ wrong: [], outOfBounds: true, vectorOps: 5 });
    expect(run(s({ n: 19, tail: 'past', padded: true }))).toMatchObject({ wrong: [], outOfBounds: false });
  });
  it('travessia de linha depende do deslocamento', () => {
    expect(run(s()).crossings).toBe(0);
    // Começando em 2 floats: o vetor de 14 a 17 cruza os 64 B (dois loads e um store).
    expect(run(s({ shift: 2 })).crossings).toBe(3);
  });
  it('AoS multiplica loads, e não subtrações', () => {
    expect([run(s()).loads, run(s({ layout: 'aos' })).loads]).toEqual([8, 20]);
    expect(run(s({ layout: 'aos' })).vectorOps).toBe(4);
  });
});
