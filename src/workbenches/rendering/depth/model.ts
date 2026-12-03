/**
 * Depth buffer por pixel. Três retângulos a distâncias declaradas (o segundo e o terceiro podem inclinar com
 * o primeiro). Profundidade não linear da projeção com z de NDC em [0, 1], quantizada no formato escolhido.
 */
export const WIDTH = 32;
export const HEIGHT = 18;
export type Func = 'less' | 'lessEqual' | 'greater' | 'always';
export type Bits = 8 | 16 | 24 | 32;
export interface Body {
  name: string;
  /** Retângulo em pixels: [x0, x1) × [y0, y1). */
  rect: [number, number, number, number];
  distance: number;
  /** Quanto a distância cresce da borda esquerda à direita da tela. */
  tilt: number;
}
export interface Config {
  near: number;
  far: number;
  bits: Bits;
  func: Func;
  write: boolean;
  bodies: Body[];
  /** Ordem de desenho: índices de `bodies`. */
  order: number[];
}
/** z de NDC em [0, 1] para uma distância de câmera. */
export const ndcDepth = (near: number, far: number, distance: number): number => (far * (distance - near)) / (distance * (far - near));
/** Distância em que a profundidade vale d. */
export const distanceAt = (near: number, far: number, d: number): number => (near * far) / (far - d * (far - near));
export const quantize = (depth: number, bits: Bits): number => (bits === 32 ? Math.fround(depth) : Math.round(depth * (2 ** bits - 1)));
/** Menor diferença de distância que um passo do formato inteiro distingue (derivada). */
export const resolution = (near: number, far: number, bits: Bits, distance: number): number | null => (bits === 32 ? null : ((distance * distance * (far - near)) / (far * near)) / (2 ** bits - 1));
export const distanceOf = (b: Body, x: number): number => b.distance + (b.tilt * (x + 0.5)) / WIDTH;
const contains = (b: Body, x: number, y: number): boolean => x >= b.rect[0] && x < b.rect[1] && y >= b.rect[2] && y < b.rect[3];

export interface Result {
  /** Corpo visível por pixel (−1: fundo). */
  visible: Int8Array;
  /** Corpo realmente mais próximo por pixel (−1: nenhum dentro de near–far). */
  nearest: Int8Array;
  /** Profundidade gravada, em [0, 1]. */
  depth: Float64Array;
  fragments: number;
  passed: number;
  wrong: number;
  shown: number;
}
export function render(c: Config): Result {
  const size = WIDTH * HEIGHT;
  const visible = new Int8Array(size).fill(-1);
  const nearest = new Int8Array(size).fill(-1);
  const top = c.bits === 32 ? 1 : 2 ** c.bits - 1;
  const buffer = new Float64Array(size).fill(top);
  let fragments = 0;
  let passed = 0;
  for (const i of c.order) {
    const b = c.bodies[i];
    for (let y = b.rect[2]; y < b.rect[3]; y++)
      for (let x = b.rect[0]; x < b.rect[1]; x++) {
        const distance = distanceOf(b, x);
        if (distance < c.near || distance > c.far) continue;
        fragments++;
        const k = y * WIDTH + x;
        const z = quantize(ndcDepth(c.near, c.far, distance), c.bits);
        const pass = c.func === 'always' || (c.func === 'less' ? z < buffer[k] : c.func === 'lessEqual' ? z <= buffer[k] : z > buffer[k]);
        if (!pass) continue;
        passed++;
        visible[k] = i;
        if (c.write) buffer[k] = z;
      }
  }
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
      let best = Infinity;
      c.bodies.forEach((b, i) => {
        const d = distanceOf(b, x);
        if (contains(b, x, y) && d >= c.near && d <= c.far && d < best) {
          best = d;
          nearest[y * WIDTH + x] = i;
        }
      });
    }
  const depth = buffer.map((z) => z / top);
  let wrong = 0;
  let shown = 0;
  visible.forEach((v, k) => {
    if (v !== nearest[k]) wrong++;
    if (v >= 0) shown++;
  });
  return { visible, nearest, depth, fragments, passed, wrong, shown };
}
export const PRESETS: { id: string; title: string; bodies: Body[] }[] = [
  {
    id: 'cena',
    title: 'Parede, baú e personagem',
    bodies: [
      { name: 'Parede', rect: [0, 32, 0, 18], distance: 40, tilt: 0 },
      { name: 'Baú', rect: [4, 18, 8, 18], distance: 20, tilt: 0 },
      { name: 'Personagem', rect: [12, 24, 3, 18], distance: 10, tilt: 0 },
    ],
  },
  {
    id: 'cartaz',
    title: 'Cartaz quase na parede',
    bodies: [
      { name: 'Parede', rect: [0, 32, 0, 18], distance: 20, tilt: 6 },
      { name: 'Cartaz', rect: [6, 26, 3, 15], distance: 19.9, tilt: 6 },
      { name: 'Personagem', rect: [13, 19, 6, 18], distance: 8, tilt: 0 },
    ],
  },
];
