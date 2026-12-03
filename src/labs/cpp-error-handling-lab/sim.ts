import type { Control, Metric } from "../cerne-modern-kit/types";
export const controls: Control[] = [
  {
    "label": "Mana",
    "initial": 10,
    "min": 0,
    "max": 30
  },
  {
    "label": "Custo",
    "initial": 12,
    "min": 0,
    "max": 30
  },
  {
    "label": "Alvo válido (0/1)",
    "initial": 1,
    "min": 0,
    "max": 1
  },
  {
    "label": "Estratégia: 0 antecipada, 1 validar",
    "initial": 1,
    "min": 0,
    "max": 1
  }
];
export function evaluate(values: readonly number[]): Metric[] {
 const [a,b,c,d] = values as unknown as [number,number,number,number];
 const status=c===0?"INVALID":a<b?"NO_MANA":"OK";const result=d===0?a-b:status==="OK"?a-b:a;return [["Status",status],["Mana final",result],["Invariante: falha preserva mana",status==="OK"||result===a?"OK":"violada"]];
}
