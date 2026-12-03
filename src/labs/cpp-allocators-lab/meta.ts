import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-allocators-lab",
  "title": "Arena de offsets",
  "lessonId": "cpp-allocators",
  "objective": "Manipular capacidade, cursor e alinhamento e observar padding, sucesso e falha sem mudar estado.",
  "simplification": "Base alinhada, bytes abstratos e um pedido; não constrói objetos, não implementa concorrência nem allocator real.",
  "experiments": [
    {
      "do": "Mude alinhamento mantendo cursor 5.",
      "observe": "O início precisa avançar até múltiplo."
    },
    {
      "do": "Reduza capacidade abaixo do fim.",
      "observe": "Falha conserva cursor."
    },
    {
      "do": "Use pedido que cabe exatamente.",
      "observe": "Cursor pode terminar na capacidade."
    }
  ]
};
