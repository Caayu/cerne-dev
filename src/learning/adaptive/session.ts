import { activityRoute, type Activity } from '@/content/activities';
import type { Lesson } from '@/content/schema';
import { levelOf, levelRank, type Level } from '../mastery';
import { checkQuestions, nextEvidence, unmetPrerequisites } from '../recommend';
import { DAY, isDue } from '../srs';
import type { AdaptiveModel } from './model';

/**
 * Sessões de estudo adaptativas.
 *
 * Uma sessão é uma lista ordenada de atividades que cabe (por estimativa) no tempo escolhido. Cada item diz por
 * que foi escolhido e o que conta como evidência ao fazê-lo. Os minutos são estimativas declaradas aqui, não
 * medições, e a interface diz isso. O plano é função pura do registro e do relógio: o mesmo registro, no mesmo
 * instante, gera o mesmo plano.
 */

export type SessionMode = 'auto' | 'continue' | 'gaps' | 'due' | 'implement' | 'debugger' | 'experiments' | 'cumulative';

export const SESSION_MODES: { mode: SessionMode; label: string; help: string }[] = [
  { mode: 'auto', label: 'Recomendada', help: 'Revisões vencidas, lacunas, depois o percurso.' },
  { mode: 'continue', label: 'Continuar o percurso', help: 'A próxima evidência das aulas em andamento.' },
  { mode: 'gaps', label: 'Revisar lacunas', help: 'Pré-requisitos que podem explicar uma dificuldade.' },
  { mode: 'due', label: 'Revisões vencidas', help: 'Recuperar o que a estimativa diz estar perto de ser esquecido.' },
  { mode: 'implement', label: 'Praticar implementação', help: 'Exercícios ainda não resolvidos sem ajuda.' },
  { mode: 'debugger', label: 'Investigar com o Debugger', help: 'Demonstrações e exercícios de debugging.' },
  { mode: 'experiments', label: 'Praticar experimentos', help: 'Investigações dos Workbenches e do Performance Lab.' },
  { mode: 'cumulative', label: 'Avaliação cumulativa', help: 'Questões misturadas de todas as aulas estudadas.' },
];

export const SESSION_MINUTES = [15, 30, 60, 120] as const;
export type SessionMinutes = (typeof SESSION_MINUTES)[number];

export type ItemKind = 'cards' | 'retrieval' | 'gap' | 'lesson' | 'exercise' | 'investigation' | 'debugger' | 'performance' | 'assessment';

/** O que conta como evidência ao fazer cada tipo de atividade — mostrado junto do item. */
export const EVIDENCE_NOTE: Record<ItemKind, string> = {
  cards: 'Autoavaliação: conta como recuperação, não como domínio demonstrado.',
  retrieval: 'As respostas conferidas contam como evidência objetiva.',
  gap: 'Contam as questões de verificação respondidas; reler não conta.',
  lesson: 'Percorrer as seções registra estudo; o domínio vem das avaliações.',
  exercise: 'Passar nos casos sem dica e sem ver a solução conta como implementação independente.',
  investigation: 'Contam a previsão conferida e a verificação final; a explicação escrita não é avaliada.',
  debugger: 'Observação guiada: não gera evidência de domínio.',
  performance: 'Medir não gera domínio. A explicação fica nos seus rascunhos.',
  assessment: 'A nota da avaliação conta como evidência objetiva.',
};

export interface SessionItem {
  /** Estável para o mesmo registro: serve para marcar o item como feito. */
  id: string;
  kind: ItemKind;
  title: string;
  minutes: number;
  reason: string;
  to: string;
  concepts: string[];
  /** A estimativa passa do tempo da sessão: faça uma parte. */
  exceeds?: boolean;
}

export interface SessionPlan {
  mode: SessionMode;
  minutes: number;
  createdAt: number;
  items: SessionItem[];
  /** Soma das estimativas. */
  estimated: number;
  /** Por que o plano está vazio ou mais curto que o pedido. */
  notes: string[];
}

/* Estimativas (minutos). Declaradas, não medidas. */
export const ESTIMATE = {
  card: 0.75,
  question: 2,
  gapSection: 8,
  exercise: 25,
  otherExercise: 15,
  investigation: 12,
  debugger: 15,
  performance: 25,
  minimum: 3,
} as const;

/** Questões numa recuperação: o bastante para misturar conceitos, pouco para virar prova. */
export const RETRIEVAL_SIZE = 8;

const lessonLink = (lessonId: string, anchor = '') => `/aula/${lessonId}${anchor}`;
const retrievalLink = (concepts: string[]) => `/revisao?modo=cumulativo&conceitos=${concepts.join(',')}`;

