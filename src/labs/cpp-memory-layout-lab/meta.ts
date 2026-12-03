import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-memory-layout-lab",
  "title": "Inspetor de cobertura de cache",
  "lessonId": "cpp-memory-layout",
  "objective": "Observar linhas e bytes cobertos quando stride e quantidade mudam.",
  "simplification": "Base alinhada, leitura de um byte por elemento em percurso crescente; não representa caches reais, misses, prefetch ou tempo.",
  "experiments": [
    {
      "do": "Reduza stride 32 para 4.",
      "observe": "Menos linhas podem ser tocadas."
    },
    {
      "do": "Aumente stride para 128.",
      "observe": "Cada leitura pode tocar outra linha."
    },
    {
      "do": "Use zero entidades.",
      "observe": "Nenhuma linha coberta."
    }
  ]
};
