/** Leituras possíveis de uma sequência de bytes. Puro; a ordem dos bytes é a informada pelo alvo. */

export const INTERPRETATIONS = ['char', 'bool', 'int8', 'uint8', 'int16', 'uint16', 'int32', 'uint32', 'int64', 'uint64', 'float', 'double', 'pointer'] as const;
export type Interpretation = (typeof INTERPRETATIONS)[number];

export const INTERPRETATION_INFO: Record<Interpretation, { label: string; size: number }> = {
  char: { label: 'char', size: 1 },
  bool: { label: 'bool', size: 1 },
  int8: { label: 'std::int8_t', size: 1 },
  uint8: { label: 'std::uint8_t', size: 1 },
  int16: { label: 'std::int16_t', size: 2 },
  uint16: { label: 'std::uint16_t', size: 2 },
  int32: { label: 'std::int32_t (int)', size: 4 },
  uint32: { label: 'std::uint32_t', size: 4 },
  int64: { label: 'std::int64_t', size: 8 },
  uint64: { label: 'std::uint64_t (std::size_t)', size: 8 },
  float: { label: 'float', size: 4 },
  double: { label: 'double', size: 8 },
  pointer: { label: 'ponteiro (endereço)', size: 8 },
};

const printable = (code: number): string => {
  const named: Record<number, string> = { 0: "'\\0'", 9: "'\\t'", 10: "'\\n'", 13: "'\\r'" };
  return named[code] ?? (code >= 32 && code < 127 ? `'${String.fromCharCode(code)}'` : `'\\x${code.toString(16).padStart(2, '0')}'`);
};

const shortest = (value: number, single: boolean): string => {
  if (Object.is(value, -0)) return '-0';
  if (!Number.isFinite(value)) return Number.isNaN(value) ? 'NaN' : value > 0 ? 'inf' : '-inf';
  return single ? String(Number(value.toPrecision(9))) : String(value);
};

/** `null` quando faltam bytes legíveis a partir de `at`. */
export function interpret(bytes: readonly (number | null)[], at: number, as: Interpretation, order: 'little' | 'big' = 'little'): string | null {
  const { size } = INTERPRETATION_INFO[as];
  const slice = bytes.slice(at, at + size);
  if (slice.length < size || slice.some((b) => b === null)) return null;
  const view = new DataView(Uint8Array.from(slice as number[]).buffer);
  const little = order === 'little';
  switch (as) {
    case 'char':
      return printable(view.getUint8(0));
    case 'bool': {
      const b = view.getUint8(0);
      return b === 0 ? 'false' : b === 1 ? 'true' : `${b}: nenhum bool válido tem este byte`;
    }
    case 'int8':
      return String(view.getInt8(0));
    case 'uint8':
      return String(view.getUint8(0));
    case 'int16':
      return String(view.getInt16(0, little));
    case 'uint16':
      return String(view.getUint16(0, little));
    case 'int32':
      return String(view.getInt32(0, little));
    case 'uint32':
      return String(view.getUint32(0, little));
    case 'int64':
      return String(view.getBigInt64(0, little));
    case 'uint64':
      return String(view.getBigUint64(0, little));
    case 'float':
      return shortest(view.getFloat32(0, little), true);
    case 'double':
      return shortest(view.getFloat64(0, little), false);
    case 'pointer': {
      const value = view.getBigUint64(0, little);
      return value === 0n ? 'nullptr' : `0x${value.toString(16)}`;
    }
  }
}

/** Interpretação que combina com um tipo escrito pelo GDB; `null` quando não é um tipo fundamental conhecido. */
export function interpretationFor(type: string, size: number | null): Interpretation | null {
  const t = type.replace(/\b(?:const|volatile)\b/g, '').replace(/\s+/g, ' ').trim();
  if (/\*$/.test(t)) return 'pointer';
  if (t === 'bool') return 'bool';
  if (t === 'char') return 'char';
  if (t === 'float') return 'float';
  if (t === 'double') return 'double';
  if (/^(?:signed char|short|int|long|long long|std::u?int\d+_t|u?int\d+_t|std::size_t|size_t|std::ptrdiff_t|unsigned(?: char| short| int| long| long long)?)$/.test(t)) {
    const unsigned = /unsigned|uint|size_t/.test(t);
    const bits = (size ?? 0) * 8;
    const name = `${unsigned ? 'uint' : 'int'}${bits}`;
    return (INTERPRETATIONS as readonly string[]).includes(name) ? (name as Interpretation) : null;
  }
  return null;
}

export interface StatusFlag {
  name: string;
  set: boolean;
  meaning: string;
}

/** Bits de condição do registrador de status. Só para arquiteturas cujo formato é documentado. */
export function statusFlags(machine: string, register: string, value: string): StatusFlag[] {
  const bits = BigInt(value);
  const bit = (n: number) => ((bits >> BigInt(n)) & 1n) === 1n;
  if (machine === 'aarch64' && register === 'cpsr') {
    return [
      { name: 'N', set: bit(31), meaning: 'o último resultado que atualizou as flags foi negativo' },
      { name: 'Z', set: bit(30), meaning: 'o último resultado que atualizou as flags foi zero' },
      { name: 'C', set: bit(29), meaning: 'houve carry (numa comparação, o primeiro operando sem sinal era ≥ o segundo)' },
      { name: 'V', set: bit(28), meaning: 'houve overflow com sinal' },
    ];
  }
  if (machine === 'x86-64' && register === 'eflags') {
    return [
      { name: 'CF', set: bit(0), meaning: 'houve carry ou borrow sem sinal' },
      { name: 'ZF', set: bit(6), meaning: 'o último resultado que atualizou as flags foi zero' },
      { name: 'SF', set: bit(7), meaning: 'o último resultado que atualizou as flags foi negativo' },
      { name: 'OF', set: bit(11), meaning: 'houve overflow com sinal' },
    ];
  }
  return [];
}