function levels(model: AdaptiveModel): Record<string, Level> {
  return Object.fromEntries(model.input.lessons.map((l) => [l.id, levelOf(l, model.input.progress[l.id])]));
}

function studiedLessons(model: AdaptiveModel, lv: Record<string, Level>): Lesson[] {
  return model.input.lessons.filter((l) => levelRank[lv[l.id]] >= levelRank.studied);
}

/** Intercala por chave: evita dois itens seguidos da mesma aula quando há alternativa. Estável. */
export function interleave<T>(items: T[], key: (t: T) => string): T[] {
  const rest = [...items];
  const out: T[] = [];
  while (rest.length) {
    const prev = out.length ? key(out[out.length - 1]) : null;
    const i = rest.findIndex((t) => key(t) !== prev);
    out.push(rest.splice(i < 0 ? 0 : i, 1)[0]);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Geradores de candidatos, cada um em ordem de prioridade             */
/* ------------------------------------------------------------------ */

function dueCardsItem(model: AdaptiveModel): SessionItem[] {
  const due = Object.values(model.input.cards).filter((c) => isDue(c, model.input.now) && model.input.graph.cardIndex.has(c.id));
  if (!due.length) return [];
  const overdue = due.filter((c) => model.input.now - c.due > DAY).length;
  const n = Math.min(due.length, 20);
  return [
    {
      id: 'cards',
      kind: 'cards',
      title: `Cartões vencidos: ${n}${due.length > n ? ` de ${due.length}` : ''}`,
      minutes: Math.max(ESTIMATE.minimum, Math.ceil(n * ESTIMATE.card)),
      reason: overdue ? `${overdue} ${overdue === 1 ? 'está atrasado' : 'estão atrasados'} há mais de um dia.` : 'O intervalo de repetição espaçada venceu.',
      to: '/revisao',
      concepts: [...new Set(due.flatMap((c) => model.input.graph.cardIndex.get(c.id) ?? []))],
    },
  ];
}

/** Questões disponíveis para recuperar um conceito: verificação e compreensão de aulas estudadas; domínio só após dominar. */
function retrievalQuestions(model: AdaptiveModel, conceptId: string, lv: Record<string, Level>): number {
  const node = model.input.graph.nodes.get(conceptId);
  if (!node) return 0;
  return node.questions.filter((q) => levelRank[lv[q.lessonId] ?? 'none'] >= levelRank.studied && (q.place !== 'mastery' || lv[q.lessonId] === 'mastered')).length;
}

/**
 * Onde recuperar um conceito: a prática cumulativa dirigida, quando ela tem questões dele; senão, a seção da aula
 * com a verificação do conceito (a prática cumulativa só inclui aulas já percorridas).
 */
export function retrievalTarget(model: AdaptiveModel, conceptId: string): { to: string; label: string } {
  if (retrievalQuestions(model, conceptId, levels(model)) > 0) return { to: retrievalLink([conceptId]), label: 'Recuperar' };
  const node = model.input.graph.nodes.get(conceptId);
  const section = node?.sections.find((s) => s.lessonId === node.lessonId) ?? node?.sections[0];
  if (section) return { to: lessonLink(section.lessonId, `#${section.sectionId}`), label: 'Rever a seção' };
  // Sem verificação dentro das seções: as questões do conceito estão na compreensão da aula.
  if (node?.questions.some((q) => q.place === 'comprehension' && q.lessonId === node.lessonId)) return { to: lessonLink(node.lessonId, '#compreensao'), label: 'Responder na aula' };
  return { to: lessonLink(node?.lessonId ?? ''), label: 'Abrir a aula' };
}

function dueRetrieval(model: AdaptiveModel, lv: Record<string, Level>): SessionItem[] {
  const order: Record<string, number> = { relearn: 0, overdue: 1, due: 2 };
  const due = [...model.retention.values()]
    .filter((r) => r.status in order && retrievalQuestions(model, r.conceptId, lv) > 0)
    .sort((a, b) => order[a.status] - order[b.status] || (a.dueAt ?? 0) - (b.dueAt ?? 0));
  if (!due.length) return [];
  const name = (id: string) => model.input.graph.nodes.get(id)?.name ?? id;
  // Mistura conceitos de aulas diferentes na mesma recuperação (interleaving).
  const chosen = interleave(due, (r) => model.input.graph.nodes.get(r.conceptId)!.lessonId).slice(0, 6);
  const questions = Math.min(RETRIEVAL_SIZE, chosen.reduce((s, r) => s + retrievalQuestions(model, r.conceptId, lv), 0));
  return [
    {
      id: `retrieval:${chosen.map((r) => r.conceptId).join(',')}`,
      kind: 'retrieval',
      title: `Recuperação espaçada: ${chosen.map((r) => name(r.conceptId)).join(', ')}`,
      minutes: Math.max(ESTIMATE.minimum, questions * ESTIMATE.question),
      reason: `${due.length} ${due.length === 1 ? 'conceito tem' : 'conceitos têm'} a revisão estimada vencida. O que foi demonstrado continua no histórico; recuperar agora renova o intervalo.`,
      to: retrievalLink(chosen.map((r) => r.conceptId)),
      concepts: chosen.map((r) => r.conceptId),
    },
  ];
}

function gapItems(model: AdaptiveModel, lv: Record<string, Level>): SessionItem[] {
  const out: SessionItem[] = [];
  const name = (id: string) => model.input.graph.nodes.get(id)?.name ?? id;
  const seen = new Set<string>();
  for (const gap of model.gaps) {
    for (const c of gap.candidates.slice(0, 2)) {
      if (seen.has(c.conceptId)) continue;
      seen.add(c.conceptId);
      const node = model.input.graph.nodes.get(c.conceptId)!;
      const lesson = model.input.lessons.find((l) => l.id === node.lessonId);
      const label = c.kind === 'difficulty' ? 'Dificuldade' : c.kind === 'forgotten' ? 'Possível esquecimento' : 'Hipótese de lacuna';
      // A menor porção que ensina e verifica o conceito: uma seção com questão de verificação, não o módulo inteiro.
      const section = node.sections.find((s) => s.lessonId === node.lessonId) ?? node.sections[0];
      const studied = levelRank[lv[node.lessonId] ?? 'none'] >= levelRank.studied;
      out.push({
        id: `gap:${c.conceptId}`,
        kind: 'gap',
        title: `${label}: ${node.name}${section ? ` — seção “${section.title}”` : lesson ? ` — ${lesson.title}` : ''}`,
        minutes: ESTIMATE.gapSection,
        reason: `${c.why} Investigado a partir da dificuldade em ${name(gap.conceptId)} (${gap.evidence}).${studied ? '' : ' A aula ainda não foi estudada.'}`,
        to: section ? lessonLink(section.lessonId, `#${section.sectionId}`) : lessonLink(node.lessonId),
        concepts: [c.conceptId],
      });
    }
    // Depois de rever os pré-requisitos, voltar ao conceito da dificuldade.
    if (!seen.has(gap.conceptId) && retrievalQuestions(model, gap.conceptId, lv) > 0) {
      seen.add(gap.conceptId);
      out.push({
        id: `retrieval:${gap.conceptId}`,
        kind: 'retrieval',
        title: `Recuperar: ${name(gap.conceptId)}`,
        minutes: Math.min(RETRIEVAL_SIZE, retrievalQuestions(model, gap.conceptId, lv)) * ESTIMATE.question,
        reason: `Dificuldade demonstrada: ${gap.evidence}.`,
        to: retrievalLink([gap.conceptId]),
        concepts: [gap.conceptId],
      });
    }
  }
  return out;
}

function pathLessons(model: AdaptiveModel): Lesson[] {
  const byId = new Map(model.input.lessons.map((l) => [l.id, l]));
  return model.input.path.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
}

function continueItems(model: AdaptiveModel, lv: Record<string, Level>): SessionItem[] {
  const out: SessionItem[] = [];
  const ordered = pathLessons(model);
  for (const lesson of ordered.filter((l) => lv[l.id] !== 'none' && lv[l.id] !== 'mastered').slice(0, 2)) {
    const missing = nextEvidence(lesson, model.input.progress[lesson.id]);
    const level = lv[lesson.id];
    const p = model.input.progress[lesson.id];
    const unseen = lesson.sections.filter((s) => !p?.sectionsSeen.includes(s.id)).length;
    const perSection = Math.max(5, Math.round(lesson.duration / Math.max(1, lesson.sections.length)));
    const minutes =
      level === 'practiced'
        ? lesson.mastery.length * ESTIMATE.question
        : unseen
          ? unseen * perSection
          : level === 'studied'
            ? lesson.comprehension.length * ESTIMATE.question
            : ESTIMATE.exercise;
    out.push({
      id: `lesson:${lesson.id}`,
      kind: level === 'practiced' ? 'assessment' : 'lesson',
      title: level === 'practiced' ? `Avaliação de domínio: ${lesson.title}` : `Continuar: ${lesson.title}`,
      minutes,
      reason: missing.text,
      to: lessonLink(lesson.id, missing.anchor),
      concepts: lesson.concepts,
    });
  }
  const next = ordered.find((l) => lv[l.id] === 'none' && unmetPrerequisites(l, lv).length === 0);
  if (next) {
    const first = ordered.every((l) => lv[l.id] === 'none');
    out.push({
      id: `lesson:${next.id}`,
      kind: 'lesson',
      title: `${first ? 'Começar por' : 'Próxima aula'}: ${next.title}`,
      minutes: next.duration,
      reason: first ? 'Primeira aula do percurso. Nada é presumido sobre o que você já sabe.' : next.prerequisites.some((p) => p.lessonId) ? 'Os pré-requisitos desta aula já foram estudados.' : 'Esta aula não depende de nenhuma outra.',
      to: lessonLink(next.id),
      concepts: next.concepts,
    });
  }
  return out;
}

function exerciseItems(model: AdaptiveModel, lv: Record<string, Level>, kinds?: Set<string>): SessionItem[] {
  const out: SessionItem[] = [];
  for (const lesson of pathLessons(model)) {
    if (levelRank[lv[lesson.id]] < levelRank.studied) continue;
    const p = model.input.progress[lesson.id];
    for (const e of lesson.exercises) {
      if (kinds && !kinds.has(e.kind)) continue;
      const record = p?.exercises[e.id];
      if (record?.status === 'verified' && record.independent) continue;
      const reason = !record
        ? 'Ainda não tentado.'
        : record.status === 'verified'
          ? 'Já verificado, mas com ajuda (ou sem registro de ajuda): resolver de novo, sem dica nem solução, demonstra implementação independente.'
          : record.status === 'self'
            ? 'Só autoavaliado: compilar e passar nos casos é evidência objetiva.'
            : 'A última tentativa não passou nos casos.';
      out.push({
        id: `exercise:${lesson.id}/${e.id}`,
        kind: 'exercise',
        title: `${e.title} — ${lesson.title}`,
        minutes: e.kind === 'implement' ? ESTIMATE.exercise : ESTIMATE.otherExercise,
        reason,
        to: lessonLink(lesson.id, '#pratica'),
        concepts: e.concepts,
      });
    }
  }
  return out;
}

/** Atividades ligadas a conceitos já estudados; primeiro as dos conceitos mais frágeis. */
function activityItems(model: AdaptiveModel, lv: Record<string, Level>, kinds: Activity['kind'][]): SessionItem[] {
  const studied = new Set(studiedLessons(model, lv).flatMap((l) => l.concepts));
  const weight = (a: Activity) => {
    const states = a.concepts.map((c) => model.summaries.get(c)?.status ?? 'none');
    return states.includes('struggling') ? 0 : states.includes('fragile') ? 1 : states.includes('emerging') || states.includes('self') || states.includes('none') ? 2 : 3;
  };
  const seen = new Set<string>();
  const list: { a: Activity; w: number }[] = [];
  for (const node of model.input.graph.nodes.values()) {
    for (const a of node.activities) {
      const key = `${a.kind}:${a.id}`;
      if (seen.has(key) || !kinds.includes(a.kind) || !a.concepts.length || !a.concepts.every((c) => studied.has(c))) continue;
      seen.add(key);
      list.push({ a, w: weight(a) });
    }
  }
  list.sort((x, y) => x.w - y.w || model.input.graph.order.indexOf(x.a.concepts[0]) - model.input.graph.order.indexOf(y.a.concepts[0]));
  const name = (id: string) => model.input.graph.nodes.get(id)?.name ?? id;
  return list.map(({ a, w }) => ({
    id: `${a.kind}:${a.id}`,
    kind: a.kind === 'workbench' ? 'investigation' : a.kind,
    title: a.title,
    minutes: a.kind === 'workbench' ? ESTIMATE.investigation : a.kind === 'debugger' ? ESTIMATE.debugger : ESTIMATE.performance,
    reason: `${w <= 1 ? 'Exercita um conceito com dificuldade ou evidência contraditória' : w === 2 ? 'Exercita um conceito ainda sem demonstração' : 'Aplica conceitos já demonstrados em outro contexto'}: ${a.concepts.map(name).join(', ')}.`,
    to: activityRoute(a),
    concepts: a.concepts,
  }));
}

function cumulativeItems(model: AdaptiveModel, lv: Record<string, Level>, minutes: number): SessionItem[] {
  const lessons = studiedLessons(model, lv);
  const available = lessons.reduce((s, l) => s + checkQuestions(l).length + l.comprehension.length + (lv[l.id] === 'mastered' ? l.mastery.length : 0), 0);
  if (!available) return [];
  const sets = Math.max(1, Math.min(Math.floor(minutes / (RETRIEVAL_SIZE * ESTIMATE.question)), Math.ceil(available / RETRIEVAL_SIZE)));
  return Array.from({ length: sets }, (_, i) => ({
    id: `cumulative:${i + 1}`,
    kind: 'retrieval' as const,
    title: `Conjunto cumulativo ${i + 1} de ${sets}`,
    minutes: Math.min(RETRIEVAL_SIZE, available) * ESTIMATE.question,
    reason: `Mistura questões de ${lessons.length} ${lessons.length === 1 ? 'aula estudada' : 'aulas estudadas'}, com mais peso no que errou e no que não vê há mais tempo.`,
    to: '/revisao?modo=cumulativo',
    concepts: [],
  }));
}

function reassessItems(model: AdaptiveModel, lv: Record<string, Level>): SessionItem[] {
  // Reavaliar aulas dominadas cujos conceitos têm a revisão vencida.
  return model.input.lessons
    .filter((l) => lv[l.id] === 'mastered' && l.concepts.some((c) => ['due', 'overdue', 'relearn'].includes(model.retention.get(c)?.status ?? '')))
    .map((l) => ({
      id: `assessment:${l.id}`,
      kind: 'assessment' as const,
      title: `Reavaliar: ${l.title}`,
      minutes: l.mastery.length * ESTIMATE.question,
      reason: 'A aula foi dominada, mas a revisão estimada dos seus conceitos venceu. Uma nova avaliação confirma se o domínio se manteve; o histórico não é apagado.',
      to: lessonLink(l.id, '#dominio'),
      concepts: l.concepts,
    }));
}

/* ------------------------------------------------------------------ */
/* Plano                                                               */
/* ------------------------------------------------------------------ */

export function planSession(model: AdaptiveModel, mode: SessionMode, minutes: number): SessionPlan {
  const lv = levels(model);
  const candidates: SessionItem[] = [];
  const notes: string[] = [];
  switch (mode) {
    case 'auto':
      candidates.push(...dueCardsItem(model), ...dueRetrieval(model, lv), ...gapItems(model, lv).slice(0, 3), ...continueItems(model, lv), ...exerciseItems(model, lv).slice(0, 2), ...activityItems(model, lv, ['workbench']).slice(0, 2));
      break;
    case 'continue':
      candidates.push(...continueItems(model, lv), ...exerciseItems(model, lv));
      break;
    case 'gaps':
      candidates.push(...gapItems(model, lv));
      if (!model.gaps.length) notes.push('Nenhuma dificuldade demonstrada: não há lacuna a investigar. Lacunas só são procuradas a partir de erros registrados.');
      break;
    case 'due':
      candidates.push(...dueCardsItem(model), ...dueRetrieval(model, lv), ...reassessItems(model, lv));
      break;
    case 'implement':
      candidates.push(...exerciseItems(model, lv, new Set(['implement', 'refactor'])));
      break;
    case 'debugger':
      candidates.push(...exerciseItems(model, lv, new Set(['debug', 'review'])), ...activityItems(model, lv, ['debugger']));
      break;
    case 'experiments':
      candidates.push(...activityItems(model, lv, ['workbench', 'performance']));
      break;
    case 'cumulative':
      candidates.push(...cumulativeItems(model, lv, minutes));
      break;
  }

  const items: SessionItem[] = [];
  const ids = new Set<string>();
  let used = 0;
  for (const c of candidates) {
    if (ids.has(c.id) || used + c.minutes > minutes) continue;
    ids.add(c.id);
    items.push(c);
    used += c.minutes;
  }
  if (!items.length && candidates.length) {
    const first = candidates[0];
    items.push({ ...first, exceeds: true });
    used = first.minutes;
    notes.push(`A atividade mais prioritária foi estimada em ${first.minutes} min, mais que os ${minutes} min escolhidos: faça uma parte e retome depois.`);
  }
  if (!candidates.length && !notes.length) {
    const empty: Record<SessionMode, string> = {
      auto: 'Nada a recomendar agora.',
      continue: 'Nenhuma aula em andamento nem disponível.',
      gaps: '',
      due: 'Nenhuma revisão vencida: nada estimado como perto de ser esquecido.',
      implement: 'Nenhum exercício de implementação pendente em aulas já estudadas.',
      debugger: 'Nenhuma atividade de debugging ligada a aulas já estudadas.',
      experiments: 'Nenhum experimento ligado a conceitos de aulas já estudadas.',
      cumulative: 'A avaliação cumulativa abre depois da primeira aula estudada.',
    };
    notes.push(empty[mode]);
  }
  return { mode, minutes, createdAt: model.input.now, items, estimated: used, notes };
}
