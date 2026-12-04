import type { Axis, Plan, SimdFeature, VariantBuild } from '../contract.ts';

/**
 * Experimentos do Performance Lab: DADOS. Cada um é um programa C++ real (mundo, referência e variantes), o que pode ser
 * variado e o roteiro pedagógico. Nenhum traz o resultado esperado: quem diz é a medição, nesta máquina.
 */
export const LABS = ['benchmark', 'memoria', 'paralelo', 'compilador'] as const;
export type LabId = (typeof LABS)[number];

export interface ExperimentVariant {
  id: string;
  label: string;
  /** O que muda em relação às outras, em uma frase. */
  summary: string;
  /** `variant.cpp`: define `void kernel(World&)`. */
  code: string;
  /** Outros arquivos próprios da variante (organização dos dados, função em outra unidade). */
  files?: { path: string; content: string }[];
  build?: Partial<VariantBuild>;
  requires?: SimdFeature[];
  /** Cópia da linha de base, para medir o que "nenhuma mudança" parece. */
  control?: boolean;
}

export interface Option {
  value: number;
  label: string;
}
export interface Parameter {
  label: string;
  /** Para que serve, em uma frase. */
  help: string;
  options: Option[];
}

export interface PerformanceExperiment {
  /** `performance/<id>` identifica o experimento em resultados e pedidos. */
  id: string;
  lab: LabId;
  title: string;
  summary: string;
  /** O problema de engenharia, antes de qualquer código. */
  problem: string[];
  /** Arquivos iguais para todas as variantes; `world.hpp` define World. */
  shared: { path: string; content: string }[];
  variants: ExperimentVariant[];
  baseline: string;
  /** Variantes ligadas ao abrir; as demais ficam à escolha. */
  initial?: string[];
  /** Diferença relativa aceita na conferência. 0: valores iguais. */
  tolerance: number;
  n: Parameter;
  arg?: Parameter;
  /** Presente quando o experimento usa threads. */
  threads?: { help: string };
  defaults: { n: number; arg?: number; threads?: number; seed?: number };
  /** Varreduras oferecidas. Threads são geradas pela máquina. */
  sweeps: Axis[];
  plan?: Partial<Plan>;
  memoryMiB?: number;
  /** O que está dentro da região medida; o resto está fora. */
  region: string;
  /** O que este experimento não permite concluir. */
  limits: string[];
  /** Antes de medir: a pergunta e as alternativas. Nenhuma é marcada como certa. */
  predict: { ask: string; options: string[] };
  /** O que implementar na própria variante. */
  task: string;
  /** Código inicial da variante do aluno, quando não é o da linha de base. Compila e está correto, mas não resolve a tarefa. */
  starter?: { code: string; files?: { path: string; content: string }[] };
  /** Perguntas sobre os dados medidos. */
  analyze: string[];
  explain: string;
  /** Mostrado só depois de medir e escrever a própria explicação. */
  discussion: string[];
  /** Experimentos da Fase 2 que modelam o mesmo assunto. */
  models?: { id: string; why: string }[];
  /** Termos usados aqui que podem ainda não ter sido ensinados. */
  terms?: { term: string; meaning: string }[];
}

export const options = (values: readonly number[], label: (v: number) => string = (v) => v.toLocaleString('pt-BR')): Option[] => values.map((value) => ({ value, label: label(value) }));
export const bytes = (b: number): string => (b >= 1 << 20 ? `${b / (1 << 20)} MiB` : b >= 1024 ? `${b / 1024} KiB` : `${b} B`);
