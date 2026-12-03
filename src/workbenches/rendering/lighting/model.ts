import { add, dot, length, normalize, scale, type Vec3 } from '../math';

/** Iluminação local de uma esfera, com uma luz direcional e o observador em +Z. */
export type Model = 'lambert' | 'phong' | 'blinn';
export interface Config {
  model: Model;
  /** Direção da luz: de onde ela vem. */
  azimuth: number;
  elevation: number;
  intensity: number;
  diffuse: number;
  specular: number;
  shininess: number;
  ambient: number;
  /** Fator (s + 8) / 8π no Blinn-Phong: mantém a energia aproximada ao mudar o expoente. */
  normalized: boolean;
  /** Escala do objeto em X. */
  stretch: number;
  /** Transformar normais pela inversa transposta (certo) ou pela mesma matriz da posição. */
  normalMatrix: boolean;
  /** Pixel inspecionado, em [−1, 1]. */
  px: number;
  py: number;
}
export const VIEW: Vec3 = [0, 0, 1];
export function lightDirection(azimuth: number, elevation: number): Vec3 {
  const a = (azimuth * Math.PI) / 180;
  const e = (elevation * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
}
export interface Shading {
  ndotl: number;
  diffuse: number;
  specular: number;
  total: number;
}
export function shade(c: Config, normal: Vec3, light: Vec3 = lightDirection(c.azimuth, c.elevation)): Shading {
  const n = normalize(normal);
  const ndotl = dot(n, light);
  const diffuse = c.diffuse * c.intensity * Math.max(0, ndotl);
  let specular = 0;
  // Sem luz chegando à superfície, não há reflexo.
  if (c.model !== 'lambert' && ndotl > 0) {
    if (c.model === 'phong') {
      const reflected = add(scale(n, 2 * ndotl), scale(light, -1));
      specular = Math.max(0, dot(reflected, VIEW)) ** c.shininess;
    } else {
      const half = normalize(add(light, VIEW));
      specular = Math.max(0, dot(n, half)) ** c.shininess;
      if (c.normalized) specular *= (c.shininess + 8) / (8 * Math.PI);
    }
    specular *= c.specular * c.intensity;
  }
  return { ndotl, diffuse, specular, total: c.ambient + diffuse + specular };
}
/** Ponto, normal e uma tangente da superfície visível em (px, py); null fora do objeto. */
export function surface(c: Pick<Config, 'stretch' | 'normalMatrix'>, px: number, py: number): { normal: Vec3; tangent: Vec3; trueNormal: Vec3 } | null {
  const x = px / c.stretch;
  const r2 = x * x + py * py;
  if (r2 > 1) return null;
  const local: Vec3 = [x, py, Math.sqrt(1 - r2)];
  // Na esfera unitária a normal é o próprio ponto. A escala é diag(stretch, 1, 1).
  const trueNormal = normalize([local[0] / c.stretch, local[1], local[2]]);
  const naive = normalize([local[0] * c.stretch, local[1], local[2]]);
  // Tangente local no plano XZ, transformada como posição.
  const t: Vec3 = [local[2], 0, -local[0]];
  const tangent = normalize([t[0] * c.stretch, t[1], t[2]]);
  return { normal: c.normalMatrix ? trueNormal : naive, tangent: length(tangent) ? tangent : [0, 1, 0], trueNormal };
}
export const SIZE = 96;
export interface Image {
  /** Intensidade por pixel; −1 fora do objeto. */
  values: Float32Array;
  lit: number;
  inside: number;
  /** Pixels com brilho especular acima da metade do máximo possível (ks · intensidade · normalização). */
  highlight: number;
  peak: number;
  saturated: number;
}
export function render(c: Config): Image {
  const values = new Float32Array(SIZE * SIZE).fill(-1);
  const light = lightDirection(c.azimuth, c.elevation);
  const max = c.specular * c.intensity * (c.model === 'blinn' && c.normalized ? (c.shininess + 8) / (8 * Math.PI) : 1);
  let lit = 0;
  let inside = 0;
  let highlight = 0;
  let peak = 0;
  let saturated = 0;
  const extent = Math.max(1, c.stretch) * 1.05;
  for (let j = 0; j < SIZE; j++)
    for (let i = 0; i < SIZE; i++) {
      const s = surface(c, (((i + 0.5) / SIZE) * 2 - 1) * extent, (1 - ((j + 0.5) / SIZE) * 2) * extent);
      if (!s) continue;
      inside++;
      const h = shade(c, s.normal, light);
      values[j * SIZE + i] = h.total;
      if (h.ndotl > 0) lit++;
      if (max > 0 && h.specular > max / 2) highlight++;
      peak = Math.max(peak, h.total);
      if (h.total > 1) saturated++;
    }
  return { values, lit, inside, highlight, peak, saturated };
}
export const extentOf = (c: Pick<Config, 'stretch'>): number => Math.max(1, c.stretch) * 1.05;

const NUMBER = /^-?\d{1,3}(\.\d{1,4})?$/;
export function decode(param: string): { n: Vec3; l: Vec3; shininess: number } | null {
  const parts = param.split(',');
  if (parts.length !== 7 || !parts.every((p) => NUMBER.test(p))) return null;
  const v = parts.map(Number);
  const n: Vec3 = [v[0], v[1], v[2]];
  const l: Vec3 = [v[3], v[4], v[5]];
  return length(n) > 0.01 && length(l) > 0.01 && v[6] >= 1 && v[6] <= 256 ? { n, l, shininess: v[6] } : null;
}
export const encode = (n: Vec3, l: Vec3, shininess: number): string => [...n, ...l].map((x) => (Math.round(x * 1000) / 1000 || 0).toString()).concat(String(shininess)).join(',');
