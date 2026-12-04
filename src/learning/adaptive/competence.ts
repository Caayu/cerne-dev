import type { ExerciseKind, Skill } from '@/content/schema';
import type { Attempt, LessonProgress } from '../mastery';
import type { CardState } from '../srs';
import type { KnowledgeGraph } from './graph';

/**
 * Modelo de domínio por competência.
 *
 * Saber reconhecer a resposta certa não é saber implementar. Cada evidência registrada é atribuída a um par
 * (conceito, competência), com a origem, a independência e se foi um problema novo para o aluno. O estado de cada
 * par sai de regras declaradas abaixo — sem estatística, sem probabilidade e sem tempo de leitura.
 */

export type Competence = 'recall' | 'explain' | 'interpret' | 'predict' | 'implement' | 'debug' | 'investigate' | 'optimize' | 'transfer';

export const COMPETENCES: Competence[] = ['recall', 'explain', 'interpret', 'predict', 'implement', 'debug', 'investigate', 'optimize', 'transfer'];

export const competenceLabel: Record<Competence, string> = {
  recall: 'Recordar',
  explain: 'Explicar',
  interpret: 'Interpretar',
  predict: 'Prever',
  implement: 'Implementar',
  debug: 'Depurar',
  investigate: 'Investigar',
  optimize: 'Otimizar',
  transfer: 'Transferir',
};

/** Qual instrumento produz cada competência — mostrado na interface, para o aluno saber o que conta. */
export const competenceSource: Record<Competence, string> = {
  recall: 'Cartões de revisão (autoavaliados).',
  explain: 'Questões de explicação.',
  interpret: 'Questões e exercícios de leitura de código.',
  predict: 'Questões de rastreamento e previsões conferidas nos Workbenches.',
  implement: 'Exercícios de implementação compilados e conferidos.',
  debug: 'Questões e exercícios de debugging e de code review.',
  investigate: 'Questões de investigação e verificações dos Workbenches.',
  optimize: 'Ainda sem instrumento verificável: medir no Performance Lab não é avaliado automaticamente.',
  transfer: 'Problemas novos: questões de projeto e a verificação em situação nova dos Workbenches.',
};

/** Habilidade declarada na questão → competência. */
export const SKILL_COMPETENCE: Record<Skill, Competence> = {
  explain: 'explain',
  trace: 'predict',
  read: 'interpret',
  debug: 'debug',
  review: 'debug',
  design: 'transfer',
  investigate: 'investigate',
};

/** Tipo de exercício → competência. */
export const EXERCISE_COMPETENCE: Record<ExerciseKind, Competence> = {
  implement: 'implement',
  refactor: 'implement',
  debug: 'debug',
  review: 'debug',
  read: 'interpret',
  design: 'transfer',
};

export type EvidenceSource = 'question' | 'exercise' | 'investigation' | 'flashcard';

export interface EvidenceEvent {
  conceptId: string;
  competence: Competence;
  at: number;
  /** 0–1. */
  score: number;
  success: boolean;
  source: EvidenceSource;
  /** De onde veio, para a interface: id global da questão, do exercício ou da investigação. */
  ref: string;
  /**
   * Objetiva: conferida pela plataforma (alternativa, saída de programa, número). Autoavaliada: o aluno comparou
   * com uma rubrica ou resposta de referência. Autoavaliação nunca basta para "demonstrada".
   */
  objective: boolean;
  /**
   * Sem ajuda conhecida: primeira resposta àquela questão, ou exercício verificado sem dica e sem ver a solução.
   * `null` quando o registro é anterior à Fase 4 e não guardou isso.
   */
  independent: boolean | null;
  /** O aluno nunca tinha visto este item antes (questão de domínio ou de verificação em situação nova). */
  novel: boolean;
}

/** Investigações dos Workbenches gravam tentativas com este prefixo de id. */
export const INVESTIGATION_PREFIX = 'workbench:';

export interface EvidenceInput {
  graph: KnowledgeGraph;
  attempts: Attempt[];
  progress: Record<string, LessonProgress>;
  cards: Record<string, CardState>;
}

