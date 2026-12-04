/**
 * Inventário e cobertura do conteúdo — puros, calculados dos registros reais. Servem à revisão editorial: o que existe,
 * de quem é, e onde o currículo ainda está raso. Só contam; não julgam qualidade.
 */
import type { Area, Block, Concept, Lesson } from '../schema.ts';

export interface LessonInventory {
  id: string;
  areaId: string;
  title: string;
  tier: string;
  owner: string;
  duration: number;
  sections: number;
  figures: number;
  labs: string[];
  activities: string[];
  codeSamples: number;
  checks: number;
  comprehension: number;
  mastery: number;
  exercises: { cpp: number; unreal: number; withTestCases: number };
  fieldPractice: { unreal: number; toolchain: number };
  challenges: { total: number; open: number };
  flashcards: number;
  glossary: number;
  references: { total: number; epic: number; cppreference: number; other: number };
  concepts: string[];
}

export interface Inventory {
  format: 'cerne-content-inventory';
  version: 1;
  generatedAt: string;
  lessons: LessonInventory[];
  concepts: { id: string; lessonId: string; owner: string }[];
  packages: { id: string; release: string; lessons: string[] }[];
}

const blocks = (l: Lesson): Block[] => l.sections.flatMap((s) => s.blocks);

export function inventory(lessons: Lesson[], concepts: Concept[], owners: { lesson: (id: string) => string; concept: (id: string) => string }, packages: { id: string; release: string; lessons: { id: string }[] }[], now: string): Inventory {
  return {
    format: 'cerne-content-inventory',
    version: 1,
    generatedAt: now,
    lessons: lessons.map((l) => {
      const b = blocks(l);
      return {
        id: l.id,
        areaId: l.areaId,
        title: l.title,
        tier: l.tier,
        owner: owners.lesson(l.id),
        duration: l.duration,
        sections: l.sections.length,
        figures: b.filter((x) => x.type === 'figure').length,
        labs: b.flatMap((x) => (x.type === 'lab' ? [x.labId] : [])),
        activities: b.flatMap((x) => (x.type === 'activity' ? [`${x.kind}:${x.id}`] : [])),
        codeSamples: b.filter((x) => x.type === 'code' || x.type === 'compare').length,
        checks: b.filter((x) => x.type === 'check').length,
        comprehension: l.comprehension.length,
        mastery: l.mastery.length,
        exercises: {
          cpp: l.exercises.filter((e) => e.target === 'cpp').length,
          unreal: l.exercises.filter((e) => e.target === 'unreal').length,
          withTestCases: l.exercises.filter((e) => e.testCases?.length).length,
        },
        fieldPractice: { unreal: l.unrealTasks.filter((t) => (t.env ?? 'unreal') === 'unreal').length, toolchain: l.unrealTasks.filter((t) => t.env === 'toolchain').length },
        challenges: { total: l.challenges.length, open: l.challenges.filter((c) => c.open).length },
        flashcards: l.flashcards.length,
        glossary: l.glossary.length,
        references: {
          total: l.references.length,
          epic: l.references.filter((r) => r.source === 'Epic').length,
          cppreference: l.references.filter((r) => r.source === 'cppreference').length,
          other: l.references.filter((r) => r.source !== 'Epic' && r.source !== 'cppreference').length,
        },
        concepts: l.concepts,
      };
    }),
    concepts: concepts.map((c) => ({ id: c.id, lessonId: c.lessonId, owner: owners.concept(c.id) })),
    packages: packages.map((p) => ({ id: p.id, release: p.release, lessons: p.lessons.map((l) => l.id) })),
  };
}

export interface ConceptCoverage {
  id: string;
  lessonId: string;
  comprehension: number;
  mastery: number;
  checks: number;
  exercises: number;
  flashcards: number;
  activities: number;
  /** Faltas que o portão não pega, mas um revisor deve ver. */
  gaps: string[];
}

export interface AreaCoverage {
  id: string;
  number: number;
  title: string;
  produced: number;
  planned: number;
  /** Camadas de profundidade declaradas pelas aulas produzidas da área (das dez). */
  layers: string[];
  missingLayers: string[];
}

export interface Coverage {
  format: 'cerne-content-coverage';
  version: 1;
  generatedAt: string;
  totals: { areas: number; stubs: number; produced: number; concepts: number; conceptsWithGaps: number };
  areas: AreaCoverage[];
  concepts: ConceptCoverage[];
}

const LAYERS = ['fundamentos', 'algoritmos', 'cpp-padrao', 'unreal', 'internals', 'tradeoffs', 'custos', 'diagnostico', 'producao', 'qualidade'];

export function coverage(areas: Area[], lessons: Lesson[], concepts: Concept[], activities: { concepts: string[] }[], now: string): Coverage {
  const produced = new Map(lessons.map((l) => [l.id, l]));
  const count = (pick: (l: Lesson) => { concepts: string[] }[], id: string) => lessons.reduce((n, l) => n + pick(l).filter((q) => q.concepts.includes(id)).length, 0);
  const conceptRows: ConceptCoverage[] = concepts.map((c) => {
    const row = {
      id: c.id,
      lessonId: c.lessonId,
      comprehension: count((l) => l.comprehension, c.id),
      mastery: count((l) => l.mastery, c.id),
      checks: count((l) => blocks(l).flatMap((b) => (b.type === 'check' ? [b.question] : [])), c.id),
      exercises: count((l) => l.exercises, c.id),
      flashcards: count((l) => l.flashcards, c.id),
      activities: activities.filter((a) => a.concepts.includes(c.id)).length,
    };
    const gaps: string[] = [];
    if (row.mastery < 2) gaps.push('menos de 2 questões de domínio: uma demonstração exige 2 acertos independentes');
    if (row.exercises === 0) gaps.push('nenhum exercício de programação');
    if (row.flashcards === 0) gaps.push('nenhum flashcard: a revisão espaçada não o alcança');
    if (row.checks === 0) gaps.push('nenhuma verificação rápida dentro das seções');
    return { ...row, gaps };
  });
  const areaRows: AreaCoverage[] = areas.map((a) => {
    const done = a.lessons.filter((s) => produced.has(s.id));
    const layers = [...new Set(done.flatMap((s) => produced.get(s.id)?.layers ?? []))];
    return { id: a.id, number: a.number, title: a.title, produced: done.length, planned: a.lessons.length - done.length, layers: LAYERS.filter((x) => layers.includes(x as never)), missingLayers: LAYERS.filter((x) => !layers.includes(x as never)) };
  });
  return {
    format: 'cerne-content-coverage',
    version: 1,
    generatedAt: now,
    totals: {
      areas: areas.length,
      stubs: areas.reduce((n, a) => n + a.lessons.length, 0),
      produced: lessons.length,
      concepts: concepts.length,
      conceptsWithGaps: conceptRows.filter((c) => c.gaps.length).length,
    },
    areas: areaRows,
    concepts: conceptRows,
  };
}
