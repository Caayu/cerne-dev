import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-stl-containers-trace",
  "title": "Bancada de rastreamento — STL: containers, iteradores e algoritmos",
  "lessonId": "cpp-stl-containers",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a STL: containers, iteradores e algoritmos.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina.",
  "experiments": [
    {
      "do": "Selecione Vector e capacidade. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '1 1.5\\n'. Não acesse índices reservados mas não existentes."
    },
    {
      "do": "Selecione Ordenar intervalo. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '2 9\\n'. end não é elemento válido."
    },
    {
      "do": "Selecione Consulta sem inserção. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: 'Missing\\n1\\n'. find evita criar chave ausente."
    }
  ]
};
