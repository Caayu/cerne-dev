import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cerne-intro-loops-trace",
  "title": "Bancada de rastreamento — Laços, contadores e limites",
  "lessonId": "cerne-intro-loops",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a Laços, contadores e limites.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Cinco recompensas. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '50\\n'. += soma ao valor existente."
    },
    {
      "do": "Selecione Consumir poções. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '0\\n'. while testa antes de executar."
    },
    {
      "do": "Selecione Nenhum inimigo. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '0\\n'. Um for pode executar zero vezes."
    }
  ]
};
