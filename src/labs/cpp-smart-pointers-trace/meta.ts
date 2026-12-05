import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-smart-pointers-trace",
  "title": "Bancada de rastreamento — Smart pointers",
  "lessonId": "cpp-smart-pointers",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a Smart pointers.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Owner exclusivo. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '7 1\\n'. unique_ptr moved-from tem garantia de vazio para esse movimento."
    },
    {
      "do": "Selecione Dois owners fortes. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '9\\n'. A última posse forte controla destruição."
    },
    {
      "do": "Selecione Observador expira. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: 'No shield\\n'. weak_ptr não impede destruição."
    }
  ]
};
