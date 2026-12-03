import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cerne-intro-objects-trace",
  "title": "Bancada de rastreamento — Structs, classes e objetos: leitura inicial",
  "lessonId": "cerne-intro-objects",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a Structs, classes e objetos: leitura inicial.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Dois objetos. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '80 100\\n'. Membros não estáticos pertencem a cada objeto."
    },
    {
      "do": "Selecione Acesso público. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '9\\n'. struct tem acesso público por padrão."
    },
    {
      "do": "Selecione Método protege estado. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '0\\n'. O chamador não escreve diretamente no estado privado."
    }
  ]
};
