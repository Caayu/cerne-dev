/**
 * Pacote editorial da Cerne — formato declarativo e versionado.
 *
 * Um pacote é um arquivo JSON. Ele nunca contém código executável pela plataforma: figuras são especificações
 * desenhadas por componentes que já existem (`@/ui/diagram` e o rastreamento do kit de conteúdo), laboratórios só podem
 * ser rastreamentos guiados (dados lidos pelo `GuidedTrace`), e todo identificador externo (aula do currículo,
 * conceito, laboratório, termo) precisa existir.
 *
 *   format   'cerne-content-package'
 *   version  versão do FORMATO (este arquivo descreve a 1)
 *   id       kebab-case, estável: identifica o pacote entre versões
 *   release  versão do CONTEÚDO (semver X.Y.Z). A mesma release com o mesmo conteúdo não muda nada; a mesma release com
 *            outro conteúdo é recusada; uma release menor que a instalada é recusada.
 *
 * O que um pacote pode fazer, sempre explicitamente:
 *   concepts   criar conceitos (ou atualizar os que ele mesmo criou)
 *   lessons    produzir uma aula PLANEJADA do currículo (ou atualizar a que ele mesmo produziu). Uma aula escrita em
 *              TypeScript ou de outro pacote nunca é sobrescrita.
 *   labs       rastreamentos guiados usados pelas suas aulas
 *   interview  perguntas de entrevista das suas aulas (o banco de carreira exige ao menos uma por aula produzida)
 *   removals   retirar algo que ele mesmo criou, com motivo. Nada é retirado por omissão: uma release que deixa de
 *              trazer uma aula, conceito ou laboratório sem listá-lo aqui é recusada.
 *
 * Imports com `.ts`: este módulo é usado também pelo CLI (Node, sem bundler).
 */
import type { Concept, Lesson, Section, SectionKind } from '../schema.ts';
import type { LabExperiment } from '../../labs/types.ts';
import type { InterviewQuestion } from '../career.ts';

export const PACKAGE_FORMAT = 'cerne-content-package';
export const PACKAGE_VERSION = 1;
export const LOCK_FORMAT = 'cerne-content-lock';

export type DiagramToneSpec = 'neutral' | 'accent' | 'info' | 'violet' | 'teal' | 'ok' | 'danger' | 'ghost';
export const DIAGRAM_TONES: DiagramToneSpec[] = ['neutral', 'accent', 'info', 'violet', 'teal', 'ok', 'danger', 'ghost'];

export interface BoxSpec { x: number; y: number; w: number; h: number; title?: string; sub?: string; tone?: DiagramToneSpec; mono?: boolean; dashed?: boolean }
export interface ArrowSpec { from: [number, number]; to: [number, number]; tone?: DiagramToneSpec; label?: string; dashed?: boolean; curve?: number }
export interface LabelSpec { x: number; y: number; text: string; size?: number; anchor?: 'start' | 'middle' | 'end'; mono?: boolean }

/** Figura declarativa desenhada com `Diagram`, `Box`, `Arrow` e `Label`. Coordenadas no viewBox. */
export interface DiagramSpec {
  kind: 'diagram';
  width: number;
  height: number;
  /** Descrição para leitores de tela. */
  label: string;
  boxes?: BoxSpec[];
  arrows?: ArrowSpec[];
  labels?: LabelSpec[];
}

/** Sequência de estados (estado e porquê), desenhada pelo `TraceFigure` do kit de conteúdo. */
export interface TraceSpec {
  kind: 'trace';
  title: string;
  steps: [string, string][];
}

export type FigureSpec = DiagramSpec | TraceSpec;

type DataBlock = Exclude<Section['blocks'][number], { type: 'figure' }>;
export type PackageFigureBlock = { type: 'figure'; figure: FigureSpec; caption: string; simplified?: string; wide?: boolean };
export type PackageBlock = DataBlock | PackageFigureBlock;

export interface PackageSection {
  id: string;
  title: string;
  kind: SectionKind;
  blocks: PackageBlock[];
}

export type PackageLesson = Omit<Lesson, 'sections'> & { sections: PackageSection[] };

/** Caso de um rastreamento guiado. `output` é a saída do programa: conferida por compilação real no import. */
export interface TraceCaseSpec { title: string; code: string; steps: [string, string][]; output: string }

export interface PackageLab {
  kind: 'guided-trace';
  id: string;
  title: string;
  lessonId: string;
  objective: string;
  simplification: string;
  experiments: LabExperiment[];
  cases: TraceCaseSpec[];
}

export type RemovalKind = 'lesson' | 'concept' | 'lab';

export interface Removal {
  kind: RemovalKind;
  id: string;
  reason: string;
}

export interface ContentPackage {
  format: typeof PACKAGE_FORMAT;
  version: typeof PACKAGE_VERSION;
  id: string;
  release: string;
  title: string;
  summary: string;
  /** Quem escreveu e quem revisou: a revisão editorial é humana e fica registrada. */
  authors: string[];
  concepts: Concept[];
  lessons: PackageLesson[];
  labs: PackageLab[];
  /** Perguntas de entrevista (em inglês) das aulas do pacote: toda aula produzida tem ao menos uma. */
  interview: InterviewQuestion[];
  removals: Removal[];
}

/** O que está instalado: uma linha por pacote, escrita só pelo importador. */
export interface InstalledEntry {
  id: string;
  release: string;
  /** SHA-256 do arquivo do pacote como foi instalado. */
  sha256: string;
  lessons: string[];
  concepts: string[];
  labs: string[];
  importedAt: string;
}

export interface PackageLock {
  format: typeof LOCK_FORMAT;
  version: 1;
  packages: InstalledEntry[];
}

export const emptyLock = (): PackageLock => ({ format: LOCK_FORMAT, version: 1, packages: [] });

export const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
export const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Comparação numérica de X.Y.Z (sem pré-lançamento). */
export function compareRelease(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  return 0;
}
