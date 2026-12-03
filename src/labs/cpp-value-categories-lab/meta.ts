import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-value-categories-lab",
  "title": "Bancada de categorias",
  "lessonId": "cpp-value-categories",
  "objective": "Rastrear categoria do chamador, tipo deduzido e categoria no destino.",
  "simplification": "Modelo didático de int sem const e sem arrays; não implementa todas as regras de dedução de C++.",
  "experiments": [
    {
      "do": "Escolha literal e encaminhamento x.",
      "observe": "O nome x seleciona L."
    },
    {
      "do": "Troque para forward.",
      "observe": "O destino recebe R."
    },
    {
      "do": "Use nome e move.",
      "observe": "A intenção original lvalue não é preservada."
    }
  ]
};
