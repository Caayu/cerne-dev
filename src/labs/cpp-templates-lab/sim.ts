import type { Control, Metric } from "../cerne-modern-kit/types";
export const controls: Control[] = [
  {
    "label": "Inteiros, capacidade 4",
    "initial": 1,
    "min": 0,
    "max": 6
  },
  {
    "label": "Doubles, capacidade 4",
    "initial": 1,
    "min": 0,
    "max": 6
  },
  {
    "label": "Inteiros, capacidade 8",
    "initial": 0,
    "min": 0,
    "max": 6
  }
];
export function evaluate(values: readonly number[]): Metric[] {
 const [a,b,c] = values as unknown as [number,number,number];
 const n=a+b+c; return [["Chamadas",n],["Especializações solicitadas",Number(a>0)+Number(b>0)+Number(c>0)],["Tipos concretos",[a&&"Bag<int,4>",b&&"Bag<double,4>",c&&"Bag<int,8>"].filter(Boolean).join(" · ")||"nenhum"]];
}
