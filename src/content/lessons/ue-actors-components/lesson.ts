import type { Lesson } from '../../schema';
import { comprehension, mastery } from './assessment';
import { challenges, exercises, mistakes, unrealTasks } from './practice';
import { flashcards, glossary, references, summary } from './reference';
import { sections } from './sections';

/**
 * A aula está dividida em módulos por tamanho, não por semântica:
 *   sections.ts    conteúdo expositivo, figuras e laboratórios
 *   assessment.ts  compreensão e domínio
 *   practice.ts    erros comuns, exercícios, práticas na Unreal e desafios
 *   reference.ts   resumo, flashcards, glossário e referências
 */
export const lesson: Lesson = {
  id: 'ue-actors-components',
  areaId: 'ue-foundations',
  title: 'Actors, Components e composição',
  subtitle:
    'De que um objeto de jogo é feito e quando cada parte dele passa a existir: o modelo Actor–Component, a hierarquia de transforms e o ciclo de vida que decide onde cada linha de gameplay pode morar.',
  tier: 'fundamental',
  layers: ['fundamentos', 'unreal', 'internals', 'tradeoffs'],
  duration: 110,
  objectives: [
    'Decompor um objeto de jogo em Actor e componentes, justificando a classe base de cada componente (`UActorComponent`, `USceneComponent` ou `UPrimitiveComponent`).',
    'Explicar por que UObjects não são criados com `new` e escolher entre `CreateDefaultSubobject`, `NewObject` e `SpawnActor`.',
    'Calcular o transform de mundo de um componente a partir dos transforms relativos da cadeia de attachment.',
    'Escrever um Actor em C++ com componentes criados no construtor, `TObjectPtr`, `UPROPERTY` e os overrides de `BeginPlay`, `Tick` e `EndPlay` chamando `Super`.',
    'Dizer, para cada ponto do ciclo de vida, o que já existe e o que ainda não pode ser feito — em especial no construtor, que também roda para o CDO.',
    'Decidir se um objeto precisa de Tick, controlar quando ele tica e medir esse custo no editor.',
    'Diagnosticar os erros típicos do assunto pelo sintoma: crash ao abrir o editor, evento de Blueprint que não dispara, componente fora do lugar, Actor usado depois de destruído.',
  ],
  prerequisites: [
    { lessonId: 'cpp-classes-objects', text: 'Classes, construtores e destrutores, herança e funções virtuais.' },
    { lessonId: 'ue-project-anatomy', text: 'Criar uma classe C++ em um projeto Unreal, compilar e reconhecer a macro de exportação do módulo.' },
    { lessonId: 'cpp-pointers-references', text: 'Ponteiros, `nullptr` e a diferença entre um ponteiro válido e um objeto válido.' },
    { lessonId: 'cpp-build-pipeline', text: 'Forward declarations e o custo de incluir headers.' },
  ],
  concepts: ['uobject-basics', 'actor-model', 'component-composition', 'transform-hierarchy', 'actor-lifecycle'],
  sections,
  mistakes,
  comprehension,
  exercises,
  unrealTasks,
  challenges,
  mastery,
  summary,
  flashcards,
  glossary,
  references,
};
