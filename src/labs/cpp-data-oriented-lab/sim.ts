import type { Control, Metric } from "../cerne-modern-kit/types";
export const controls: Control[] = [
  {
    "label": "Entidades",
    "initial": 64,
    "min": 0,
    "max": 256
  },
  {
    "label": "Stride AoS (bytes)",
    "initial": 32,
    "min": 8,
    "max": 128
  },
  {
    "label": "Bytes quentes por entidade",
    "initial": 8,
    "min": 1,
    "max": 64
  }
];
export function evaluate(values: readonly number[]): Metric[] {
 const [a,b,c] = values as unknown as [number,number,number];
 const hot=Math.min(b,c);const lines=new Set<number>();for(let i=0;i<a;i++)for(let j=0;j<hot;j++)lines.add(Math.floor((i*b+j)/64));const soa=Math.ceil(a*hot/64);return [["Linhas AoS",lines.size],["Linhas array quente",soa],["Bytes úteis",a*hot],["Cobertura poupada (bytes)",(lines.size-soa)*64]];
}
