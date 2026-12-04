/**
 * Schema de conteúdo da formação.
 *
 * Todo o conteúdo pedagógico é DADO tipado, separado dos componentes que o
 * renderizam (src/features/lesson), dos laboratórios (src/labs) e da
 * persistência (src/storage). Para criar uma aula nova, veja CLAUDE.md.
 */
import type { ComponentType } from 'react';

/* ------------------------------------------------------------------ */
/* Texto                                                               */
/* ------------------------------------------------------------------ */

/**
 * Texto com marcação mínima em linha, interpretada por src/ui/RichText.tsx:
 *   `código`            código em linha
 *   **forte**           ênfase forte
 *   *ênfase*            ênfase
 *   [rótulo](https://…) link externo
 *   [[id-do-termo]]     link para o glossário (usa o nome do termo)
 *   [[id|rótulo]]       link para o glossário com rótulo próprio
 */
export type Inline = string;

export type Lang = 'cpp' | 'ts' | 'csharp' | 'json' | 'ini' | 'asm' | 'text';

/** De onde vem o código — o aluno precisa saber o que é C++ padrão e o que é convenção da Unreal. */
export type CodeContext = 'cpp-standard' | 'unreal' | 'typescript' | 'pseudo' | 'output' | 'build' | 'config';

export interface CodeNote {
  /** Linha (1-based) à qual a anotação se refere. */
  line: number;
  text: Inline;
}

export interface CodeSample {
  code: string;
  lang?: Lang;
  /** Nome do arquivo ou rótulo curto. */
  title?: string;
  context?: CodeContext;
  /** Linhas destacadas: número ou intervalo [início, fim]. */
  highlight?: (number | [number, number])[];
  /** Anotações numeradas ancoradas em linhas: explicam o porquê, não o quê. */
  notes?: CodeNote[];
}

/* ------------------------------------------------------------------ */
/* Blocos de conteúdo                                                  */
/* ------------------------------------------------------------------ */

export type CalloutTone =
  | 'note' // observação neutra
  | 'insight' // a ideia que organiza o resto
  | 'pitfall' // armadilha frequente
  | 'warning' // comportamento indefinido / risco real
  | 'bridge' // ponte com TypeScript/web — e onde ela quebra
  | 'unreal' // como isso aparece na Unreal
  | 'cost' // custo de CPU, GPU ou memória
  | 'industry' // como um time profissional decide
  | 'english' // vocabulário técnico em inglês
  | 'simplification'; // o que esta explicação deixou de fora

export interface FigureProps {
  /** Passado pelo renderizador para figuras que queiram um id único. */
  id?: string;
}

export type Block =
  | { type: 'p'; text: Inline }
  | { type: 'h'; text: string }
  | { type: 'list'; ordered?: boolean; items: Inline[] }
  | ({ type: 'code' } & CodeSample)
  | {
      type: 'compare';
      left: CodeSample & { label: string };
      right: CodeSample & { label: string };
      note?: Inline;
    }
  | { type: 'callout'; tone: CalloutTone; title?: string; text: Inline; items?: Inline[] }
  | {
      type: 'figure';
      render: ComponentType<FigureProps>;
      caption: Inline;
      /** Obrigatório quando a figura abstrai o funcionamento real. */
      simplified?: Inline;
      wide?: boolean;
    }
  | { type: 'lab'; labId: string }
  | { type: 'check'; question: Question }
  | { type: 'table'; head: string[]; rows: Inline[][]; caption?: Inline }
  | { type: 'steps'; items: { title: string; text: Inline }[] }
  | { type: 'define'; termId: string }
  /**
   * Leva a uma atividade fora da aula (Workbench, Debugger ou Performance Lab), com volta para este ponto da aula.
   * `id` como em src/content/activities.ts; `text` diz o que observar lá.
   */
  | { type: 'activity'; kind: 'workbench' | 'debugger' | 'performance'; id: string; text: Inline };

/**
 * Etapas da progressão pedagógica. Toda aula percorre, nesta ordem e quando
 * aplicável: problema → intuição → modelo → laboratório → aprofundamento →
 * C++ padrão → Unreal → Blueprint → custos → investigação.
 */
