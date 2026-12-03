import type { Control, Metric } from "../cerne-modern-kit/types";
export const controls: Control[] = [
  {
    "label": "Argumento: 0 nome, 1 literal, 2 move",
    "initial": 0,
    "min": 0,
    "max": 2
  },
  {
    "label": "Encaminhamento: 0 x, 1 forward, 2 move",
    "initial": 1,
    "min": 0,
    "max": 2
  }
];
export function evaluate(values: readonly number[]): Metric[] {
 const [a,b] = values as unknown as [number,number];
 const t=a===0?"int&":"int"; const param=a===0?"int&":"int&&";const out=b===0||b===1&&a===0?"L":"R";return [["T deduzido",t],["Parâmetro",param],["Overload sink",out]];
}
