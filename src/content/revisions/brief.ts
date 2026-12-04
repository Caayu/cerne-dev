/**
 * O dossiê de uma aula para quem vai escrever a revisão (`content export`): a aula como dados, os hashes de tudo o que
 * pode ser substituído, o que o currículo e o grafo de conceitos dizem dela e o que a rubrica estrutural acha que falta.
 * Puro.
 */
import type { Concept, Lesson } from '../schema.ts';
import { auditLesson } from '../audit/rubric.ts';
import { BRIEF_FORMAT } from './format.ts';
import { fingerprints, lessonView, type Digest } from './view.ts';

export interface BriefInput {
  lesson: Lesson;
  authored: Lesson;
  /** Todas as aulas como estão hoje, para os termos que já existem. */
  lessons: Lesson[];
  concepts: Concept[];
  stubs: { id: string; title: string; outcome: string; tier: string; layers: string[]; requires?: string[]; areaId: string }[];
  labs: { id: string; lessonId: string; title: string }[];
  activities: { kind: string; id: string; title: string; concepts: string[] }[];
  baseline: { unreal: string; cpp: string; verifiedOn: string };
  /** Revisões já aplicadas a esta aula, em ordem. */
  revisedBy: string[];
  digest: Digest;
}

export function lessonBrief(input: BriefInput) {
  const { lesson, authored } = input;
  const view = lessonView(lesson, authored);
  const own = new Set(lesson.concepts);
  const audit = auditLesson(lesson);
  const stub = input.stubs.find((s) => s.id === lesson.id);
  const required = input.concepts.filter((c) => own.has(c.id)).flatMap((c) => c.requires).filter((id) => !own.has(id));
  return {
    format: BRIEF_FORMAT,
    version: 1,
    lessonId: lesson.id,
    baseline: input.baseline,
    revisedBy: input.revisedBy,
    curriculum: stub,
    concepts: input.concepts.filter((c) => own.has(c.id)).map(({ id, name, summary, requires }) => ({ id, name, summary, requires })),
    /** Conceitos de aulas anteriores que estes exigem: já podem ser usados sem explicação. */
    priorConcepts: input.concepts.filter((c) => required.includes(c.id)).map(({ id, name, lessonId }) => ({ id, name, lessonId })),
    structuralAudit: { score: audit.score, findings: audit.criteria.flatMap((c) => c.findings.map((f) => `${c.id}: ${f}`)), concepts: audit.concepts },
    labs: input.labs.filter((l) => l.lessonId === lesson.id).map(({ id, title }) => ({ id, title })),
    /** Para blocos `activity`: primeiro as ligadas a conceitos desta aula, depois as demais que existem. */
    activities: input.activities.filter((a) => a.concepts.some((c) => own.has(c))).map(({ kind, id, title }) => ({ kind, id, title })),
    otherActivities: input.activities.filter((a) => !a.concepts.some((c) => own.has(c))).map(({ kind, id, title }) => ({ kind, id, title })),
    /** Para `[[id]]`: termos de outras aulas, que não podem ser redefinidos. */
    glossaryElsewhere: input.lessons.filter((l) => l.id !== lesson.id).flatMap((l) => l.glossary.map((t) => `${t.id} — ${t.term}`)),
    /** Copie para `expects` o hash de cada alvo que a revisão substituir. */
    expects: fingerprints(view, input.digest),
    lesson: view,
  };
}
