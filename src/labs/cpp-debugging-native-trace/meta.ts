import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-debugging-native-trace",
  "title": "Bancada de rastreamento — Debugging nativo",
  "lessonId": "cpp-debugging-native",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a Debugging nativo.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Regra correta. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '70\\n'. Compare entrada, corpo e retorno."
    },
    {
      "do": "Selecione Chamada duplicada. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '40\\n'. O defeito está no chamador, não na fórmula."
    },
    {
      "do": "Selecione Correção com evidência. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: 'PASS\\n'. Um teste de regressão observa o comportamento corrigido."
    }
  ]
};