/** Transforma o registro bruto em eventos de evidência, em ordem cronológica. Determinístico. */
export function collectEvidence({ graph, attempts, progress, cards }: EvidenceInput): EvidenceEvent[] {
  const out: EvidenceEvent[] = [];
  const seenQuestion = new Set<string>();
  const sorted = attempts.map((a, i) => ({ a, i })).sort((x, y) => x.a.at - y.a.at || x.i - y.i);

  for (const { a } of sorted) {
    const firstTime = !seenQuestion.has(a.questionId);
    seenQuestion.add(a.questionId);
    if (a.questionId.startsWith(INVESTIGATION_PREFIX)) {
      // `workbench:<bancada>/<experimento>/<investigação>#predict|#verify`
      const stage = a.questionId.endsWith('#verify') ? 'verify' : a.questionId.endsWith('#predict') ? 'predict' : null;
      if (!stage) continue;
      const competences: Competence[] = stage === 'predict' ? ['predict'] : ['investigate', 'transfer'];
      for (const conceptId of a.concepts) {
        if (!graph.nodes.has(conceptId)) continue;
        for (const competence of competences) {
          out.push({ conceptId, competence, at: a.at, score: a.score, success: a.correct, source: 'investigation', ref: a.questionId, objective: true, independent: firstTime, novel: stage === 'verify' && firstTime });
        }
      }
      continue;
    }
    const ref = graph.questionIndex.get(a.questionId);
    if (!ref) continue; // questão removida do conteúdo: o registro fica, mas não vira evidência
    const competence = SKILL_COMPETENCE[ref.skill];
    const objective = ref.kind !== 'open';
    const novel = firstTime && (a.context === 'mastery' || a.context === 'diagnostic');
    for (const conceptId of a.concepts) {
      if (!graph.nodes.has(conceptId)) continue;
      out.push({ conceptId, competence, at: a.at, score: a.score, success: a.correct, source: 'question', ref: a.questionId, objective, independent: firstTime, novel });
    }
  }

  for (const [lessonId, p] of Object.entries(progress)) {
    for (const [exerciseId, record] of Object.entries(p.exercises)) {
      const ref = graph.exerciseIndex.get(`${lessonId}/${exerciseId}`);
      if (!ref || record.status === 'attempted') continue;
      const competence = EXERCISE_COMPETENCE[ref.kind];
      const objective = record.status === 'verified';
      // Registros anteriores à Fase 4 não guardaram dicas nem solução vista: independência desconhecida (null).
      const independent = objective ? (record.independent ?? (record.assist ? record.assist.hints === 0 && !record.assist.solution : null)) : false;
      const success = objective || (record.criteria?.filter(Boolean).length ?? 0) >= ref.requirements;
      for (const conceptId of ref.concepts) {
        if (!graph.nodes.has(conceptId)) continue;
        out.push({ conceptId, competence, at: record.at, score: success ? 1 : 0, success, source: 'exercise', ref: ref.globalId, objective, independent, novel: false });
      }
    }
  }

  // Cartões: o aluno diz se lembrou. É recuperação ativa, mas autoavaliada.
  for (const card of Object.values(cards)) {
    if (card.lastReviewed === undefined) continue;
    const success = card.reps > 0;
    for (const conceptId of graph.cardIndex.get(card.id) ?? []) {
      out.push({ conceptId, competence: 'recall', at: card.lastReviewed, score: success ? 1 : 0, success, source: 'flashcard', ref: card.id, objective: false, independent: null, novel: false });
    }
  }
  return out.sort((x, y) => x.at - y.at);
}

/* ------------------------------------------------------------------ */
/* Estado de cada par (conceito, competência)                          */
/* ------------------------------------------------------------------ */

/**
 *   none          nenhuma evidência
 *   self          só autoavaliação
 *   emerging      evidência objetiva, mas ainda não suficiente (um acerto, ou acertos com ajuda ou repetidos)
 *   demonstrated  regra de demonstração atendida (abaixo) e a evidência objetiva mais recente é acerto
 *   fragile       já houve acerto, mas a evidência objetiva mais recente é erro: evidências contraditórias
 *   struggling    dois ou mais erros objetivos e nenhum acerto: dificuldade demonstrada
 */
export type CompetenceStatus = 'none' | 'self' | 'emerging' | 'demonstrated' | 'fragile' | 'struggling';

