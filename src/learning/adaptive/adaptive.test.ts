import { describe, expect, it } from 'vitest';
import { activities } from '@/content/activities';
import { debugDemos } from '@/content/debugDemos';
import { labs } from '@/performance/experiments';
import { workbenches } from '@/workbenches/catalog';
import { concepts } from '@/content/concepts';
import { recommendedPath } from '@/content/curriculum';
import { lessons as allLessons } from '@/content/lessons';
import type { Concept, Lesson, Question } from '@/content/schema';
import type { Attempt, LessonProgress } from '../mastery';
import { DAY } from '../srs';
import { collectEvidence, competenceState, conceptCompetences, COMPETENCES, type EvidenceEvent } from './competence';
import { diagnoseGaps, summarize } from './diagnosis';
import { beginner, reviewedCard, T0, webDeveloper } from './fixtures';
import { ancestors, buildGraph, findCycles, validateGraph } from './graph';
import { buildModel } from './model';
import { retentionOf, retentions } from './retention';
import { focusPool } from './retrieval';
import { ESTIMATE, interleave, planSession, retrievalTarget, SESSION_MINUTES, SESSION_MODES } from './session';

/* ------------------------------------------------------------------ */
/* Conteúdo sintético mínimo                                           */
/* ------------------------------------------------------------------ */

const q = (id: string, concepts: string[], skill: Question['skill'] = 'explain', kind: 'choice' | 'open' = 'choice'): Question =>
  kind === 'open'
    ? { id, concepts, skill, kind: 'open', prompt: id, explanation: '', rubric: ['x'], modelAnswer: 'x' }
    : { id, concepts, skill, kind: 'choice', prompt: id, explanation: '', options: [{ text: 'a', correct: true }, { text: 'b' }] };

function lesson(id: string, conceptIds: string[], extra: Partial<Lesson> = {}): Lesson {
  return {
    id,
    areaId: 'x',
    title: id,
    subtitle: '',
    tier: 'fundamental',
    layers: [],
    duration: 40,
    objectives: [],
    prerequisites: [],
    concepts: conceptIds,
    sections: [
      { id: 's1', title: 'Problema', kind: 'problem', blocks: [{ type: 'check', question: q('chk', [conceptIds[0]], 'trace') }] },
      // A verificação do segundo conceito fica em outra seção: a recomendação precisa apontar a seção certa.
      { id: 's2', title: 'Modelo', kind: 'model', blocks: conceptIds[1] ? [{ type: 'check', question: q('chk2', [conceptIds[1]], 'trace') }] : [] },
    ],
    mistakes: [],
    // Duas questões objetivas de explicar por conceito (a e x): a mesma competência em itens distintos.
    comprehension: conceptIds.flatMap((c, i) => [q(`c${i}a`, [c]), q(`c${i}b`, [c], 'read'), q(`c${i}o`, [c], 'explain', 'open'), q(`c${i}x`, [c])]),
    exercises: [
      { id: 'e1', title: 'Implementar', kind: 'implement', target: 'cpp', concepts: [conceptIds[0]], prompt: '', requirements: ['r1', 'r2'], starter: '', hints: [], solution: { code: '', explanation: '' } },
    ],
    unrealTasks: [],
    challenges: [],
    mastery: conceptIds.map((c, i) => q(`m${i}`, [c], 'design')),
    summary: [],
    flashcards: [{ id: 'f1', front: '', back: '', concepts: [conceptIds[0]] }],
    glossary: [],
    references: [],
    ...extra,
  };
}

const C = (id: string, requires: string[], lessonId: string): Concept => ({ id, name: id.toUpperCase(), summary: '', lessonId, requires });

// A ← B ← C (C exige B, que exige A); D independente.
const miniConcepts = [C('a', [], 'L1'), C('b', ['a'], 'L1'), C('c', ['b'], 'L2'), C('d', [], 'L2')];
const miniLessons = [lesson('L1', ['a', 'b']), lesson('L2', ['c', 'd'])];
const mini = () => buildGraph({ concepts: miniConcepts, lessons: miniLessons, activities: [{ kind: 'workbench', id: 'memoria/pilha', title: 'pilha', concepts: ['c'] }] });