export type SectionKind =
  | 'problem'
  | 'intuition'
  | 'model'
  | 'lab'
  | 'deep'
  | 'cpp'
  | 'unreal'
  | 'blueprint'
  | 'cost'
  | 'debug'
  | 'industry';

export interface Section {
  id: string;
  title: string;
  kind: SectionKind;
  blocks: Block[];
}

/* ------------------------------------------------------------------ */
/* Avaliação                                                           */
/* ------------------------------------------------------------------ */

/** Que habilidade a questão exige — usado para equilibrar avaliações. */
export type Skill = 'explain' | 'trace' | 'read' | 'debug' | 'review' | 'design' | 'investigate';

interface QuestionBase {
  /** Único dentro da aula. O id global é `${lessonId}/${id}`. */
  id: string;
  /** Conceitos (src/content/concepts.ts) evidenciados por esta questão. */
  concepts: string[];
  skill: Skill;
  prompt: Inline;
  code?: CodeSample;
  /** Mostrada após responder: por que a resposta é essa. */
  explanation: Inline;
}

export interface Option {
  text: Inline;
  correct?: boolean;
  /** Por que esta alternativa está certa/errada — feedback específico. */
  why?: Inline;
}

export type Question =
  | (QuestionBase & { kind: 'choice'; options: Option[] })
  | (QuestionBase & { kind: 'multi'; options: Option[] })
  | (QuestionBase & {
      /** Resposta curta digitada (saída de um programa, um número, um símbolo). */
      kind: 'predict';
      accept: string[];
      placeholder?: string;
    })
  | (QuestionBase & {
      /** Ordenar itens. `items` está na ordem CORRETA; a UI embaralha. */
      kind: 'order';
      items: string[];
    })
  | (QuestionBase & {
      /** Apontar as linhas defeituosas de `code` (revisão/debugging). */
      kind: 'lines';
      code: CodeSample;
      correctLines: number[];
    })
  | (QuestionBase & {
      /** Resposta aberta, autoavaliada contra uma rubrica após ver a resposta de referência. */
      kind: 'open';
      rubric: string[];
      modelAnswer: Inline;
    });

/* ------------------------------------------------------------------ */
/* Prática                                                             */
/* ------------------------------------------------------------------ */

export type ExerciseKind = 'implement' | 'debug' | 'review' | 'read' | 'refactor' | 'design';

export interface CppTestCase { label: string; stdin: string; expectedStdout: string; }

export interface CodeExercise {
  id: string;
  title: string;
  kind: ExerciseKind;
  /**
   * Onde o exercício pode ser verificado:
   *  - 'cpp'    C++ padrão; pode ser compilado de verdade (Compiler Explorer) e
   *             conferido contra `expectedStdout`.
   *  - 'unreal' depende da Unreal instalada; aqui só há editor e solução comentada.
   */
  target: 'cpp' | 'unreal';
  concepts: string[];
  prompt: Inline;
  /** Requisitos objetivos. Viram a lista de autoavaliação quando não há verificação automática. */
  requirements: Inline[];
  starter: string;
  /** Saída exata esperada do programa (apenas target 'cpp'). */
  expectedStdout?: string;
  /** Entradas independentes; todos os casos precisam passar. Sem casos, mantém verificação legada. */
  testCases?: CppTestCase[];
  /** Dicas progressivas: da mais vaga à mais direta. */
  hints: Inline[];
  solution: { code: string; explanation: Inline; notes?: CodeNote[] };
}

/**
 * Prática de campo: executada fora da plataforma — na Unreal Engine instalada
 * ('unreal', padrão) ou no toolchain local de C++ ('toolchain'). A plataforma
 * não a simula nem a verifica: o aluno marca as evidências que observou.
 */
export interface UnrealTask {
  id: string;
  title: string;
  env?: 'unreal' | 'toolchain';
  goal: Inline;
  steps: Inline[];
  code?: CodeSample[];
  /** Evidências observáveis de que funcionou. O aluno marca cada uma. */
  evidence: Inline[];
  optional?: boolean;
}

export interface Challenge {
  id: string;
  title: string;
  text: Inline;
  /** Problemas abertos pedem projeto, implementação, teste e defesa da solução. */
  open?: boolean;
}

