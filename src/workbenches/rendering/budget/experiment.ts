import type { Experiment } from '../../types';
import { DEFAULT_PASSES, evaluate, type Config } from './model';

export type State = Config;
const base: State = { target: 60, refresh: 60, vsync: false, resolution: '1440p', scale: 1, passes: DEFAULT_PASSES, game: 8, render: 5, rhi: 2, parallel: 0, workers: 4, pipelined: true };
const r = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
const samePasses = (s: State) => JSON.stringify(s.passes) === JSON.stringify(DEFAULT_PASSES);

export const experiment: Experiment<State> = {
  id: 'frame-budget',
  workbench: 'rendering',
  kind: 'model',
  title: 'Frame budget: onde vão os milissegundos',
  objective: 'Encontrar o estágio que limita um frame hipotético e prever que mudança o melhora, e qual não muda nada.',
  prerequisites: [
    { lessonId: 'perf-frame-anatomy', why: 'game, render, RHI e GPU em um frame' },
    { lessonId: 'perf-methodology', why: 'hipótese e medição' },
  ],
  terms: [
    { term: 'frame budget', meaning: 'Tempo disponível por frame: 1000 ms dividido pelos FPS pretendidos.' },
    { term: 'gargalo', meaning: 'O estágio mais demorado. Com estágios sobrepostos, é ele que define o intervalo entre frames.' },
    { term: 'passe', meaning: 'Uma etapa da GPU no frame: sombras, geometria, iluminação…' },
    { term: 'escala de resolução', meaning: 'Renderizar com menos pixels e ampliar. 70% em cada eixo são 49% dos pixels.' },
    { term: 'vsync', meaning: 'Mostrar o frame só no início de uma atualização do monitor.' },
  ],
  model:
    'Custos **hipotéticos**, que você escolhe. Passe = fixo + (ms por megapixel × megapixels). GPU = soma dos passes. A parte paralela da game thread segue a lei de Amdahl. Com estágios sobrepostos, o intervalo é o do maior; em série, é a soma. Com vsync, sobe para o próximo múltiplo do período do monitor.',
  parameters: [
    { name: 'Alvo', effect: '30, 40, 60 ou 120 FPS.' },
    { name: 'Resolução e escala', effect: 'Pixels sombreados.' },
    { name: 'CPU', effect: 'Game, render e RHI; fração paralela e workers.' },
    { name: 'Passes', effect: 'Custo fixo e por megapixel de cada um.' },
    { name: 'Vsync e monitor', effect: 'Como o intervalo é arredondado.' },
  ],
  actions: ['Cortar um custo e ver se o intervalo muda.', 'Baixar a escala de resolução.', 'Comparar sobreposto e em série.'],
  initial: base,
  observe: (s) => {
    const x = evaluate(s);
    return { budget: r(x.budget), gpu: r(x.gpu), game: r(x.game), interval: r(x.interval), limiting: x.limiting.join(' e '), shown: r(x.shown), fps: r(x.fps, 1), meets: x.meets, latency: r(x.latency) };
  },
  observables: [
    { key: 'budget', label: 'Orçamento', unit: 'ms' },
    { key: 'game', label: 'Game thread', unit: 'ms' },
    { key: 'gpu', label: 'GPU', unit: 'ms' },
    { key: 'interval', label: 'Intervalo calculado', unit: 'ms' },
    { key: 'limiting', label: 'Quem limita' },
    { key: 'shown', label: 'Intervalo mostrado', unit: 'ms' },
    { key: 'fps', label: 'FPS do modelo' },
    { key: 'meets', label: 'Cumpre o alvo' },
    { key: 'latency', label: 'Soma dos estágios', unit: 'ms', help: 'aproximação da latência de um frame' },
  ],
  limitations: [
    '**Nenhum número daqui é medição.** Os custos são hipóteses suas; em um jogo, só um profiler os diz, e variam por cena, máquina e frame.',
    'Custo linear por pixel é uma aproximação: largura de banda, cache, overdraw e esperas fazem diferença.',
    'Estágios sobrepostos supõem sincronização perfeita. Não há passes assíncronos, picos, coleta de lixo nem streaming.',
    'Não representa Lumen, Nanite, TSR nem nenhuma GPU.',
  ],
  investigations: [
    {
      id: 'gargalo',
      title: 'Otimizar o que não limita',
      hypothesis: 'Na configuração inicial a game thread leva 8 ms. Cortá-la para **4 ms** muda o intervalo entre frames em quanto?',
      question: { kind: 'number', unit: 'ms', tolerance: 0.05 },
      setup: base,
      task: 'Reduza só a game thread para 4 ms e compare o intervalo com o inicial.',
      reached: (_o, s) => s.game === 4 && s.parallel === 0 && s.pipelined && s.resolution === '1440p' && s.scale === 1 && samePasses(s),
      measure: (o) => r(r(evaluate(base).interval) - Number(o.interval)) || 0,
      explain: 'Explique por que metade do trabalho da CPU sumiu e os FPS não mudaram.',
      reference: 'Zero. A GPU leva 18,75 ms e é quem limita: os estágios estão sobrepostos, e o intervalo é o do mais lento. O que melhorou foi a soma dos estágios (a latência). Antes de otimizar, descubra o gargalo; depois, meça de novo, porque ele pode ter mudado de lugar.',
      verify: {
        ask: 'Com os estágios **em série**, o mesmo corte de 4 ms mudaria o intervalo em quanto?',
        question: { kind: 'number', unit: 'ms', tolerance: 0.05 },
        answer: () => evaluate({ ...base, pipelined: false }).interval - evaluate({ ...base, pipelined: false, game: 4 }).interval,
        why: 'Em série tudo soma: os 4 ms saem inteiros.',
      },
    },
    {
      id: 'escala',
      title: 'Metade dos pixels, metade do tempo?',
      hypothesis: 'A escala de resolução vai de 100% para 70% (49% dos pixels). Os 18,75 ms da GPU caem para quanto?',
      question: { kind: 'number', unit: 'ms', tolerance: 0.15 },
      setup: base,
      task: 'Use escala 70% com os passes originais, em 1440p.',
      reached: (_o, s) => s.scale === 0.7 && s.resolution === '1440p' && samePasses(s),
      measure: (o) => Number(o.gpu),
      explain: 'Separe o que escala com pixels do que não escala.',
      reference: '3,6864 megapixels × 4 ms = 14,75 ms dependem de pixels; 4 ms são fixos (sombras, parte da geometria, interface). Com 49% dos pixels: 7,23 + 4 = 11,23 ms. Caiu 40%, e não 51%. Se o gargalo fosse um custo fixo, a resolução não ajudaria — é um teste rápido para saber de que tipo ele é.',
      verify: {
        ask: 'Um frame limitado pela GPU quase não muda ao baixar a resolução. O que isso sugere?',
        question: {
          kind: 'choice',
          options: [
            { id: 'fixo', label: 'O custo é de trabalho que não depende de pixels, como vértices ou sombras.' },
            { id: 'cpu', label: 'É a CPU que limita, com certeza.' },
            { id: 'pixel', label: 'O shader de pixel é o gargalo.' },
          ],
        },
        answer: () => 'fixo',
        why: 'O enunciado já diz que é a GPU. Sem sensibilidade a pixels, sobram os custos por vértice, por draw ou de passes de tamanho fixo.',
      },
    },
    {
      id: 'vsync',
      title: 'Um milissegundo a mais',
      hypothesis: 'Monitor de 60 Hz com vsync. O frame passa de 16 ms para 17 ms. Quantos FPS o modelo mostra?',
      question: { kind: 'number', unit: 'FPS', tolerance: 0.5 },
      setup: { ...base, vsync: true, scale: 0.5 },
      task: 'Com vsync a 60 Hz, ajuste os custos até o intervalo calculado ficar entre 16,7 e 20 ms.',
      reached: (o, s) => s.vsync && s.refresh === 60 && Number(o.interval) > 16.67 && Number(o.interval) <= 20,
      measure: (o) => Number(o.fps),
      explain: 'Explique o degrau, e por que 40 FPS combinam com um monitor de 120 Hz.',
      reference: 'O frame perde a atualização de 16,67 ms e espera a próxima, em 33,33 ms: 30 FPS. No modelo, um monitor de 120 Hz oferece degraus de 8,33 ms, e 25 ms (40 FPS) é um deles. Taxa variável (VRR) elimina os degraus dentro da faixa do monitor, e não é modelada.',
      verify: {
        ask: 'Com monitor de 120 Hz e vsync, o mesmo frame de 17 ms é mostrado a cada quantos ms?',
        question: { kind: 'number', unit: 'ms', tolerance: 0.05 },
        answer: () => Math.ceil(17 / (1000 / 120)) * (1000 / 120),
        why: 'Três períodos de 8,33 ms: 25 ms, 40 FPS.',
      },
    },
  ],
  criteria: ['Converter FPS em orçamento e de volta.', 'Apontar o gargalo e prever o efeito de um corte fora dele.', 'Separar custos por pixel de custos fixos em um experimento.'],
  real: [],
  realNote: 'Não há execução real neste experimento: medir um frame exige um profiler e um jogo rodando, que o Cerne ainda não oferece. Todos os custos são hipóteses.',
  relatedLabs: ['perf-frame-anatomy-trace', 'perf-methodology-trace'],
};
