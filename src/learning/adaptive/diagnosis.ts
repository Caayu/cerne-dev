import { COMPETENCES, competenceLabel, type Competence, type CompetenceState, type CompetenceStatus, type ConceptCompetences } from './competence';
import { ancestors, type KnowledgeGraph } from './graph';
import type { Retention } from './retention';

/**
 * Estado de cada conceito e diagnóstico de lacunas.
 *
 * Diferença que a interface sempre mostra:
 *   dificuldade demonstrada  há erros objetivos registrados no próprio conceito
 *   hipótese de lacuna       um pré-requisito sem evidência suficiente pode explicar a dificuldade — não confirmado
 *   possível esquecimento    um pré-requisito já demonstrado, mas com a revisão vencida
 */

export type ConceptStatus = 'none' | 'self' | 'emerging' | 'demonstrated' | 'fragile' | 'struggling';

export interface ConceptSummary {
  conceptId: string;
  status: ConceptStatus;
  demonstrated: Competence[];
  fragile: Competence[];
  struggling: Competence[];
  retention: Retention;
}

/** Dificuldade e fragilidade prevalecem sobre demonstração: evidência contraditória não é escondida. */
const PRECEDENCE: CompetenceStatus[] = ['struggling', 'fragile', 'demonstrated', 'emerging', 'self'];

export function summarize(c: ConceptCompetences, retention: Retention): ConceptSummary {
  const states = COMPETENCES.map((k) => c.byCompetence[k]);
  const pick = (s: CompetenceStatus) => states.filter((x) => x.status === s).map((x) => x.competence);
  const status = PRECEDENCE.find((s) => states.some((x) => x.status === s)) ?? 'none';
  return { conceptId: c.conceptId, status, demonstrated: pick('demonstrated'), fragile: pick('fragile'), struggling: pick('struggling'), retention };
}

export type CandidateKind = 'difficulty' | 'forgotten' | 'hypothesis';

export interface GapCandidate {
  conceptId: string;
  kind: CandidateKind;
  /** 1 = pré-requisito direto. */
  depth: number;
  /** Conceito pelo qual se chega a este, subindo a partir da dificuldade. */
  via: string;
  why: string;
}

export interface Gap {
  /** Conceito em que a dificuldade foi demonstrada. */
  conceptId: string;
  evidence: string;
  candidates: GapCandidate[];
  /** Pré-requisitos diretos descartados: demonstrados e com a revisão em dia. */
  ruledOut: string[];
}

/** Até onde subir no grafo. Mais longe que isso, a ligação com a dificuldade fica especulativa demais. */
export const GAP_DEPTH = 3;

function describeDifficulty(states: CompetenceState[]): string {
  return states
    .map((s) => `${competenceLabel[s.competence]}: ${s.objectiveFailures} ${s.objectiveFailures === 1 ? 'erro' : 'erros'} e ${s.objectiveSuccesses} ${s.objectiveSuccesses === 1 ? 'acerto' : 'acertos'} objetivos (${s.status === 'fragile' ? 'o mais recente é erro' : 'nenhum acerto'})`)
    .join('; ');
}

export function diagnoseGaps(graph: KnowledgeGraph, competences: Map<string, ConceptCompetences>, summaries: Map<string, ConceptSummary>, name: (id: string) => string): Gap[] {
  const gaps: Gap[] = [];
  for (const id of graph.order) {
    const s = summaries.get(id);
    if (!s || (s.status !== 'struggling' && s.status !== 'fragile')) continue;
    const troubled = COMPETENCES.map((k) => competences.get(id)!.byCompetence[k]).filter((x) => x.status === 'struggling' || x.status === 'fragile');
    const solid = (a: string) => {
      const sum = summaries.get(a);
      return Boolean(sum && sum.status === 'demonstrated' && sum.retention.status === 'fresh');
    };
    const up = ancestors(graph, id, GAP_DEPTH, solid);
    const candidates: GapCandidate[] = [];
    const ruledOut: string[] = [];
    for (const a of up) {
      const sum = summaries.get(a.id);
      if (!sum) continue;
      if (solid(a.id)) {
        if (a.depth === 1) ruledOut.push(a.id);
        continue;
      }
      if (sum.status === 'struggling' || sum.status === 'fragile') {
        candidates.push({ conceptId: a.id, depth: a.depth, via: a.via, kind: 'difficulty', why: `Também há dificuldade demonstrada em ${name(a.id)}, que ${a.depth === 1 ? 'é pré-requisito direto' : `vem ${a.depth} níveis antes`}.` });
      } else if (sum.status === 'demonstrated') {
        candidates.push({ conceptId: a.id, depth: a.depth, via: a.via, kind: 'forgotten', why: `${name(a.id)} já foi demonstrado, mas a revisão estimada venceu: pode ter sido esquecido.` });
      } else {
        const lack = sum.status === 'none' ? 'não tem evidência registrada' : sum.status === 'self' ? 'só tem autoavaliação' : 'tem evidência objetiva insuficiente';
        candidates.push({ conceptId: a.id, depth: a.depth, via: a.via, kind: 'hypothesis', why: `${name(a.id)} ${lack}. Hipótese: pode explicar a dificuldade, mas isso não foi verificado.` });
      }
    }
    const order: Record<CandidateKind, number> = { difficulty: 0, forgotten: 1, hypothesis: 2 };
    candidates.sort((x, y) => x.depth - y.depth || order[x.kind] - order[y.kind] || graph.order.indexOf(x.conceptId) - graph.order.indexOf(y.conceptId));
    gaps.push({ conceptId: id, evidence: describeDifficulty(troubled), candidates, ruledOut });
  }
  return gaps;
}
