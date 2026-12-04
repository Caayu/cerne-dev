/** Unidades sempre explícitas, com a vírgula do pt-BR. */
const number = (x: number, digits: number): string => x.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const significant = (x: number): number => (Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 10 ? 1 : 2);

export function duration(ns: number): string {
  if (ns === 0) return '0';
  const [value, unit] = Math.abs(ns) >= 1e9 ? [ns / 1e9, 's'] : Math.abs(ns) >= 1e6 ? [ns / 1e6, 'ms'] : Math.abs(ns) >= 1e3 ? [ns / 1e3, 'µs'] : [ns, 'ns'];
  return `${number(value, significant(value))} ${unit}`;
}
export const millis = (ms: number): string => duration(ms * 1e6);
export function rate(perSecond: number, unit: string): string {
  const [value, prefix] = perSecond >= 1e9 ? [perSecond / 1e9, 'G'] : perSecond >= 1e6 ? [perSecond / 1e6, 'M'] : perSecond >= 1e3 ? [perSecond / 1e3, 'k'] : [perSecond, ''];
  return `${number(value, significant(value))} ${prefix}${unit}/s`;
}
export function size(bytes: number): string {
  const [value, unit] = bytes >= 2 ** 30 ? [bytes / 2 ** 30, 'GiB'] : bytes >= 2 ** 20 ? [bytes / 2 ** 20, 'MiB'] : bytes >= 1024 ? [bytes / 1024, 'KiB'] : [bytes, 'B'];
  return `${number(value, unit === 'B' ? 0 : significant(value))} ${unit}`;
}
export const ratio = (x: number): string => `${number(x, 3)}×`;
export const percent = (x: number, digits = 1): string => `${number(x * 100, digits)} %`;
export const integer = (x: number): string => Math.round(x).toLocaleString('pt-BR');
export const decimal = (x: number, digits = 2): string => number(x, digits);

/** Marcas redondas cobrindo de `min` a `max`. */
export function ticks(min: number, max: number, count = 5): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const raw = span / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw)!;
  const list: number[] = [];
  for (let i = Math.ceil(min / step); i * step <= max + step * 1e-9; i++) list.push(i * step);
  return list;
}
/** Limite superior redondo, para o eixo terminar em uma marca. */
export function niceMax(max: number, count = 5): number {
  const raw = max / count;
  if (!(raw > 0)) return 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw)!;
  return Math.ceil(max / step - 1e-9) * step;
}

/** Cores de série, em ordem fixa por variante (validadas para daltonismo sobre `panel`). */
export const SERIES = ['#4f8fdc', '#c98a2e', '#2fa394', '#8f6fe0', '#d0605a'] as const;
export const colorOf = (index: number): string => SERIES[index] ?? 'var(--color-muted)';
export const DASH = ['', '6 3', '2 3', '8 3 2 3', '4 2', '1 3'] as const;
