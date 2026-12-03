import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cerne-intro-scope-trace",
  "title": "Bancada de rastreamento — Escopo, nomes e biblioteca padrão",
  "lessonId": "cerne-intro-scope",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a Escopo, nomes e biblioteca padrão.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Escopo interno. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '105\\n100\\n'. O escopo interno não altera hp."
    },
    {
      "do": "Selecione Dois sistemas. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '10\\n30\\n'. O namespace desambigua os nomes."
    },
    {
      "do": "Selecione Nome ocultado. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '20\\n100\\n'. São duas variáveis distintas."
    }
  ]
};
