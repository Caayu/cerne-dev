/**
 * Carrega os registros REAIS da plataforma (currículo, aulas, conceitos, laboratórios, atividades, pacotes instalados)
 * pelo carregador SSR do Vite, que entende TSX e os aliases do projeto. Nada é servido: o servidor não abre porta.
 */
import type { Area, Concept, Lesson } from '../../src/content/schema.ts';
import type { ContentPackage } from '../../src/content/packages/format.ts';
import type { ContentRevision } from '../../src/content/revisions/format.ts';
import type { Materialize } from '../../src/content/revisions/apply.ts';
import { contextFrom, type PlatformRegistries } from '../../src/content/packages/context.ts';
import type { ValidationContext } from '../../src/content/packages/validate.ts';

export interface Platform extends PlatformRegistries {
  areas: Area[];
  lessons: Lesson[];
  concepts: Concept[];
  recommendedPath: string[];
  labs: { id: string; lessonId: string; title: string }[];
  activities: { kind: string; id: string; title: string; concepts: string[] }[];
  packages: ContentPackage[];
  /** Aulas escritas em TypeScript, sem revisões: a base de uma revisão. */
  authored: Lesson[];
  /** Revisões instaladas, na ordem do lock. */
  revisions: ContentRevision[];
  /** Desenha uma figura declarativa (React). */
  materialize: Materialize;
  baseline: { unreal: string; cpp: string; verifiedOn: string };
  ctx: ValidationContext;
}

export type PlatformLoader = (root: string) => Promise<Platform>;

export const loadPlatform: PlatformLoader = async (root) => {
  const { createServer } = await import('vite');
  const server = await createServer({ root, logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' });
  try {
    const load = (path: string) => server.ssrLoadModule(path) as Promise<Record<string, unknown>>;
    const curriculum = await load('/src/content/curriculum.ts');
    const lessons = await load('/src/content/lessons/index.ts');
    const concepts = await load('/src/content/concepts.ts');
    const labs = await load('/src/labs/registry.ts');
    const activities = await load('/src/content/activities.ts');
    const installed = await load('/src/content/packages/installed.ts');
    const baseline = await load('/src/content/baseline.ts');
    const career = await load('/src/content/career.ts');
    const revised = await load('/src/content/revisions/revised.ts');
    const materialize = await load('/src/content/packages/materialize.tsx');
    const versions = baseline.baseline as { unreal: { version: string }; cpp: { standard: string }; verifiedOn: string };
    const r = {
      areas: curriculum.areas as Area[],
      stubs: curriculum.allStubs as Platform['stubs'],
      recommendedPath: curriculum.recommendedPath as string[],
      lessons: lessons.lessons as Lesson[],
      concepts: concepts.concepts as Concept[],
      labs: (labs.labs as Platform['labs']).map(({ id, lessonId, title }) => ({ id, lessonId, title })),
      activities: activities.activities as Platform['activities'],
      packages: installed.installedPackages as ContentPackage[],
      interview: (career.interviewQuestions as { id: string }[]).map(({ id }) => ({ id })),
      unrealVersion: versions.unreal.version,
      authored: lessons.authoredLessons as Lesson[],
      revisions: revised.installedRevisions as ContentRevision[],
      materialize: materialize.figureComponent as Materialize,
      baseline: { unreal: versions.unreal.version, cpp: versions.cpp.standard, verifiedOn: versions.verifiedOn },
    };
    return { ...r, ctx: contextFrom(r) };
  } finally {
    await server.close();
  }
};
