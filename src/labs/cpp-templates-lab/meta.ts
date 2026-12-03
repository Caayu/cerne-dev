import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-templates-lab",
  "title": "Bancada de instanciação",
  "lessonId": "cpp-templates",
  "objective": "Diferenciar número de chamadas e especializações por tipo e capacidade.",
  "simplification": "Modelo de chaves de especialização de Bag<T,N>; não executa compilador nem estima código de máquina.",
  "experiments": [
    {
      "do": "Aumente chamadas de int,4 sem ativar outros tipos.",
      "observe": "Chamadas aumentam, chaves distintas permanecem uma."
    },
    {
      "do": "Ative double,4.",
      "observe": "Surge uma segunda especialização."
    },
    {
      "do": "Troque chamadas para int,8.",
      "observe": "A capacidade também distingue o tipo."
    }
  ]
};
