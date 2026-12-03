import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-metaprogramming-lab",
  "title": "Seletor compile-time",
  "lessonId": "cpp-metaprogramming",
  "objective": "Comparar propriedade do tipo e seleção de ramo em um modelo de template.",
  "simplification": "Modelo de três tipos e tabela pequena, não executa compilador nem representa todas as categorias de tipos.",
  "experiments": [
    {
      "do": "Troque int por double.",
      "observe": "Trait e ramo mudam."
    },
    {
      "do": "Selecione bool.",
      "observe": "Trait integral é verdadeiro."
    },
    {
      "do": "Varie índice.",
      "observe": "Valor da tabela segue fórmula, sem representar custo real."
    }
  ]
};
