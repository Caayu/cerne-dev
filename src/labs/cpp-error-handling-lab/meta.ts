import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-error-handling-lab",
  "title": "Validação e confirmação de ação",
  "lessonId": "cpp-error-handling",
  "objective": "Comparar mutação antecipada e validação antes de confirmar uma conjuração.",
  "simplification": "Modelo de inteiros e alvo booleano; não executa exceções reais nem simula a Unreal.",
  "experiments": [
    {
      "do": "Custo maior que mana, estratégia validar.",
      "observe": "Mana preservada."
    },
    {
      "do": "Alvo inválido e mutação antecipada.",
      "observe": "Falha cobra mana indevidamente."
    },
    {
      "do": "Custo igual ao saldo.",
      "observe": "Sucesso deixa zero."
    }
  ]
};
