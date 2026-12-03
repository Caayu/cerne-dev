import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-copy-move-trace",
  "title": "Bancada de rastreamento — Copy e move semantics",
  "lessonId": "cpp-copy-move",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a Copy e move semantics.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Cópia de vector. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '10 99\\n'. A independência é garantida pelo tipo vector de inteiros."
    },
    {
      "do": "Selecione Transferir conteúdo. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '7 8\\n'. Observe destino; não dependa do estado não especificado da origem."
    },
    {
      "do": "Selecione Reutilizar origem. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '9 7\\n'. A origem válida pode receber novo valor."
    }
  ]
};
