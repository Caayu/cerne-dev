import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-undefined-behavior-trace",
  "title": "Bancada de rastreamento — Undefined behavior",
  "lessonId": "cpp-undefined-behavior",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a Undefined behavior.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Índice validado. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: 'No waypoint\\n'. A checagem precisa preceder o acesso."
    },
    {
      "do": "Selecione Ponteiro nulo. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: 'None\\n'. Não tente observar o resultado de dereference inválido."
    },
    {
      "do": "Selecione Limite de soma. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '100\\n'. O domínio pequeno garante que o cálculo mostrado é representável."
    }
  ]
};
