import type { Experiment } from '../../types';
import { evaluate, totalBytes, type Config, type LayoutKind } from './model';

export type State = Config;
const lines = (s: State, layout: LayoutKind) => evaluate({ ...s, layout }).lines.size;

export const experiment: Experiment<State> = {
  id: 'aos-soa',
  workbench: 'memoria',
  kind: 'model',
  title: 'AoS × SoA: que bytes o laço toca',
  objective: 'Decidir a organização de dados a partir do padrão de acesso, e encontrar o caso em que SoA é pior.',
  prerequisites: [
    { lessonId: 'cpp-memory-layout', why: 'offset, stride e linha de cache' },
    { lessonId: 'cpp-data-oriented', why: 'organização orientada a dados' },
  ],
  terms: [
    { term: 'AoS', meaning: '*Array of Structs*: um array em que cada elemento é a entidade inteira.' },
    { term: 'SoA', meaning: '*Struct of Arrays*: um array por campo; a entidade `i` é o índice `i` de todos eles.' },
    { term: 'AoSoA', meaning: 'Híbrido: blocos de N entidades, e dentro de cada bloco um pequeno SoA.' },
    { term: 'linha de cache', meaning: 'A menor unidade que a cache traz da memória. Tocar 1 byte traz a linha inteira.' },
  ],
  model:
    'Cada campo tem o endereço que o layout lhe dá (array alinhado a uma linha; em SoA, cada campo começa em uma linha nova). O modelo conta as linhas **distintas** que contêm ao menos um byte lido. Trazidos = linhas × tamanho da linha; úteis = bytes que o laço de fato lê.',
  parameters: [
    { name: 'Layout', effect: 'AoS, SoA ou blocos (AoSoA).' },
    { name: 'Entidades', effect: 'Tamanho do array.' },
    { name: 'Campos usados', effect: 'O que o laço lê de cada entidade.' },
    { name: 'Padrão', effect: 'Todas as entidades em sequência, ou uma só.' },
    { name: 'Linha e bloco', effect: 'Tamanho da linha e quantas entidades por bloco no híbrido.' },
  ],
  actions: ['Ligar e desligar campos.', 'Trocar de layout sem mudar o laço.', 'Fixar um resultado como A e comparar.'],
  initial: { layout: 'aos', count: 64, used: ['hp'], pattern: 'all', line: 64, block: 8, entity: 5 },
  observe: (s) => {
    const r = evaluate(s);
    return {
      lines: r.lines.size,
      loaded: r.loaded,
      useful: r.useful,
      ratio: r.loaded ? Math.round((r.useful / r.loaded) * 1000) / 10 : 0,
      total: totalBytes(s),
      aos: lines(s, 'aos'),
      soa: lines(s, 'soa'),
      versus: lines(s, 'aos') > lines(s, 'soa') ? 'AoS toca mais' : lines(s, 'aos') < lines(s, 'soa') ? 'AoS toca menos' : 'empate',
    };
  },
  observables: [
    { key: 'lines', label: 'Linhas tocadas' },
    { key: 'loaded', label: 'Bytes trazidos', unit: 'B' },
    { key: 'useful', label: 'Bytes úteis', unit: 'B' },
    { key: 'ratio', label: 'Aproveitamento', unit: '%' },
    { key: 'total', label: 'Dados ao todo', unit: 'B' },
    { key: 'versus', label: 'AoS contra SoA neste laço', help: 'comparação das linhas tocadas, qualquer que seja o layout mostrado' },
  ],
  limitations: [
    'Linhas tocadas não são cache misses: o modelo não tem cache, prefetch, TLB nem páginas. Uma travessia sequencial pode esconder parte do custo.',
    'Nenhum tempo é estimado. Menos linhas é uma hipótese a medir, e não uma garantia de velocidade.',
    'SoA real também custa em código: mais ponteiros, inserção e remoção em vários arrays, e APIs que esperam o objeto inteiro.',
  ],
  investigations: [
    {
      id: 'um-campo',
      title: 'Ler só o hp de 64 NPCs',
      hypothesis: 'Cada NPC ocupa 64 bytes em AoS, e a linha tem 64. Para ler o `hp` (4 bytes) dos 64, quantas linhas o layout **SoA** toca?',
      question: { kind: 'number', unit: 'linhas' },
      setup: { layout: 'aos', count: 64, used: ['hp'], pattern: 'all', line: 64 },
      task: 'Veja o resultado em AoS, troque para SoA e registre.',
      reached: (_o, s) => s.layout === 'soa' && s.count === 64 && s.pattern === 'all' && s.line === 64 && s.used.join() === 'hp',
      measure: (o) => Number(o.lines),
      explain: 'Explique, com contas, o que muda entre os dois layouts e o que continua igual.',
      reference: 'Os bytes úteis são os mesmos: 256. Em AoS cada `hp` está em uma linha diferente (64 linhas, 4 096 bytes, 6,25% de aproveitamento). Em SoA eles são vizinhos: 256 ÷ 64 = 4 linhas.',
      verify: {
        ask: 'E se o laço ler `position` e `velocity` (24 bytes) das 64 entidades em SoA?',
        question: { kind: 'number', unit: 'linhas' },
        answer: () => evaluate({ layout: 'soa', count: 64, used: ['position', 'velocity'], pattern: 'all', line: 64, block: 8, entity: 0 }).lines.size,
        why: '64 × 12 = 768 bytes = 12 linhas por campo: 24. Em AoS seriam 64. A vantagem diminui à medida que o laço usa mais da entidade.',
      },
    },
    {
      id: 'contraexemplo',
      title: 'Quando AoS ganha',
      hypothesis: '“SoA nunca toca mais linhas que AoS, para o mesmo laço.” Vale sempre?',
      question: {
        kind: 'choice',
        options: [
          { id: 'sempre', label: 'Vale sempre.' },
          { id: 'nao', label: 'Existe contraexemplo.' },
        ],
      },
      task: 'Encontre uma configuração em que o mesmo laço toque **menos** linhas em AoS do que em SoA.',
      reached: (o) => Number(o.aos) > 0 && Number(o.aos) < Number(o.soa),
      measure: (o) => (Number(o.aos) < Number(o.soa) ? 'nao' : 'sempre'),
      explain: 'Explique que padrão de acesso você encontrou e onde ele aparece em um jogo.',
      reference: 'Acessar **uma** entidade inteira: em AoS ela está em uma linha; em SoA, cada campo está em um array diferente, uma linha por campo. É o caso de resolver um golpe entre dois personagens, ou de inspecionar um NPC. O layout certo depende do laço que domina.',
      verify: {
        ask: 'Qual é a primeira pergunta para escolher entre AoS e SoA em um sistema de NPCs?',
        question: {
          kind: 'choice',
          options: [
            { id: 'qual', label: 'Qual layout é mais moderno?' },
            { id: 'acesso', label: 'Que campos são lidos juntos, por quantas entidades, e com que frequência?' },
            { id: 'bytes', label: 'Qual ocupa menos bytes no total?' },
          ],
        },
        answer: () => 'acesso',
        why: 'O total quase não muda entre os layouts. O que muda é quais bytes ficam juntos, e isso só se decide conhecendo o acesso.',
      },
    },
    {
      id: 'hibrido',
      title: 'O meio-termo em blocos',
      hypothesis: 'Com blocos de 8 entidades, ler só o `hp` das 64: quantas linhas?',
      question: { kind: 'number', unit: 'linhas' },
      setup: { layout: 'aosoa', count: 64, used: ['hp'], pattern: 'all', line: 64, block: 8 },
      task: 'Use o layout em blocos com 8 entidades. Depois varie o bloco.',
      reached: (_o, s) => s.layout === 'aosoa' && s.block === 8 && s.count === 64 && s.used.join() === 'hp' && s.pattern === 'all' && s.line === 64,
      measure: (o) => Number(o.lines),
      explain: 'Explique por que o resultado fica entre AoS e SoA, e o que um bloco maior faz.',
      reference: 'Cada bloco tem os 8 `hp` juntos (32 bytes), em uma linha; são 8 blocos, então 8 linhas. A linha traz 32 bytes úteis e 32 de vizinhos. Um bloco maior se aproxima de SoA; um de 1 entidade é AoS.',
      verify: {
        ask: 'Com blocos de 16, o mesmo laço toca quantas linhas?',
        question: { kind: 'number', unit: 'linhas' },
        answer: () => evaluate({ layout: 'aosoa', count: 64, used: ['hp'], pattern: 'all', line: 64, block: 16, entity: 0 }).lines.size,
        why: '16 × 4 = 64 bytes de `hp` por bloco: uma linha inteira útil, 4 blocos, 4 linhas — igual ao SoA para este laço, e com a entidade ainda perto de si mesma.',
      },
    },
  ],
  criteria: [
    'Calcular as linhas tocadas por um laço em AoS e em SoA, sem o laboratório.',
    'Dar um exemplo de jogo para cada layout e justificar pelo acesso.',
    'Explicar por que “menos linhas tocadas” ainda precisa ser medido.',
  ],
  real: [{ kind: 'program', program: 'aos-soa', param: (s) => String(s.count), why: 'O stride real de cada layout e a distância entre o `hp` de duas entidades vizinhas, calculados por um programa compilado.' }],
  realNote: 'Um programa comum não enxerga linhas de cache nem misses: para isso é preciso um profiler de hardware, que pertence à Fase 3. O que se observa aqui são distâncias entre endereços.',
  relatedLabs: ['cpp-data-oriented-lab', 'cpp-memory-layout-lab'],
};
