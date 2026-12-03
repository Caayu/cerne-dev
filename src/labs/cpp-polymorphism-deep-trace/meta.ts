import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-polymorphism-deep-trace",
  "title": "Bancada de rastreamento — Polimorfismo a fundo",
  "lessonId": "cpp-polymorphism-deep",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a Polimorfismo a fundo.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Despacho por referência. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '30\\n'. O tipo estático da referência não elimina despacho virtual."
    },
    {
      "do": "Selecione Cópia por valor. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '10\\n'. O slicing muda o tipo do novo objeto."
    },
    {
      "do": "Selecione Interface reutilizável. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '30\\n'. A função não precisa conhecer o tipo concreto."
    }
  ]
};
