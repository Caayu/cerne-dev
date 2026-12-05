import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cerne-intro-functions-trace",
  "title": "Bancada de rastreamento — Funções, parâmetros e resultados",
  "lessonId": "cerne-intro-functions",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a Funções, parâmetros e resultados.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Dano reutilizável. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '13\\n'. O chamador utiliza o resultado."
    },
    {
      "do": "Selecione Cópia do inteiro. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '37\\n45\\n'. O parâmetro não é um alias da variável."
    },
    {
      "do": "Selecione Capturando o retorno. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '37\\n'. A mudança do original é explícita."
    }
  ]
};
