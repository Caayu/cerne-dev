import type { Experiment } from '../../types';
import { distanceAt, PRESETS, render, resolution, type Config } from './model';

export interface State extends Config {
  preset: string;
}
export const load = (id: string): Pick<State, 'preset' | 'bodies'> => ({ preset: id, bodies: PRESETS.find((p) => p.id === id)!.bodies });
const base: State = { ...load('cena'), near: 0.5, far: 1000, bits: 24, func: 'less', write: true, order: [0, 1, 2] };
const poster: State = { ...base, ...load('cartaz'), near: 0.01, bits: 16 };
const r = (x: number, d = 3) => Math.round(x * 10 ** d) / 10 ** d;
const isPoster = (s: State) => JSON.stringify(s.bodies) === JSON.stringify(load('cartaz').bodies);
const isScene = (s: State) => JSON.stringify(s.bodies) === JSON.stringify(load('cena').bodies);

export const experiment: Experiment<State> = {
  id: 'profundidade',
  workbench: 'rendering',
  kind: 'model',
  title: 'Depth buffer: quem está na frente',
  objective: 'Prever o resultado do teste de profundidade, o efeito da ordem de desenho e quando a precisão não basta (z-fighting).',
  prerequisites: [
    { lessonId: 'cpp-types-memory', why: 'representação inteira e precisão' },
    { lessonId: 'cerne-intro-conditions', why: 'comparações' },
  ],
  terms: [
    { term: 'depth buffer', meaning: 'Uma imagem com a profundidade do que já foi desenhado em cada pixel.' },
    { term: 'teste de profundidade', meaning: 'Comparar a profundidade nova com a guardada, e descartar o fragmento se falhar.' },
    { term: 'fragmento', meaning: 'Candidato a pixel produzido pela rasterização de um objeto.' },
    { term: 'overdraw', meaning: 'Pixels escritos e depois cobertos: trabalho que não aparece.' },
    { term: 'z-fighting', meaning: 'Duas superfícies tão próximas que o formato não distingue qual está na frente.' },
  ],
  model:
    'Profundidade de NDC em [0, 1]: `d = far·(z − near) / (z·(far − near))`, em que z é a distância à câmera. O valor é arredondado para o formato (8, 16, 24 bits inteiros, ou `float`). O buffer começa em 1. Um fragmento passa se a comparação é verdadeira; com escrita ligada, grava a sua profundidade.',
  parameters: [
    { name: 'Near e far', effect: 'Como a faixa de distâncias é distribuída na profundidade.' },
    { name: 'Formato', effect: 'Quantos valores distintos existem.' },
    { name: 'Comparação e escrita', effect: 'A regra do teste e se o buffer é atualizado.' },
    { name: 'Ordem de desenho', effect: 'A sequência em que os objetos chegam.' },
    { name: 'Distâncias', effect: 'De cada objeto.' },
  ],
  actions: ['Trocar a ordem de desenho.', 'Aproximar o near de zero.', 'Desligar a escrita.'],
  initial: base,
  observe: (s) => {
    const x = render(s);
    const res = resolution(s.near, s.far, s.bits, s.bodies[1].distance);
    return { fragments: x.fragments, passed: x.passed, rejected: x.fragments - x.passed, overdraw: x.passed - x.shown, wrong: x.wrong, half: r(distanceAt(s.near, s.far, 0.5), 4), resolution: res === null ? null : r(res * 1000, 3) };
  },
  observables: [
    { key: 'fragments', label: 'Fragmentos' },
    { key: 'passed', label: 'Passaram no teste' },
    { key: 'rejected', label: 'Rejeitados' },
    { key: 'overdraw', label: 'Escritos e cobertos' },
    { key: 'wrong', label: 'Pixels errados', help: 'o visível não é o mais próximo' },
    { key: 'half', label: 'Distância em que d = 0,5' },
    { key: 'resolution', label: 'Menor passo no 2º objeto', unit: 'milésimos', help: 'diferença de distância que um passo do formato inteiro distingue' },
  ],
  limitations: [
    'Sem early-Z, Hi-Z, MSAA, compressão nem reversed-Z. Reversed-Z com `float` distribui melhor a precisão e é comum em engines; aqui só a forma direta é calculada.',
    'Cada objeto é um retângulo plano, e a distância varia linearmente com x na tela (uma simplificação: em perspectiva, é 1/z que varia assim).',
    'Contagem de fragmentos não é custo: o preço de um fragmento depende do shader e da GPU.',
    'Transparência não é tratada: o teste de profundidade sozinho não a resolve.',
  ],
  investigations: [
    {
      id: 'ordem',
      title: 'A ordem muda a imagem?',
      hypothesis: 'Parede, baú e personagem são desenhados de trás para a frente. Invertendo a ordem (frente primeiro), o que muda?',
      question: {
        kind: 'choice',
        options: [
          { id: 'imagem', label: 'A imagem: o último desenhado fica por cima.' },
          { id: 'trabalho', label: 'A imagem é a mesma; muda quantos fragmentos passam.' },
          { id: 'nada', label: 'Nada.' },
        ],
      },
      setup: base,
      task: 'Na cena original, com “less” e escrita, desenhe na ordem personagem, baú, parede.',
      reached: (_o, s) => isScene(s) && s.order.join() === '2,1,0' && s.func === 'less' && s.write,
      measure: (o) => (Number(o.wrong) === 0 && Number(o.overdraw) === 0 ? 'trabalho' : 'imagem'),
      explain: 'Explique por que desenhar opacos de frente para trás interessa, se a imagem é a mesma.',
      reference: 'O teste de profundidade torna a imagem independente da ordem, para opacos. Mas de trás para a frente a parede inteira é escrita e depois coberta. De frente para trás, o que está atrás é rejeitado: nenhum pixel escrito à toa. Se o teste acontece antes do shader, o shader rejeitado não roda.',
      verify: {
        ask: 'Com a escrita de profundidade **desligada** e ordem personagem, baú, parede, o que aparece nos pixels do personagem?',
        question: {
          kind: 'choice',
          options: [
            { id: 'parede', label: 'A parede.' },
            { id: 'personagem', label: 'O personagem.' },
          ],
        },
        answer: () => {
          const x = render({ ...base, order: [2, 1, 0], write: false });
          return x.visible[10 * 32 + 20] === 0 ? 'parede' : 'personagem';
        },
        why: 'Sem escrita, o buffer continua em 1 e tudo passa: vale a ordem de desenho.',
      },
    },
    {
      id: 'metade',
      title: 'Onde mora a precisão',
      hypothesis: 'Near 0,1 e far 1000. A que distância a profundidade já vale **0,5**?',
      question: { kind: 'number', unit: 'unidades', tolerance: 0.02 },
      setup: base,
      task: 'Ajuste near para 0,1 e far para 1000.',
      reached: (_o, s) => Math.abs(s.near - 0.1) < 1e-9 && s.far === 1000,
      measure: (o) => Number(o.half),
      explain: 'Explique o que sobra para o resto da cena.',
      reference: 'Cerca de 0,2: duas vezes o near. Metade de todos os valores possíveis serve aos primeiros 10 cm depois do near, e a outra metade aos 999,8 restantes. A profundidade varia com 1/z. Afastar o near devolve precisão ao longe; afastar o far quase não muda nada.',
      verify: {
        ask: 'Com near 1 e far 1000, a que distância d = 0,5?',
        question: { kind: 'number', unit: 'unidades', tolerance: 0.05 },
        answer: () => distanceAt(1, 1000, 0.5),
        why: 'Aproximadamente 2: duas vezes o near outra vez.',
      },
    },
    {
      id: 'z-fighting',
      title: 'O cartaz que pisca',
      hypothesis: 'Um cartaz está 0,1 à frente de uma parede, a 20 unidades, com 16 bits e near 0,01. Há pixels errados. Sem mexer no formato nem nos objetos, dá para zerá-los?',
      question: {
        kind: 'choice',
        options: [
          { id: 'near', label: 'Sim, afastando o near.' },
          { id: 'far', label: 'Sim, só aproximando o far até 50.' },
          { id: 'nao', label: 'Não: 16 bits são poucos.' },
        ],
      },
      setup: poster,
      task: 'Na cena do cartaz, com 16 bits, procure near e far que deixem 0 pixels errados.',
      reached: (o, s) => isPoster(s) && s.bits === 16 && s.func === 'less' && s.write && s.order.join() === '0,1,2' && Number(o.wrong) === 0,
      measure: () => (render({ ...poster, far: 50 }).wrong > 0 && render({ ...poster, near: 0.5 }).wrong === 0 ? 'near' : 'far'),
      explain: 'Use a “menor passo” para explicar por que a parede e o cartaz ficaram indistinguíveis.',
      reference: 'O passo é ≈ z²/(near · 65535): com near 0,01 e z = 20, cerca de 0,6, maior que o 0,1 que separa as superfícies. Com near 0,5 o passo cai para 0,012. Aproximar o far quase não ajuda, porque ele quase não aparece na conta. Em produção também se usam *depth bias*, reversed-Z ou se evita superfícies coplanares.',
      verify: {
        ask: 'Dobrar a distância do cartaz e da parede multiplica o menor passo por quanto, aproximadamente?',
        question: { kind: 'number', unit: '×', tolerance: 0.1 },
        answer: () => resolution(0.5, 1000, 16, 40)! / resolution(0.5, 1000, 16, 20)!,
        why: 'O passo cresce com z²: quatro vezes. Z-fighting piora depressa ao longe.',
      },
    },
  ],
  criteria: ['Simular à mão o teste de profundidade de três fragmentos.', 'Estimar a precisão em uma distância a partir de near e bits.', 'Dizer o que a ordem de desenho muda e o que não muda.'],
  real: [{ kind: 'program', program: 'profundidade', param: (s) => `${s.near},${s.far},${s.bits === 32 ? 24 : s.bits}`, why: 'A fórmula e a quantização em C++, com as mesmas near, far e bits.' }],
  realNote: 'O programa confere a conta e a quantização. O depth buffer de uma GPU não é observado.',
  relatedLabs: ['bit-inspector'],
};
