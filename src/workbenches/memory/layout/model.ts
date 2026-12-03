import { alignUp, layoutFields, move, type Layout } from '@/labs/struct-layout/sim';

/**
 * Layout de struct sob uma ABI identificada. As regras de posicionamento são as mesmas (reaproveitadas
 * do laboratório da aula); o que muda entre ABIs é o tamanho e o alinhamento de cada tipo.
 */

export { move };

export type Abi = 'lp64' | 'llp64' | 'ilp32';
export const ABIS: { id: Abi; label: string; detail: string }[] = [
  { id: 'lp64', label: 'LP64 · Linux/macOS de 64 bits', detail: 'x86-64 System V e AArch64 (AAPCS64): `long` e ponteiro têm 8 bytes.' },
  { id: 'llp64', label: 'LLP64 · Windows x64', detail: 'ABI x64 da Microsoft: ponteiro tem 8 bytes, mas `long` tem 4.' },
  { id: 'ilp32', label: 'ILP32 · i386 System V', detail: 'Linux x86 de 32 bits: ponteiro e `long` têm 4 bytes, e `double` e `int64_t` alinham em 4 dentro de um struct.' },
];

export type TypeId = 'bool' | 'char' | 'int16' | 'int32' | 'int64' | 'long' | 'float' | 'double' | 'pointer' | 'vec3f';
export const TYPES: { id: TypeId; cpp: string; note?: string }[] = [
  { id: 'bool', cpp: 'bool' },
  { id: 'char', cpp: 'char' },
  { id: 'int16', cpp: 'std::int16_t' },
  { id: 'int32', cpp: 'std::int32_t' },
  { id: 'int64', cpp: 'std::int64_t' },
  { id: 'long', cpp: 'long' },
  { id: 'float', cpp: 'float' },
  { id: 'double', cpp: 'double' },
  { id: 'pointer', cpp: 'void*' },
  { id: 'vec3f', cpp: 'float[3]', note: 'três float seguidos' },
];
const BASE: Record<TypeId, [size: number, align: number]> = { bool: [1, 1], char: [1, 1], int16: [2, 2], int32: [4, 4], int64: [8, 8], long: [8, 8], float: [4, 4], double: [8, 8], pointer: [8, 8], vec3f: [12, 4] };
const OVERRIDE: Record<Abi, Partial<typeof BASE>> = { lp64: {}, llp64: { long: [4, 4] }, ilp32: { long: [4, 4], pointer: [4, 4], int64: [8, 4], double: [8, 4] } };

export function sizeAlign(type: TypeId, abi: Abi): { size: number; align: number } {
  const [size, align] = OVERRIDE[abi][type] ?? BASE[type];
  return { size, align };
}

export interface Field {
  name: string;
  type: TypeId;
}
export const layout = (fields: Field[], abi: Abi): Layout => layoutFields(fields.map((f) => sizeAlign(f.type, abi)));

/** Menor tamanho entre todas as ordens, por busca exaustiva até 7 membros; acima disso, pela ordem de alinhamento decrescente. */
export function bestOrder(fields: Field[], abi: Abi): { fields: Field[]; size: number; exhaustive: boolean } {
  const byAlign = [...fields].sort((a, b) => sizeAlign(b.type, abi).align - sizeAlign(a.type, abi).align);
  let best = { fields: byAlign, size: layout(byAlign, abi).size };
  const exhaustive = fields.length <= 7;
  if (exhaustive) {
    const visit = (rest: Field[], done: Field[]) => {
      if (!rest.length) {
        const size = layout(done, abi).size;
        if (size < best.size) best = { fields: done, size };
        return;
      }
      rest.forEach((f, i) => visit([...rest.slice(0, i), ...rest.slice(i + 1)], [...done, f]));
    };
    visit(fields, []);
  }
  return { ...best, exhaustive };
}

export interface ArrayStats {
  bytes: number;
  padding: number;
  /** Quantos elementos de um array alinhado a `line` cruzam a fronteira entre duas linhas. */
  straddling: number;
}
export function arrayStats(l: Layout, count: number, line: number): ArrayStats {
  let straddling = 0;
  for (let i = 0; i < count; i++) if (Math.floor((i * l.size) / line) !== Math.floor(((i + 1) * l.size - 1) / line)) straddling++;
  return { bytes: count * l.size, padding: count * l.padding, straddling };
}

/** Todo membro respeita o próprio alinhamento, não se sobrepõe, e o tamanho é múltiplo do alinhamento. */
export function violations(fields: Field[], abi: Abi): string[] {
  const l = layout(fields, abi);
  const out: string[] = [];
  let end = 0;
  fields.forEach((f, i) => {
    const t = sizeAlign(f.type, abi);
    if (l.offsets[i] % t.align) out.push(`${f.name} desalinhado`);
    if (l.offsets[i] < end) out.push(`${f.name} sobreposto`);
    end = l.offsets[i] + t.size;
  });
  if (l.size % l.align) out.push('tamanho não é múltiplo do alinhamento');
  if (fields.length && l.size !== alignUp(end, l.align)) out.push('tamanho inesperado');
  if (l.segments.reduce((s, x) => s + x.size, 0) !== l.size) out.push('segmentos não cobrem o struct');
  return out;
}

export const MAX_FIELDS = 10;

/** Texto do parâmetro do programa real: `bool:alive,double:health`. */
export const encode = (fields: Field[]): string => fields.map((f) => `${f.type}:${f.name}`).join(',');
export function decode(text: string): Field[] | null {
  const parts = text.split(',');
  if (parts.length < 1 || parts.length > MAX_FIELDS) return null;
  const fields: Field[] = [];
  for (const part of parts) {
    const m = part.match(/^([a-z0-9]+):([A-Za-z][A-Za-z0-9_]{0,23})$/);
    if (!m || !TYPES.some((t) => t.id === m[1]) || fields.some((f) => f.name === m[2])) return null;
    fields.push({ type: m[1] as TypeId, name: m[2] });
  }
  return fields;
}
export function declaration(f: Field): string {
  return f.type === 'vec3f' ? `float ${f.name}[3];` : `${TYPES.find((t) => t.id === f.type)!.cpp} ${f.name};`;
}

export const PRESETS: { id: string; label: string; fields: Field[] }[] = [
  {
    id: 'npc',
    label: 'NPC como foi escrito',
    fields: [
      { name: 'alive', type: 'bool' },
      { name: 'target', type: 'pointer' },
      { name: 'team', type: 'char' },
      { name: 'hp', type: 'int32' },
      { name: 'stunned', type: 'bool' },
      { name: 'position', type: 'vec3f' },
      { name: 'cooldown', type: 'double' },
    ],
  },
  {
    id: 'sandwich',
    label: 'char · int32 · char',
    fields: [
      { name: 'a', type: 'char' },
      { name: 'b', type: 'int32' },
      { name: 'c', type: 'char' },
    ],
  },
  {
    id: 'ticket',
    label: 'Item de inventário com long',
    fields: [
      { name: 'owner', type: 'pointer' },
      { name: 'itemId', type: 'long' },
      { name: 'amount', type: 'int16' },
    ],
  },
  {
    id: 'clock',
    label: 'Evento com tempo (bool · double)',
    fields: [
      { name: 'fired', type: 'bool' },
      { name: 'time', type: 'double' },
    ],
  },
];
