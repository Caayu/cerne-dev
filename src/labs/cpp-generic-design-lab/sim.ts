import type { Control, Metric } from "../cerne-modern-kit/types";
export const controls: Control[] = [
  {
    "label": "Tem método health (0/1)",
    "initial": 1,
    "min": 0,
    "max": 1
  },
  {
    "label": "Método const (0/1)",
    "initial": 1,
    "min": 0,
    "max": 1
  },
  {
    "label": "Retorna int (0/1)",
    "initial": 0,
    "min": 0,
    "max": 1
  }
];
export function evaluate(values: readonly number[]): Metric[] {
 const [a,b,c] = values as unknown as [number,number,number];
 const simple=Boolean(a&&b),exact=Boolean(simple&&c);return [["HasHealth",Number(simple)],["HealthInt",Number(exact)],["Overload restrito a HealthInt",exact?"selecionado":"fallback"]];
}
