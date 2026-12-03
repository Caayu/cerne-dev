/**
 * Amostragem de textura em um piso em perspectiva. Textura procedural de um canal, mips por média 2×2,
 * LOD pelas derivadas das coordenadas, e referência por superamostragem (8×8 por pixel).
 */
export const WIDTH = 96;
export const HEIGHT = 54;
export type Filter = 'nearest' | 'bilinear';
export type Mips = 'none' | 'nearest' | 'linear';
export type Format = 'rgba8' | 'bc1' | 'bc7';
export interface Config {
  size: number;
  filter: Filter;
  mips: Mips;
  /** Altura da câmera sobre o piso. */
  height: number;
  /** Repetições da textura por unidade de mundo. */
  repeat: number;
  bias: number;
  format: Format;
}
/** Tabuleiro de 8 × 8 com linhas finas. */
export function texel(size: number, x: number, y: number): number {
  const cell = size / 8;
  const base = (Math.floor(x / cell) + Math.floor(y / cell)) % 2 ? 0.85 : 0.15;
  return x % cell === 0 || y % cell === 0 ? 0.5 : base;
}
const chains = new Map<number, Float32Array[]>();
export function mipChain(size: number): Float32Array[] {
  let chain = chains.get(size);
  if (chain) return chain;
  chain = [Float32Array.from({ length: size * size }, (_, i) => texel(size, i % size, Math.floor(i / size)))];
  for (let n = size / 2; n >= 1; n /= 2) {
    const prev = chain.at(-1)!;
    const w = n * 2;
    chain.push(Float32Array.from({ length: n * n }, (_, i) => {
      const x = (i % n) * 2;
      const y = Math.floor(i / n) * 2;
      return (prev[y * w + x] + prev[y * w + x + 1] + prev[(y + 1) * w + x] + prev[(y + 1) * w + x + 1]) / 4;
    }));
  }
  chains.set(size, chain);
  return chain;
}
const wrap = (i: number, n: number): number => ((i % n) + n) % n;
/** Amostra um nível em coordenadas (u, v) de textura; repete fora de [0, 1). */
export function sampleLevel(level: Float32Array, n: number, u: number, v: number, filter: Filter): number {
  const x = u * n;
  const y = v * n;
  if (filter === 'nearest') return level[wrap(Math.floor(y), n) * n + wrap(Math.floor(x), n)];
  // O centro do texel i está em i + 0,5.
  const fx = x - 0.5;
  const fy = y - 0.5;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const at = (i: number, j: number) => level[wrap(j, n) * n + wrap(i, n)];
  return (at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty;
}
export function sample(c: Pick<Config, 'size' | 'filter' | 'mips'>, u: number, v: number, lod: number): number {
  const chain = mipChain(c.size);
  const top = chain.length - 1;
  const level = (l: number) => sampleLevel(chain[l], c.size >> l, u, v, c.filter);
  if (c.mips === 'none') return level(0);
  const clamped = Math.max(0, Math.min(top, lod));
  if (c.mips === 'nearest') return level(Math.round(clamped));
  const lo = Math.floor(clamped);
  const t = clamped - lo;
  return t === 0 ? level(lo) : level(lo) * (1 - t) + level(lo + 1) * t;
}
/** O horizonte fica esta distância, em pixels, acima da primeira linha. */
export const HORIZON = 6;
/** Coordenadas do piso em um ponto da tela (pixels). A linha 0 é a mais distante. */
export function floorUv(c: Pick<Config, 'height' | 'repeat'>, px: number, py: number): { u: number; v: number } {
  const distance = (c.height * HEIGHT) / (py + HORIZON);
  return { u: ((px - WIDTH / 2) / HEIGHT) * distance * c.repeat, v: distance * c.repeat };
}
/** log2 do maior lado, em texels, da área que um pixel cobre (derivadas analíticas). */
export function lodAt(c: Pick<Config, 'height' | 'repeat' | 'size'>, px: number, py: number): number {
  const d = (c.height * HEIGHT) / (py + HORIZON);
  const dd = -d / (py + HORIZON);
  const dudx = (d / HEIGHT) * c.repeat;
  const dudy = ((px - WIDTH / 2) / HEIGHT) * dd * c.repeat;
  const dvdy = dd * c.repeat;
  return Math.log2(Math.max(Math.abs(dudx), Math.hypot(dudy, dvdy)) * c.size);
}
const references = new Map<string, Float32Array>();
export function reference(c: Pick<Config, 'size' | 'height' | 'repeat'>): Float32Array {
  const key = `${c.size}/${c.height}/${c.repeat}`;
  let ref = references.get(key);
  if (ref) return ref;
  const base = mipChain(c.size)[0];
  const S = 8;
  ref = Float32Array.from({ length: WIDTH * HEIGHT }, (_, i) => {
    let sum = 0;
    for (let k = 0; k < S * S; k++) {
      const { u, v } = floorUv(c, (i % WIDTH) + ((k % S) + 0.5) / S, Math.floor(i / WIDTH) + (Math.floor(k / S) + 0.5) / S);
      sum += sampleLevel(base, c.size, u, v, 'bilinear');
    }
    return sum / (S * S);
  });
  if (references.size > 60) references.clear();
  references.set(key, ref);
  return ref;
}
export interface Result {
  image: Float32Array;
  reference: Float32Array;
  /** Erro quadrático médio em relação à referência, em % da faixa. */
  rms: number;
  lodMin: number;
  lodMax: number;
  /** Pixels que mudam por usar mips. */
  changed: number;
}
export function render(c: Config): Result {
  const image = new Float32Array(WIDTH * HEIGHT);
  const ref = reference(c);
  let lodMin = Infinity;
  let lodMax = -Infinity;
  let error = 0;
  let changed = 0;
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
      const k = y * WIDTH + x;
      const { u, v } = floorUv(c, x + 0.5, y + 0.5);
      const lod = lodAt(c, x + 0.5, y + 0.5) + c.bias;
      lodMin = Math.min(lodMin, lod);
      lodMax = Math.max(lodMax, lod);
      image[k] = sample(c, u, v, lod);
      error += (image[k] - ref[k]) ** 2;
      if (c.mips !== 'none' && Math.abs(image[k] - sample({ ...c, mips: 'none' }, u, v, 0)) > 1 / 512) changed++;
    }
  return { image, reference: ref, rms: Math.sqrt(error / image.length) * 100, lodMin, lodMax, changed };
}
export const fetches = (c: Pick<Config, 'filter' | 'mips'>): number => (c.filter === 'bilinear' ? 4 : 1) * (c.mips === 'linear' ? 2 : 1);
/** BC1 e BC7 guardam blocos de 4×4 texels em 8 e 16 bytes; cada nível tem ao menos um bloco. */
export function levelBytes(size: number, format: Format): number {
  if (format === 'rgba8') return size * size * 4;
  const blocks = Math.max(1, Math.ceil(size / 4)) ** 2;
  return blocks * (format === 'bc1' ? 8 : 16);
}
export function bytes(size: number, format: Format, mips: boolean): number {
  let total = levelBytes(size, format);
  if (mips) for (let n = size / 2; n >= 1; n /= 2) total += levelBytes(n, format);
  return total;
}
