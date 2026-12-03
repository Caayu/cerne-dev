import type { Control,Metric } from "../cerne-modern-kit/types";
export const controls: Control[] = [
  {
    "label": "Owners fortes antes",
    "initial": 3,
    "min": 1,
    "max": 6
  },
  {
    "label": "Owners liberados",
    "initial": 2,
    "min": 0,
    "max": 6
  },
  {
    "label": "Tentar lock weak (0/1)",
    "initial": 1,
    "min": 0,
    "max": 1
  }
];
export function evaluate(input:readonly number[]):Metric[]{const values=input as unknown as [number,number,number];const [owners,released,lock]=values;const alive=Math.max(0,owners-released);return [["Owners após release",alive],["Objeto gerenciado",alive?"vivo":"destruído"],["weak.lock()",!lock?"não chamado":alive?"shared_ptr válido":"shared_ptr vazio"],["Owners após lock (se mantido)",alive+(lock&&alive?1:0)]];}
