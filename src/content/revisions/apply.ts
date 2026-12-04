/**
 * Aplica revisões sobre aulas — puro, usado pela plataforma (registro de aulas), pelo CLI e pelos testes. Quem desenha
 * uma figura declarativa é injetado (`materialize`), para este módulo não depender de React.
 *
 * Não confere hashes nem regras: isso é de `validate.ts`, antes de instalar. Aqui só se recusa o que não tem como ser
 * aplicado (referência de figura inexistente, seção nova sem lugar), e a aula fica como estava.
 */
import type { ComponentType } from 'react';
import type { Block, FigureProps, Lesson, Section } from '../schema.ts';
import type { FigureSpec } from '../packages/format.ts';
import { FIELD_TARGETS, ITEM_COLLECTIONS, type ContentRevision, type LessonRevision, type RevisionBlock } from './format.ts';

export type Materialize = (spec: FigureSpec) => ComponentType<FigureProps>;
type FigureBlock = Extract<Block, { type: 'figure' }>;
/** Figura criada por uma revisão: guarda a especificação, para a exportação devolvê-la como dado. */
export type DeclaredFigure = ComponentType<FigureProps> & { figureSpec?: FigureSpec };

export class RevisionApplyError extends Error {}

/** Referência permanente de cada figura da aula escrita em TypeScript: `<seção>#<n>`. */
export function figureRefs(authored: Lesson): Map<string, FigureBlock> {
  const refs = new Map<string, FigureBlock>();
  for (const section of authored.sections) {
    let n = 0;
    for (const b of section.blocks) if (b.type === 'figure') refs.set(`${section.id}#${++n}`, b);
  }
  return refs;
}

function toBlock(b: RevisionBlock, current: FigureBlock[], refs: Map<string, FigureBlock>, materialize: Materialize): Block {
  if (b.type !== 'figure') return b;
  if ('keep' in b) {
    const authored = refs.get(b.keep);
    if (!authored) throw new RevisionApplyError(`figura "${b.keep}" não existe na aula`);
    // Legenda e afins ficam como estão hoje (uma revisão anterior pode tê-los mudado), salvo o que esta declarar.
    const now = current.find((x) => x.render === authored.render) ?? authored;
    const { keep: _, type: __, ...changes } = b;
    return { ...now, ...changes };
  }
  const { figure, ...rest } = b;
  const render = materialize(figure) as DeclaredFigure;
  render.figureSpec = figure;
  return { ...rest, render };
}

function upsert<T extends { id: string }>(base: T[], items: T[] | undefined): T[] {
  if (!items?.length) return base;
  const byId = new Map(items.map((x) => [x.id, x]));
  const existing = new Set(base.map((x) => x.id));
  return [...base.map((x) => byId.get(x.id) ?? x), ...items.filter((x) => !existing.has(x.id))];
}

export function applyRevision(current: Lesson, authored: Lesson, revision: LessonRevision, materialize: Materialize): Lesson {
  const refs = figureRefs(authored);
  const figures = current.sections.flatMap((s) => s.blocks).filter((b): b is FigureBlock => b.type === 'figure');
  const next: Lesson = { ...current };
  const patch = next as unknown as Record<string, unknown>;
  for (const field of FIELD_TARGETS) if (revision[field] !== undefined) patch[field] = revision[field];

  let sections: Section[] = [...current.sections];
  for (const { after, blocks, ...rest } of revision.sections ?? []) {
    const section: Section = { ...rest, blocks: blocks.map((b) => toBlock(b, figures, refs, materialize)) };
    const at = sections.findIndex((s) => s.id === section.id);
    if (at >= 0) {
      sections[at] = section;
      continue;
    }
    const anchor = sections.findIndex((s) => s.id === after);
    if (anchor < 0) throw new RevisionApplyError(`a seção nova "${section.id}" precisa de "after" com uma seção existente${after ? ` (não há "${after}")` : ''}`);
    sections.splice(anchor + 1, 0, section);
  }
  if (revision.sectionOrder) {
    const byId = new Map(sections.map((s) => [s.id, s]));
    const order = revision.sectionOrder;
    if (order.length !== sections.length || new Set(order).size !== order.length || order.some((id) => !byId.has(id)))
      throw new RevisionApplyError(`sectionOrder precisa listar cada seção exatamente uma vez (${sections.map((s) => s.id).join(', ')})`);
    sections = order.map((id) => byId.get(id)!);
  }
  next.sections = sections;

  for (const collection of ITEM_COLLECTIONS) patch[collection] = upsert(current[collection] as { id: string }[], revision[collection] as { id: string }[] | undefined);
  return next;
}

export interface Composition {
  lessons: Lesson[];
  problems: string[];
}

/** Aplica, na ordem, as revisões sobre as aulas escritas em TypeScript. */
export function composeRevisions(authored: Lesson[], revisions: ContentRevision[], materialize: Materialize): Composition {
  const original = new Map(authored.map((l) => [l.id, l]));
  const state = new Map(original);
  const problems: string[] = [];
  for (const revision of revisions)
    for (const lessonRevision of revision.lessons) {
      const id = lessonRevision.lessonId;
      const current = state.get(id);
      if (!current) {
        problems.push(`${revision.id}: não existe aula escrita em TypeScript "${id}"`);
        continue;
      }
      try {
        state.set(id, applyRevision(current, original.get(id)!, lessonRevision, materialize));
      } catch (e) {
        if (!(e instanceof RevisionApplyError)) throw e;
        problems.push(`${revision.id} em ${id}: ${e.message}`);
      }
    }
  return { lessons: authored.map((l) => state.get(l.id)!), problems };
}
