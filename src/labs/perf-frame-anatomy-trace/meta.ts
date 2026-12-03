import type { LabMeta } from "../types";
export const meta: LabMeta = {
  "id": "perf-frame-anatomy-trace",
  "title": "Bancada de rastreamento — Anatomia de um frame",
  "lessonId": "perf-frame-anatomy",
  "objective": "Prever resultados e reconhecer os estados relevantes de três casos relacionados a Anatomia de um frame.",
  "simplification": "Rastreamento guiado de casos finitos, com estados e saídas esperados escritos e verificados no toolchain. Não interpreta C++, não executa o compilador, não mede performance e não simula a Unreal. Os passos são estados selecionados, não instruções de máquina. O orçamento interativo usa valores hipotéticos, soma passes gráficos e assume pipeline ideal sobreposto; não modela dependências, filas, Async Compute, VSync nem gargalos de largura de banda.",
  "experiments": [
    {
      "do": "Selecione Orçamento inteiro em microssegundos. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '16666\\n'. Usamos microssegundos inteiros para saída determinística."
    },
    {
      "do": "Selecione Gargalo ideal. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '14\\n'. O máximo é apenas aproximação do limite de throughput."
    },
    {
      "do": "Selecione Economia de pixels. Leia o código, preveja a saída e avance até o fim.",
      "observe": "Saída esperada: '4\\n'. O custo dos efeitos não escala universalmente com pixels."
    },
    {
      "do": "No orçamento interativo, eleve Game Thread a 24 ms e reduza o custo de sombras. Preveja se o FPS ideal aumentará.",
      "observe": "O estágio de CPU continua limitando enquanto os demais forem mais rápidos; a redução do custo de GPU aumenta margem da GPU, mas não muda o intervalo ideal."
    },
    {
      "do": "Restaure o padrão e selecione 120 FPS. Preveja a margem antes de modificar custos.",
      "observe": "O orçamento cai para aproximadamente 8,33 ms, menor que os 14 ms de GPU do cenário inicial. É necessário reduzir o caminho limitante."
    }
  ]
};
