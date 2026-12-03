import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-generic-design-lab",
  "title": "Selecionador de contratos",
  "lessonId": "cpp-generic-design",
  "objective": "Visualizar satisfação de requisito simples versus composto e seleção de fallback.",
  "simplification": "Modelo de três propriedades declaradas; não é parser de C++ nem implementa subsumption completa.",
  "experiments": [
    {
      "do": "Marque método const sem retorno int.",
      "observe": "Simples aceita e composto rejeita."
    },
    {
      "do": "Ative retorno int.",
      "observe": "Ambas as restrições aceitam."
    },
    {
      "do": "Remova const.",
      "observe": "A chamada em const T& deixa de ser válida."
    }
  ]
};
