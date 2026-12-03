import type { Control, Metric } from "../cerne-modern-kit/types";
export const controls: Control[] = [
  {
    "label": "Capacidade",
    "initial": 32,
    "min": 1,
    "max": 128
  },
  {
    "label": "Cursor",
    "initial": 5,
    "min": 0,
    "max": 128
  },
  {
    "label": "Tamanho pedido",
    "initial": 4,
    "min": 0,
    "max": 64
  },
  {
    "label": "Alinhamento (bytes)",
    "initial": 8,
    "min": 1,
    "max": 32
  }
];
export function evaluate(values: readonly number[]): Metric[] {
 const [a,b,c,d] = values as unknown as [number,number,number,number];
 if(b>a)return [["Estado","cursor inválido"],["Início","—"],["Cursor",b]];const start=Math.ceil(b/d)*d;const ok=start<=a&&c<=a-start;return [["Estado",ok?"OK":"FAIL"],["Início",ok?start:"—"],["Cursor",ok?start+c:b],["Padding",start-b]];
}
