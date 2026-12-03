import { describe, expect, it } from 'vitest';
import type { Question } from '@/content/schema';
import { getLesson, lessons } from '@/content/lessons';
import { recommendedPath } from '@/content/curriculum';
import { grade, isAnswered, normalizeAnswer, shuffled } from './grading';
import { DAY, isDue, isRetained, newCard, review } from './srs';
import { conceptStrengths, emptyProgress, evidence, levelOf, masteredByDiagnostic, type Attempt, type LessonProgress } from './mastery';
import { cumulativePool, drawCumulative, dueCards, formatDuration, recentDays, recommend } from './recommend';

const base = { id: 'q', concepts: ['c'], skill: 'explain' as const, prompt: 'p', explanation: 'e' };

describe('correção', () => {
  it('escolha única: só a alternativa correta pontua', () => {
    const q: Question = { ...base, kind: 'choice', options: [{ text: 'a' }, { text: 'b', correct: true }] };
    expect(grade(q, { kind: 'choice', index: 1 })).toEqual({ score: 1, correct: true });
    expect(grade(q, { kind: 'choice', index: 0 })).toEqual({ score: 0, correct: false });
  });

  it('múltipla: crédito parcial desconta marcações erradas e nunca conta como acerto', () => {
    const q: Question = { ...base, kind: 'multi', options: [{ text: 'a', correct: true }, { text: 'b', correct: true }, { text: 'c' }] };
    expect(grade(q, { kind: 'multi', indices: [0, 1] })).toEqual({ score: 1, correct: true });
    expect(grade(q, { kind: 'multi', indices: [0] })).toEqual({ score: 0.5, correct: false });
    expect(grade(q, { kind: 'multi', indices: [0, 2] })).toEqual({ score: 0, correct: false });
    expect(grade(q, { kind: 'multi', indices: [0, 1, 2] }).correct).toBe(false);
  });

  it('previsão: ignora caixa, espaços e pontuação final', () => {
    const q: Question = { ...base, kind: 'predict', accept: ['LNK2019', '42'] };
    expect(grade(q, { kind: 'predict', text: '  lnk2019. ' }).correct).toBe(true);
    expect(grade(q, { kind: 'predict', text: '43' }).correct).toBe(false);
    expect(normalizeAnswer(' A   b; ')).toBe('a b');
  });

  it('ordenação: só a ordem exata é acerto', () => {
    const q: Question = { ...base, kind: 'order', items: ['a', 'b', 'c', 'd'] };
    expect(grade(q, { kind: 'order', items: ['a', 'b', 'c', 'd'] })).toEqual({ score: 1, correct: true });
    const partial = grade(q, { kind: 'order', items: ['a', 'b', 'd', 'c'] });
    expect(partial.correct).toBe(false);
    expect(partial.score).toBe(0.25);
    expect(isAnswered(q, { kind: 'order', items: ['b', 'a', 'c', 'd'], touched: false })).toBe(false);
    expect(isAnswered(q, { kind: 'order', items: ['b', 'a', 'c', 'd'], touched: true })).toBe(true);
  });

  it('linhas: apontar linha inocente custa pontos', () => {
    const q: Question = { ...base, kind: 'lines', code: { code: 'a\nb\nc' }, correctLines: [2] };
    expect(grade(q, { kind: 'lines', lines: [2] }).correct).toBe(true);
    expect(grade(q, { kind: 'lines', lines: [2, 3] })).toEqual({ score: 0, correct: false });
  });

  it('aberta: acerto exige 75% da rubrica e um mínimo de texto', () => {
    const q: Question = { ...base, kind: 'open', rubric: ['1', '2', '3', '4'], modelAnswer: 'm' };
    expect(grade(q, { kind: 'open', text: 'x', rubric: [true, true, true, false] })).toEqual({ score: 0.75, correct: true });
    expect(grade(q, { kind: 'open', text: 'x', rubric: [true, true, false, false] }).correct).toBe(false);
    expect(isAnswered(q, { kind: 'open', text: 'curta', rubric: [] })).toBe(false);
    expect(isAnswered(q, { kind: 'open', text: 'uma resposta com mais de vinte caracteres', rubric: [] })).toBe(true);
  });

  it('formato de resposta diferente do da questão não pontua', () => {
    const q: Question = { ...base, kind: 'choice', options: [{ text: 'a', correct: true }] };
    expect(grade(q, { kind: 'predict', text: 'a' })).toEqual({ score: 0, correct: false });
  });

  it('embaralhamento é determinístico e preserva os itens', () => {
    const items = ['a', 'b', 'c', 'd', 'e', 'f'];
    expect(shuffled(items, 7)).toEqual(shuffled(items, 7));
    expect([...shuffled(items, 7)].sort()).toEqual(items);
    expect(items).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  });
});

