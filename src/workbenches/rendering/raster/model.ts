/**
 * Rasterização por edge functions, em inteiros: vértices encaixados em 1/16 de pixel, amostra no centro do
 * pixel, regra top-left. Tela com Y para baixo; frente = sentido horário na tela.
 */
export const SUB = 16;
export const WIDTH = 32;
export const HEIGHT = 20;

/** Coordenadas em pixels, com w (distância) e um atributo escalar. */
export interface Vertex {
  x: number;
  y: number;
  w: number;
  attr: number;
}
export type Triangle = [Vertex, Vertex, Vertex];
export interface Options {
  /** `top-left`: cada pixel da aresta comum pertence a um só triângulo. `inclusive`: conta as bordas dos dois. */
  rule: 'top-left' | 'inclusive';
  cull: 'none' | 'back';
}
type P = { x: number; y: number };
export const snap = (v: number): number => Math.round(v * SUB);
export const edge = (a: P, b: P, p: P): number => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
/** Com Y para baixo e sentido horário: aresta de cima (horizontal, para a direita) ou da esquerda (subindo). */
const topLeft = (a: P, b: P): boolean => (a.y === b.y && b.x > a.x) || b.y < a.y;

export interface Fragment {
  x: number;
  y: number;
  /** Pesos baricêntricos dos vértices originais. */
  bary: [number, number, number];
  affine: number;
  perspective: number;
}
export interface Raster {
  /** Dobro da área em subpixels², com sinal: positivo = frente (horário na tela). */
  area2: number;
  culled: boolean;
  degenerate: boolean;
  fragments: Fragment[];
}
export function interpolate(t: Triangle, b: [number, number, number]): { affine: number; perspective: number } {
  const affine = t.reduce((s, v, i) => s + v.attr * b[i], 0);
  const top = t.reduce((s, v, i) => s + (v.attr / v.w) * b[i], 0);
  const bottom = t.reduce((s, v, i) => s + b[i] / v.w, 0);
  return { affine, perspective: top / bottom };
}
/** Pesos no centro de um pixel, mesmo fora do triângulo. null se degenerado. */
export function barycentric(t: Triangle, x: number, y: number): [number, number, number] | null {
  const [a, b, c] = t.map((v) => ({ x: snap(v.x), y: snap(v.y) }));
  const p = { x: x * SUB + SUB / 2, y: y * SUB + SUB / 2 };
  const area = edge(a, b, c);
  if (area === 0) return null;
  return [edge(b, c, p) / area, edge(c, a, p) / area, edge(a, b, p) / area];
}

export function rasterize(t: Triangle, o: Options): Raster {
  const pts = t.map((v) => ({ x: snap(v.x), y: snap(v.y) }));
  const area2 = edge(pts[0], pts[1], pts[2]);
  const degenerate = area2 === 0;
  const culled = o.cull === 'back' && area2 < 0;
  const out: Raster = { area2, culled, degenerate, fragments: [] };
  if (degenerate || culled) return out;
  // De costas: percorre as arestas no sentido contrário, para manter "dentro" positivo.
  const order = area2 > 0 ? [0, 1, 2] : [0, 2, 1];
  const [a, b, c] = order.map((i) => pts[i]);
  const edges: [P, P][] = [[b, c], [c, a], [a, b]];
  const total = Math.abs(area2);
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
      const p = { x: x * SUB + SUB / 2, y: y * SUB + SUB / 2 };
      const e = edges.map(([from, to]) => edge(from, to, p));
      const inside = e.every((v, i) => v > 0 || (v === 0 && (o.rule === 'inclusive' || topLeft(...edges[i]))));
      if (!inside) continue;
      const bary: [number, number, number] = [0, 0, 0];
      order.forEach((vertex, i) => (bary[vertex] = e[i] / total));
      out.fragments.push({ x, y, bary, ...interpolate(t, bary) });
    }
  return out;
}

export interface Scene {
  vertices: [Vertex, Vertex, Vertex, Vertex];
  /** Desenha também o triângulo A, C, D, que divide a aresta A–C com o primeiro. */
  second: boolean;
}
export function triangles(s: Scene): Triangle[] {
  const [a, b, c, d] = s.vertices;
  return s.second ? [[a, b, c], [a, c, d]] : [[a, b, c]];
}
export interface Coverage {
  rasters: Raster[];
  /** Quantas vezes cada pixel foi coberto. */
  count: Uint8Array;
  covered: number;
  twice: number;
}
export function cover(s: Scene, o: Options): Coverage {
  const rasters = triangles(s).map((t) => rasterize(t, o));
  const count = new Uint8Array(WIDTH * HEIGHT);
  for (const r of rasters) for (const f of r.fragments) count[f.y * WIDTH + f.x]++;
  return { rasters, count, covered: count.filter((n) => n > 0).length, twice: count.filter((n) => n > 1).length };
}
const v = (x: number, y: number, w = 1, attr = 0): Vertex => ({ x, y, w, attr });
export const PRESETS: { id: string; title: string; scene: Scene }[] = [
  { id: 'triangulo', title: 'Um triângulo', scene: { vertices: [v(4, 16, 1, 0), v(16, 3, 1, 1), v(28, 17, 1, 0.5), v(16, 19)], second: false } },
  // A diagonal A–C passa exatamente por centros de pixels.
  { id: 'quad', title: 'Dois triângulos, uma diagonal', scene: { vertices: [v(6.5, 2.5, 1, 0), v(22.5, 2.5, 1, 1), v(22.5, 18.5, 1, 1), v(6.5, 18.5, 1, 0)], second: true } },
  { id: 'fino', title: 'Um triângulo fino', scene: { vertices: [v(3, 6, 1, 0), v(29, 6.8, 1, 1), v(29, 7.4, 1, 1), v(16, 19)], second: false } },
  { id: 'piso', title: 'Piso em perspectiva', scene: { vertices: [v(2, 18, 1, 0), v(12, 4, 6, 1), v(20, 4, 6, 1), v(30, 18, 1, 0)], second: true } },
];
export const preset = (id: string): Scene => PRESETS.find((p) => p.id === id)!.scene;

/** Três vértices em subpixels inteiros, para o programa real. */
export const encode = (s: Scene): string => s.vertices.slice(0, 3).flatMap((p) => [snap(p.x), snap(p.y)]).join(',');
export function decode(param: string): number[] | null {
  const parts = param.split(',');
  if (parts.length !== 6 || !parts.every((p) => /^-?\d{1,4}$/.test(p))) return null;
  const n = parts.map(Number);
  return n.every((x, i) => x >= -64 && x <= (i % 2 ? HEIGHT : WIDTH) * SUB + 64) ? n : null;
}
