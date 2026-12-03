import { countMisses, type CacheConfig } from '../cache/model';

/** Varreduras de matrizes quadradas sobre o modelo de cache. A ordem dos acessos é a do laço escrito. */
export type Kernel = 'rows' | 'columns' | 'transpose' | 'blocked';
export const KERNELS: Kernel[] = ['rows', 'columns', 'transpose', 'blocked'];
export const SIZES = [8, 16, 24, 32, 48, 64, 96, 128];

export interface Config {
  elem: 4 | 8;
  block: number;
  cache: CacheConfig;
}

export function* addresses(kernel: Kernel, n: number, elem: number, block: number): Generator<number> {
  const a = (r: number, c: number) => (r * n + c) * elem;
  // O destino da transposta começa logo depois da origem.
  const b = (r: number, c: number) => (n * n + r * n + c) * elem;
  switch (kernel) {
    case 'rows':
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) yield a(r, c);
      return;
    case 'columns':
      for (let c = 0; c < n; c++) for (let r = 0; r < n; r++) yield a(r, c);
      return;
    case 'transpose':
      for (let r = 0; r < n; r++)
        for (let c = 0; c < n; c++) {
          yield a(r, c);
          yield b(c, r);
        }
      return;
    case 'blocked':
      for (let R = 0; R < n; R += block)
        for (let C = 0; C < n; C += block)
          for (let r = R; r < Math.min(R + block, n); r++)
            for (let c = C; c < Math.min(C + block, n); c++) {
              yield a(r, c);
              yield b(c, r);
            }
  }
}

const memo = new Map<string, number>();
export function missRatio(kernel: Kernel, n: number, c: Config): number {
  const key = JSON.stringify([kernel, n, c.elem, kernel === 'blocked' ? c.block : 0, c.cache]);
  let v = memo.get(key);
  if (v === undefined) {
    const { accesses, misses } = countMisses(c.cache, addresses(kernel, n, c.elem, c.block));
    v = misses / accesses;
    if (memo.size > 4000) memo.clear();
    memo.set(key, v);
  }
  return v;
}
