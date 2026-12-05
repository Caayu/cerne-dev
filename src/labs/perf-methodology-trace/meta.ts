import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "perf-methodology-trace",
  "title": "Bancada de rastreamento — Metodologia de benchmarking",
  "lessonId": "perf-methodology",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a Metodologia de benchmarking.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Mediana ímpar. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '13\\n'. A mediana não é o máximo."
    },
    {
      "do": "Selecione P95 nearest-rank. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '27\\n'. Para inteiros positivos, fórmula calcula ceil de percentual inteiro."
    },
    {
      "do": "Selecione Redução de tempo. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '25\\n'. FPS teórico passaria de 50 para cerca de 66,7 sob mesmas hipóteses."
    }
  ]
};