export interface Mistake {
  title: string;
  symptom: Inline;
  cause: Inline;
  fix: Inline;
  code?: CodeSample;
}

export interface Flashcard {
  id: string;
  front: Inline;
  back: Inline;
  concepts: string[];
}

export interface GlossaryTerm {
  /** kebab-case, único na plataforma. */
  id: string;
  /** Nome canônico — em inglês quando é assim que a indústria fala. */
  term: string;
  /** Tradução ou forma de dizer em português, quando existe uma em uso. */
  pt?: string;
  definition: Inline;
  /** Frase em inglês usando o termo como em documentação, code review ou entrevista. */
  usage?: string;
  aliases?: string[];
  see?: string[];
}

export type ReferenceSource = 'Epic' | 'cppreference' | 'Core Guidelines' | 'ISO C++' | 'Compilador' | 'Palestra' | 'Livro' | 'Outro';

export interface Reference {
  title: string;
  url: string;
  source: ReferenceSource;
  note?: string;
}

/* ------------------------------------------------------------------ */
/* Aula                                                                */
/* ------------------------------------------------------------------ */

/** Nível de profundidade da aula dentro da formação (não é o domínio do aluno). */
export type Tier = 'fundamental' | 'intermediario' | 'avancado' | 'profissional' | 'especialista';

/**
 * As dez camadas pelas quais todo sistema relevante é ensinado. Cada aula
 * declara quais cobre; o roadmap mostra a cobertura por área.
 */
export type DepthLayer =
  | 'fundamentos' // 1. fundamentos matemáticos e computacionais
  | 'algoritmos' // 2. algoritmos e estruturas de dados
  | 'cpp-padrao' // 3. implementação independente em C++ padrão
  | 'unreal' // 4. implementação profissional na Unreal
  | 'internals' // 5. funcionamento interno da engine
  | 'tradeoffs' // 6. trade-offs arquiteturais
  | 'custos' // 7. custos de CPU, GPU e memória
  | 'diagnostico' // 8. debugging, profiling e otimização
  | 'producao' // 9. problemas de produções reais
  | 'qualidade'; // 10. testes e critérios de qualidade

export interface Lesson {
  id: string;
  areaId: string;
  title: string;
  subtitle: string;
  tier: Tier;
  layers: DepthLayer[];
  /** Minutos de estudo ativo, sem contar os exercícios na Unreal. */
  duration: number;
  objectives: string[];
  prerequisites: { lessonId?: string; text: string }[];
  /** Conceitos ensinados aqui (ids em src/content/concepts.ts). */
  concepts: string[];
  sections: Section[];
  mistakes: Mistake[];
  comprehension: Question[];
  exercises: CodeExercise[];
  unrealTasks: UnrealTask[];
  challenges: Challenge[];
  mastery: Question[];
  summary: Inline[];
  flashcards: Flashcard[];
  glossary: GlossaryTerm[];
  references: Reference[];
}

/* ------------------------------------------------------------------ */
/* Currículo                                                           */
/* ------------------------------------------------------------------ */

export interface LessonStub {
  id: string;
  title: string;
  /** Uma linha: o que o aluno passa a conseguir fazer. */
  outcome: string;
  tier: Tier;
  layers: DepthLayer[];
  requires?: string[];
  /** Laboratório previsto (apenas descritivo enquanto a aula é planejada). */
  lab?: string;
}

export interface Area {
  id: string;
  number: number;
  /** Nome em inglês, como a indústria nomeia a disciplina. */
  title: string;
  /** Em português: do que trata. */
  subtitle: string;
  goal: string;
  /** Competências mensuráveis ao final da área. */
  competencies: string[];
  /** Áreas que precisam estar encaminhadas antes desta. */
  requires: string[];
  specializations: Specialization[];
  lessons: LessonStub[];
  /** Entrega desta área para a vertical slice. */
  sliceMilestone: string;
  /** Problema aberto de encerramento: projetar, implementar, testar e defender. */
  defense: string;
}

export type Specialization = 'gameplay' | 'systems' | 'engine' | 'ai' | 'performance' | 'graphics' | 'tools';

export interface Concept {
  id: string;
  name: string;
  summary: string;
  lessonId: string;
  requires: string[];
}
