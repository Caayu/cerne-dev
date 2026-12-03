import type { Control,Metric } from "../cerne-modern-kit/types";
export const controls: Control[] = [
  {
    "label": "Capacidade inicial",
    "initial": 2,
    "min": 0,
    "max": 16
  },
  {
    "label": "Inserções",
    "initial": 8,
    "min": 0,
    "max": 32
  },
  {
    "label": "Estratégia: 0 dobrar, 1 reservar N",
    "initial": 0,
    "min": 0,
    "max": 1
  }
];
export function evaluate(input:readonly number[]):Metric[]{const values=input as unknown as [number,number,number];const [initial,n,reserve]=values;let cap=reserve?Math.max(initial,n):initial;let reallocs=0,copies=0;for(let size=0;size<n;size++)if(size===cap){copies+=size;cap=Math.max(1,cap*2);reallocs++;}return [["Size final",n],["Capacity hipotética",cap],["Realocações durante push",reallocs],["Elementos movidos/copiados no modelo",copies]];}
