/**
 * Layout de structs: lógica pura.
 *
 * Calcula offsets, padding, sizeof e alignof de um struct a partir da lista
 * ordenada de membros, pelas regras de alinhamento natural de x86-64
 * (as mesmas em MSVC, GCC e Clang para os tipos listados aqui).
 */

export type FieldType =
  | 'bool'
  | 'char'
  | 'uint8'
  | 'int16'
  | 'uint16'
  | 'int32'
  | 'uint32'
  | 'float'
  | 'int64'
  | 'double'
  | 'pointer'
  | 'vec3d';

export interface FieldTypeInfo {
  id: FieldType;
  /** Como o tipo aparece no código gerado. */
  cpp: string;
  size: number;
  align: number;
  hint?: string;
}

export const FIELD_TYPES: FieldTypeInfo[] = [
  { id: 'bool', cpp: 'bool', size: 1, align: 1 },
  { id: 'char', cpp: 'char', size: 1, align: 1 },
  { id: 'uint8', cpp: 'std::uint8_t', size: 1, align: 1 },
  { id: 'int16', cpp: 'std::int16_t', size: 2, align: 2 },
  { id: 'uint16', cpp: 'std::uint16_t', size: 2, align: 2 },
  { id: 'int32', cpp: 'std::int32_t', size: 4, align: 4 },
  { id: 'uint32', cpp: 'std::uint32_t', size: 4, align: 4 },
  { id: 'float', cpp: 'float', size: 4, align: 4 },
  { id: 'int64', cpp: 'std::int64_t', size: 8, align: 8 },
  { id: 'double', cpp: 'double', size: 8, align: 8 },
  { id: 'pointer', cpp: 'void*', size: 8, align: 8, hint: 'um endereço de memória (tema de uma aula próxima)' },
  { id: 'vec3d', cpp: 'double[3]', size: 24, align: 8, hint: 'três double seguidos: tamanho 24, alinhamento 8' },
];

export function fieldType(id: FieldType): FieldTypeInfo {
  return FIELD_TYPES.find((t) => t.id === id)!;
}

export interface Member {
  /** Identidade estável para a interface (não faz parte do layout). */
  key: string;
  name: string;
  type: FieldType;
}

export interface Segment {
  kind: 'member' | 'padding';
  offset: number;
  size: number;
  /** Índice do membro (kind 'member') ou do membro que EXIGIU o padding (kind 'padding' interno). */
  member?: number;
  /** Padding interno (antes de um membro) ou final (para completar o múltiplo do alinhamento). */
  reason?: 'before-member' | 'tail';
}

export interface Layout {
  segments: Segment[];
  /** Offset de cada membro, na ordem de declaração. */
  offsets: number[];
  size: number;
  align: number;
  /** Bytes ocupados por dados. */
  data: number;
  /** Bytes de padding (internos + final). */
  padding: number;
}

export function alignUp(offset: number, align: number): number {
  return Math.ceil(offset / align) * align;
}

/**
 * Regras:
 *  1. cada membro fica no menor offset ≥ fim do anterior que seja múltiplo do seu alinhamento;
 *  2. o alinhamento do struct é o maior alinhamento entre os membros;
 *  3. o tamanho do struct é arredondado para cima até um múltiplo do seu alinhamento;
 *  4. os membros ficam na ordem em que foram declarados — o compilador não reordena.
 */
export function computeLayout(members: Pick<Member, 'type'>[]): Layout {
  return layoutFields(members.map((m) => fieldType(m.type)));
}

