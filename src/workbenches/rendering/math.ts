/**
 * Álgebra dos experimentos de rendering. Convenção (declarada na interface): sistema destro, Y para cima,
 * câmera olhando para −Z, vetores-coluna, matrizes guardadas por linhas, profundidade de NDC em [0, 1].
 */
export type Vec3 = [number, number, number];
export type Vec4 = [number, number, number, number];
/** 16 números, por linhas: m[linha * 4 + coluna]. */
export type Mat4 = number[];

export const rad = (deg: number): number => (deg * Math.PI) / 180;
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const length = (a: Vec3): number => Math.hypot(...a);
export const normalize = (a: Vec3): Vec3 => (length(a) === 0 ? [0, 0, 0] : scale(a, 1 / length(a)));

export const identity = (): Mat4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
export const translation = ([x, y, z]: Vec3): Mat4 => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z, 0, 0, 0, 1];
export const scaling = ([x, y, z]: Vec3): Mat4 => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
export function rotationY(deg: number): Mat4 {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1];
}
export function rotationX(deg: number): Mat4 {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1];
}
/** a · b: aplica b primeiro. */
export function multiply(a: Mat4, b: Mat4): Mat4 {
  return Array.from({ length: 16 }, (_, i) => {
    const r = Math.floor(i / 4);
    const c = i % 4;
    return a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + a[r * 4 + 3] * b[12 + c];
  });
}
export const chain = (...ms: Mat4[]): Mat4 => ms.reduce(multiply);
export function apply(m: Mat4, [x, y, z, w]: Vec4): Vec4 {
  const row = (r: number) => m[r * 4] * x + m[r * 4 + 1] * y + m[r * 4 + 2] * z + m[r * 4 + 3] * w;
  return [row(0), row(1), row(2), row(3)];
}
/** Inversa da câmera (translação · yaw · pitch): transpõe a rotação e desfaz a translação. */
export function viewMatrix(position: Vec3, yaw: number, pitch: number): Mat4 {
  return chain(rotationX(-pitch), rotationY(-yaw), translation(scale(position, -1)));
}
export function perspective(fovY: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(rad(fovY) / 2);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, far / (near - far), (near * far) / (near - far), 0, 0, -1, 0];
}
