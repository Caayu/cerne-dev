import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "cpp-data-oriented-lab",
  "title": "AoS × SoA: cobertura de bytes",
  "lessonId": "cpp-data-oriented",
  "objective": "Comparar cobertura de linhas ao variar quantidade, stride e bytes quentes por entidade.",
  "simplification": "Modelo de linhas 64 B, base alinhada, campos quentes contíguos e no início de cada registro; SoA é um único array quente agregado, não mede tempo.",
  "experiments": [
    {
      "do": "Aumente stride, mantenha hot=8.",
      "observe": "AoS tende a cobrir mais bytes."
    },
    {
      "do": "Faça stride igual aos bytes quentes.",
      "observe": "Cobertura torna-se igual."
    },
    {
      "do": "Mude quantidade para zero.",
      "observe": "Nenhum byte é usado."
    }
  ]
};
