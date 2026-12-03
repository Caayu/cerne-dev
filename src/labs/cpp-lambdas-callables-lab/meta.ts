import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-lambdas-callables-lab",
  "title": "Laboratório de capturas",
  "lessonId": "cpp-lambdas-callables",
  "objective": "Comparar o resultado de três estratégias de captura quando o valor externo muda.",
  "simplification": "Valores inteiros e closures hipotéticos; não mede tamanho real, alocação ou lifetime de objetos arbitrários.",
  "experiments": [
    {
      "do": "Mude apenas valor externo.",
      "observe": "Snapshot não muda."
    },
    {
      "do": "Iguale ambos.",
      "observe": "Resultados coincidem, sem provar que capturas são iguais."
    },
    {
      "do": "Inverta valores.",
      "observe": "A diferença pode ser negativa."
    }
  ]
};
