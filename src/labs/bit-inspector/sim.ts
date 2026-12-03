/**
 * Inspetor de bits: lógica pura.
 *
 * O estado inteiro do laboratório é um tipo e um padrão de bits (um inteiro
 * sem sinal de até 32 bits). Tudo que a interface mostra — valor com sinal,
 * sem sinal, float, bytes na memória, campos IEEE 754 — é DERIVADO desse
 * padrão. É essa a ideia que o laboratório ensina: o valor é uma
 * interpretação dos bits, não algo guardado ao lado deles.
 */

export type TypeId = 'int8' | 'uint8' | 'int16' | 'uint16' | 'int32' | 'uint32' | 'float';

export interface TypeInfo {
  id: TypeId;
  /** Nome em C++ padrão (<cstdint>). */
  cpp: string;
  /** Nome do tipo equivalente na Unreal. */
  unreal: string;
  bits: 8 | 16 | 32;
  signed: boolean;
  float: boolean;
}

export const TYPES: TypeInfo[] = [
  { id: 'int8', cpp: 'std::int8_t', unreal: 'int8', bits: 8, signed: true, float: false },
  { id: 'uint8', cpp: 'std::uint8_t', unreal: 'uint8', bits: 8, signed: false, float: false },
  { id: 'int16', cpp: 'std::int16_t', unreal: 'int16', bits: 16, signed: true, float: false },
  { id: 'uint16', cpp: 'std::uint16_t', unreal: 'uint16', bits: 16, signed: false, float: false },
  { id: 'int32', cpp: 'std::int32_t', unreal: 'int32', bits: 32, signed: true, float: false },
  { id: 'uint32', cpp: 'std::uint32_t', unreal: 'uint32', bits: 32, signed: false, float: false },
  { id: 'float', cpp: 'float', unreal: 'float', bits: 32, signed: true, float: true },
];

export function typeInfo(id: TypeId): TypeInfo {
  return TYPES.find((t) => t.id === id)!;
}

/* ------------------------------------------------------------------ */
/* Inteiros                                                            */
/* ------------------------------------------------------------------ */

/** 2^width como número (exato para width ≤ 32). */
export function modulus(width: number): number {
  return 2 ** width;
}

/** Reduz um inteiro qualquer ao padrão de bits de `width` bits (aritmética módulo 2^width). */
export function wrap(value: number, width: number): number {
  const m = modulus(width);
  return ((Math.trunc(value) % m) + m) % m;
}

export function asUnsigned(bits: number, width: number): number {
  return wrap(bits, width);
}

/** Interpreta o padrão como inteiro em complemento de dois. */
export function asSigned(bits: number, width: number): number {
  const u = wrap(bits, width);
  return u >= modulus(width - 1) ? u - modulus(width) : u;
}

export function minOf(t: TypeInfo): number {
  return t.signed ? -modulus(t.bits - 1) : 0;
}

export function maxOf(t: TypeInfo): number {
  return t.signed ? modulus(t.bits - 1) - 1 : modulus(t.bits) - 1;
}

/* ------------------------------------------------------------------ */
/* Float (IEEE 754 binary32)                                           */
/* ------------------------------------------------------------------ */

const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);

export function floatToBits(value: number): number {
  f32[0] = value;
  return u32[0];
}

export function bitsToFloat(bits: number): number {
  u32[0] = bits >>> 0;
  return f32[0];
}

export type FloatClass = 'zero' | 'subnormal' | 'normal' | 'infinity' | 'nan';

export interface FloatFields {
  sign: 0 | 1;
  /** Os 8 bits do expoente, como armazenados (com bias de 127). */
  exponentRaw: number;
  /** Os 23 bits da mantissa (fração). */
  mantissa: number;
  /** Expoente efetivo (sem bias). Para subnormais, −126. */
  exponent: number;
  class: FloatClass;
  value: number;
}

export function floatFields(bits: number): FloatFields {
  const b = bits >>> 0;
  const sign = (b >>> 31) as 0 | 1;
  const exponentRaw = (b >>> 23) & 0xff;
  const mantissa = b & 0x7fffff;
  let cls: FloatClass = 'normal';
  if (exponentRaw === 0) cls = mantissa === 0 ? 'zero' : 'subnormal';
  else if (exponentRaw === 0xff) cls = mantissa === 0 ? 'infinity' : 'nan';
  return {
    sign,
    exponentRaw,
    mantissa,
    exponent: exponentRaw === 0 ? -126 : exponentRaw - 127,
    class: cls,
    value: bitsToFloat(b),
  };
}

