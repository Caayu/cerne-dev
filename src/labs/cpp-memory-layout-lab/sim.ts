import type { Control, Metric } from "../cerne-modern-kit/types";
export const controls: Control[] = [
  {
    "label": "Entidades",
    "initial": 16,
    "min": 0,
    "max": 128
  },
  {
    "label": "Stride em bytes",
    "initial": 32,
    "min": 1,
    "max": 128
  },
  {
    "label": "Bytes por linha",
    "initial": 64,
    "min": 16,
    "max": 128
  }
];
export function evaluate(values: readonly number[]): Metric[] {
 const [a,b,c] = values as unknown as [number,number,number];
 const lines=new Set<number>();for(let i=0;i<a;i++)lines.add(Math.floor(i*b/c));return [["Linhas distintas",lines.size],["Bytes cobertos",lines.size*c],["Bytes úteis",a]];
}
