import type { Control,Metric } from "../cerne-modern-kit/types";
export const controls: Control[] = [
  {
    "label": "Recurso já ocupado (0/1)",
    "initial": 0,
    "min": 0,
    "max": 1
  },
  {
    "label": "Retornar cedo (0/1)",
    "initial": 1,
    "min": 0,
    "max": 1
  },
  {
    "label": "Estratégia: 0 manual, 1 guard",
    "initial": 1,
    "min": 0,
    "max": 1
  }
];
export function evaluate(input:readonly number[]):Metric[]{const values=input as unknown as [number,number,number];const [used,cancel,guard]=values; if(used)return [["Aquisição","recusada"],["Estado final","ocupado por outro"]];return [["Aquisição","sucesso"],["Trabalho",cancel?"cancelado":"concluído"],["Estado final",cancel&&!guard?"vazamento no modelo":"livre"]];}
