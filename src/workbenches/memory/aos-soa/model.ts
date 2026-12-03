/**
 * AoS × SoA como mapa de bytes tocados. Conta linhas de cache distintas que contêm ao menos um byte
 * lido; não simula cache (isso é do CPU Workbench) nem mede tempo.
 */

export interface Member {
  name: string;
  size: number;
  align: number;
}
/** Componentes de uma entidade de combate. Tamanho e alinhamento de LP64. */
export const MEMBERS: Member[] = [
  { name: 'position', size: 12, align: 4 },
  { name: 'velocity', size: 12, align: 4 },
  { name: 'hp', size: 4, align: 4 },
  { name: 'faction', size: 4, align: 4 },
  { name: 'name', size: 32, align: 8 },
];
export type LayoutKind = 'aos' | 'soa' | 'aosoa';
export type Pattern = 'all' | 'one';

export interface Config {
  layout: LayoutKind;
  count: number;
  /** Membros que o laço usa. */
  used: string[];
  pattern: Pattern;
  line: number;
  /** Entidades por bloco no layout híbrido. */
  block: number;
  /** Entidade lida quando o padrão é `one`. */
  entity: number;
}
export interface Access {
  entity: number;
  member: string;
  address: number;
  size: number;
}

const up = (x: number, a: number) => Math.ceil(x / a) * a;
const structOffsets = (): { offsets: Record<string, number>; size: number } => {
  let at = 0;
  let align = 1;
  const offsets: Record<string, number> = {};
  for (const m of MEMBERS) {
    at = up(at, m.align);
    offsets[m.name] = at;
    at += m.size;
    align = Math.max(align, m.align);
  }
  return { offsets, size: up(at, align) };
};
export const AOS_STRIDE = structOffsets().size;

/** Início de cada array (SoA) ou de cada grupo (AoSoA). Cada array começa em uma linha nova. */
export function address(c: Config, entity: number, member: string): number {
  const m = MEMBERS.find((x) => x.name === member)!;
  if (c.layout === 'aos') return entity * AOS_STRIDE + structOffsets().offsets[member];
  if (c.layout === 'soa') {
    let base = 0;
    for (const x of MEMBERS) {
      if (x.name === member) return base + entity * m.size;
      base = up(base + c.count * x.size, c.line);
    }
  }
  // Bloco com `block` entidades: um pequeno SoA por bloco, blocos seguidos, cada um alinhado à linha.
  let inner = 0;
  let offset = 0;
  for (const x of MEMBERS) {
    inner = up(inner, x.align);
    if (x.name === member) offset = inner;
    inner += c.block * x.size;
  }
  return Math.floor(entity / c.block) * up(inner, c.line) + offset + (entity % c.block) * m.size;
}

export function totalBytes(c: Config): number {
  if (c.count === 0) return 0;
  if (c.layout === 'aos') return c.count * AOS_STRIDE;
  if (c.layout === 'soa') return MEMBERS.reduce((base, m, i) => (i === MEMBERS.length - 1 ? base + c.count * m.size : up(base + c.count * m.size, c.line)), 0);
  const inner = MEMBERS.reduce((a, m) => up(a, m.align) + c.block * m.size, 0);
  return Math.ceil(c.count / c.block) * up(inner, c.line);
}

export function accesses(c: Config): Access[] {
  const entities = c.pattern === 'all' ? Array.from({ length: c.count }, (_, i) => i) : c.entity < c.count ? [c.entity] : [];
  return entities.flatMap((entity) => MEMBERS.filter((m) => c.used.includes(m.name)).map((m) => ({ entity, member: m.name, address: address(c, entity, m.name), size: m.size })));
}

export interface Result {
  lines: Set<number>;
  useful: number;
  loaded: number;
  accesses: Access[];
}
export function evaluate(c: Config): Result {
  const list = accesses(c);
  const lines = new Set<number>();
  for (const a of list) for (let l = Math.floor(a.address / c.line); l <= Math.floor((a.address + a.size - 1) / c.line); l++) lines.add(l);
  return { lines, useful: list.reduce((s, a) => s + a.size, 0), loaded: lines.size * c.line, accesses: list };
}
