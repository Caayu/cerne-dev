import { describe, expect, it } from 'vitest';
import {
  asSigned,
  asUnsigned,
  bitArray,
  bitsToFloat,
  bitWeight,
  bytesInMemory,
  exactDecimal,
  floatFields,
  floatToBits,
  fromValue,
  hex,
  maxOf,
  minOf,
  neighbor,
  parseNumber,
  retarget,
  step,
  toggleBit,
  typeInfo,
  ulp,
  valueOf,
} from './sim';

describe('bit-inspector: inteiros', () => {
  it('o mesmo padrão de bits tem leituras diferentes com e sem sinal', () => {
    expect(asUnsigned(0xc8, 8)).toBe(200);
    expect(asSigned(0xc8, 8)).toBe(-56);
    expect(asSigned(0xffffffff, 32)).toBe(-1);
    expect(asUnsigned(0xffffffff, 32)).toBe(4294967295);
  });

  it('limites dos tipos', () => {
    expect([minOf(typeInfo('int8')), maxOf(typeInfo('int8'))]).toEqual([-128, 127]);
    expect([minOf(typeInfo('uint16')), maxOf(typeInfo('uint16'))]).toEqual([0, 65535]);
    expect([minOf(typeInfo('int32')), maxOf(typeInfo('int32'))]).toEqual([-2147483648, 2147483647]);
  });

  it('a soma dos pesos dos bits ligados é o valor (complemento de dois)', () => {
    const t = typeInfo('int8');
    const bits = 0b10010110;
    const sum = [...Array(8).keys()].reduce((acc, i) => acc + ((bits >>> i) & 1) * bitWeight(i, t), 0);
    expect(sum).toBe(asSigned(bits, 8));
    expect(sum).toBe(-106);
  });

  it('unsigned dá a volta: aritmética módulo 2^N', () => {
    const up = step('uint8', 255, 1);
    expect(up.bits).toBe(0);
    expect(up.event).toEqual({ kind: 'unsigned-wrap', from: 255, to: 0 });
    expect(step('uint32', 0, -1).bits).toBe(0xffffffff);
  });

  it('int32 no limite: overflow de signed (UB em C++)', () => {
    const out = step('int32', 0x7fffffff, 1);
    expect(valueOf('int32', out.bits)).toBe(-2147483648);
    expect(out.event?.kind).toBe('signed-overflow');
  });

  it('int8 no limite NÃO é overflow: a conta é feita em int e convertida de volta', () => {
    const out = step('int8', 127, 1);
    expect(out.event).toEqual({ kind: 'narrow-wrap', from: 127, computed: 128, to: -128 });
  });

  it('passo comum não gera evento', () => {
    expect(step('int16', 41, 1)).toEqual({ bits: 42, event: null });
  });

  it('conversão de valor fora do intervalo é módulo 2^N', () => {
    expect(valueOf('int8', fromValue('int8', 300).bits)).toBe(44);
    expect(fromValue('uint8', -1).bits).toBe(255);
    expect(fromValue('uint8', 260).event).toEqual({ kind: 'conversion', typed: 260, to: 4 });
    expect(fromValue('int32', 7).event).toBeNull();
  });

  it('fração digitada em tipo inteiro é truncada em direção a zero', () => {
    expect(fromValue('int16', -3.9)).toEqual({ bits: 0xfffd, event: { kind: 'truncated', typed: -3.9, to: -3 } });
  });

  it('alternar um bit e trocar de tipo preservam os bits', () => {
    expect(toggleBit(0, 7, 8)).toBe(128);
    expect(toggleBit(0xffffffff, 31, 32)).toBe(0x7fffffff);
    expect(toggleBit(5, 9, 8)).toBe(5);
    expect(retarget(0x12345678, 'uint8')).toBe(0x78);
  });
});

