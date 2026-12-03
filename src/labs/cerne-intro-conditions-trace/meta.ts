import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cerne-intro-conditions-trace",
  "title": "Bancada de rastreamento — Condições e comparações: decidir sem ambiguidades",
  "lessonId": "cerne-intro-conditions",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a Condições e comparações: decidir sem ambiguidades.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Vida positiva. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: 'Alive\\n'. O else não executa neste caso."
    },
    {
      "do": "Selecione Porta com chave. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: 'Closed\\n'. A chave sozinha não basta."
    },
    {
      "do": "Selecione Escolha alternativa. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: 'Enter\\n'. OR não exige as duas condições verdadeiras."
    }
  ]
};
