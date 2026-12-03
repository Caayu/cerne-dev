import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cerne-intro-types-trace",
  "title": "Bancada de rastreamento — Tipos, valores e operações: o que cada símbolo quer dizer",
  "lessonId": "cerne-intro-types",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a Tipos, valores e operações: o que cada símbolo quer dizer.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Divisão inteira. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '0\\n'. 75/100 não chega a 1 como inteiro."
    },
    {
      "do": "Selecione Divisão fracionária. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '0.75\\n'. A conversão ocorre antes de dividir."
    },
    {
      "do": "Selecione Resto de munição. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '2\\n'. O operador % não calcula percentual."
    }
  ]
};