describe('repetição espaçada', () => {
  const t0 = 1_700_000_000_000;

  it('cartão novo vence imediatamente', () => {
    expect(isDue(newCard('a', t0), t0)).toBe(true);
  });

  it('acertos sucessivos espaçam o cartão; "bom" cresce pela facilidade', () => {
    let card = newCard('a', t0);
    card = review(card, 'good', t0);
    expect(card.interval).toBe(1);
    expect(isDue(card, t0 + DAY - 1)).toBe(false);
    expect(isDue(card, t0 + DAY)).toBe(true);
    card = review(card, 'good', t0 + DAY);
    expect(card.interval).toBe(3);
    card = review(card, 'good', t0 + 4 * DAY);
    expect(card.interval).toBe(7.5);
    expect(isRetained(card)).toBe(true);
  });

  it('errar reinicia o cartão, reduz a facilidade e conta um lapso', () => {
    let card = review(review(newCard('a', t0), 'good', t0), 'good', t0 + DAY);
    card = review(card, 'again', t0 + 5 * DAY);
    expect(card.reps).toBe(0);
    expect(card.interval).toBe(0);
    expect(card.lapses).toBe(1);
    expect(card.ease).toBe(2.3);
    expect(card.due).toBe(t0 + 5 * DAY + 10 * 60 * 1000);
  });

  it('errar um cartão nunca acertado não conta lapso; facilidade tem piso', () => {
    let card = newCard('a', t0);
    for (let i = 0; i < 10; i++) card = review(card, 'again', t0 + i);
    expect(card.lapses).toBe(0);
    expect(card.ease).toBe(1.3);
  });
});