/** Padrão de bits do próximo float representável acima (dir = +1) ou abaixo (dir = −1). */
export function neighbor(bits: number, dir: 1 | -1): number {
  const b = bits >>> 0;
  const f = floatFields(b);
  if (f.class === 'nan') return b;
  const magnitude = b & 0x7fffffff;
  const negative = f.sign === 1;
  // Zero: +0 e −0 são o mesmo valor; o vizinho é o menor subnormal no sentido pedido.
  if (magnitude === 0) return dir === 1 ? 0x00000001 : 0x80000001;
  // Afastar-se de zero aumenta a magnitude; aproximar-se diminui.
  const away = (dir === 1) !== negative;
  if (away) {
    if (magnitude === 0x7f800000) return b; // já é infinito
    return (b + 1) >>> 0;
  }
  return (b - 1) >>> 0;
}

/**
 * Distância até o próximo float representável de maior magnitude (ULP).
 * É o "grão" da régua naquela região: mudanças menores que metade disso se perdem.
 */
export function ulp(bits: number): number {
  const f = floatFields(bits);
  if (f.class === 'nan' || f.class === 'infinity') return NaN;
  const magnitude = (bits >>> 0) & 0x7fffffff;
  const next = bitsToFloat(magnitude + 1);
  if (!Number.isFinite(next)) return Math.abs(bitsToFloat(magnitude) - bitsToFloat(magnitude - 1));
  return next - bitsToFloat(magnitude);
}

/**
 * Expansão decimal EXATA do valor armazenado. Todo float finito é um inteiro
 * multiplicado por uma potência de dois, logo tem expansão decimal finita.
 */
export function exactDecimal(bits: number): string {
  const f = floatFields(bits);
  if (f.class === 'nan') return 'NaN';
  if (f.class === 'infinity') return f.sign ? '-inf' : 'inf';
  if (f.class === 'zero') return f.sign ? '-0' : '0';
  const significand = BigInt(f.class === 'subnormal' ? f.mantissa : f.mantissa | 0x800000);
  const shift = f.exponent - 23; // valor = significand × 2^shift
  let text: string;
  if (shift >= 0) {
    text = (significand << BigInt(shift)).toString();
  } else {
    // significand / 2^n  ==  significand × 5^n / 10^n
    const n = -shift;
    const digits = (significand * 5n ** BigInt(n)).toString().padStart(n + 1, '0');
    const intPart = digits.slice(0, digits.length - n);
    const frac = digits.slice(digits.length - n).replace(/0+$/, '');
    text = frac ? `${intPart}.${frac}` : intPart;
  }
  return f.sign ? `-${text}` : text;
}

/* ------------------------------------------------------------------ */
/* Operações do laboratório                                            */
/* ------------------------------------------------------------------ */

export interface Outcome {
  bits: number;
  /** O que aconteceu, quando algo além do óbvio aconteceu. */
  event:
    | null
    | { kind: 'unsigned-wrap'; from: number; to: number }
    /** Overflow de inteiro com sinal em tipo de 32 bits: UB em C++. */
    | { kind: 'signed-overflow'; from: number; to: number }
    /** Tipos menores que int: a conta é feita em int e convertida de volta. Definido (módulo 2^N desde C++20). */
    | { kind: 'narrow-wrap'; from: number; computed: number; to: number }
    /** Valor digitado não cabe no tipo inteiro: conversão módulo 2^N. */
    | { kind: 'conversion'; typed: number; to: number }
    /** Valor digitado tinha parte fracionária e o tipo é inteiro: truncado em direção a zero. */
    | { kind: 'truncated'; typed: number; to: number }
    /** Valor digitado não é representável exatamente em float. */
    | { kind: 'rounded'; typed: number; stored: number; error: number }
    | { kind: 'float-step'; from: number; to: number };
}

export function valueOf(type: TypeId, bits: number): number {
  const t = typeInfo(type);
  if (t.float) return bitsToFloat(bits);
  return t.signed ? asSigned(bits, t.bits) : asUnsigned(bits, t.bits);
}

