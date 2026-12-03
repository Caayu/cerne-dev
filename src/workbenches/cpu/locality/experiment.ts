import type { Experiment } from '../../types';
import { KERNELS, missRatio, type Config, type Kernel } from './model';

export interface State {
  n: number;
  elem: 4 | 8;
  block: number;
  line: number;
  sets: number;
  ways: number;
  shown: Kernel[];
}
export const configOf = (s: State): Config => ({ elem: s.elem, block: s.block, cache: { line: s.line, sets: s.sets, ways: s.ways, policy: 'lru', seed: 0 } });
const pct = (k: Kernel, s: State) => Math.round(missRatio(k, s.n, configOf(s)) * 1000) / 10;
const base: State = { n: 64, elem: 8, block: 8, line: 64, sets: 16, ways: 8, shown: [...KERNELS] };
const isBase = (s: State) => s.elem === 8 && s.line === 64 && s.sets === 16 && s.ways === 8;

export const experiment: Experiment<State> = {
  id: 'localidade',
  workbench: 'cpu',
  kind: 'model',
  title: 'Localidade: a ordem do laço',
  objective: 'Relacionar a ordem de dois laços aninhados, o tamanho dos dados e a geometria da cache com a taxa de miss.',
  prerequisites: [
    { lessonId: 'cpp-memory-layout', why: 'matriz em ordem de linhas e stride' },
    { lessonId: 'cpp-data-oriented', why: 'ordem de acesso e dados' },
  ],
  terms: [
    { term: 'localidade espacial', meaning: 'Usar logo os vizinhos do que foi usado agora.' },
    { term: 'localidade temporal', meaning: 'Voltar logo ao mesmo dado.' },
    { term: 'blocagem (tiling)', meaning: 'Percorrer a matriz em quadrados pequenos, para terminar com uma linha antes que ela saia da cache.' },
    { term: 'row-major', meaning: 'As linhas da matriz ficam uma após a outra na memória. É como C++ guarda `m[r][c]`.' },
  ],
  model: 'Cada laço gera os endereços que o código leria ou escreveria, na ordem escrita, e eles passam pela cache de um nível LRU do experimento anterior. O eixo vertical é a fração de acessos que falta. Cada ponto é uma simulação completa, iniciada com a cache vazia.',
  parameters: [
    { name: 'N', effect: 'Matriz N × N em que os resultados são lidos.' },
    { name: 'Elemento', effect: '`float` (4 B) ou `double` (8 B).' },
    { name: 'Bloco', effect: 'Lado do quadrado na transposta com blocagem. Só ela usa.' },
    { name: 'Cache', effect: 'Linha, conjuntos e ways.' },
  ],
  actions: ['Mover o N e ler os quatro laços.', 'Ligar e desligar curvas.', 'Procurar o bloco com menor taxa.'],
  initial: base,
  observe: (s) => ({
    rows: pct('rows', s),
    columns: pct('columns', s),
    transpose: pct('transpose', s),
    blocked: pct('blocked', s),
    matrix: s.n * s.n * s.elem,
    cache: s.line * s.sets * s.ways,
  }),
  observables: [
    { key: 'rows', label: 'Soma por linhas', unit: '%' },
    { key: 'columns', label: 'Soma por colunas', unit: '%' },
    { key: 'transpose', label: 'Transposta direta', unit: '%' },
    { key: 'blocked', label: 'Transposta em blocos', unit: '%' },
    { key: 'matrix', label: 'Matriz', unit: 'B' },
    { key: 'cache', label: 'Cache', unit: 'B' },
  ],
  limitations: [
    'Taxa de miss do modelo, e não tempo. Sem prefetch, TLB, páginas, hierarquia ou execução fora de ordem.',
    'Um compilador pode trocar a ordem dos laços ou vetorizar. O modelo percorre exatamente o que está escrito.',
    'As matrizes começam no endereço zero, alinhadas à linha. Um deslocamento diferente muda os conflitos.',
  ],
  investigations: [
    {
      id: 'colunas',
      title: 'A matriz que cabe',
      hypothesis: 'Cache de 8 KiB (64 B × 16 × 8), `double`. Com N = 128, somar por colunas falta em 100% dos acessos. Com **N = 16**, quanto falta?',
      question: { kind: 'number', unit: '%', tolerance: 0.5 },
      setup: { ...base, n: 128 },
      task: 'Leve N para 16 e compare as duas somas.',
      reached: (_o, s) => s.n === 16 && isBase(s),
      measure: (o) => Number(o.columns),
      explain: 'Explique por que a ordem deixa de importar quando a matriz cabe.',
      reference: 'Com N = 16 a matriz tem 2 048 bytes, 32 linhas, e cabe inteira. Cada linha é trazida uma vez e seus 8 `double` são usados antes de ela sair: 1/8 = 12,5%, em qualquer ordem. Com N = 128, uma coluna toca 128 linhas e, quando o laço volta para a vizinha, elas já saíram.',
      verify: {
        ask: 'Trocando `double` por `float` com N = 16, a soma por colunas falta em quantos por cento?',
        question: { kind: 'number', unit: '%', tolerance: 0.5 },
        answer: () => pct('columns', { ...base, n: 16, elem: 4 }),
        why: 'Cabem 16 `float` por linha: 1/16 = 6,25%. Cabendo tudo, a taxa é 1 por elementos de cada linha.',
      },
    },
    {
      id: 'potencia',
      title: 'Maior e mais barato',
      hypothesis: 'Na mesma cache, a soma por colunas com N = 64 falta em 100%. Com N = **48**, que tem 18 432 bytes e também não cabe nos 8 KiB, ela falta em 100%?',
      question: {
        kind: 'choice',
        options: [
          { id: 'igual', label: 'Sim: nenhuma das duas cabe.' },
          { id: 'menor', label: 'Não: falta bem menos.' },
        ],
      },
      setup: { ...base, n: 64 },
      task: 'Compare N = 64 e N = 48 na soma por colunas. Calcule o passo entre linhas vizinhas em cada caso.',
      reached: (_o, s) => s.n === 48 && isBase(s),
      measure: (o) => (Number(o.columns) < 90 ? 'menor' : 'igual'),
      explain: 'Explique com o passo em linhas de cache e os conjuntos visitados.',
      reference: 'Com N = 64, o passo é 512 B = 8 linhas: a coluna usa 2 dos 16 conjuntos, 32 linhas disputando 8 ways em cada um. Com N = 48, o passo é 384 B = 6 linhas: a coluna usa 8 conjuntos, 6 linhas em cada um, e cabe nas 8 ways até a coluna seguinte. Não basta o total caber: importa quantas linhas disputam cada conjunto.',
      verify: {
        ask: 'Qual providência ataca esse conflito sem mudar o algoritmo?',
        question: {
          kind: 'choice',
          options: [
            { id: 'padding', label: 'Alargar cada linha da matriz com padding, mudando o passo.' },
            { id: 'const', label: 'Declarar a matriz `const`.' },
            { id: 'reserve', label: 'Alocar a matriz no heap em vez da pilha.' },
          ],
        },
        answer: () => 'padding',
        why: 'O conflito vem do passo ser múltiplo do tamanho de um grupo de conjuntos. Mudar o passo espalha os acessos; onde a matriz mora, não.',
      },
    },
    {
      id: 'blocagem',
      title: 'Quadrados pequenos',
      hypothesis: 'Transposta com N = 128. Ela lê por linhas e escreve por colunas. Percorrer em blocos de lado 4 reduz as faltas?',
      question: {
        kind: 'choice',
        options: [
          { id: 'sim', label: 'Sim, muito.' },
          { id: 'nao', label: 'Não: os mesmos elementos são tocados.' },
        ],
      },
      setup: { ...base, n: 128, block: 64 },
      task: 'Com N = 128, procure um lado de bloco em que a transposta em blocos falte menos que a direta.',
      reached: (o, s) => s.n === 128 && isBase(s) && Number(o.blocked) < Number(o.transpose) * 0.75,
      measure: (o) => (Number(o.blocked) < Number(o.transpose) * 0.75 ? 'sim' : 'nao'),
      explain: 'Explique o que a blocagem preserva e por que blocos grandes demais perdem o efeito.',
      reference: 'São os mesmos acessos em outra ordem. Dentro de um bloco pequeno, as linhas do destino voltam a ser usadas antes de sair: aparece localidade temporal. Um bloco grande volta a precisar de mais linhas do que o conjunto comporta, e o resultado se aproxima do laço direto.',
      verify: {
        ask: 'Para 8 `double` por linha, por que um bloco de lado 2 desperdiça?',
        question: {
          kind: 'choice',
          options: [
            { id: 'parcial', label: 'Usa 2 dos 8 elementos da linha antes de partir para outro bloco.' },
            { id: 'instrucao', label: 'Blocos pares não são permitidos.' },
            { id: 'escrita', label: 'A escrita não passa pela cache.' },
          ],
        },
        answer: () => 'parcial',
        why: 'A linha pode sair antes que o resto dela seja usado. Um bloco próximo dos elementos por linha aproveita cada linha trazida.',
      },
    },
  ],
  criteria: ['Calcular a taxa de miss de uma varredura por linhas e por colunas em um caso pequeno.', 'Explicar um conflito pelo passo em linhas de cache.', 'Dizer quando trocar a ordem dos laços muda o resultado do programa, e quando só muda o acesso.'],
  real: [{ kind: 'program', program: 'matriz', param: (s) => `${Math.min(s.n, 64)}x${Math.min(s.n, 64)}`, why: 'Confirma que C++ guarda a matriz por linhas e dá o passo real entre vizinhos.' }],
  realNote: 'O programa real confirma endereços e resultados iguais nas duas ordens. O tempo e as faltas reais pedem medição, que é a Fase 3.',
  relatedLabs: ['cpp-memory-layout-lab'],
};
