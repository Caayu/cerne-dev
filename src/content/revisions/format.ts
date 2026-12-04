/**
 * Revisão editorial de aulas escritas em TypeScript — formato declarativo `cerne-content-revision` 1.
 *
 * Uma revisão é um JSON aplicado POR CIMA da aula: o `lesson.ts` não é reescrito, e desfazer a revisão é tirá-la do
 * lock. Ela só acrescenta ou substitui (por id), nunca remove o que o aluno pode ter progresso, e declara em `expects`
 * o hash de tudo o que substitui: se a aula mudou desde a exportação, é conflito, não sobrescrita.
 *
 * Como o pacote (`../packages/format.ts`), não traz código: figura nova é declarativa, e figura que já existe é mantida
 * por referência (`keep`), com o mesmo componente.
 *
 * Imports com `.ts`: este módulo é usado também pelo CLI (Node, sem bundler).
 */
import type { CodeExercise, Challenge, DepthLayer, Flashcard, GlossaryTerm, Lesson, Mistake, Question, Reference, SectionKind, UnrealTask } from '../schema.ts';
import type { PackageBlock } from '../packages/format.ts';

export const REVISION_FORMAT = 'cerne-content-revision';
export const REVISION_VERSION = 1;
export const REVISION_LOCK_FORMAT = 'cerne-revision-lock';
export const BRIEF_FORMAT = 'cerne-lesson-brief';

/** Figura que já existe na aula escrita em TypeScript. `ref` é `<seção de origem>#<n>` (n a partir de 1). */
export interface KeepFigureBlock {
  type: 'figure';
  keep: string;
  /** Ausentes: ficam os da aula. */
  caption?: string;
  simplified?: string;
  wide?: boolean;
}

export type RevisionBlock = PackageBlock | KeepFigureBlock;

export interface RevisionSection {
  id: string;
  title: string;
  kind: SectionKind;
  blocks: RevisionBlock[];
  /** Só em seção nova: id da seção depois da qual ela entra. */
  after?: string;
}

/** Campos substituídos por inteiro (não têm id, nada do aluno depende da posição). */
export const FIELD_TARGETS = ['subtitle', 'duration', 'layers', 'objectives', 'prerequisites', 'mistakes', 'summary', 'references'] as const;
/** Coleções em que cada item tem id: substitui o item de mesmo id ou acrescenta ao fim. */
export const ITEM_COLLECTIONS = ['comprehension', 'mastery', 'exercises', 'unrealTasks', 'challenges', 'flashcards', 'glossary'] as const;

export type FieldTarget = (typeof FIELD_TARGETS)[number];
export type ItemCollection = (typeof ITEM_COLLECTIONS)[number];

export interface LessonRevision {
  lessonId: string;
  /** Por que a aula está sendo revisada: fica no histórico editorial. */
  reason: string;
  /** Alvo substituído → hash do que estava lá quando a revisão foi escrita (vem de `content export`). */
  expects: Record<string, string>;

  subtitle?: string;
  duration?: number;
  layers?: DepthLayer[];
  objectives?: string[];
  prerequisites?: Lesson['prerequisites'];
  mistakes?: Mistake[];
  summary?: string[];
  references?: Reference[];

  sections?: RevisionSection[];
  /** Nova ordem de TODAS as seções (depois dos acréscimos). Alvo `sectionOrder`. */
  sectionOrder?: string[];

  comprehension?: Question[];
  mastery?: Question[];
  exercises?: CodeExercise[];
  unrealTasks?: UnrealTask[];
  challenges?: Challenge[];
  flashcards?: Flashcard[];
  glossary?: GlossaryTerm[];
}

/** Programa completo mostrado na aula, com a saída que ela afirma: conferido por compilação real no import. */
export interface RevisionExample {
  lessonId: string;
  title: string;
  /** Exatamente o código de um bloco `code`, de um lado de `compare` ou de uma solução da aula revisada. */
  code: string;
  stdin?: string;
  stdout: string;
}

export interface ContentRevision {
  format: typeof REVISION_FORMAT;
  version: typeof REVISION_VERSION;
  id: string;
  release: string;
  title: string;
  summary: string;
  authors: string[];
  lessons: LessonRevision[];
  examples?: RevisionExample[];
}

export interface InstalledRevision {
  id: string;
  release: string;
  sha256: string;
  lessons: string[];
  importedAt: string;
}

/** A ordem do lock é a ordem de aplicação. */
export interface RevisionLock {
  format: typeof REVISION_LOCK_FORMAT;
  version: 1;
  revisions: InstalledRevision[];
}

export const emptyRevisionLock = (): RevisionLock => ({ format: REVISION_LOCK_FORMAT, version: 1, revisions: [] });
