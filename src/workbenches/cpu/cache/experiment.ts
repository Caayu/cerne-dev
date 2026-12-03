import type { Experiment } from '../../types';
import { capacity, simulate, totals, trace, type CacheConfig, type Policy, type TraceConfig } from './model';

export interface State extends Omit<TraceConfig, 'seed'> {
  line: number;
  sets: number;
  ways: number;
  policy: Policy;
  seed: number;
  /** Quantos acessos já foram feitos. */
  step: number;
}
export const config = (s: State): CacheConfig => ({ line: s.line, sets: s.sets, ways: s.ways, policy: s.policy, seed: s.seed });
export const accessesOf = (s: State) => trace(s, s.line);
export const resultOf = (s: State) => simulate(config(s), accessesOf(s));

const base: State = { line: 64, sets: 8, ways: 1, policy: 'lru', seed: 1, trace: 'sequential', n: 64, stride: 16, rows: 16, cols: 16, passes: 8, arrays: 2, distance: 512, step: 0 };
const run = (patch: Partial<State>) => totals(resultOf({ ...base, ...patch }).steps);
const cap = (s: State) => capacity(config(s));

export const experiment: Experiment<State> = {
  id: 'cache',
  workbench: 'cpu',
  kind: 'model',
  title: 'Cache: linhas, conjuntos e substituição',
  objective: 'Prever quais acessos acertam ou faltam a partir do endereço, e separar faltas compulsórias, de capacidade e de conflito.',
  prerequisites: [
    { lessonId: 'cpp-memory-layout', why: 'endereço, stride e linha de cache' },
    { lessonId: 'cpp-data-oriented', why: 'por que a ordem de acesso importa' },
  ],
  terms: [
    { term: 'linha (cache line)', meaning: 'Bloco de bytes vizinhos que entra e sai da cache junto.' },
    { term: 'conjunto (set)', meaning: 'Grupo de posições em que uma linha de memória pode ficar: número da linha módulo número de conjuntos.' },
    { term: 'ways (associatividade)', meaning: 'Quantas linhas cabem em cada conjunto. 1 way é mapeamento direto; 1 conjunto é totalmente associativa.' },
    { term: 'hit e miss', meaning: 'A linha já estava na cache (acerto) ou precisou ser trazida (falta).' },
    { term: 'compulsória, capacidade, conflito', meaning: 'Primeira vez que a linha aparece; a linha não caberia nem em uma cache totalmente associativa LRU do mesmo tamanho; caberia, mas o conjunto dela estava cheio.' },
  ],
  model:
    'Uma cache de **um nível** com `linha × conjuntos × ways` bytes. Cada acesso é uma leitura de 4 bytes dentro de uma linha. Falta traz a linha e, com o conjunto cheio, expulsa uma escolhida pela política: **LRU** (a usada há mais tempo), **FIFO** (a que entrou primeiro) ou **aleatória** (sorteio reproduzível pela seed). A classe da falta compara com uma cache totalmente associativa LRU da mesma capacidade.',
  parameters: [
    { name: 'Linha, conjuntos, ways', effect: 'A geometria. A capacidade é o produto dos três.' },
    { name: 'Política', effect: 'Quem sai de um conjunto cheio. Sem efeito com 1 way.' },
    { name: 'Traço', effect: 'A sequência de endereços: sequencial, embaralhado, com passo, matriz por linhas ou colunas, conjunto repetido, arrays em conflito, AoS e SoA.' },
    { name: 'Seed', effect: 'O embaralhamento e a política aleatória.' },
  ],
  actions: ['Avançar um acesso por vez e ver em que conjunto ele cai.', 'Mudar a geometria mantendo a capacidade.', 'Fixar um resultado como A e comparar.'],
  initial: base,
  observe: (s) => {
    const t = totals(resultOf(s).steps);
    return { ...t, ratio: t.accesses ? Math.round((t.misses / t.accesses) * 1000) / 10 : 0, bytes: cap(s) };
  },
  observables: [
    { key: 'accesses', label: 'Acessos' },
    { key: 'hits', label: 'Hits' },
    { key: 'misses', label: 'Misses' },
    { key: 'ratio', label: 'Taxa de miss', unit: '%' },
    { key: 'compulsory', label: 'Compulsórios' },
    { key: 'capacity', label: 'De capacidade' },
    { key: 'conflict', label: 'De conflito', help: 'com FIFO e aleatória, inclui o efeito da política' },
    { key: 'lines', label: 'Linhas distintas' },
    { key: 'bytes', label: 'Capacidade', unit: 'B' },
  ],
  limitations: [
    'Um nível só. Processadores têm hierarquia (L1, L2, L3), com políticas próprias e nem sempre documentadas.',
    'Não há prefetch, TLB, páginas, escrita suja, coerência entre núcleos, execução fora de ordem nem faltas simultâneas. Um prefetcher pode esconder boa parte das faltas de um traço sequencial.',
    'Nenhum ciclo ou nanossegundo é calculado: o modelo conta faltas, e o custo de cada uma depende da máquina.',
    'Os endereços começam em zero e são do modelo. Em um processo, a posição real depende do alocador e do sistema.',
  ],
  investigations: [
    {
      id: 'passo',
      title: 'O passo decide',
      hypothesis: 'Lendo 64 `int32_t` **em sequência**, com linhas de 64 bytes, a taxa de miss é 6,25%. Lendo um a cada 16 elementos (passo 16), quanto ela fica?',
      question: { kind: 'number', unit: '%', tolerance: 0.5 },
      setup: { ...base, trace: 'sequential', n: 64, stride: 1 },
      task: 'Com o traço “com passo”, linhas de 64 B e 64 acessos, use o passo 16.',
      reached: (_o, s) => s.trace === 'stride' && s.stride === 16 && s.line === 64 && s.n === 64,
      measure: (o) => Number(o.ratio),
      explain: 'Explique quantos elementos úteis vêm em cada linha nos dois casos.',
      reference: 'Cabem 16 `int32_t` em 64 bytes. Em sequência, 1 falta traz 16 elementos que serão usados: 1/16. Com passo 16, cada acesso está em uma linha nova: todos faltam, e 15/16 do que foi trazido não é lido. A quantidade de acessos é a mesma.',
      verify: {
        ask: 'E com passo 4, qual a taxa de miss?',
        question: { kind: 'number', unit: '%', tolerance: 0.5 },
        answer: () => {
          const t = run({ trace: 'stride', stride: 4 });
          return (t.misses / t.accesses) * 100;
        },
        why: 'Cada linha atende 16 ÷ 4 = 4 acessos: o primeiro falta e três acertam, 25%.',
      },
    },
    {
      id: 'conflito',
      title: 'Duas linhas que não cabem em 512 bytes',
      hypothesis: 'Dois arrays a 512 bytes um do outro são lidos alternadamente: A, B, A, B… 16 vezes ao todo. A cache tem 512 bytes, mapeamento direto, e **todas** as leituras faltam. Mantendo 512 bytes, mas com 2 ways, quantas faltam?',
      question: { kind: 'number', unit: 'misses' },
      setup: { ...base, trace: 'conflict', sets: 8, ways: 1, arrays: 2, distance: 512, passes: 8 },
      task: 'Sem mudar a capacidade (512 B) nem o traço, passe para 2 ways.',
      reached: (_o, s) => s.trace === 'conflict' && s.ways === 2 && s.arrays === 2 && s.distance === 512 && s.passes === 8 && cap(s) === 512,
      measure: (o) => Number(o.misses),
      explain: 'Explique por que 128 bytes úteis não cabiam em 512, e o que mudou.',
      reference: 'Com 8 conjuntos de 1 way, A e B têm o mesmo índice de conjunto (512 ÷ 64 = 8, e 8 mod 8 = 0): um expulsa o outro sempre, com 7 conjuntos vazios. Com 2 ways eles convivem no mesmo conjunto: só as 2 faltas compulsórias. O problema era de **conflito**, e não de capacidade.',
      verify: {
        ask: 'Com 2 ways e 512 B, entra um terceiro array, também a 512 B do anterior (A, B, C, A, B, C…, 8 voltas). Quantas faltas, com LRU?',
        question: { kind: 'number', unit: 'misses' },
        answer: () => run({ trace: 'conflict', sets: 4, ways: 2, arrays: 3, passes: 8 }).misses,
        why: 'Três linhas disputam duas posições em ordem circular: LRU expulsa sempre a próxima que será pedida. As 24 leituras faltam.',
      },
    },
    {
      id: 'politica',
      title: 'LRU é sempre a melhor escolha?',
      hypothesis: 'Uma cache totalmente associativa de 4 linhas percorre 5 linhas em círculo, 8 vezes. Alguma política do modelo faz **menos** faltas que LRU nesse traço?',
      question: {
        kind: 'choice',
        options: [
          { id: 'nao', label: 'Não: LRU é a melhor das três.' },
          { id: 'sim', label: 'Sim.' },
        ],
      },
      setup: { ...base, trace: 'repeat', sets: 1, ways: 4, n: 5, passes: 8 },
      task: 'Com 1 conjunto, 4 ways e o traço repetido de 5 linhas, procure uma política com menos de 40 misses.',
      reached: (o, s) => s.trace === 'repeat' && s.sets === 1 && s.ways === 4 && s.n === 5 && s.passes === 8 && Number(o.misses) < 40,
      measure: (o) => (Number(o.misses) < 40 ? 'sim' : 'nao'),
      explain: 'Explique por que LRU erra tudo aqui e em que carga de jogo isso aparece.',
      reference: 'LRU aposta que o usado há pouco será usado de novo. Em uma varredura circular maior que a cache acontece o contrário: a linha expulsa é exatamente a próxima. FIFO dá no mesmo; a aleatória às vezes poupa a linha certa. Aparece em laços que percorrem, todo frame, um array um pouco maior que a cache.',
      verify: {
        ask: 'No mesmo traço de 5 linhas e 8 voltas, com **5** ways e LRU, quantas faltas?',
        question: { kind: 'number', unit: 'misses' },
        answer: () => run({ trace: 'repeat', sets: 1, ways: 5, n: 5, passes: 8 }).misses,
        why: 'O conjunto de trabalho passou a caber: só as 5 compulsórias. Perto do limite, uma linha a mais muda de 40 para 5.',
      },
    },
  ],
  criteria: [
    'Dado um endereço, dizer linha, conjunto e deslocamento.',
    'Classificar uma falta e dizer que mudança a eliminaria.',
    'Dar um traço em que aumentar a cache não ajuda, e outro em que ajuda muito.',
  ],
  real: [{ kind: 'program', program: 'matriz', param: () => '16x16', why: 'As distâncias em bytes que produzem os traços por linhas e por colunas, calculadas por um programa compilado.' }],
  realNote: 'Faltas de cache reais só se observam com contadores de hardware, que são assunto da Fase 3. A execução real aqui confirma os endereços relativos, e não as faltas.',
  relatedLabs: ['cpp-memory-layout-lab', 'cpp-data-oriented-lab'],
};
