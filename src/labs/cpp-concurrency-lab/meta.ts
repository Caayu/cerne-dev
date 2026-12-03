import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-concurrency-lab",
  "title": "Intercalação de duas operações",
  "lessonId": "cpp-concurrency",
  "objective": "Mostrar diferença entre load/store separados e RMW atômico em contador idealizado.",
  "simplification": "Simula operações atômicas separadas ou RMW, não executa threads reais nem simula UB; não representa toda ordenação de memória.",
  "experiments": [
    {
      "do": "Escolha load/store e ambas leem antes de escrever.",
      "observe": "Perde uma atualização mesmo com operações individuais atômicas."
    },
    {
      "do": "Escolha RMW.",
      "observe": "O resultado contém dois incrementos."
    },
    {
      "do": "Escolha load/store serial.",
      "observe": "Uma execução correta não prova segurança sob todas as intercalações."
    }
  ]
};
