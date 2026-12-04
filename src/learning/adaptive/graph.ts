import type { Activity } from '@/content/activities';
import type { Concept, Lesson, Question, Skill } from '@/content/schema';

/**
 * Grafo de conhecimento: os conceitos de `concepts.ts`, com tudo o que a plataforma oferece para cada um.
 * Derivado do conteúdo, sem estado do aluno. Função pura; validada por `validateGraph`.
 *
 *   requires     pré-requisitos obrigatórios (declarados em concepts.ts)
 *   related      conhecimentos complementares (opcionais; não bloqueiam)
 *   dependents   conceitos que exigem este (derivado)
 *   lessons      aula que ensina + aulas que o avaliam
 *   questions    questões que o evidenciam, por contexto
 *   exercises    exercícios de programação
 *   tasks        práticas de campo (não verificadas pela plataforma)
 *   activities   Workbenches, Debugger e Performance Lab
 */

export type QuestionPlace = 'check' | 'comprehension' | 'mastery';

export interface QuestionRef {
  lessonId: string;
  /** `${lessonId}/${questionId}` — o mesmo id dos registros de tentativa. */
  globalId: string;
  place: QuestionPlace;
  /** Seção da questão de verificação (para levar o aluno ao trecho certo, não à aula inteira). */
  sectionId?: string;
  skill: Skill;
  kind: Question['kind'];
  question: Question;
}

export interface ExerciseRef {
  lessonId: string;
  globalId: string;
  exerciseId: string;
  kind: Lesson['exercises'][number]['kind'];
  target: 'cpp' | 'unreal';
  title: string;
  concepts: string[];
  /** Número de requisitos: a autoavaliação só conta como acerto com todos marcados. */
  requirements: number;
}

export interface ConceptNode {
  id: string;
  name: string;
  summary: string;
  /** Aula que ensina o conceito. */
  lessonId: string;
  requires: string[];
  related: string[];
  dependents: string[];
  /** Aula que ensina primeiro; depois, as que avaliam o conceito. */
  lessons: string[];
  /** Seções da aula que o ensinam e que têm questão de verificação sobre ele. */
  sections: { lessonId: string; sectionId: string; title: string }[];
  questions: QuestionRef[];
  exercises: ExerciseRef[];
  flashcards: string[];
  tasks: { lessonId: string; taskId: string; title: string }[];
  activities: Activity[];
}

export interface KnowledgeGraph {
  nodes: Map<string, ConceptNode>;
  /** Ordem topológica: todo conceito aparece depois dos seus pré-requisitos. */
  order: string[];
  /** Questões por id global, para interpretar o registro de tentativas. */
  questionIndex: Map<string, QuestionRef>;
  exerciseIndex: Map<string, ExerciseRef>;
  /** Cartão (id global) → conceitos. */
  cardIndex: Map<string, string[]>;
}

export interface GraphProblem {
  /** error: inconsistência determinística, o grafo não é válido. warning: lacuna a revisar por uma pessoa. */
  severity: 'error' | 'warning';
  code: 'cycle' | 'missing-concept' | 'missing-lesson' | 'self-reference' | 'duplicate' | 'unassessed' | 'future-requirement' | 'unknown-activity-concept';
  conceptId?: string;
  message: string;
}

export interface GraphInput {
  concepts: (Concept & { related?: string[] })[];
  lessons: Lesson[];
  activities: Activity[];
  /** Ordem do percurso (ids de aula). Sem ela, vale a ordem de `lessons`. */
  path?: string[];
}

