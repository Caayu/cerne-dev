/**
 * A aula como DADOS: cada figura vira referência (`keep`) ou a especificação declarativa. É o que `content export`
 * entrega a quem escreve a revisão, o formato que uma revisão aceita de volta, e a base dos hashes de conflito. Puro; o
 * hash é injetado (`digest`: SHA-256 em hexadecimal).
 */
import type { Block, Lesson } from '../schema.ts';
import { figureRefs, type DeclaredFigure } from './apply.ts';
import { FIELD_TARGETS, ITEM_COLLECTIONS, type RevisionBlock, type RevisionSection } from './format.ts';

export type Digest = (text: string) => string;

export type LessonView = Omit<Lesson, 'sections'> & { sections: RevisionSection[] };

export function lessonView(lesson: Lesson, authored: Lesson): LessonView {
  const refOf = new Map<unknown, string[]>();
  for (const [ref, b] of figureRefs(authored)) refOf.set(b.render, [...(refOf.get(b.render) ?? []), ref]);
  const used = new Map<unknown, number>();
  const view = (b: Block): RevisionBlock => {
    if (b.type !== 'figure') return b;
    const { render, ...rest } = b;
    const refs = refOf.get(render);
    if (refs) {
      // O mesmo componente em dois lugares: cada ocorrência recebe a sua referência.
      const n = used.get(render) ?? 0;
      used.set(render, n + 1);
      const { type, ...text } = rest;
      return { type, keep: refs[Math.min(n, refs.length - 1)], ...text };
    }
    const spec = (render as DeclaredFigure).figureSpec;
    if (!spec) throw new Error(`${lesson.id}: figura sem origem conhecida`);
    const { type, ...text } = rest;
    return { type, figure: spec, ...text };
  };
  return { ...lesson, sections: lesson.sections.map((s) => ({ ...s, blocks: s.blocks.map(view) })) };
}

/** JSON com chaves ordenadas e sem `undefined`: o mesmo conteúdo dá o mesmo texto, em qualquer sistema. */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object')
    return `{${Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
      .join(',')}}`;
  return JSON.stringify(value) ?? 'null';
}

/** Alvo → o que está lá hoje. Os alvos são os nomes usados em `expects`. */
export function targetsOf(view: LessonView): Map<string, unknown> {
  const out = new Map<string, unknown>();
  for (const field of FIELD_TARGETS) out.set(field, view[field]);
  out.set('sectionOrder', view.sections.map((s) => s.id));
  for (const s of view.sections) out.set(`sections/${s.id}`, s);
  for (const collection of ITEM_COLLECTIONS) for (const item of view[collection] as { id: string }[]) out.set(`${collection}/${item.id}`, item);
  return out;
}

export const fingerprint = (value: unknown, digest: Digest): string => digest(canonical(value)).slice(0, 16);

export function fingerprints(view: LessonView, digest: Digest): Record<string, string> {
  return Object.fromEntries([...targetsOf(view)].map(([key, value]) => [key, fingerprint(value, digest)]));
}