export const statusLabel: Record<CompetenceStatus, string> = {
  none: 'Sem evidência',
  self: 'Só autoavaliação',
  emerging: 'Em formação',
  demonstrated: 'Demonstrada',
  fragile: 'Frágil',
  struggling: 'Dificuldade demonstrada',
};

/** Acertos objetivos e independentes, em itens distintos, para demonstrar. Exercício verificado e independente vale por dois. */
export const DEMONSTRATION_POINTS = 2;

export interface CompetenceState {
  conceptId: string;
  competence: Competence;
  status: CompetenceStatus;
  /** Contagens que justificam o estado — mostradas em vez de porcentagens. */
  objectiveSuccesses: number;
  objectiveFailures: number;
  independentSuccesses: number;
  assistedSuccesses: number;
  selfReports: number;
  novelSuccesses: number;
  lastAt?: number;
  lastObjectiveSuccess?: number;
  /** Uma frase com a regra que levou ao estado. */
  why: string;
}

export function competenceState(conceptId: string, competence: Competence, events: EvidenceEvent[]): CompetenceState {
  const mine = events.filter((e) => e.conceptId === conceptId && e.competence === competence);
  const objective = mine.filter((e) => e.objective);
  const successes = objective.filter((e) => e.success);
  const failures = objective.filter((e) => !e.success);
  // Um mesmo item acertado várias vezes conta uma vez: repetir a mesma pergunta não demonstra mais.
  const independentItems = new Map<string, EvidenceEvent>();
  for (const e of successes) if (e.independent === true && !independentItems.has(e.ref)) independentItems.set(e.ref, e);
  const points = [...independentItems.values()].reduce((sum, e) => sum + (e.source === 'exercise' ? 2 : 1), 0);
  const assisted = successes.filter((e) => e.independent !== true).length;
  const last = objective[objective.length - 1];
  const base = {
    conceptId,
    competence,
    objectiveSuccesses: successes.length,
    objectiveFailures: failures.length,
    independentSuccesses: independentItems.size,
    assistedSuccesses: assisted,
    selfReports: mine.filter((e) => !e.objective).length,
    novelSuccesses: successes.filter((e) => e.novel).length,
    lastAt: mine[mine.length - 1]?.at,
    lastObjectiveSuccess: successes[successes.length - 1]?.at,
  };
  if (!mine.length) return { ...base, status: 'none', why: 'Nenhuma atividade registrada para esta competência.' };
  if (!objective.length) return { ...base, status: 'self', why: 'Há apenas autoavaliação; ela não basta para demonstrar.' };
  if (!successes.length) {
    return failures.length >= 2
      ? { ...base, status: 'struggling', why: `${failures.length} erros objetivos e nenhum acerto.` }
      : { ...base, status: 'emerging', why: 'Um erro objetivo, sem acerto ainda: pouca evidência para concluir.' };
  }
  if (!last.success) return { ...base, status: 'fragile', why: 'Já houve acerto, mas a evidência objetiva mais recente é um erro.' };
  if (points >= DEMONSTRATION_POINTS) return { ...base, status: 'demonstrated', why: `${independentItems.size} ${independentItems.size === 1 ? 'acerto independente' : 'acertos independentes'} em itens distintos, e o mais recente é acerto.` };
  return {
    ...base,
    status: 'emerging',
    why: assisted && !independentItems.size ? 'Acertos só com ajuda (dica, solução vista ou nova tentativa da mesma questão).' : 'Um acerto independente; é preciso outro, em item diferente.',
  };
}

export interface ConceptCompetences {
  conceptId: string;
  byCompetence: Record<Competence, CompetenceState>;
}

export function conceptCompetences(graph: KnowledgeGraph, events: EvidenceEvent[]): Map<string, ConceptCompetences> {
  const byConcept = new Map<string, EvidenceEvent[]>();
  for (const e of events) {
    const list = byConcept.get(e.conceptId) ?? [];
    list.push(e);
    byConcept.set(e.conceptId, list);
  }
  const out = new Map<string, ConceptCompetences>();
  for (const id of graph.order) {
    const list = byConcept.get(id) ?? [];
    out.set(id, { conceptId: id, byCompetence: Object.fromEntries(COMPETENCES.map((c) => [c, competenceState(id, c, list)])) as Record<Competence, CompetenceState> });
  }
  return out;
}