describe('bit-inspector: apresentação', () => {
  it('bytes em ordem de memória são little-endian', () => {
    expect(bytesInMemory(0x12345678, 32)).toEqual([0x78, 0x56, 0x34, 0x12]);
    expect(bytesInMemory(0xbeef, 16)).toEqual([0xef, 0xbe]);
    expect(hex(0xbeef, 16)).toBe('0xBEEF');
  });

  it('bits do mais para o menos significativo', () => {
    expect(bitArray(0b10000001, 8)).toEqual([1, 0, 0, 0, 0, 0, 0, 1]);
    expect(bitArray(0x80000000, 32)[0]).toBe(1);
  });

  it('interpreta entradas numéricas', () => {
    expect(parseNumber('0xFF')).toBe(255);
    expect(parseNumber('-0b101')).toBe(-5);
    expect(parseNumber('0,1')).toBe(0.1);
    expect(parseNumber('1e7')).toBe(10000000);
    expect(parseNumber('0.5f')).toBe(0.5);
    expect(parseNumber('-inf')).toBe(-Infinity);
    expect(parseNumber('abc')).toBeNull();
    expect(parseNumber('')).toBeNull();
  });
});

describe('bit-inspector: float', () => {
  it('campos de -1.0f', () => {
    const f = floatFields(0xbf800000);
    expect(f).toMatchObject({ sign: 1, exponentRaw: 127, exponent: 0, mantissa: 0, class: 'normal', value: -1 });
    expect(asUnsigned(0xbf800000, 32)).toBe(3212836864);
    expect(asSigned(0xbf800000, 32)).toBe(-1082130432);
  });

  it('0.1 não é representável: o valor exato armazenado é outro', () => {
    const out = fromValue('float', 0.1);
    expect(hex(out.bits, 32)).toBe('0x3DCCCCCD');
    expect(exactDecimal(out.bits)).toBe('0.100000001490116119384765625');
    expect(out.event?.kind).toBe('rounded');
  });

  it('valores exatamente representáveis não geram arredondamento', () => {
    expect(fromValue('float', 0.5).event).toBeNull();
    expect(exactDecimal(floatToBits(0.5))).toBe('0.5');
    expect(exactDecimal(floatToBits(16777216))).toBe('16777216');
    expect(exactDecimal(floatToBits(-2.75))).toBe('-2.75');
  });

  it('o espaçamento entre representáveis cresce com a magnitude', () => {
    expect(ulp(floatToBits(1))).toBe(2 ** -23);
    expect(ulp(floatToBits(1_000_000))).toBe(0.0625);
    expect(ulp(floatToBits(10_000_000))).toBe(1);
    expect(ulp(floatToBits(16_777_216))).toBe(2);
    expect(ulp(floatToBits(-10_000_000))).toBe(1);
  });

  it('16777217 não existe em float', () => {
    expect(bitsToFloat(fromValue('float', 16777217).bits)).toBe(16777216);
  });

  it('vizinhos representáveis', () => {
    expect(bitsToFloat(neighbor(floatToBits(1), 1))).toBe(1 + 2 ** -23);
    expect(bitsToFloat(neighbor(floatToBits(1), -1))).toBe(1 - 2 ** -24);
    expect(bitsToFloat(neighbor(floatToBits(-1), 1))).toBe(-(1 - 2 ** -24));
    expect(neighbor(0, 1)).toBe(1);
    expect(neighbor(0, -1)).toBe(0x80000001);
    expect(neighbor(0x7f800000, 1)).toBe(0x7f800000);
    expect(step('float', floatToBits(10_000_000), 1).event).toEqual({ kind: 'float-step', from: 10_000_000, to: 10_000_001 });
  });

  it('valores especiais', () => {
    expect(floatFields(0x7f800000).class).toBe('infinity');
    expect(floatFields(0x7fc00000).class).toBe('nan');
    expect(floatFields(0x00000001).class).toBe('subnormal');
    expect(floatFields(0x80000000).class).toBe('zero');
    expect(exactDecimal(0x80000000)).toBe('-0');
    expect(exactDecimal(0x7fc00000)).toBe('NaN');
    expect(exactDecimal(0x00000001).startsWith('0.000000000000000000000000000000000000000000001401298464324817')).toBe(true);
  });
});
