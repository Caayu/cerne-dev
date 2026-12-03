import type { Lesson } from '../../schema';
import { sections } from './sections';
import { challenges, comprehension, exercises, mastery, unrealTasks } from './assessment';
import { flashcards, glossary, mistakes, references, summary } from './reference';

/**
 * Anatomia de um projeto Unreal.
 *
 * O conteúdo está dividido em três arquivos irmãos para manter cada um
 * revisável: `sections.ts` (a aula), `assessment.ts` (perguntas, exercícios,
 * tarefas e desafios) e `reference.ts` (erros comuns, resumo, flashcards,
 * glossário e referências).
 *
 * Fatos verificados contra a documentação da Epic para a versão 5.8 em
 * 2026-12-03 (ver `references`). O que vem de prática consolidada, e não da
 * documentação, está sinalizado no próprio texto.
 */
export const lesson: Lesson = {
  id: 'ue-project-anatomy',
  areaId: 'ue-foundations',
  title: 'Anatomia de um projeto Unreal',
  subtitle:
    'Fonte e derivado, módulos, targets e configurações: de onde vem cada arquivo de um projeto, quem decide o que é compilado e o que cada mudança obriga a refazer.',
  tier: 'fundamental',
  layers: ['unreal', 'internals', 'diagnostico', 'producao'],
  duration: 80,
  objectives: [
    'Classificar cada pasta e arquivo de um projeto Unreal como fonte, derivado ou estado local, e decidir o que vai para o controle de versão.',
    'Ler um `.uproject`, um `.Build.cs` e um `.Target.cs` e dizer o que cada linha muda no build.',
    'Explicar o que é um módulo e escolher entre dependência pública e privada com um critério defensável.',
    'Distinguir target de configuração de build e escolher a combinação certa para cada tarefa.',
    'Prever quais etapas do build uma mudança aciona e qual é o caminho mais curto para vê-la funcionando.',
    'Diagnosticar, pelo sintoma, erros de dependência ausente, target errado e derivados desatualizados.',
  ],
  prerequisites: [
    { lessonId: 'cpp-build-pipeline', text: 'Pré-processador, compilador e linker; declaração × definição; o que UBT e UHT acrescentam.' },
    { text: 'Familiaridade com `package.json`, `node_modules` e `.gitignore` ajuda nas pontes, mas não é exigida.' },
  ],
  concepts: ['ue-project-layout', 'ue-modules', 'ue-build-chain', 'ue-iteration-loop'],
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
