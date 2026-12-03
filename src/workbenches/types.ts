import type { ComponentType } from 'react';
import type { Inline } from '@/content/schema';

/**
 * Contrato dos experimentos interativos (Fase 2).
 *
 * Camadas, de dentro para fora:
 *   model.ts        regras e matemática puras, sem React — testadas sozinhas;
 *   experiment.ts   este contrato: estado inicial, parâmetros, `observe` (estado → resultados)
 *                   e investigações, cujas respostas vêm do modelo;
 *   View.tsx        apresentação: lê o estado e pede outro. Não calcula comportamento técnico.
 *
 * O estado é um objeto simples e serializável, dono de tudo o que o experimento mostra (inclusive o
 * passo atual). Por isso reiniciar, carregar uma configuração e comparar A com B valem para todos.
 */

export type WorkbenchId = 'memoria' | 'cpu' | 'concorrencia' | 'rendering';

/** De onde vem o que está na tela. A interface sempre rotula com uma destas quatro. */
export type Provenance = 'simulation' | 'model' | 'observed' | 'hypothesis';

export type Value = number | string | boolean | null;
/** O que o experimento mede no estado atual, pelo modelo. */
export type Observation = Record<string, Value>;

export interface Observable {
  key: string;
  label: string;
  unit?: string;
  /** Como o valor é obtido, quando o nome não basta. */
  help?: string;
}

export type Question =
  | { kind: 'choice'; options: { id: string; label: Inline }[] }
  | { kind: 'number'; unit?: string; tolerance?: number };

export type Answer = string | number;

/** Prever → experimentar → observar → explicar → verificar. */
export interface Investigation<S = unknown> {
  id: string;
  title: string;
  /** O que o aluno prevê antes de mexer. */
  hypothesis: Inline;
  question: Question;
  /** O que fazer no experimento. */
  task: Inline;
  /** Configuração de partida (opcional: sem ela, o aluno monta a sua). */
  setup?: Partial<S>;
  /** O experimento pedido foi de fato realizado neste estado? */
  reached: (o: Observation, state: S) => boolean;
  /** O que o modelo responde à hipótese, lido da observação. */
  measure: (o: Observation, state: S) => Answer;
  /** O que a explicação escrita pelo aluno precisa cobrir. */
  explain: Inline;
  /** Explicação de referência, mostrada só depois que o aluno escreveu a sua. */
  reference: Inline;
  /** Situação nova: verifica se a explicação transfere. */
  verify: { ask: Inline; question: Question; answer: () => Answer; why: Inline };
}

/** Código C++ real equivalente: um programa do Workbench ou uma demonstração já existente do Debugger. */
export type RealLink<S = unknown> =
  | { kind: 'program'; program: string; param?: (state: S) => string; why: Inline }
  | { kind: 'demo'; demo: string; why: Inline };

export interface Experiment<S extends object = Record<string, unknown>> {
  id: string;
  workbench: WorkbenchId;
  title: string;
  objective: string;
  /** `model`: números calculados por regras declaradas. `simulation`: execução didática passo a passo. */
  kind: 'model' | 'simulation';
  /** Aulas produzidas que ensinam o que o experimento usa. */
  prerequisites: { lessonId: string; why: string }[];
  /** Termos usados aqui que podem ainda não ter sido ensinados. */
  terms: { term: string; meaning: Inline }[];
  /** O modelo, nomeado e delimitado. */
  model: Inline;
  parameters: { name: string; effect: Inline }[];
  actions: Inline[];
  initial: S;
  observe: (state: S) => Observation;
  observables: Observable[];
  limitations: Inline[];
  investigations: Investigation<S>[];
  /** Critérios de compreensão: o que o aluno deve conseguir fazer sem o laboratório. */
  criteria: Inline[];
  real: RealLink<S>[];
  /** Por que não há (ou até onde vai) o equivalente em execução real. */
  realNote?: Inline;
  relatedLabs: string[];
}

export interface ViewProps<S> {
  state: S;
  /** Substitui parte do estado. */
  set: (patch: Partial<S>) => void;
}

export interface LoadedExperiment {
  // O estado é privado de cada experimento; a moldura só o transporta.
  experiment: Experiment<any>;
  View: ComponentType<ViewProps<any>>;
}

/** Amarra definição e apresentação do mesmo tipo de estado. */
export function bind<S extends object>(experiment: Experiment<S>, View: ComponentType<ViewProps<S>>): LoadedExperiment {
  return { experiment, View };
}
