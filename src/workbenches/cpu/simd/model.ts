/**
 * Laço `hp[i] -= dmg[i]` em versão escalar e vetorial. Executa a versão escolhida sobre dados reais do
 * modelo e conta operações. Contagem de operações não é desempenho.
 */
export type Isa = 'neon' | 'sse' | 'avx';
export type Tail = 'scalar' | 'overlap' | 'past';
export interface Config {
  isa: Isa;
  n: number;
  tail: Tail;
  /** O buffer tem espaço além de n até completar um vetor? */
  padded: boolean;
  layout: 'soa' | 'aos';
  /** Deslocamento do início do array em relação a uma linha de 64 bytes, em floats. */
  shift: number;
}
export interface IsaInfo {
  name: string;
  arch: string;
  bits: 128 | 256;
  register: string;
  load: string;
  sub: string;
  store: string;
}
export const ISAS: Record<Isa, IsaInfo> = {
  neon: { name: 'NEON (Advanced SIMD)', arch: 'AArch64', bits: 128, register: 'v0–v31, 128 bits', load: 'vld1q_f32', sub: 'vsubq_f32', store: 'vst1q_f32' },
  sse: { name: 'SSE', arch: 'x86-64', bits: 128, register: 'xmm0–xmm15, 128 bits', load: '_mm_loadu_ps', sub: '_mm_sub_ps', store: '_mm_storeu_ps' },
  avx: { name: 'AVX', arch: 'x86-64', bits: 256, register: 'ymm0–ymm15, 256 bits', load: '_mm256_loadu_ps', sub: '_mm256_sub_ps', store: '_mm256_storeu_ps' },
};
export const lanes = (isa: Isa): number => ISAS[isa].bits / 32;
export const LINE = 64;
const FLOAT = 4;
/** AoS: { x, y, z, hp }, 16 bytes. */
export const AOS_FLOATS = 4;

export interface Operation {
  kind: 'vector' | 'scalar';
  /** Primeiro elemento e quantos. */
  from: number;
  count: number;
  /** Valores de hp depois da operação, para os elementos que ela escreveu. */
  before: number[];
  after: number[];
  /** Elementos escritos que não pertencem ao array. */
  outside: number;
  /** Algum dos dois loads (ou o store) atravessa duas linhas de 64 bytes. */
  crosses: boolean;
  repeated: number;
}
export interface Result {
  ops: Operation[];
  hp: number[];
  expected: number[];
  wrong: number[];
  vectorOps: number;
  scalarOps: number;
  loads: number;
  stores: number;
  crossings: number;
  outOfBounds: boolean;
}
export const hpOf = (i: number): number => 100 + i;
export const damageOf = (i: number): number => 1 + (i % 7);

export function run(c: Config): Result {
  const w = lanes(c.isa);
  const size = c.padded ? Math.ceil(c.n / w) * w : c.n;
  const hp = Array.from({ length: Math.ceil(c.n / w) * w }, (_, i) => (i < c.n ? hpOf(i) : 0));
  const expected = Array.from({ length: c.n }, (_, i) => hpOf(i) - damageOf(i));
  const touched = new Set<number>();
  const ops: Operation[] = [];
  let loads = 0;
  let stores = 0;
  let crossings = 0;
  const vector = (from: number) => {
    const idx = Array.from({ length: w }, (_, k) => from + k);
    const before = idx.map((i) => hp[i]);
    const after = idx.map((i) => hp[i] - (i < c.n ? damageOf(i) : 0));
    idx.forEach((i, k) => (hp[i] = after[k]));
    const start = (c.shift + from) * FLOAT;
    // Em SoA o acesso vetorial é contíguo; em AoS cada lane vem de uma entidade diferente.
    const crosses = c.layout === 'soa' && Math.floor(start / LINE) !== Math.floor((start + w * FLOAT - 1) / LINE);
    if (c.layout === 'soa') {
      loads += 2;
      stores += 1;
      if (crosses) crossings += 3;
    } else {
      // hp reunido lane a lane e espalhado de volta; dmg continua contíguo.
      loads += w + 1;
      stores += w;
    }
    ops.push({ kind: 'vector', from, count: w, before, after, outside: idx.filter((i) => i >= c.n).length, crosses, repeated: idx.filter((i) => touched.has(i)).length });
    idx.forEach((i) => touched.add(i));
  };
  const scalar = (i: number) => {
    const before = hp[i];
    hp[i] -= damageOf(i);
    loads += 2;
    stores += 1;
    ops.push({ kind: 'scalar', from: i, count: 1, before: [before], after: [hp[i]], outside: 0, crosses: false, repeated: 0 });
    touched.add(i);
  };
  let i = 0;
  for (; i + w <= c.n; i += w) vector(i);
  const rest = c.n - i;
  if (rest > 0) {
    if (c.tail === 'past') vector(i);
    else if (c.tail === 'overlap' && c.n >= w) vector(c.n - w);
    else for (; i < c.n; i++) scalar(i);
  }
  return {
    ops,
    hp: hp.slice(0, c.n),
    expected,
    wrong: expected.flatMap((v, k) => (v === hp[k] ? [] : [k])),
    vectorOps: ops.filter((o) => o.kind === 'vector').length,
    scalarOps: ops.filter((o) => o.kind === 'scalar').length,
    loads,
    stores,
    crossings,
    outOfBounds: ops.some((o) => o.from + o.count > size),
  };
}