const attempt = (at: number, questionId: string, concepts: string[], correct: boolean, context: Attempt['context'] = 'comprehension'): Attempt => ({ at, lessonId: questionId.split('/')[0], questionId, concepts, score: correct ? 1 : 0, correct, context });

/* ------------------------------------------------------------------ */

describe('grafo de conhecimento', () => {
  it('o grafo real (conceitos, aulas produzidas, atividades) não tem erro', () => {
    const produced = allLessons.filter((l) => l.sections.length > 0);
    const problems = validateGraph({ concepts, lessons: produced, activities, path: recommendedPath });
    expect(problems.filter((p) => p.severity === 'error')).toEqual([]);
    const graph = buildGraph({ concepts, lessons: produced, activities, path: recommendedPath });
    expect(graph.nodes.size).toBe(concepts.length);
    // Ordem topológica: todo pré-requisito vem antes.
    const pos = new Map(graph.order.map((id, i) => [id, i]));
    for (const c of concepts) for (const r of c.requires) expect(pos.get(r)!).toBeLessThan(pos.get(c.id)!);
  });

  it('toda atividade aponta para uma rota e para conceitos existentes, e as sem conceito dizem por quê', () => {
    const ids = new Set(concepts.map((c) => c.id));
    for (const a of activities) {
      for (const c of a.concepts) expect(ids.has(c)).toBe(true);
      if (!a.concepts.length) expect(a.pending, `${a.kind}:${a.id}`).toBeTruthy();
    }
    const keys = activities.map((a) => `${a.kind}:${a.id}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('as atividades são exatamente as dos catálogos reais, com os mesmos títulos', () => {
    const real = new Map<string, string>([
      ...workbenches.flatMap((w) => w.experiments.map((e) => [`workbench:${w.id}/${e.id}`, e.title] as const)),
      ...debugDemos.map((d) => [`debugger:${d.id}`, d.title] as const),
      ...labs.flatMap((l) => l.experiments.map((e) => [`performance:${l.id}/${e.id}`, e.title] as const)),
    ]);
    const declared = new Map(activities.map((a) => [`${a.kind}:${a.id}`, a.title]));
    // Nenhuma atividade inventada, nenhuma esquecida, nenhum título divergente.
    expect([...declared.keys()].filter((k) => !real.has(k))).toEqual([]);
    expect([...real.keys()].filter((k) => !declared.has(k))).toEqual([]);
    for (const [k, title] of declared) expect(title, k).toBe(real.get(k));
  });

  it('detecta ciclo, autorreferência, referência inexistente, duplicata e aula inexistente', () => {
    const bad = [C('x', ['z'], 'L1'), C('y', ['x'], 'L1'), C('z', ['y'], 'L1'), C('w', ['w'], 'L1'), C('v', ['nada'], 'L1'), C('v', [], 'L1'), C('u', [], 'L9')];
    const codes = validateGraph({ concepts: bad, lessons: miniLessons, activities: [{ kind: 'debugger', id: 'k', title: 'k', concepts: ['fantasma'] }] }).filter((p) => p.severity === 'error').map((p) => p.code);
    expect(codes).toEqual(expect.arrayContaining(['cycle', 'self-reference', 'missing-concept', 'duplicate', 'missing-lesson', 'unknown-activity-concept']));
    expect(() => buildGraph({ concepts: bad, lessons: miniLessons, activities: [] })).toThrow(/Grafo de conhecimento inválido/);
    expect(findCycles(bad).map((c) => c.slice(0, -1).sort().join(''))).toContain('xyz');
  });

  it('avisa, sem bloquear, conceito sem avaliação e pré-requisito ensinado depois na ordem do percurso', () => {
    const lessons = [lesson('L1', ['a']), lesson('L2', ['c'])];
    const problems = validateGraph({ concepts: [C('a', ['c'], 'L1'), C('c', [], 'L2'), C('solto', [], 'L2')], lessons, activities: [], path: ['L1', 'L2'] });
    expect(problems.filter((p) => p.severity === 'error')).toEqual([]);
    expect(problems.map((p) => `${p.code}:${p.conceptId}`)).toEqual(expect.arrayContaining(['future-requirement:a', 'unassessed:solto']));
  });

  it('liga questões, exercícios, cartões, seções e atividades; deriva dependentes', () => {
    const g = mini();
    expect(g.nodes.get('a')!.dependents).toEqual(['b']);
    expect(g.nodes.get('a')!.questions.map((x) => x.globalId)).toEqual(['L1/chk', 'L1/c0a', 'L1/c0b', 'L1/c0o', 'L1/c0x', 'L1/m0']);
    expect(g.nodes.get('a')!.sections).toEqual([{ lessonId: 'L1', sectionId: 's1', title: 'Problema' }]);
    expect(g.nodes.get('a')!.exercises.map((e) => e.globalId)).toEqual(['L1/e1']);
    expect(g.cardIndex.get('L1/f1')).toEqual(['a']);
    expect(g.nodes.get('c')!.activities.map((x) => x.id)).toEqual(['memoria/pilha']);
  });

  it('sobe pelos pré-requisitos com profundidade e corte', () => {
    const g = mini();
    expect(ancestors(g, 'c', 3)).toEqual([
      { id: 'b', depth: 1, via: 'c' },
      { id: 'a', depth: 2, via: 'b' },
    ]);
    expect(ancestors(g, 'c', 3, (id) => id === 'b')).toEqual([{ id: 'b', depth: 1, via: 'c' }]);
    expect(ancestors(g, 'c', 1)).toEqual([{ id: 'b', depth: 1, via: 'c' }]);
  });
});

describe('evidências e competências', () => {
  const g = mini();
  const events = (attempts: Attempt[], progress: Record<string, LessonProgress> = {}) => collectEvidence({ graph: g, attempts, progress, cards: {} });
  const state = (ev: EvidenceEvent[], concept: string, competence: (typeof COMPETENCES)[number]) => competenceState(concept, competence, ev).status;

  it('sem registro, nada é presumido', () => {
    expect(COMPETENCES.map((k) => state([], 'a', k))).toEqual(COMPETENCES.map(() => 'none'));
  });

  it('a habilidade da questão decide a competência; múltipla escolha não prova implementação', () => {
    const ev = events([attempt(T0, 'L1/c0a', ['a'], true), attempt(T0 + 1, 'L1/c0b', ['a'], true), attempt(T0 + 2, 'L1/chk', ['a'], true)]);
    expect(ev.map((e) => e.competence)).toEqual(['explain', 'interpret', 'predict']);
    expect(state(ev, 'a', 'implement')).toBe('none');
  });

  it('demonstrar pede dois acertos independentes em itens distintos; repetir a mesma questão não soma', () => {
    const a1 = attempt(T0, 'L1/c0a', ['a'], true);
    expect(state(events([a1]), 'a', 'explain')).toBe('emerging');
    expect(state(events([a1, { ...a1, at: T0 + DAY }]), 'a', 'explain')).toBe('emerging');
    expect(state(events([a1, attempt(T0 + 5, 'L1/m0', ['a'], true, 'mastery'), attempt(T0 + 9, 'L1/c0o', ['a'], true)]), 'a', 'explain')).toBe('emerging');
    // L1/m0 é de projeto (transferir); dois acertos de explicação em questões diferentes:
    const other = attempt(T0 + 10, 'L2/c0a', ['a'], true);
    expect(state(events([a1, other]), 'a', 'explain')).toBe('demonstrated');
  });

  it('acerto depois de errar a mesma questão não é independente', () => {
    const ev = events([attempt(T0, 'L1/c0a', ['a'], false), attempt(T0 + 1, 'L1/c0a', ['a'], true)]);
    const s = competenceState('a', 'explain', ev);
    expect(s.independentSuccesses).toBe(0);
    expect(s.assistedSuccesses).toBe(1);
    expect(s.status).toBe('emerging');
  });

  it('questão aberta é autoavaliação e nunca basta', () => {
    const ev = events([attempt(T0, 'L1/c0o', ['a'], true), attempt(T0 + 1, 'L2/c0o', ['a'], true)]);
    expect(ev.every((e) => !e.objective)).toBe(true);
    expect(state(ev, 'a', 'explain')).toBe('self');
  });

  it('evidências contraditórias: acerto e depois erro é frágil; só erros é dificuldade', () => {
    const ok = [attempt(T0, 'L1/c0a', ['a'], true), attempt(T0 + 1, 'L2/c0a', ['a'], true)];
    expect(state(events([...ok, attempt(T0 + 2, 'L1/m0', ['a'], false, 'mastery'), attempt(T0 + 3, 'L1/c1a', ['a'], false)]), 'a', 'explain')).toBe('fragile');
    expect(state(events([attempt(T0, 'L1/c0a', ['a'], false)]), 'a', 'explain')).toBe('emerging');
    expect(state(events([attempt(T0, 'L1/c0a', ['a'], false), attempt(T0 + 1, 'L2/c0a', ['a'], false)]), 'a', 'explain')).toBe('struggling');
    // Um acerto novo depois do erro volta a valer, mas a contagem de erros continua visível.
    const back = competenceState('a', 'explain', events([...ok, attempt(T0 + 2, 'L1/c1a', ['a'], false), attempt(T0 + 3, 'L2/c1a', ['a'], true)]));
    expect([back.status, back.objectiveFailures]).toEqual(['demonstrated', 1]);
  });

  it('exercício verificado sem dica e sem solução demonstra implementação; com ajuda ou sem registro, não', () => {
    const p = (record: LessonProgress['exercises'][string]): Record<string, LessonProgress> => ({ L1: { lessonId: 'L1', timeMs: 0, sectionsSeen: [], answers: {}, tasks: {}, masteryAttempts: [], exercises: { e1: record } } });
    expect(state(events([], p({ status: 'verified', at: T0, assist: { hints: 0, solution: false } })), 'a', 'implement')).toBe('demonstrated');
    expect(state(events([], p({ status: 'verified', at: T0, assist: { hints: 2, solution: false } })), 'a', 'implement')).toBe('emerging');
    expect(state(events([], p({ status: 'verified', at: T0 })), 'a', 'implement')).toBe('emerging'); // registro antigo
    expect(state(events([], p({ status: 'verified', at: T0, assist: { hints: 1, solution: true }, independent: true })), 'a', 'implement')).toBe('demonstrated');
    expect(state(events([], p({ status: 'self', at: T0, criteria: [true, true] })), 'a', 'implement')).toBe('self');
    expect(state(events([], p({ status: 'attempted', at: T0 })), 'a', 'implement')).toBe('none');
  });

  it('investigação do Workbench: previsão conferida e verificação em situação nova', () => {
    const ev = events([
      attempt(T0, 'workbench:memoria/pilha/i1#predict', ['c'], true, 'investigation'),
      attempt(T0 + 1, 'workbench:memoria/pilha/i1#verify', ['c'], true, 'investigation'),
      attempt(T0 + 2, 'workbench:memoria/pilha/i1#explain', ['c'], true, 'investigation'),
    ]);
    expect(ev.map((e) => `${e.competence}:${e.novel}`)).toEqual(['predict:false', 'investigate:true', 'transfer:true']);
  });

  it('cartões contam como recordar, sempre autoavaliado', () => {
    const ev = collectEvidence({ graph: g, attempts: [], progress: {}, cards: { 'L1/f1': reviewedCard('L1/f1', T0, ['good', 'good']) } });
    expect(ev.map((e) => [e.competence, e.objective])).toEqual([['recall', false]]);
    expect(state(ev, 'a', 'recall')).toBe('self');
  });

  it('questão removida do conteúdo não vira evidência, mas não quebra', () => {
    expect(events([attempt(T0, 'L1/sumiu', ['a'], true)])).toEqual([]);
  });

  it('o resultado não depende da ordem do registro', () => {
    const list = [attempt(T0 + 2, 'L2/c0a', ['a'], false), attempt(T0, 'L1/c0a', ['a'], true), attempt(T0 + 1, 'L1/c0b', ['a'], true)];
    expect(conceptCompetences(g, events(list))).toEqual(conceptCompetences(g, events([...list].reverse())));
  });
});

describe('retenção (relógio controlado)', () => {
  const ev = (at: number, success: boolean, conceptId = 'a'): EvidenceEvent => ({ conceptId, competence: 'explain', at, score: success ? 1 : 0, success, source: 'question', ref: `q${at}`, objective: true, independent: true, novel: false });

  it('primeiro acerto: em dia por 2 dias, vencida depois, muito atrasada após o dobro', () => {
    const e = [ev(T0, true)];
    expect(retentionOf('a', e, T0 + DAY).status).toBe('fresh');
    expect(retentionOf('a', e, T0 + 2 * DAY).status).toBe('due');
    expect(retentionOf('a', e, T0 + 4 * DAY).status).toBe('overdue');
  });

  it('recuperação espaçada cresce o intervalo; repetir no mesmo dia não', () => {
    expect(retentionOf('a', [ev(T0, true), ev(T0 + 60_000, true)], T0).intervalDays).toBe(2);
    const spaced = retentionOf('a', [ev(T0, true), ev(T0 + 2 * DAY, true), ev(T0 + 7 * DAY, true)], T0 + 7 * DAY);
    expect([spaced.intervalDays, spaced.spacedRetrievals]).toEqual([12.5, 2]);
  });

  it('erro depois do acerto pede reaprendizagem e encurta o intervalo', () => {
    const r = retentionOf('a', [ev(T0, true), ev(T0 + 2 * DAY, true), ev(T0 + 3 * DAY, false)], T0 + 3 * DAY);
    expect([r.status, r.intervalDays]).toEqual(['relearn', 1.3]);
  });

  it('ausência longa não apaga o histórico: a competência continua demonstrada, só a revisão vence', () => {
    const g = mini();
    const attempts = [attempt(T0, 'L1/c0a', ['a'], true), attempt(T0 + 1, 'L2/c0a', ['a'], true)];
    const evs = collectEvidence({ graph: g, attempts, progress: {}, cards: {} });
    const later = T0 + 400 * DAY;
    expect(competenceState('a', 'explain', evs).status).toBe('demonstrated');
    expect(retentions(['a'], evs, later).get('a')!.status).toBe('overdue');
  });

  it('autoavaliação não conta para a retenção', () => {
    expect(retentionOf('a', [{ ...ev(T0, true), objective: false }], T0).status).toBe('unseen');
  });
});

describe('diagnóstico de lacunas', () => {
  const g = mini();
  const model = (attempts: Attempt[], now = T0 + 10_000) => {
    const evs = collectEvidence({ graph: g, attempts, progress: {}, cards: {} });
    const comp = conceptCompetences(g, evs);
    const ret = retentions(g.order, evs, now);
    const sums = new Map(g.order.map((id) => [id, summarize(comp.get(id)!, ret.get(id)!)]));
    return diagnoseGaps(g, comp, sums, (id) => id.toUpperCase());
  };
  const failC = [attempt(T0, 'L2/c0a', ['c'], false), attempt(T0 + 1, 'L2/c0x', ['c'], false)];

  it('sem dificuldade demonstrada, nenhuma lacuna é inventada', () => {
    expect(model([])).toEqual([]);
    expect(model([attempt(T0, 'L1/c0a', ['a'], true)])).toEqual([]);
  });

  it('dificuldade em C: B sem evidência é hipótese direta; A, dois níveis acima, também', () => {
    const [gap] = model(failC);
    expect(gap.conceptId).toBe('c');
    expect(gap.candidates.map((x) => [x.conceptId, x.kind, x.depth])).toEqual([
      ['b', 'hypothesis', 1],
      ['a', 'hypothesis', 2],
    ]);
    expect(gap.candidates[0].why).toMatch(/Hipótese/);
  });

  it('pré-requisito demonstrado e em dia é descartado e corta a subida', () => {
    const okB = [attempt(T0, 'L1/c1a', ['b'], true), attempt(T0 + 1, 'L1/c1x', ['b'], true)];
    const [gap] = model([...okB, ...failC]);
    expect(gap.candidates).toEqual([]);
    expect(gap.ruledOut).toEqual(['b']);
  });

  it('pré-requisito demonstrado há muito tempo vira possível esquecimento; com erro próprio, dificuldade', () => {
    const okB = [attempt(T0 - 30 * DAY, 'L1/c1a', ['b'], true), attempt(T0 - 30 * DAY + 1, 'L1/c1x', ['b'], true)];
    expect(model([...okB, ...failC])[0].candidates[0]).toMatchObject({ conceptId: 'b', kind: 'forgotten' });
    const badB = [attempt(T0 - 5, 'L1/c1a', ['b'], false), attempt(T0 - 4, 'L1/c1x', ['b'], false)];
    expect(model([...badB, ...failC]).find((x) => x.conceptId === 'c')!.candidates[0]).toMatchObject({ conceptId: 'b', kind: 'difficulty' });
  });
});

describe('sessões de estudo', () => {
  const g = mini();
  const input = (over: Partial<Parameters<typeof buildModel>[0]> = {}) => ({ graph: g, lessons: miniLessons, path: ['L1', 'L2'], progress: {}, attempts: [], cards: {}, now: T0, ...over });

  it('intercala sem perder itens e sem dois seguidos da mesma chave quando há alternativa', () => {
    expect(interleave(['a1', 'a2', 'a3', 'b1', 'b2', 'c1'], (s) => s[0])).toEqual(['a1', 'b1', 'a2', 'b2', 'a3', 'c1']);
    expect(interleave(['a1', 'a2'], (s) => s[0])).toEqual(['a1', 'a2']);
  });

  it('o mesmo registro e o mesmo instante geram o mesmo plano', () => {
    for (const { mode } of SESSION_MODES) for (const minutes of SESSION_MINUTES) expect(planSession(buildModel(input()), mode, minutes)).toEqual(planSession(buildModel(input()), mode, minutes));
  });

  it('nunca passa do tempo escolhido, a não ser o primeiro item, marcado', () => {
    for (const { mode } of SESSION_MODES) {
      for (const minutes of SESSION_MINUTES) {
        const plan = planSession(buildModel(input({ progress: { L1: { lessonId: 'L1', timeMs: 0, sectionsSeen: ['s1'], answers: {}, exercises: {}, tasks: {}, masteryAttempts: [] } } })), mode, minutes);
        const exceeds = plan.items.filter((i) => i.exceeds);
        if (exceeds.length) expect(plan.items).toHaveLength(1);
        else expect(plan.estimated).toBeLessThanOrEqual(minutes);
        expect(plan.estimated).toBe(plan.items.reduce((s, i) => s + i.minutes, 0));
      }
    }
  });

  it('iniciante: começa pela primeira aula do percurso e não presume nada', () => {
    const plan = planSession(buildModel(input()), 'auto', 60);
    expect(plan.items[0]).toMatchObject({ kind: 'lesson', to: '/aula/L1' });
    expect(plan.items[0].reason).toMatch(/Nada é presumido/);
    expect(planSession(buildModel(input()), 'gaps', 30).notes[0]).toMatch(/Nenhuma dificuldade demonstrada/);
    expect(planSession(buildModel(input()), 'due', 30).items).toEqual([]);
  });

  it('com dificuldade, a sessão de lacunas aponta a seção do pré-requisito e depois volta ao conceito', () => {
    const studied = (id: string): LessonProgress => ({ lessonId: id, timeMs: 0, sectionsSeen: ['s1', 's2'], answers: {}, exercises: {}, tasks: {}, masteryAttempts: [] });
    const plan = planSession(buildModel(input({ progress: { L1: studied('L1'), L2: studied('L2') }, attempts: [attempt(T0 - 2, 'L2/c0a', ['c'], false), attempt(T0 - 1, 'L2/c0x', ['c'], false)] })), 'gaps', 60);
    expect(plan.items.map((i) => `${i.kind}:${i.concepts.join()}`)).toEqual(['gap:b', 'gap:a', 'retrieval:c']);
    expect(plan.items[0].to).toBe('/aula/L1#s2');
    expect(plan.items[0].title).toMatch(/^Hipótese de lacuna/);
  });

  it('recuperar aponta a prática cumulativa só quando ela tem questões do conceito; antes, a seção da aula', () => {
    const before = buildModel(input({ attempts: [attempt(T0, 'L1/c1a', ['b'], false)] }));
    expect(retrievalTarget(before, 'b')).toEqual({ to: '/aula/L1#s2', label: 'Rever a seção' });
    const studied: LessonProgress = { lessonId: 'L1', timeMs: 0, sectionsSeen: ['s1', 's2'], answers: {}, exercises: {}, tasks: {}, masteryAttempts: [] };
    const after = buildModel(input({ progress: { L1: studied }, attempts: [attempt(T0, 'L1/c1a', ['b'], false)] }));
    expect(retrievalTarget(after, 'b')).toEqual({ to: '/revisao?modo=cumulativo&conceitos=b', label: 'Recuperar' });
    // Aula sem verificação dentro das seções: as questões do conceito estão na compreensão.
    const noChecks = [lesson('L3', ['e'], { sections: [{ id: 's1', title: 'Problema', kind: 'problem', blocks: [] }] })];
    const g3 = buildGraph({ concepts: [C('e', [], 'L3')], lessons: noChecks, activities: [] });
    const m3 = buildModel({ graph: g3, lessons: noChecks, path: ['L3'], progress: {}, attempts: [], cards: {}, now: T0 });
    expect(retrievalTarget(m3, 'e')).toEqual({ to: '/aula/L3#compreensao', label: 'Responder na aula' });
  });

  it('revisões vencidas aparecem com o relógio, sem apagar o que foi demonstrado', () => {
    const studied: LessonProgress = { lessonId: 'L1', timeMs: 0, sectionsSeen: ['s1', 's2'], answers: {}, exercises: {}, tasks: {}, masteryAttempts: [] };
    const attempts = [attempt(T0, 'L1/c0a', ['a'], true), attempt(T0 + 1, 'L1/c0b', ['a'], true)];
    expect(planSession(buildModel(input({ progress: { L1: studied }, attempts, now: T0 + DAY })), 'due', 30).items).toEqual([]);
    const later = planSession(buildModel(input({ progress: { L1: studied }, attempts, now: T0 + 3 * DAY })), 'due', 30);
    expect(later.items.map((i) => i.kind)).toEqual(['retrieval']);
    expect(later.items[0].to).toBe('/revisao?modo=cumulativo&conceitos=a');
  });

  it('implementação: só exercícios de aulas estudadas e ainda não resolvidos sem ajuda', () => {
    const p = (exercises: LessonProgress['exercises']): Record<string, LessonProgress> => ({ L1: { lessonId: 'L1', timeMs: 0, sectionsSeen: ['s1', 's2'], answers: {}, exercises, tasks: {}, masteryAttempts: [] } });
    expect(planSession(buildModel(input()), 'implement', 60).items).toEqual([]);
    expect(planSession(buildModel(input({ progress: p({}) })), 'implement', 60).items.map((i) => i.id)).toEqual(['exercise:L1/e1']);
    expect(planSession(buildModel(input({ progress: p({ e1: { status: 'verified', at: T0, independent: true } }) })), 'implement', 60).items).toEqual([]);
    expect(planSession(buildModel(input({ progress: p({ e1: { status: 'verified', at: T0, assist: { hints: 1, solution: false } } }) })), 'implement', 60).items[0].reason).toMatch(/com ajuda/);
  });

  it('a estimativa maior que o tempo aparece marcada, com explicação', () => {
    const p: Record<string, LessonProgress> = { L1: { lessonId: 'L1', timeMs: 0, sectionsSeen: ['s1', 's2'], answers: {}, exercises: {}, tasks: {}, masteryAttempts: [] } };
    const plan = planSession(buildModel(input({ progress: p })), 'implement', 15);
    expect(plan.items).toEqual([expect.objectContaining({ exceeds: true, minutes: ESTIMATE.exercise })]);
    expect(plan.notes[0]).toMatch(/mais que os 15 min/);
  });
});

describe('perfis sintéticos sobre o conteúdo real (fixtures)', () => {
  const produced = allLessons.filter((l) => l.sections.length > 0);
  const graph = buildGraph({ concepts, lessons: produced, activities, path: recommendedPath });
  const run = (f: ReturnType<typeof beginner>, now = T0 + 30 * DAY) => buildModel({ graph, lessons: produced, path: recommendedPath, progress: f.progress, attempts: f.attempts, cards: f.cards, now });

  it('iniciante sem C++: nenhum conceito com evidência; a sessão começa pela introdução', () => {
    const m = run(beginner());
    expect([...m.summaries.values()].every((s) => s.status === 'none')).toBe(true);
    expect(m.gaps).toEqual([]);
    const plan = planSession(m, 'auto', 30);
    expect(plan.items[0].to).toBe(`/aula/${recommendedPath[0]}`);
  });

  it('desenvolvedor web: só os conceitos das aulas que ele respondeu têm evidência; implementação, nenhuma', () => {
    const intro = recommendedPath.slice(0, 3);
    const m = run(webDeveloper(produced, intro));
    const introConcepts = new Set(produced.filter((l) => intro.includes(l.id)).flatMap((l) => l.concepts));
    for (const [id, s] of m.summaries) {
      if (!introConcepts.has(id)) expect(s.status, id).toBe('none');
      expect(m.competences.get(id)!.byCompetence.implement.status, id).toBe('none');
    }
    expect([...introConcepts].some((id) => m.summaries.get(id)!.status === 'demonstrated')).toBe(true);
    // Ponteiros e ownership não foram estudados: nada presumido, e nada recomendado como revisão.
    expect(m.summaries.get('pointers')!.status).toBe('none');
    expect(planSession(m, 'due', 60).items.every((i) => i.concepts.every((c) => introConcepts.has(c)))).toBe(true);
  });
});

describe('recuperação dirigida', () => {
  const pq = (lessonId: string, id: string, concepts: string[]) => ({ lessonId, lessonTitle: lessonId, globalId: `${lessonId}/${id}`, weight: 1, question: q(id, concepts) });
  const pool = [pq('L1', 'x', ['a']), pq('L1', 'y', ['b']), pq('L2', 'z', ['a', 'c'])];

  it('filtra por conceito e tira o que foi acertado nas últimas 24 h, se sobrar outra', () => {
    expect(focusPool(pool, ['a'], [], T0).map((p) => p.globalId)).toEqual(['L1/x', 'L2/z']);
    expect(focusPool(pool, ['a'], [attempt(T0 - 1000, 'L1/x', ['a'], true)], T0).map((p) => p.globalId)).toEqual(['L2/z']);
    // Errar não tira a questão; acerto antigo também não.
    expect(focusPool(pool, ['a'], [attempt(T0 - 1000, 'L1/x', ['a'], false), attempt(T0 - 2 * DAY, 'L2/z', ['a'], true)], T0)).toHaveLength(2);
    // Se tudo foi acertado há pouco, ainda há o que praticar.
    expect(focusPool(pool, ['b'], [attempt(T0 - 1000, 'L1/y', ['b'], true)], T0).map((p) => p.globalId)).toEqual(['L1/y']);
    expect(focusPool(pool, [], [], T0)).toHaveLength(3);
  });
});