/** Problemas do grafo, sem lançar. O grafo só é montado quando não há `error`. */
export function validateGraph(input: GraphInput): GraphProblem[] {
  const problems: GraphProblem[] = [];
  const ids = new Set<string>();
  for (const c of input.concepts) {
    if (ids.has(c.id)) problems.push({ severity: 'error', code: 'duplicate', conceptId: c.id, message: `Conceito duplicado: ${c.id}.` });
    ids.add(c.id);
  }
  const lessonIds = new Set(input.lessons.map((l) => l.id));
  for (const c of input.concepts) {
    for (const r of [...c.requires, ...(c.related ?? [])]) {
      if (r === c.id) problems.push({ severity: 'error', code: 'self-reference', conceptId: c.id, message: `${c.id} depende de si mesmo.` });
      else if (!ids.has(r)) problems.push({ severity: 'error', code: 'missing-concept', conceptId: c.id, message: `${c.id} aponta para ${r}, que não existe.` });
    }
    if (!lessonIds.has(c.lessonId)) problems.push({ severity: 'error', code: 'missing-lesson', conceptId: c.id, message: `${c.id} é ensinado em ${c.lessonId}, aula que não existe.` });
  }
  for (const cycle of findCycles(input.concepts)) {
    problems.push({ severity: 'error', code: 'cycle', conceptId: cycle[0], message: `Ciclo de pré-requisitos: ${cycle.join(' → ')}.` });
  }
  for (const a of input.activities) {
    for (const c of a.concepts) {
      if (!ids.has(c)) problems.push({ severity: 'error', code: 'unknown-activity-concept', conceptId: c, message: `A atividade ${a.kind}:${a.id} aponta para ${c}, que não existe.` });
    }
  }

  // Lacunas que pedem revisão humana: conceito sem instrumento de avaliação, ou exigido antes de ser ensinado.
  const assessed = new Set<string>();
  for (const l of input.lessons) for (const q of allQuestions(l)) q.question.concepts.forEach((c) => assessed.add(c));
  const lessonOrder = new Map((input.path ?? input.lessons.map((l) => l.id)).map((id, i) => [id, i]));
  const conceptLesson = new Map(input.concepts.map((c) => [c.id, c.lessonId]));
  for (const c of input.concepts) {
    if (!assessed.has(c.id)) problems.push({ severity: 'warning', code: 'unassessed', conceptId: c.id, message: `${c.id} não é avaliado por nenhuma questão.` });
    for (const r of c.requires) {
      const own = lessonOrder.get(c.lessonId);
      const req = lessonOrder.get(conceptLesson.get(r) ?? '');
      if (own !== undefined && req !== undefined && req > own) {
        problems.push({ severity: 'warning', code: 'future-requirement', conceptId: c.id, message: `${c.id} exige ${r}, ensinado em uma aula posterior no percurso (${conceptLesson.get(r)}).` });
      }
    }
  }
  return problems;
}

/** Ciclos do grafo `requires`, cada um como a lista de ids que o forma (o primeiro repetido no fim). */
export function findCycles(concepts: Pick<Concept, 'id' | 'requires'>[]): string[][] {
  const edges = new Map(concepts.map((c) => [c.id, c.requires]));
  const state = new Map<string, 'visiting' | 'done'>();
  const stack: string[] = [];
  const cycles: string[][] = [];
  const seen = new Set<string>();
  const visit = (id: string) => {
    if (state.get(id) === 'done') return;
    if (state.get(id) === 'visiting') {
      const cycle = [...stack.slice(stack.indexOf(id)), id];
      const key = [...cycle.slice(0, -1)].sort().join('|');
      if (!seen.has(key)) {
        seen.add(key);
        cycles.push(cycle);
      }
      return;
    }
    state.set(id, 'visiting');
    stack.push(id);
    for (const next of edges.get(id) ?? []) if (edges.has(next)) visit(next);
    stack.pop();
    state.set(id, 'done');
  };
  for (const c of concepts) visit(c.id);
  return cycles;
}

function allQuestions(lesson: Lesson): { question: Question; place: QuestionPlace; sectionId?: string }[] {
  const checks = lesson.sections.flatMap((s) => s.blocks.flatMap((b) => (b.type === 'check' ? [{ question: b.question, place: 'check' as const, sectionId: s.id }] : [])));
  return [...checks, ...lesson.comprehension.map((question) => ({ question, place: 'comprehension' as const })), ...lesson.mastery.map((question) => ({ question, place: 'mastery' as const }))];
}

