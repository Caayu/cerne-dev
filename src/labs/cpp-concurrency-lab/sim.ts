import type { Control, Metric } from "../cerne-modern-kit/types";
export const controls: Control[] = [
  {
    "label": "Contador inicial",
    "initial": 0,
    "min": 0,
    "max": 20
  },
  {
    "label": "Estratégia: 0 load/store, 1 RMW",
    "initial": 0,
    "min": 0,
    "max": 1
  },
  {
    "label": "Intercalação: 0 ambas leem, 1 serial",
    "initial": 0,
    "min": 0,
    "max": 1
  }
];
export function evaluate(values: readonly number[]): Metric[] {
 const [a,b,c] = values as unknown as [number,number,number];
 const final=a+(b===1||c===1?2:1);return [["Resultado esperado de dois incrementos",a+2],["Resultado do modelo",final],["Atualizações perdidas",a+2-final],["Sequência",b===1?"RMW A · RMW B":c===1?"ler A · gravar A · ler B · gravar B":"ler A · ler B · gravar A · gravar B"]];
}