/** As mesmas regras para quaisquer pares (tamanho, alinhamento) — usado também pelo Memory Workbench, com outras ABIs. */
export function layoutFields(fields: { size: number; align: number }[]): Layout {
  const segments: Segment[] = [];
  const offsets: number[] = [];
  let cursor = 0;
  let align = 1;
  let data = 0;

  fields.forEach((t, index) => {
    const offset = alignUp(cursor, t.align);
    if (offset > cursor) segments.push({ kind: 'padding', offset: cursor, size: offset - cursor, member: index, reason: 'before-member' });
    segments.push({ kind: 'member', offset, size: t.size, member: index });
    offsets.push(offset);
    cursor = offset + t.size;
    align = Math.max(align, t.align);
    data += t.size;
  });

  // Um struct sem membros ainda ocupa 1 byte em C++: todo objeto precisa de um endereço próprio.
  const size = fields.length === 0 ? 1 : alignUp(cursor, align);
  if (size > cursor) segments.push({ kind: 'padding', offset: cursor, size: size - cursor, reason: 'tail' });

  return { segments, offsets, size, align, data, padding: size - data };
}

/** Ordena por alinhamento decrescente (estável): elimina todo padding interno para estes tipos. */
export function sortByAlignment<T extends Pick<Member, 'type'>>(members: T[]): T[] {
  return members
    .map((m, i) => ({ m, i }))
    .sort((a, b) => fieldType(b.m.type).align - fieldType(a.m.type).align || a.i - b.i)
    .map((x) => x.m);
}

export function move<T>(items: T[], index: number, delta: -1 | 1): T[] {
  const to = index + delta;
  if (index < 0 || index >= items.length || to < 0 || to >= items.length) return items;
  const out = [...items];
  [out[index], out[to]] = [out[to], out[index]];
  return out;
}

/** Bytes → texto legível com unidades binárias. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} MiB`;
}

/** Código C++ do struct, com o offset de cada membro em comentário. */
export function toCpp(name: string, members: Member[], layout: Layout): string {
  const width = Math.max(0, ...members.map((m) => fieldType(m.type).cpp.length));
  const lines = members.map((m, i) => {
    const t = fieldType(m.type);
    const decl = t.id === 'vec3d' ? `double ${m.name}[3];` : `${t.cpp.padEnd(width)} ${m.name};`;
    return `    ${decl.padEnd(width + 18)} // offset ${String(layout.offsets[i]).padStart(2)}, ${t.size} byte${t.size > 1 ? 's' : ''}`;
  });
  return [`struct ${name} {`, ...lines, `};  // sizeof = ${layout.size}, alignof = ${layout.align}`].join('\n');
}

export interface Preset {
  id: string;
  label: string;
  members: Omit<Member, 'key'>[];
}

const ENEMY: Omit<Member, 'key'>[] = [
  { name: 'isAlive', type: 'bool' },
  { name: 'health', type: 'double' },
  { name: 'team', type: 'uint8' },
  { name: 'level', type: 'int32' },
  { name: 'isStunned', type: 'bool' },
  { name: 'speed', type: 'float' },
  { name: 'flags', type: 'uint16' },
];

export const PRESETS: Preset[] = [
  { id: 'enemy-bad', label: 'Inimigo — como foi escrito', members: ENEMY },
  { id: 'enemy-good', label: 'Inimigo — reordenado', members: sortByAlignment(ENEMY) },
  {
    id: 'sandwich',
    label: 'char · int · char',
    members: [
      { name: 'a', type: 'char' },
      { name: 'b', type: 'int32' },
      { name: 'c', type: 'char' },
    ],
  },
  {
    id: 'transform',
    label: 'Projétil',
    members: [
      { name: 'active', type: 'bool' },
      { name: 'position', type: 'vec3d' },
      { name: 'damage', type: 'float' },
      { name: 'owner', type: 'pointer' },
      { name: 'bounces', type: 'uint8' },
    ],
  },
];

let keySeq = 0;
export function withKeys(members: Omit<Member, 'key'>[]): Member[] {
  return members.map((m) => ({ ...m, key: `m${++keySeq}` }));
}

/** Nome válido de identificador C++ a partir do que foi digitado. */
export function sanitizeName(text: string, fallback: string): string {
  const cleaned = text.replace(/[^A-Za-z0-9_]/g, '').replace(/^[0-9]+/, '');
  return cleaned || fallback;
}
