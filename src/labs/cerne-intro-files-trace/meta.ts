import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cerne-intro-files-trace",
  "title": "Bancada de rastreamento — Arquivos .cpp e .h: prepare-se para o build",
  "lessonId": "cerne-intro-files",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a Arquivos .cpp e .h: prepare-se para o build.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Declaração antes do uso. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '15\\n'. Este exemplo usa arquivo único para praticar declaração antes do corpo."
    },
    {
      "do": "Selecione Parâmetro e definição. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '9\\n'. O tipo do parâmetro precisa corresponder."
    },
    {
      "do": "Selecione Duas regras. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '35 25\\n'. Interfaces pequenas deixam as responsabilidades explícitas."
    }
  ]
};