/** Monta o grafo. Lança se `validateGraph` encontrar erro: um grafo inconsistente não gera recomendação. */
export function buildGraph(input: GraphInput): KnowledgeGraph {
  const errors = validateGraph(input).filter((p) => p.severity === 'error');
  if (errors.length) throw new Error(`Grafo de conhecimento inválido:\n${errors.map((e) => `- ${e.message}`).join('\n')}`);

  const nodes = new Map<string, ConceptNode>();
  for (const c of input.concepts) {
    nodes.set(c.id, {
      id: c.id,
      name: c.name,
      summary: c.summary,
      lessonId: c.lessonId,
      requires: [...c.requires],
      related: [...(c.related ?? [])],
      dependents: [],
      lessons: [c.lessonId],
      sections: [],
      questions: [],
      exercises: [],
      flashcards: [],
      tasks: [],
      activities: [],
    });
  }
  for (const c of input.concepts) for (const r of c.requires) nodes.get(r)!.dependents.push(c.id);

  const questionIndex = new Map<string, QuestionRef>();
  const exerciseIndex = new Map<string, ExerciseRef>();
  const cardIndex = new Map<string, string[]>();
  const touch = (conceptId: string, lessonId: string) => {
    const node = nodes.get(conceptId);
    if (node && !node.lessons.includes(lessonId)) node.lessons.push(lessonId);
    return node;
  };
  for (const lesson of input.lessons) {
    const sectionTitle = new Map(lesson.sections.map((s) => [s.id, s.title]));
    for (const { question, place, sectionId } of allQuestions(lesson)) {
      const ref: QuestionRef = { lessonId: lesson.id, globalId: `${lesson.id}/${question.id}`, place, sectionId, skill: question.skill, kind: question.kind, question };
      questionIndex.set(ref.globalId, ref);
      for (const c of question.concepts) {
        const node = touch(c, lesson.id);
        if (!node) continue;
        node.questions.push(ref);
        if (sectionId && !node.sections.some((s) => s.lessonId === lesson.id && s.sectionId === sectionId)) {
          node.sections.push({ lessonId: lesson.id, sectionId, title: sectionTitle.get(sectionId) ?? sectionId });
        }
      }
    }
    for (const e of lesson.exercises) {
      const ref: ExerciseRef = { lessonId: lesson.id, globalId: `${lesson.id}/${e.id}`, exerciseId: e.id, kind: e.kind, target: e.target, title: e.title, concepts: e.concepts, requirements: e.requirements.length };
      exerciseIndex.set(ref.globalId, ref);
      for (const c of e.concepts) touch(c, lesson.id)?.exercises.push(ref);
    }
    for (const f of lesson.flashcards) {
      cardIndex.set(`${lesson.id}/${f.id}`, f.concepts.filter((c) => nodes.has(c)));
      for (const c of f.concepts) touch(c, lesson.id)?.flashcards.push(`${lesson.id}/${f.id}`);
    }
    for (const t of lesson.unrealTasks) {
      // Práticas de campo não declaram conceitos: valem para os conceitos ensinados pela aula.
      for (const c of lesson.concepts) nodes.get(c)?.tasks.push({ lessonId: lesson.id, taskId: t.id, title: t.title });
    }
  }
  for (const a of input.activities) for (const c of a.concepts) nodes.get(c)?.activities.push(a);

  return { nodes, order: topologicalOrder(input.concepts), questionIndex, exerciseIndex, cardIndex };
}

function topologicalOrder(concepts: Pick<Concept, 'id' | 'requires'>[]): string[] {
  const out: string[] = [];
  const done = new Set<string>();
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const visit = (id: string) => {
    if (done.has(id)) return;
    done.add(id);
    for (const r of byId.get(id)?.requires ?? []) visit(r);
    out.push(id);
  };
  for (const c of concepts) visit(c.id);
  return out;
}

/**
 * Pré-requisitos de um conceito, por distância (1 = direto). Para em `maxDepth` e não repete conceitos.
 * `stop` corta a subida por um ramo (por exemplo, um pré-requisito já demonstrado).
 */
export function ancestors(graph: KnowledgeGraph, conceptId: string, maxDepth: number, stop: (id: string) => boolean = () => false): { id: string; depth: number; via: string }[] {
  const out: { id: string; depth: number; via: string }[] = [];
  const seen = new Set([conceptId]);
  let frontier = [{ id: conceptId, via: conceptId }];
  for (let depth = 1; depth <= maxDepth && frontier.length; depth++) {
    const next: { id: string; via: string }[] = [];
    for (const { id } of frontier) {
      for (const r of graph.nodes.get(id)?.requires ?? []) {
        if (seen.has(r)) continue;
        seen.add(r);
        out.push({ id: r, depth, via: id });
        if (!stop(r)) next.push({ id: r, via: id });
      }
    }
    frontier = next;
  }
  return out;
}
