import type { Control, Metric } from "../cerne-modern-kit/types";
export const controls: Control[] = [
  {
    "label": "Tipo: 0 int, 1 double, 2 bool",
    "initial": 0,
    "min": 0,
    "max": 2
  },
  {
    "label": "Índice de tabela",
    "initial": 3,
    "min": 0,
    "max": 7
  }
];
export function evaluate(values: readonly number[]): Metric[] {
 const [a,b] = values as unknown as [number,number];
 return [["is_integral_v<T>",Number(a!==1)],["Ramo selecionado",a===1?"fracionário":"integral"],["Tabela 2*i+1",2*b+1]];
}
