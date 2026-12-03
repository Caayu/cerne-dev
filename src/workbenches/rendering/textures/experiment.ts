import type { Experiment } from '../../types';
import { bytes, fetches, render, type Config } from './model';

export type State = Config;
const base: State = { size: 256, filter: 'nearest', mips: 'none', height: 1, repeat: 1, bias: 0, format: 'rgba8' };
const r = (x: number, d = 1) => Math.round(x * 10 ** d) / 10 ** d;

export const experiment: Experiment<State> = {
  id: 'texturas',
  workbench: 'rendering',
  kind: 'model',
  title: 'Texturas: filtros, mipmaps e memória',
  objective: 'Relacionar texels por pixel, filtro e mipmap com a qualidade da imagem, e calcular quanto a textura ocupa.',
  prerequisites: [
    { lessonId: 'cpp-types-memory', why: 'bytes e potências de dois' },
    { lessonId: 'cerne-intro-loops', why: 'percorrer uma imagem' },
  ],
  terms: [
    { term: 'texel', meaning: 'Um elemento da textura, como o pixel é da tela.' },
    { term: 'UV', meaning: 'Coordenadas dentro da textura: (0, 0) a (1, 1) cobrem a textura inteira, e fora disso ela se repete.' },
    { term: 'nearest e bilinear', meaning: 'Usar o texel mais próximo; ou a média ponderada dos quatro vizinhos.' },
    { term: 'mipmap', meaning: 'Versões da textura com metade do lado, um quarto e assim por diante, já com a média feita.' },
    { term: 'LOD', meaning: 'Que mip usar: log₂ de quantos texels um pixel cobre. Negativo quando um texel cobre mais de um pixel.' },
    { term: 'aliasing', meaning: 'Padrões falsos que surgem ao amostrar menos do que o detalhe exige.' },
  ],
  model:
    'Um piso plano visto por uma câmera baixa, em 96 × 54 pixels. A textura é um tabuleiro com linhas finas. O LOD vem das derivadas exatas das coordenadas. A **referência** é a média de 64 amostras por pixel. O erro é a raiz do erro quadrático médio contra ela, em % da faixa de valores. Memória: RGBA8 usa 4 bytes por texel; BC1 e BC7, blocos de 4 × 4 em 8 e 16 bytes.',
  parameters: [
    { name: 'Tamanho e formato', effect: 'Lado da textura e bytes por texel.' },
    { name: 'Filtro e mips', effect: 'Como cada pixel lê a textura.' },
    { name: 'Viés de LOD', effect: 'Empurra para mips mais nítidos (−) ou mais suaves (+).' },
    { name: 'Altura e repetição', effect: 'Quantos texels caem em um pixel.' },
  ],
  actions: ['Comparar com a referência.', 'Fixar um filtro como A e trocar.', 'Procurar quando mips não fazem diferença.'],
  initial: base,
  observe: (s) => {
    const x = render(s);
    const total = bytes(s.size, s.format, s.mips !== 'none');
    return { rms: r(x.rms, 2), lodMin: r(x.lodMin), lodMax: r(x.lodMax), changed: x.changed, fetches: fetches(s), bytes: total, kib: r(total / 1024) };
  },
  observables: [
    { key: 'rms', label: 'Erro contra a referência', unit: '%' },
    { key: 'lodMin', label: 'Menor LOD' },
    { key: 'lodMax', label: 'Maior LOD' },
    { key: 'changed', label: 'Pixels mudados pelos mips' },
    { key: 'fetches', label: 'Texels lidos por amostra' },
    { key: 'bytes', label: 'Memória', unit: 'B' },
    { key: 'kib', label: 'Memória', unit: 'KiB' },
  ],
  limitations: [
    'Sem filtro anisotrópico, que é justamente o que trata pisos inclinados: aqui, mips borram mais do que deviam perto do horizonte.',
    'GPUs estimam o LOD por diferenças entre pixels vizinhos e com precisão finita; o modelo usa a derivada exata.',
    'BC1 e BC7 entram só na memória: a perda de qualidade da compressão não é simulada.',
    'A memória é a dos texels. Alinhamento, *streaming* e o layout interno da GPU não entram, e nenhum tempo é estimado.',
  ],
  investigations: [
    {
      id: 'memoria',
      title: 'O preço dos mips',
      hypothesis: 'Uma textura 1024 × 1024 RGBA8 ocupa 4 194 304 bytes. Com a cadeia completa de mips, quantos **por cento** a mais?',
      question: { kind: 'number', unit: '%', tolerance: 0.6 },
      setup: base,
      task: 'Escolha 1024, RGBA8, e ligue os mips.',
      reached: (_o, s) => s.size === 1024 && s.format === 'rgba8' && s.mips !== 'none',
      measure: (o) => r((Number(o.bytes) / 4194304 - 1) * 100, 1),
      explain: 'Explique a soma que leva a esse número.',
      reference: 'Cada nível tem um quarto do anterior: 1/4 + 1/16 + 1/64 + … = 1/3. São 33,3% a mais, qualquer que seja o tamanho. Dobrar o lado da textura, por outro lado, multiplica a memória por quatro.',
      verify: {
        ask: 'Trocando RGBA8 por BC7, sem mips, 1024 × 1024 passa a quantos KiB?',
        question: { kind: 'number', unit: 'KiB' },
        answer: () => bytes(1024, 'bc7', false) / 1024,
        why: 'BC7 usa 16 bytes por bloco de 16 texels: 1 byte por texel, um quarto dos 4 do RGBA8.',
      },
    },
    {
      id: 'distancia',
      title: 'Mais filtro, menos erro?',
      hypothesis: 'No piso inicial (nearest, sem mips) o erro é alto ao longe. Trocar **só** para bilinear, sem mips, resolve?',
      question: {
        kind: 'choice',
        options: [
          { id: 'sim', label: 'Sim: o erro cai para menos da metade.' },
          { id: 'nao', label: 'Não: o erro continua mais da metade do que era.' },
        ],
      },
      setup: base,
      task: 'Use bilinear sem mips, com o resto igual ao inicial. Depois, para comparar, ligue os mips.',
      reached: (_o, s) => s.filter === 'bilinear' && s.mips === 'none' && s.size === base.size && s.height === base.height && s.repeat === base.repeat && s.bias === 0,
      measure: (o) => (Number(o.rms) < render(base).rms / 2 ? 'sim' : 'nao'),
      explain: 'Compare quantos texels um pixel distante cobre com quantos o bilinear lê.',
      reference: 'Perto do horizonte um pixel cobre dezenas de texels, e o bilinear lê 4 deles: continua sendo uma amostra de um detalhe que não cabe. Mips resolvem porque a média já está pronta no nível certo. Bilinear serve à **ampliação**; mips, à **redução**.',
      verify: {
        ask: 'Que combinação lê 8 texels por amostra?',
        question: {
          kind: 'choice',
          options: [
            { id: 'trilinear', label: 'Bilinear com interpolação entre dois mips (trilinear).' },
            { id: 'nearest', label: 'Nearest com mips.' },
            { id: 'bilinear', label: 'Bilinear sem mips.' },
          ],
        },
        answer: () => (fetches({ filter: 'bilinear', mips: 'linear' }) === 8 ? 'trilinear' : 'bilinear'),
        why: 'Quatro em cada um dos dois níveis.',
      },
    },
    {
      id: 'sem-efeito',
      title: 'Quando mips não mudam nada',
      hypothesis: '“Ligar mips sempre muda a imagem deste piso.” Vale sempre?',
      question: {
        kind: 'choice',
        options: [
          { id: 'sempre', label: 'Vale sempre.' },
          { id: 'nao', label: 'Existe contraexemplo.' },
        ],
      },
      setup: { ...base, mips: 'linear', filter: 'bilinear' },
      task: 'Com mips ligados e viés 0, encontre uma configuração com **zero** pixels mudados pelos mips.',
      reached: (o, s) => s.mips !== 'none' && s.bias === 0 && o.changed === 0,
      measure: (o) => (o.changed === 0 ? 'nao' : 'sempre'),
      explain: 'Explique com o maior LOD da sua configuração, e o que isso diz sobre resolução de textura.',
      reference: 'Se o maior LOD é ≤ 0, nenhum pixel cobre mais de um texel: o nível 0 é usado em toda parte. A textura está sendo **ampliada**, e o que falta é resolução. O inverso também informa: se o LOD nunca desce abaixo de 1, o nível 0 (3/4 da memória) nunca é lido — é a base do *texture streaming*.',
      verify: {
        ask: 'Um objeto distante usa LOD entre 3 e 5. Se os mips 0 a 2 não estiverem na memória, o que se perde na imagem?',
        question: {
          kind: 'choice',
          options: [
            { id: 'nada', label: 'Nada, enquanto ele estiver longe.' },
            { id: 'tudo', label: 'O objeto fica sem textura.' },
            { id: 'cor', label: 'As cores mudam.' },
          ],
        },
        answer: () => 'nada',
        why: 'Só os níveis 3 a 5 são lidos. Ao se aproximar, os maiores precisam chegar a tempo.',
      },
    },
  ],
  criteria: ['Calcular a memória de uma textura com e sem mips em um formato dado.', 'Dizer se um caso é ampliação ou redução, e que filtro o trata.', 'Explicar aliasing como falta de amostras.'],
  real: [{ kind: 'program', program: 'mips', param: (s) => `${s.size},${s.format}`, why: 'O tamanho da cadeia de mips calculado em C++, nível por nível.' }],
  realNote: 'Amostragem real é feita por hardware de textura. O programa confere a aritmética da memória.',
  relatedLabs: [],
};
