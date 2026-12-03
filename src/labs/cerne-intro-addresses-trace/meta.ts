import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cerne-intro-addresses-trace",
  "title": "Bancada de rastreamento — Endereços, ponteiros e referências: leitura inicial",
  "lessonId": "cerne-intro-addresses",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a Endereços, ponteiros e referências: leitura inicial.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Ponteiro e alvo. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '60\\n'. p não é a cópia do valor 100."
    },
    {
      "do": "Selecione Referência. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '90\\n'. ref não contém uma cópia independente."
    },
    {
      "do": "Selecione Ausência segura. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: 'None\\n'. A verificação precede qualquer uso do alvo."
    }
  ]
};
