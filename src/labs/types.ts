import type { Inline } from '@/content/schema';

export interface LabExperiment {
  /** O que fazer no laboratório. */
  do: Inline;
  /** O que deve ser observado — revelado sob demanda, para o aluno prever antes. */
  observe: Inline;
}

/**
 * Metadados de um laboratório. Ficam em src/labs/<id>/meta.ts, separados do
 * componente (src/labs/<id>/index.tsx), que é carregado sob demanda.
 */
export interface LabMeta {
  id: string;
  title: string;
  lessonId: string;
  /** Objetivo pedagógico específico: o que o aluno deve passar a entender. */
  objective: string;
  /**
   * Obrigatório: o que esta visualização simplifica ou omite em relação ao
   * funcionamento real. Um laboratório nunca se apresenta como a coisa real.
   */
  simplification: Inline;
  /** Experimentos guiados: prever, executar, conferir. */
  experiments: LabExperiment[];
}