/** Converte um número digitado para o tipo, como uma conversão de valor em C++ faria. */
export function fromValue(type: TypeId, typed: number): Outcome {
  const t = typeInfo(type);
  if (t.float) {
    const bits = floatToBits(typed);
    const stored = bitsToFloat(bits);
    if (Number.isNaN(typed) || stored === typed) return { bits, event: null };
    return { bits, event: { kind: 'rounded', typed, stored, error: stored - typed } };
  }
  if (!Number.isFinite(typed)) return { bits: 0, event: null };
  const truncated = Math.trunc(typed);
  const bits = wrap(truncated, t.bits);
  const to = valueOf(type, bits);
  if (truncated !== typed) return { bits, event: { kind: 'truncated', typed, to } };
  if (to !== truncated) return { bits, event: { kind: 'conversion', typed, to } };
  return { bits, event: null };
}

/** Texto digitado → número. Aceita decimal (com vírgula ou ponto), 0x… e 0b…; "inf", "nan". */
export function parseNumber(text: string): number | null {
  const s = text.trim().toLowerCase().replace(/_/g, '').replace(',', '.');
  if (s === '') return null;
  if (/^[+-]?inf(inity)?$/.test(s)) return s.startsWith('-') ? -Infinity : Infinity;
  if (s === 'nan') return NaN;
  const neg = s.startsWith('-');
  const body = s.replace(/^[+-]/, '');
  let n: number;
  if (/^0x[0-9a-f]+$/.test(body)) n = parseInt(body.slice(2), 16);
  else if (/^0b[01]+$/.test(body)) n = parseInt(body.slice(2), 2);
  else if (/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?f?$/.test(body)) n = Number(body.replace(/f$/, ''));
  else return null;
  return neg ? -n : n;
}

/** +1 / −1 para inteiros; próximo/anterior representável para float. */
export function step(type: TypeId, bits: number, dir: 1 | -1): Outcome {
  const t = typeInfo(type);
  if (t.float) {
    const next = neighbor(bits, dir);
    return { bits: next, event: next === bits >>> 0 ? null : { kind: 'float-step', from: bitsToFloat(bits), to: bitsToFloat(next) } };
  }
  const from = valueOf(type, bits);
  const next = wrap(bits + dir, t.bits);
  const to = valueOf(type, next);
  if (to === from + dir) return { bits: next, event: null };
  if (!t.signed) return { bits: next, event: { kind: 'unsigned-wrap', from, to } };
  if (t.bits === 32) return { bits: next, event: { kind: 'signed-overflow', from, to } };
  return { bits: next, event: { kind: 'narrow-wrap', from, computed: from + dir, to } };
}

export function toggleBit(bits: number, index: number, width: number): number {
  if (index < 0 || index >= width) return bits >>> 0;
  return ((bits >>> 0) ^ (2 ** index)) >>> 0;
}

/** Reinterpreta ao trocar de tipo: mantém os bits que couberem (os de menor ordem). */
export function retarget(bits: number, to: TypeId): number {
  return wrap(bits >>> 0, typeInfo(to).bits);
}

/* ------------------------------------------------------------------ */
/* Apresentação derivada                                               */
/* ------------------------------------------------------------------ */

/** Bits do mais significativo para o menos significativo. */
export function bitArray(bits: number, width: number): (0 | 1)[] {
  const out: (0 | 1)[] = [];
  for (let i = width - 1; i >= 0; i--) out.push((((bits >>> 0) >>> i) & 1) as 0 | 1);
  return out;
}

/** Bytes na ordem em que ficam na memória em x86-64 (little-endian: menos significativo primeiro). */
export function bytesInMemory(bits: number, width: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < width / 8; i++) out.push(((bits >>> 0) >>> (8 * i)) & 0xff);
  return out;
}

export function hex(bits: number, width: number): string {
  return `0x${(bits >>> 0).toString(16).toUpperCase().padStart(width / 4, '0')}`;
}

export function hexByte(byte: number): string {
  return byte.toString(16).toUpperCase().padStart(2, '0');
}

/** Peso de um bit na soma que forma o valor inteiro (o bit mais alto de um signed pesa −2^(n−1)). */
export function bitWeight(index: number, t: TypeInfo): number {
  const w = 2 ** index;
  return t.signed && !t.float && index === t.bits - 1 ? -w : w;
}
