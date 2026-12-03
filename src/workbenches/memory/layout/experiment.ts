import type { Experiment } from '../../types';
import { arrayStats, bestOrder, encode, layout, PRESETS, type Abi, type Field } from './model';

export interface State {
  fields: Field[];
  abi: Abi;
  count: number;
}
export const LINE = 64;
const preset = (id: string): Field[] => PRESETS.find((p) => p.id === id)!.fields;
const sameFields = (a: Field[], id: string): boolean => encode([...a].sort((x, y) => x.name.localeCompare(y.name))) === encode([...preset(id)].sort((x, y) => x.name.localeCompare(y.name)));

export const experiment: Experiment<State> = {
  id: 'layout',
  workbench: 'memoria',
  kind: 'model',
  title: 'Layout: alinhamento, padding e ABI',
  objective: 'Calcular `sizeof`, `alignof` e offsets de um struct sob uma ABI identificada, e conferir o cálculo compilando o mesmo struct.',
  prerequisites: [
    { lessonId: 'cpp-types-memory', why: 'tamanho e alinhamento dos tipos' },
    { lessonId: 'cpp-memory-layout', why: 'organização de dados em memória' },
  ],
  terms: [
    { term: 'ABI', meaning: '*Application Binary Interface*: as regras de uma plataforma para tamanhos, alinhamentos e chamadas, combinadas entre compiladores para que os binários conversem.' },
    { term: 'padding', meaning: 'Bytes que nenhum membro usa, inseridos para que o próximo comece em um endereço múltiplo do seu alinhamento.' },
    { term: 'offset', meaning: 'A distância, em bytes, do começo do struct até o membro.' },
  ],
  model:
    'Alinhamento natural: cada membro vai para o menor offset múltiplo do seu alinhamento, na ordem de declaração; o struct alinha pelo maior membro e o tamanho sobe para um múltiplo disso. Os tamanhos dos tipos vêm da ABI escolhida. Vale para structs simples (*standard layout*, sem herança, `virtual`, bitfield, `alignas` ou `pack`).',
  parameters: [
    { name: 'Membros e ordem', effect: 'Determinam offsets e padding.' },
    { name: 'ABI', effect: 'Determina o tamanho e o alinhamento de cada tipo.' },
    { name: 'Elementos no array', effect: 'Multiplica o custo e decide quem cruza linhas de 64 bytes.' },
  ],
  actions: ['Acrescentar, remover, renomear e mover membros.', 'Trocar a ABI do cálculo.', 'Compilar este struct de verdade e comparar.'],
  initial: { fields: preset('sandwich'), abi: 'lp64', count: 1000 },
  observe: (s) => {
    const l = layout(s.fields, s.abi);
    const a = arrayStats(l, s.count, LINE);
    return { size: l.size, align: l.align, data: l.data, padding: l.padding, minimal: bestOrder(s.fields, s.abi).size === l.size, array: a.bytes, straddling: a.straddling };
  },
  observables: [
    { key: 'size', label: 'sizeof', unit: 'B' },
    { key: 'align', label: 'alignof', unit: 'B' },
    { key: 'data', label: 'Dados', unit: 'B' },
    { key: 'padding', label: 'Padding', unit: 'B' },
    { key: 'minimal', label: 'É o menor possível', help: 'entre todas as ordens destes membros; busca exaustiva até 7 membros' },
    { key: 'array', label: 'Array inteiro', unit: 'B' },
    { key: 'straddling', label: 'Elementos que cruzam linhas', help: 'linhas de 64 B, array alinhado a 64' },
  ],
  limitations: [
    'O modelo calcula para a ABI escolhida. Outros compiladores e plataformas podem organizar objetos de outro jeito, e opções como `#pragma pack` mudam tudo.',
    'Herança, funções virtuais, `[[no_unique_address]]`, bitfields e `alignas` não são modelados.',
    'O padrão C++ garante a ordem dos membros de um struct simples, mas não os valores exatos do padding.',
    'A linha de 64 bytes é um parâmetro do cálculo, e não uma propriedade garantida (há processadores com 128).',
  ],
  investigations: [
    {
      id: 'sizeof-npc',
      title: 'Onde estão os bytes a mais',
      hypothesis: 'O NPC tem 35 bytes de dados: `bool`, `void*`, `char`, `int32`, `bool`, `float[3]`, `double`, nessa ordem. Em LP64, quanto é o `sizeof`?',
      question: { kind: 'number', unit: 'bytes' },
      setup: { fields: preset('ticket'), abi: 'lp64', count: 1000 },
      task: 'Carregue o NPC, sem mudar a ordem, e percorra o mapa membro a membro.',
      reached: (_o, s) => s.abi === 'lp64' && encode(s.fields) === encode(preset('npc')),
      measure: (o) => Number(o.size),
      explain: 'Explique cada trecho de padding: antes de quem ele vem e por quê. Há algum no fim?',
      reference: 'O ponteiro exige múltiplo de 8 (7 bytes depois de `alive`); `hp` exige 4 (3 bytes depois de `team`); `position` exige 4 (3 bytes depois de `stunned`). `cooldown` cai no 40, que já é múltiplo de 8, e o tamanho 48 já é múltiplo de 8: não há padding final. 35 + 13 = 48.',
      verify: {
        ask: 'Se um `bool` fosse acrescentado **depois** de `cooldown`, qual seria o `sizeof`?',
        question: { kind: 'number', unit: 'bytes' },
        answer: () => layout([...preset('npc'), { name: 'extra', type: 'bool' }], 'lp64').size,
        why: 'Um byte de dado custa oito: o struct alinha em 8, então 49 sobe para 56. No array, o elemento seguinte precisa começar alinhado.',
      },
    },
    {
      id: 'reordenar',
      title: 'O menor struct com os mesmos membros',
      hypothesis: 'Reordenando os mesmos membros do NPC, qual é o menor `sizeof` em LP64?',
      question: { kind: 'number', unit: 'bytes' },
      setup: { fields: preset('npc'), abi: 'lp64' },
      task: 'Mova os membros até não conseguir diminuir mais.',
      reached: (o, s) => s.abi === 'lp64' && sameFields(s.fields, 'npc') && o.minimal === true,
      measure: (o) => Number(o.size),
      explain: 'Descreva a regra que você usou e por que algum padding sobra mesmo assim.',
      reference: 'Colocar primeiro os de maior alinhamento elimina o padding interno, para estes tipos. Sobra o do fim: 35 bytes sobem para 40 porque o struct alinha em 8. Nenhuma ordem faz menos que o múltiplo do alinhamento acima da soma dos dados.',
      verify: {
        ask: 'A ordem “do maior para o menor alinhamento” é sempre a melhor decisão em um jogo?',
        question: {
          kind: 'choice',
          options: [
            { id: 'sim', label: 'Sim: menos bytes é sempre melhor.' },
            { id: 'nao', label: 'Não: pode separar membros usados juntos ou quebrar formatos já gravados.' },
          ],
        },
        answer: () => 'nao',
        why: 'Menor não quer dizer mais rápido: o que importa é quais bytes o laço toca. E dados gravados em disco ou enviados pela rede dependem da ordem atual.',
      },
    },
    {
      id: 'mudar-abi',
      title: 'O mesmo código em outra ABI',
      hypothesis: 'O item de inventário (`void*`, `long`, `int16`) tem 24 bytes em LP64. E em LLP64 (Windows x64)?',
      question: { kind: 'number', unit: 'bytes' },
      setup: { fields: preset('ticket'), abi: 'lp64' },
      task: 'Com o item de inventário, troque a ABI para LLP64.',
      reached: (_o, s) => s.abi === 'llp64' && encode(s.fields) === encode(preset('ticket')),
      measure: (o) => Number(o.size),
      explain: 'Explique qual tipo mudou e que problema isso causa em um arquivo salvo no Linux e lido no Windows.',
      reference: '`long` tem 8 bytes em LP64 e 4 em LLP64: `amount` vai para o offset 12 e o struct cai para 16. Gravar a memória do struct em um arquivo e lê-la na outra plataforma leria os bytes errados. Por isso formatos persistidos usam tipos de tamanho fixo e serialização explícita.',
      verify: {
        ask: 'O evento `bool · double` tem 16 bytes em LP64. E em i386 System V?',
        question: { kind: 'number', unit: 'bytes' },
        answer: () => layout(preset('clock'), 'ilp32').size,
        why: 'Ali, `double` dentro de um struct alinha em 4: offset 4 e tamanho 12. Nem “double alinha em 8” é universal.',
      },
    },
  ],
  criteria: [
    'Calcular à mão `sizeof`, `alignof` e os offsets de um struct de cinco membros.',
    'Explicar por que existe padding no fim.',
    'Citar um tipo cujo tamanho muda entre ABIs e a consequência prática.',
  ],
  real: [
    { kind: 'program', program: 'layout', param: (s) => encode(s.fields), why: 'Este struct, do jeito que está na tela, compilado: `sizeof`, `alignof` e offsets reais, ao lado dos calculados.' },
    { kind: 'demo', demo: 'arrays-memoria', why: 'Padding visto byte a byte na memória de um processo.' },
  ],
  realNote: 'A compilação real usa a ABI da máquina alvo: AArch64 ou x86-64 Linux (LP64) no container e no Compiler Explorer. Por isso a comparação do programa usa sempre a previsão LP64, qualquer que seja a ABI escolhida aqui: LLP64 e i386 ficam só no modelo, sem conferência por execução.',
  relatedLabs: ['struct-layout', 'cpp-memory-layout-lab'],
};