describe('modelo de domínio', () => {
  const lesson = getLesson('cpp-build-pipeline')!;
  const all = (score: number): LessonProgress['answers'] =>
    Object.fromEntries(lesson.comprehension.map((q) => [q.id, { score, correct: score === 1, at: 1, attempts: 1 }]));
  const practiced = (): Pick<LessonProgress, 'exercises' | 'tasks'> => ({
    exercises: Object.fromEntries(lesson.exercises.map((e) => [e.id, { status: 'verified' as const, at: 1 }])),
    tasks: Object.fromEntries(lesson.unrealTasks.map((t) => [t.id, { evidence: t.evidence.map(() => true), at: 1 }])),
  });

  it('abrir a aula não gera nível algum', () => {
    expect(levelOf(lesson, undefined)).toBe('none');
    expect(levelOf(lesson, { ...emptyProgress(lesson.id), startedAt: 1, timeMs: 60_000 })).toBe('none');
  });

  it('percorrer todas as seções marca apenas "estudada"', () => {
    const p = { ...emptyProgress(lesson.id), sectionsSeen: lesson.sections.map((s) => s.id) };
    expect(levelOf(lesson, p)).toBe('studied');
    expect(levelOf(lesson, { ...p, sectionsSeen: p.sectionsSeen.slice(1) })).toBe('started');
  });

  it('"compreendida" exige todas as questões respondidas com ≥ 80%', () => {
    const seen = { ...emptyProgress(lesson.id), sectionsSeen: lesson.sections.map((s) => s.id) };
    expect(levelOf(lesson, { ...seen, answers: all(1) })).toBe('understood');
    expect(levelOf(lesson, { ...seen, answers: all(0.5) })).toBe('studied');
    const partial = all(1);
    delete partial[lesson.comprehension[0].id];
    expect(evidence(lesson, { ...seen, answers: partial }).understood.done).toBe(false);
  });

  it('"praticada" exige exercícios concluídos e práticas de campo evidenciadas', () => {
    const p = { ...emptyProgress(lesson.id), sectionsSeen: lesson.sections.map((s) => s.id), answers: all(1), ...practiced() };
    expect(levelOf(lesson, p)).toBe('practiced');

    const firstExercise = lesson.exercises[0];
    const attempted = { ...p, exercises: { ...p.exercises, [firstExercise.id]: { status: 'attempted' as const, at: 1 } } };
    expect(levelOf(lesson, attempted)).toBe('understood');

    const selfPartial = { ...p, exercises: { ...p.exercises, [firstExercise.id]: { status: 'self' as const, at: 1, criteria: [true] } } };
    expect(evidence(lesson, selfPartial).practiced.done).toBe(firstExercise.requirements.length <= 1);

    const selfFull = { ...p, exercises: { ...p.exercises, [firstExercise.id]: { status: 'self' as const, at: 1, criteria: firstExercise.requirements.map(() => true) } } };
    expect(evidence(lesson, selfFull).practiced.done).toBe(true);
  });

  it('"dominada" depende da avaliação mais recente, não da melhor', () => {
    const p = { ...emptyProgress(lesson.id), ...practiced(), answers: all(1), sectionsSeen: lesson.sections.map((s) => s.id) };
    const pass = { at: 1, score: 0.9, byConcept: {}, diagnostic: false };
    const fail = { at: 2, score: 0.6, byConcept: {}, diagnostic: false };
    expect(levelOf(lesson, { ...p, masteryAttempts: [pass] })).toBe('mastered');
    expect(levelOf(lesson, { ...p, masteryAttempts: [pass, fail] })).toBe('practiced');
  });

  it('diagnóstico aprovado domina a aula sem as demais evidências', () => {
    const p = { ...emptyProgress(lesson.id), masteryAttempts: [{ at: 1, score: 0.9, byConcept: {}, diagnostic: true }] };
    expect(levelOf(lesson, p)).toBe('mastered');
    expect(masteredByDiagnostic(lesson, p)).toBe(true);
  });

  it('força por conceito pondera as tentativas recentes', () => {
    const attempt = (at: number, score: number): Attempt => ({ at, lessonId: 'l', questionId: `l/q${at}`, concepts: ['linking'], score, correct: score === 1, context: 'comprehension' });
    const improving = conceptStrengths([attempt(1, 0), attempt(2, 0), attempt(3, 1), attempt(4, 1)], ['linking', 'preprocessor']);
    const worsening = conceptStrengths([attempt(1, 1), attempt(2, 1), attempt(3, 0), attempt(4, 0)], ['linking']);
    expect(improving.get('linking')!.strength).toBeGreaterThan(0.6);
    expect(worsening.get('linking')!.strength).toBeLessThan(0.4);
    expect(worsening.get('linking')!.status).toBe('weak');
    expect(improving.get('preprocessor')!.status).toBe('unknown');
    expect(conceptStrengths([attempt(1, 0)], ['linking']).get('linking')!.status).toBe('developing');
  });
});

