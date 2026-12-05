import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-functions-overloading-trace",
  "title": "Bancada de rastreamento — Funções: overloads, inline e constexpr",
  "lessonId": "cpp-functions-overloading",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a Funções: overloads, inline e constexpr.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Correspondência exata. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '12\\n'. O compilador seleciona pela chamada."
    },
    {
      "do": "Selecione Argumento double. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '1.5\\n'. Mudar o tipo altera a seleção."
    },
    {
      "do": "Selecione Constante verificada. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '100\\n'. A função é usada em expressão constante."
    }
  ]
};
