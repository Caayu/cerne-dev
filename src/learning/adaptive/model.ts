import type { Lesson } from '@/content/schema';
import type { Attempt, LessonProgress } from '../mastery';
import type { CardState } from '../srs';
import { collectEvidence, conceptCompetences, type ConceptCompetences, type EvidenceEvent } from './competence';
import { diagnoseGaps, summarize, type ConceptSummary, type Gap } from './diagnosis';
import type { KnowledgeGraph } from './graph';
import { retentions, type Retention } from './retention';

/** Tudo o que o modelo adaptativo lê. Nada aqui é gravado: o modelo é recalculado do registro a cada leitura. */
export interface AdaptiveInput {
  graph: KnowledgeGraph;
  lessons: Lesson[];
  /** Ordem recomendada das aulas. */
  path: string[];
  progress: Record<string, LessonProgress>;
  attempts: Attempt[];
  cards: Record<string, CardState>;
  now: number;
}

export interface AdaptiveModel {
  input: AdaptiveInput;
  events: EvidenceEvent[];
  competences: Map<string, ConceptCompetences>;
  retention: Map<string, Retention>;
  summaries: Map<string, ConceptSummary>;
  gaps: Gap[];
}

export function buildModel(input: AdaptiveInput): AdaptiveModel {
  const events = collectEvidence({ graph: input.graph, attempts: input.attempts, progress: input.progress, cards: input.cards });
  const competences = conceptCompetences(input.graph, events);
  const retention = retentions(input.graph.order, events, input.now);
  const summaries = new Map(input.graph.order.map((id) => [id, summarize(competences.get(id)!, retention.get(id)!)]));
  const name = (id: string) => input.graph.nodes.get(id)?.name ?? id;
  const gaps = diagnoseGaps(input.graph, competences, summaries, name);
  return { input, events, competences, retention, summaries, gaps };
}