describe('recomendações', () => {
  const now = 1_700_000_000_000;
  const snapshot = (over: Partial<Parameters<typeof recommend>[0]> = {}) => ({
    lessons,
    path: recommendedPath,
    progress: {},
    attempts: [],
    cards: {},
    conceptNames: { linking: 'Linking' },
    now,
    ...over,
  });

  it('sem progresso, recomenda apenas começar pela primeira aula da trilha', () => {
    const recs = recommend(snapshot());
    expect(recs).toHaveLength(1);
    expect(recs[0].kind).toBe('start');
    expect(recs[0].lessonId).toBe(recommendedPath[0]);
  });

  it('aula em andamento aparece com a evidência que falta', () => {
    const first = getLesson(recommendedPath[0])!;
    const progress = { [first.id]: { ...emptyProgress(first.id), sectionsSeen: [first.sections[0].id] } };
    const recs = recommend(snapshot({ progress }));
    const cont = recs.find((r) => r.kind === 'continue')!;
    expect(cont.lessonId).toBe(first.id);
    expect(cont.to).toBe(`/aula/${first.id}#${first.sections[1].id}`);
  });

  it('cartões vencidos vêm antes de conteúdo novo', () => {
    const cards = { a: newCard('a', now - 2 * DAY), b: { ...newCard('b', now), due: now + DAY } };
    expect(dueCards(cards, now).map((c) => c.id)).toEqual(['a']);
    expect(recommend(snapshot({ cards }))[0].kind).toBe('review');
  });

  it('conceito fraco gera recomendação de reforço', () => {
    const attempts: Attempt[] = [1, 2, 3].map((at) => ({ at, lessonId: 'l', questionId: `l/${at}`, concepts: ['linking'], score: 0, correct: false, context: 'comprehension' }));
    expect(recommend(snapshot({ attempts })).some((r) => r.kind === 'reinforce')).toBe(true);
  });

  it('prática cumulativa só usa aulas estudadas e esconde a avaliação de domínio até a aula ser dominada', () => {
    const first = getLesson(recommendedPath[0])!;
    expect(cumulativePool({ lessons, progress: {}, attempts: [], now })).toHaveLength(0);

    const studied = { [first.id]: { ...emptyProgress(first.id), sectionsSeen: first.sections.map((s) => s.id) } };
    const pool = cumulativePool({ lessons, progress: studied, attempts: [], now });
    const masteryIds = new Set(first.mastery.map((q) => `${first.id}/${q.id}`));
    expect(pool.length).toBeGreaterThanOrEqual(first.comprehension.length);
    expect(pool.some((q) => masteryIds.has(q.globalId))).toBe(false);

    const mastered = { [first.id]: { ...studied[first.id], masteryAttempts: [{ at: 1, score: 1, byConcept: {}, diagnostic: false }] } };
    expect(cumulativePool({ lessons, progress: mastered, attempts: [], now }).some((q) => masteryIds.has(q.globalId))).toBe(true);
  });

  it('questão errada pesa mais no sorteio que questão acertada há pouco', () => {
    const first = getLesson(recommendedPath[0])!;
    const progress = { [first.id]: { ...emptyProgress(first.id), sectionsSeen: first.sections.map((s) => s.id) } };
    const [q1, q2] = first.comprehension;
    const attempts: Attempt[] = [
      { at: now - 1000, lessonId: first.id, questionId: `${first.id}/${q1.id}`, concepts: q1.concepts, score: 0, correct: false, context: 'comprehension' },
      { at: now - 1000, lessonId: first.id, questionId: `${first.id}/${q2.id}`, concepts: q2.concepts.filter((c) => !q1.concepts.includes(c)), score: 1, correct: true, context: 'comprehension' },
    ];
    const pool = cumulativePool({ lessons, progress, attempts, now });
    const w = (id: string) => pool.find((p) => p.globalId === `${first.id}/${id}`)!.weight;
    expect(w(q1.id)).toBeGreaterThan(w(q2.id));
  });

  it('sorteio não repete questões e é determinístico', () => {
    const pool = Array.from({ length: 10 }, (_, i) => ({ lessonId: 'l', lessonTitle: 'L', question: { ...base, id: `q${i}`, kind: 'predict', accept: ['x'] } as Question, globalId: `l/q${i}`, weight: 1 + i }));
    const a = drawCumulative(pool, 6, 42);
    expect(new Set(a.map((q) => q.globalId)).size).toBe(6);
    expect(drawCumulative(pool, 6, 42).map((q) => q.globalId)).toEqual(a.map((q) => q.globalId));
    expect(drawCumulative(pool, 50, 1)).toHaveLength(10);
  });

  it('histórico inclui dias sem estudo e formata durações', () => {
    const keyOf = (t: number) => new Date(t).toISOString().slice(0, 10);
    const days = recentDays({ [keyOf(now)]: { ms: 90 * 60000, questions: 3, reviews: 1 } }, 7, now, keyOf);
    expect(days).toHaveLength(7);
    expect(days[6].ms).toBe(90 * 60000);
    expect(days[0].ms).toBe(0);
    expect(formatDuration(90 * 60000)).toBe('1 h 30 min');
    expect(formatDuration(0)).toBe('0 min');
    expect(formatDuration(20_000)).toBe('< 1 min');
  });
});
