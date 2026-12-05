import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-raii-ownership-trace",
  "title": "Bancada de rastreamento — RAII e ownership",
  "lessonId": "cpp-raii-ownership",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a RAII e ownership.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Vida de um guard. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: 'Acquire\\nWork\\nRelease\\nAfter\\n'. A saída do escopo aciona o destrutor."
    },
    {
      "do": "Selecione Ordem de liberação. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '7\\n4\\n-4\\n-7\\n'. A ordem inversa permite dependências de escopo."
    },
    {
      "do": "Selecione Retorno antecipado. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: 'Acquire\\nRelease\\nAfter\\n'. return normal não pula destruição de objetos automáticos."
    }
  ]
};
