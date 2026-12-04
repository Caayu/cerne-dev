/**
 * Contexto de validação a partir dos registros reais da plataforma — puro. O CLI chama com os módulos carregados pelo
 * Vite; os testes, com os importados pelo Vitest. Assim os dois validam contra a mesma coisa.
 */
import type { Concept, LessonStub, Tier } from '../schema.ts';
import type { ContentPackage } from './format.ts';
import type { ValidationContext } from './validate.ts';

export interface PlatformRegistries {
  stubs: (LessonStub & { areaId: string })[];
  lessons: { id: string; glossary: { id: string }[] }[];
  concepts: Concept[];
  labs: { id: string }[];
  activities: { kind: string; id: string }[];
  interview: { id: string }[];
  packages: ContentPackage[];
  unrealVersion: string;
}

export const AUTHORED = 'authored';

export function contextFrom(r: PlatformRegistries): ValidationContext {
  const lessonPkg = new Map(r.packages.flatMap((p) => p.lessons.map((l) => [l.id, p.id] as const)));
  const conceptPkg = new Map(r.packages.flatMap((p) => p.concepts.map((c) => [c.id, p.id] as const)));
  const labPkg = new Map(r.packages.flatMap((p) => p.labs.map((l) => [l.id, p.id] as const)));
  const interviewPkg = new Map(r.packages.flatMap((p) => p.interview.map((q) => [q.id, p.id] as const)));
  const lessonOwner = new Map(r.lessons.map((l) => [l.id, lessonPkg.get(l.id) ?? AUTHORED]));
  return {
    stubs: new Map(r.stubs.map((s) => [s.id, { areaId: s.areaId, title: s.title, tier: s.tier as Tier, requires: s.requires ?? [] }])),
    lessonOwner,
    concepts: r.concepts.map((c) => ({ id: c.id, lessonId: c.lessonId, owner: conceptPkg.get(c.id) ?? AUTHORED })),
    labOwner: new Map(r.labs.map((l) => [l.id, labPkg.get(l.id) ?? AUTHORED])),
    termOwner: new Map(r.lessons.flatMap((l) => l.glossary.map((t) => [t.id, lessonOwner.get(l.id) ?? AUTHORED] as const))),
    activities: new Set(r.activities.map((a) => `${a.kind}:${a.id}`)),
    interviewOwner: new Map(r.interview.map((q) => [q.id, interviewPkg.get(q.id) ?? AUTHORED])),
    unrealVersion: r.unrealVersion,
  };
}
