import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-const-correctness-trace",
  "title": "Bancada de rastreamento — Const correctness",
  "lessonId": "cpp-const-correctness",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a Const correctness.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Consulta const. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '100\\n'. O qualificador depois de () permite consulta em objeto const."
    },
    {
      "do": "Selecione Alias const. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '80\\n'. Const no alias não congela o original."
    },
    {
      "do": "Selecione Consulta por referência. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '100\\n'. A função comunica intenção de leitura."
    }
  ]
};
