import type { Control, Metric } from "../cerne-modern-kit/types";
export const controls: Control[] = [
  {
    "label": "Valor inicial",
    "initial": 10,
    "min": 0,
    "max": 30
  },
  {
    "label": "Valor externo atual",
    "initial": 20,
    "min": 0,
    "max": 30
  },
  {
    "label": "Argumento de dano",
    "initial": 5,
    "min": 0,
    "max": 30
  }
];
export function evaluate(values: readonly number[]): Metric[] {
 const [a,b,c] = values as unknown as [number,number,number];
 return [["Captura por valor: dano + snapshot",a+c],["Por referência: dano + valor atual",b+c],["Diferença",b-a]];
}
