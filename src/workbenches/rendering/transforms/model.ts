import { apply, chain, perspective, rotationY, scaling, translation, viewMatrix, type Mat4, type Vec3, type Vec4 } from '../math';

export type Order = 'TRS' | 'RTS' | 'TSR';
export interface Config {
  position: Vec3;
  /** Rotação do objeto em Y, em graus. */
  turn: number;
  size: Vec3;
  order: Order;
  camera: Vec3;
  yaw: number;
  pitch: number;
  fov: number;
  near: number;
  far: number;
  /** Vértice local observado. */
  vertex: Vec3;
}
export const WIDTH = 320;
export const HEIGHT = 180;
export const ASPECT = WIDTH / HEIGHT;

export interface Stages {
  model: Mat4;
  view: Mat4;
  projection: Mat4;
  world: Vec4;
  eye: Vec4;
  clip: Vec4;
  /** null quando w ≤ 0: dividir não tem significado geométrico. */
  ndc: Vec3 | null;
  pixel: { x: number; y: number } | null;
  inside: boolean;
}
export function modelMatrix(c: Pick<Config, 'position' | 'turn' | 'size' | 'order'>): Mat4 {
  const t = translation(c.position);
  const r = rotationY(c.turn);
  const s = scaling(c.size);
  return c.order === 'TRS' ? chain(t, r, s) : c.order === 'RTS' ? chain(r, t, s) : chain(t, s, r);
}
/** Dentro do volume de recorte: −w ≤ x, y ≤ w e 0 ≤ z ≤ w. */
export const insideClip = ([x, y, z, w]: Vec4): boolean => w > 0 && Math.abs(x) <= w && Math.abs(y) <= w && z >= 0 && z <= w;

export function transform(c: Config, vertex: Vec3 = c.vertex): Stages {
  const model = modelMatrix(c);
  const view = viewMatrix(c.camera, c.yaw, c.pitch);
  const projection = perspective(c.fov, ASPECT, c.near, c.far);
  const world = apply(model, [...vertex, 1]);
  const eye = apply(view, world);
  const clip = apply(projection, eye);
  const ndc: Vec3 | null = clip[3] > 0 ? [clip[0] / clip[3], clip[1] / clip[3], clip[2] / clip[3]] : null;
  return { model, view, projection, world, eye, clip, ndc, pixel: ndc && { x: ((ndc[0] + 1) / 2) * WIDTH, y: ((1 - ndc[1]) / 2) * HEIGHT }, inside: insideClip(clip) };
}
export const CUBE: Vec3[] = [
  [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
  [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
];
export const EDGES: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];

/** Recorta um segmento em clip space contra o plano near (z ≥ 0), antes da divisão. */
export function clipNear(a: Vec4, b: Vec4): [Vec4, Vec4] | null {
  if (a[2] < 0 && b[2] < 0) return null;
  const cut = (p: Vec4, q: Vec4): Vec4 => {
    const t = p[2] / (p[2] - q[2]);
    return p.map((v, i) => v + (q[i] - v) * t) as Vec4;
  };
  return [a[2] < 0 ? cut(a, b) : a, b[2] < 0 ? cut(b, a) : b];
}
export const toPixel = (p: Vec4): { x: number; y: number } => ({ x: ((p[0] / p[3] + 1) / 2) * WIDTH, y: ((1 - p[1] / p[3]) / 2) * HEIGHT });

const NUMBER = /^-?\d{1,4}(\.\d{1,3})?$/;
/** Estado do programa real: 18 números e a ordem, separados por vírgula. */
export const encode = (c: Config): string => [...c.position, c.turn, ...c.size, ...c.camera, c.yaw, c.pitch, c.fov, c.near, c.far, ...c.vertex, c.order].map(String).join(',');
export function decode(param: string): Config | null {
  const parts = param.split(',');
  if (parts.length !== 19) return null;
  const order = parts[18];
  if (order !== 'TRS' && order !== 'RTS' && order !== 'TSR') return null;
  if (!parts.slice(0, 18).every((p) => NUMBER.test(p))) return null;
  const n = parts.slice(0, 18).map(Number);
  const c: Config = { position: [n[0], n[1], n[2]], turn: n[3], size: [n[4], n[5], n[6]], camera: [n[7], n[8], n[9]], yaw: n[10], pitch: n[11], fov: n[12], near: n[13], far: n[14], vertex: [n[15], n[16], n[17]], order };
  return c.fov >= 10 && c.fov <= 150 && c.near > 0 && c.far > c.near ? c : null;
}
