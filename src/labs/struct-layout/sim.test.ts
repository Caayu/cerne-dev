import { describe, expect, it } from 'vitest';
import { alignUp, computeLayout, formatBytes, move, PRESETS, sanitizeName, sortByAlignment, toCpp, withKeys, type FieldType } from './sim';

const of = (...types: FieldType[]) => types.map((type) => ({ type }));

describe('struct-layout: regras de alinhamento (x86-64)', () => {
  it('alignUp arredonda para o próximo múltiplo', () => {
    expect(alignUp(0, 8)).toBe(0);
    expect(alignUp(1, 4)).toBe(4);
    expect(alignUp(8, 4)).toBe(8);
    expect(alignUp(21, 8)).toBe(24);
  });

  it('char · int · char ocupa 12 bytes, não 6', () => {
    const l = computeLayout(of('char', 'int32', 'char'));
    expect(l.offsets).toEqual([0, 4, 8]);
    expect(l).toMatchObject({ size: 12, align: 4, data: 6, padding: 6 });
    expect(l.segments.map((s) => `${s.kind}@${s.offset}+${s.size}`)).toEqual([
      'member@0+1',
      'padding@1+3',
      'member@4+4',
      'member@8+1',
      'padding@9+3',
    ]);
    expect(l.segments.at(-1)?.reason).toBe('tail');
  });

  it('a mesma lista, reordenada, cai para 8 bytes', () => {
    const l = computeLayout(of('int32', 'char', 'char'));
    expect(l).toMatchObject({ size: 8, align: 4, padding: 2 });
  });

  it('preset do inimigo: 40 bytes como escrito, 24 reordenado, mesmos dados', () => {
    const bad = computeLayout(PRESETS[0].members);
    const good = computeLayout(PRESETS[1].members);
    expect(bad.offsets).toEqual([0, 8, 16, 20, 24, 28, 32]);
    expect(bad).toMatchObject({ size: 40, align: 8, data: 21, padding: 19 });
    expect(good).toMatchObject({ size: 24, align: 8, data: 21, padding: 3 });
    expect(good.segments.filter((s) => s.kind === 'padding' && s.reason === 'before-member')).toEqual([]);
  });

  it('alinhamento não é o tamanho: double[3] tem tamanho 24 e alinhamento 8', () => {
    const l = computeLayout(of('bool', 'vec3d'));
    expect(l.offsets).toEqual([0, 8]);
    expect(l).toMatchObject({ size: 32, align: 8 });
  });

  it('struct só de bytes não tem padding', () => {
    expect(computeLayout(of('bool', 'uint8', 'char'))).toMatchObject({ size: 3, align: 1, padding: 0 });
  });

  it('struct vazio ocupa 1 byte', () => {
    expect(computeLayout([])).toMatchObject({ size: 1, align: 1, data: 0, padding: 1 });
  });

  it('o tamanho é sempre múltiplo do alinhamento', () => {
    for (const preset of PRESETS) {
      const l = computeLayout(preset.members);
      expect(l.size % l.align).toBe(0);
      expect(l.data + l.padding).toBe(l.size);
      expect(l.segments.reduce((sum, s) => sum + s.size, 0)).toBe(l.size);
    }
  });
});

describe('struct-layout: operações', () => {
  it('ordenar por alinhamento é estável e nunca piora o tamanho', () => {
    const members = of('bool', 'double', 'uint8', 'int32', 'bool', 'float', 'uint16');
    const sorted = sortByAlignment(members);
    expect(sorted.map((m) => m.type)).toEqual(['double', 'int32', 'float', 'uint16', 'bool', 'uint8', 'bool']);
    for (const preset of PRESETS) {
      expect(computeLayout(sortByAlignment(preset.members)).size).toBeLessThanOrEqual(computeLayout(preset.members).size);
    }
  });

  it('move troca vizinhos e respeita as bordas', () => {
    expect(move(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(move(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    const same = ['a', 'b'];
    expect(move(same, 0, -1)).toBe(same);
    expect(move(same, 1, 1)).toBe(same);
  });

  it('formata bytes', () => {
    expect(formatBytes(40)).toBe('40 B');
    expect(formatBytes(4_000_000)).toBe('3,81 MiB');
    expect(formatBytes(2048)).toBe('2,0 KiB');
  });

  it('gera o C++ com offsets', () => {
    const members = withKeys(PRESETS[2].members);
    const text = toCpp('Sample', members, computeLayout(members));
    expect(text).toContain('struct Sample {');
    expect(text).toMatch(/char\s+a;\s+\/\/ offset {2}0, 1 byte\n/);
    expect(text).toMatch(/std::int32_t b;\s+\/\/ offset {2}4, 4 bytes/);
    expect(text).toContain('sizeof = 12, alignof = 4');
  });

  it('limpa nomes de membros', () => {
    expect(sanitizeName('max health!', 'x')).toBe('maxhealth');
    expect(sanitizeName('9lives', 'x')).toBe('lives');
    expect(sanitizeName('***', 'campo')).toBe('campo');
  });
});
