import { useMemo } from 'react';
import { activities } from '@/content/activities';
import { concepts } from '@/content/concepts';
import { recommendedPath } from '@/content/curriculum';
import { buildGraph, type KnowledgeGraph } from '@/learning/adaptive/graph';
import { buildModel, type AdaptiveModel } from '@/learning/adaptive/model';
import { useStore } from '@/storage/store';
import { availableLessons } from './progress';

let graph: KnowledgeGraph | null = null;

/** O grafo depende só do conteúdo: montado uma vez, na primeira leitura. */
export function knowledgeGraph(): KnowledgeGraph {
  graph ??= buildGraph({ concepts, lessons: availableLessons, activities, path: recommendedPath });
  return graph;
}

/** Modelo adaptativo do aluno, recalculado do registro persistido. `now` fixa o relógio da leitura. */
export function useAdaptiveModel(now: number): AdaptiveModel {
  const progress = useStore((s) => s.lessons);
  const attempts = useStore((s) => s.attempts);
  const cards = useStore((s) => s.cards);
  return useMemo(() => buildModel({ graph: knowledgeGraph(), lessons: availableLessons, path: recommendedPath, progress, attempts, cards, now }), [progress, attempts, cards, now]);
}
