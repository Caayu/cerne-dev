import type { Experiment } from '../../types';
import { encode, transform, type Config } from './model';

export type State = Config;
export const base: State = { position: [0, 0, -8], turn: 30, size: [1, 1, 1], order: 'TRS', camera: [0, 0, 0], yaw: 0, pitch: 0, fov: 60, near: 0.5, far: 100, vertex: [1, 1, 1] };
const fmt = (v: readonly number[]) => v.map((x) => (Math.round(x * 100) / 100 || 0).toLocaleString('pt-BR')).join(' · ');
const round = (x: number) => Math.round(x * 1000) / 1000 || 0;
const spin: Partial<State> = { position: [4, 0, 0], turn: 90, size: [1, 1, 1], order: 'TRS', vertex: [1, 0, 0] };

export const experiment: Experiment<State> = {
  id: 'transformacoes',
  workbench: 'rendering',
  kind: 'model',
  title: 'Transformações: de local a pixel',
  objective: 'Acompanhar um vértice por local, world, view, clip, NDC e tela, e prever o efeito da ordem das matrizes e da divisão por w.',
  prerequisites: [{ lessonId: 'cerne-intro-objects', why: 'structs com campos, como posição e escala' }],
  terms: [
    { term: 'espaço', meaning: 'Um sistema de coordenadas: o do objeto (local), o do mundo (world), o da câmera (view), e o de recorte (clip).' },
    { term: 'matriz 4×4', meaning: 'Tabela que leva um ponto de um espaço a outro. A quarta linha e a quarta coordenada (`w`) permitem translação e perspectiva.' },
    { term: 'TRS', meaning: 'Translação · Rotação · Escala, aplicadas da direita para a esquerda: primeiro escala, depois gira, depois move.' },
    { term: 'clip e NDC', meaning: 'Clip é o resultado da projeção, com `w`. NDC (*normalized device coordinates*) é clip dividido por `w`.' },
    { term: 'frustum', meaning: 'O volume que a câmera enxerga, entre os planos near e far.' },
  ],
  model:
    '`clip = P · V · M · local`, com vetores-coluna, sistema **destro**, Y para cima, câmera olhando para −Z e profundidade de NDC em [0, 1]. `P` usa o fov vertical e aspecto 16:9. Dentro do frustum: `−w ≤ x, y ≤ w` e `0 ≤ z ≤ w`. A tela tem 320 × 180 pixels, com Y para baixo.',
  parameters: [
    { name: 'Objeto', effect: 'Posição, rotação em Y e escala.' },
    { name: 'Ordem', effect: 'Como as três matrizes do objeto são multiplicadas.' },
    { name: 'Câmera', effect: 'Posição, yaw, pitch, fov, near e far.' },
    { name: 'Vértice', effect: 'O ponto local acompanhado.' },
  ],
  actions: ['Escolher um vértice do cubo.', 'Trocar a ordem das matrizes.', 'Passar o objeto para trás da câmera.'],
  initial: base,
  observe: (s) => {
    const t = transform(s);
    return {
      world: fmt(t.world.slice(0, 3)),
      worldX: round(t.world[0]),
      worldZ: round(t.world[2]),
      view: fmt(t.eye.slice(0, 3)),
      clip: fmt(t.clip),
      w: round(t.clip[3]),
      ndc: t.ndc ? fmt(t.ndc) : 'sem sentido (w ≤ 0)',
      pixel: t.pixel ? fmt([t.pixel.x, t.pixel.y]) : null,
      inside: t.inside,
    };
  },
  observables: [
    { key: 'world', label: 'World (x · y · z)' },
    { key: 'view', label: 'View (x · y · z)' },
    { key: 'clip', label: 'Clip (x · y · z · w)' },
    { key: 'w', label: 'w', help: 'a distância ao longo do eixo da câmera' },
    { key: 'ndc', label: 'NDC (x · y · z)' },
    { key: 'pixel', label: 'Pixel (x · y)' },
    { key: 'inside', label: 'Dentro do frustum' },
    { key: 'worldX', label: 'World x' },
    { key: 'worldZ', label: 'World z' },
  ],
  limitations: [
    'Uma convenção entre várias. Engines e APIs diferem em mão (esquerda ou direita), eixo vertical, vetores-linha ou coluna, faixa de z e sentido da profundidade. A Unreal usa sistema canhoto com Z para cima. Os números daqui não se transportam sem converter.',
    'Só rotação em Y no objeto. Rotação completa pede quaternion ou ângulos, com problemas que não estão aqui.',
    'O desenho é em arame: sem faces, sem profundidade e sem rasterização.',
  ],
  investigations: [
    {
      id: 'ordem',
      title: 'Girar e depois mover, ou o contrário',
      hypothesis: 'Posição (4, 0, 0), rotação de 90° em Y, vértice local (1, 0, 0). Em TRS o vértice vai para (4, 0, −1). Na ordem **R · T · S**, qual o `z` em world?',
      question: { kind: 'number', tolerance: 0.01 },
      setup: spin,
      task: 'Mantenha os valores e troque a ordem para R · T · S.',
      reached: (_o, s) => s.order === 'RTS' && s.turn === 90 && s.position.join() === '4,0,0' && s.size.join() === '1,1,1' && s.vertex.join() === '1,0,0',
      measure: (o) => Number(o.worldZ),
      explain: 'Diga em que ordem cada operação agiu sobre o ponto e em torno de que eixo a rotação aconteceu.',
      reference: 'Lê-se da direita para a esquerda. Em T·R·S o ponto gira em torno da **própria origem** e depois é levado a 4. Em R·T·S ele vai a (5, 0, 0) e depois tudo gira em torno da **origem do mundo**: (0, 0, −5). É a diferença entre um personagem que vira e um satélite que orbita.',
      verify: {
        ask: 'Em T · S · R, com escala (2, 1, 1), os mesmos 90°, e T = (4, 0, 0): qual o `x` de world do vértice (1, 0, 0)?',
        question: { kind: 'number', tolerance: 0.01 },
        answer: () => transform({ ...base, ...spin, order: 'TSR', size: [2, 1, 1] }).world[0],
        why: 'A rotação leva (1, 0, 0) a (0, 0, −1); a escala em x multiplica 0, e a translação soma 4. Em T·R·S a escala agiria sobre o 1 antes de girar.',
      },
    },
    {
      id: 'divisao',
      title: 'De onde vem a perspectiva',
      hypothesis: 'A câmera está na origem. Um vértice a 8 unidades à frente dela (view z = −8) tem que `w` em clip?',
      question: { kind: 'number', tolerance: 0.01 },
      setup: { ...base, turn: 0, position: [0, 0, -4], vertex: [1, 1, 1] },
      task: 'Com rotação 0, escala 1 e vértice (1, 1, 1), mova o objeto até que o `z` de view do vértice seja −8.',
      reached: (_o, s) => Math.abs(transform(s).eye[2] + 8) < 1e-6,
      measure: (o) => Number(o.w),
      explain: 'Explique por que dividir por esse número faz o que está longe parecer menor.',
      reference: 'A última linha de P é (0, 0, −1, 0), então `w = −z_view = 8`. Dividir x e y por w encolhe na proporção da distância: ao dobrar a distância, a posição na tela cai à metade. A perspectiva está na **divisão**, e não na matriz sozinha.',
      verify: {
        ask: 'Se `clip.x = 4` e `clip.w = 8`, qual o x em NDC?',
        question: { kind: 'number', tolerance: 0.001 },
        answer: () => 0.5,
        why: '4 ÷ 8. Como está em [−1, 1], o ponto aparece na metade direita da tela.',
      },
    },
    {
      id: 'atras',
      title: 'O que está atrás da câmera',
      hypothesis: 'Um vértice atrás da câmera tem `w` negativo. Se a conta `x/w`, `y/w` fosse feita mesmo assim, o resultado poderia cair **dentro** da tela?',
      question: {
        kind: 'choice',
        options: [
          { id: 'sim', label: 'Sim.' },
          { id: 'nao', label: 'Não: cairia sempre fora de [−1, 1].' },
        ],
      },
      setup: base,
      task: 'Coloque o objeto atrás da câmera (z positivo) de modo que |x| e |y| de clip sejam menores que |w|.',
      reached: (_o, s) => {
        const [x, y, , w] = transform(s).clip;
        return w < 0 && Math.abs(x) <= -w && Math.abs(y) <= -w;
      },
      measure: (_o, s) => {
        const [x, y, , w] = transform(s).clip;
        return Math.abs(x / w) <= 1 && Math.abs(y / w) <= 1 ? 'sim' : 'nao';
      },
      explain: 'Explique o que se veria na tela e em que etapa isso precisa ser impedido.',
      reference: 'Sim: dividir dois números negativos dá positivo, e o ponto apareceria na tela, espelhado. Por isso o recorte acontece em **clip space**, antes da divisão, com `z ≥ 0` e `|x| ≤ w`. É o modelo que o laboratório usa para as arestas que cruzam o near.',
      verify: {
        ask: 'O que o plano near evita, além de esconder o que está muito perto?',
        question: {
          kind: 'choice',
          options: [
            { id: 'zero', label: 'A divisão por w igual ou próximo de zero.' },
            { id: 'luz', label: 'Luzes atrás da câmera.' },
            { id: 'fov', label: 'Um fov maior que 90°.' },
          ],
        },
        answer: () => 'zero',
        why: 'No plano da câmera, w = 0. Near positivo garante w > 0 em tudo o que é dividido.',
      },
    },
  ],
  criteria: ['Multiplicar à mão um ponto por uma TRS simples nas duas ordens.', 'Explicar o papel de `w` sem recorrer à fórmula.', 'Dizer por que o recorte vem antes da divisão.'],
  real: [{ kind: 'program', program: 'mvp', param: (s) => encode(s), why: 'A mesma cadeia em C++ com `double`, para os valores que estão na tela.' }],
  realNote: 'O programa executa na CPU. Nenhuma GPU é usada neste Workbench: o que se verifica são as contas.',
  relatedLabs: [],
};
