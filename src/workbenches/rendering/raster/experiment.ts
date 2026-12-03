import type { Experiment } from '../../types';
import { barycentric, cover, encode, interpolate, preset, triangles, type Options, type Scene } from './model';

export interface State extends Scene, Options {
  preset: string;
  interp: 'affine' | 'perspective';
  px: number;
  py: number;
}
export const load = (id: string): Partial<State> => ({ preset: id, ...preset(id) });
const base: State = { preset: 'triangulo', ...preset('triangulo'), rule: 'top-left', cull: 'none', interp: 'perspective', px: 16, py: 12 };
/** O triângulo que cobre o pixel inspecionado; senão, o primeiro. */
export function inspected(s: State) {
  const c = cover(s, s);
  const at = c.rasters.findIndex((r) => r.fragments.some((f) => f.x === s.px && f.y === s.py));
  const t = triangles(s)[Math.max(0, at)];
  const b = barycentric(t, s.px, s.py);
  return { triangle: Math.max(0, at), covered: at >= 0, bary: b, value: b ? interpolate(t, b) : null };
}
const r3 = (x: number) => Math.round(x * 1000) / 1000 || 0;
const sameShape = (s: State, id: string) => JSON.stringify(s.vertices) === JSON.stringify(preset(id).vertices) && s.second === preset(id).second;

export const experiment: Experiment<State> = {
  id: 'rasterizacao',
  workbench: 'rendering',
  kind: 'model',
  title: 'Rasterização: de triângulo a pixels',
  objective: 'Prever que pixels um triângulo cobre, interpolar atributos com pesos baricêntricos e reconhecer a correção de perspectiva.',
  prerequisites: [{ lessonId: 'cerne-intro-conditions', why: 'comparações que decidem se um ponto está dentro' }],
  terms: [
    { term: 'rasterizar', meaning: 'Descobrir que pixels da tela um triângulo cobre.' },
    { term: 'edge function', meaning: 'Conta que diz de que lado de uma aresta um ponto está. Dentro dos três lados, o ponto está no triângulo.' },
    { term: 'coordenadas baricêntricas', meaning: 'Três pesos, que somam 1, dizendo quanto cada vértice influencia um ponto.' },
    { term: 'regra top-left', meaning: 'Quando o centro do pixel cai exatamente na aresta, ele pertence ao triângulo só se a aresta é de cima ou da esquerda.' },
    { term: 'backface culling', meaning: 'Descartar triângulos vistos de costas, pelo sentido dos vértices na tela.' },
  ],
  model:
    'Tela de 32 × 20 pixels, Y para baixo. Cada vértice é encaixado em **1/16 de pixel**; cada pixel tem **uma** amostra, no centro. Está coberto se as três edge functions são positivas, ou zero em uma aresta top-left. Frente = sentido horário na tela. O atributo é interpolado linearmente na tela (afim) ou dividido por `w` antes e depois (perspectiva).',
  parameters: [
    { name: 'Vértices', effect: 'Arraste, ou use as setas com o vértice focado (1/2 pixel; com Shift, 1/16).' },
    { name: 'w de cada vértice', effect: 'A distância, usada na correção de perspectiva.' },
    { name: 'Regra das arestas', effect: 'Top-left, ou contar as bordas dos dois triângulos.' },
    { name: 'Culling', effect: 'Descarta triângulos de costas.' },
  ],
  actions: ['Mover vértices.', 'Inspecionar um pixel.', 'Inverter o sentido dos vértices.'],
  initial: base,
  observe: (s) => {
    const c = cover(s, s);
    const i = inspected(s);
    return {
      covered: c.covered,
      twice: c.twice,
      area: r3(c.rasters.reduce((t, r) => t + Math.abs(r.area2) / 2 / 256, 0)),
      facing: c.rasters.map((r) => (r.degenerate ? 'degenerado' : r.area2 > 0 ? 'frente' : 'costas')).join(' · '),
      bary: i.bary ? i.bary.map((x) => r3(x).toLocaleString('pt-BR')).join(' · ') : null,
      affine: i.value ? r3(i.value.affine) : null,
      perspective: i.value ? r3(i.value.perspective) : null,
      inside: i.covered,
    };
  },
  observables: [
    { key: 'covered', label: 'Pixels cobertos' },
    { key: 'twice', label: 'Cobertos duas vezes' },
    { key: 'area', label: 'Área dos triângulos', unit: 'px²' },
    { key: 'facing', label: 'Orientação' },
    { key: 'inside', label: 'Pixel inspecionado coberto' },
    { key: 'bary', label: 'Pesos no pixel' },
    { key: 'affine', label: 'Atributo afim' },
    { key: 'perspective', label: 'Atributo com perspectiva' },
  ],
  limitations: [
    'Uma amostra por pixel: sem MSAA, sem *conservative rasterization* e sem quads 2×2 de derivadas.',
    'GPUs têm precisão de subpixel, regras e paralelismo definidos pela API; 1/16 é uma escolha deste modelo.',
    'Vértices fora da tela são aceitos, mas não há recorte contra o near: `w` precisa ser positivo.',
    'Nenhum custo é estimado.',
  ],
  investigations: [
    {
      id: 'aresta',
      title: 'De quem é a diagonal',
      hypothesis: 'Um quadrado de 16 × 16 é feito de dois triângulos, e a diagonal vai do centro do pixel (6, 2) ao centro do pixel (22, 18). Contando as bordas **dos dois**, quantos pixels são desenhados duas vezes?',
      question: { kind: 'number', unit: 'pixels' },
      setup: { ...base, ...load('quad') },
      task: 'Com o quadrado original, troque a regra para “bordas dos dois”.',
      reached: (_o, s) => sameShape(s, 'quad') && s.rule === 'inclusive' && s.cull === 'none',
      measure: (o) => Number(o.twice),
      explain: 'Explique que defeito isso causaria em uma superfície transparente, e o que a regra top-left garante.',
      reference: 'A diagonal avança um pixel em cada eixo e passa por 17 centros, contando os dois cantos: 17. Com transparência, a diagonal apareceria mais forte. A regra top-left dá cada pixel da aresta a exatamente um triângulo: sem repetição e sem buraco, que é o que faz malhas fecharem.',
      verify: {
        ask: 'Com a regra top-left, quantos pixels o mesmo quadrado cobre?',
        question: { kind: 'number', unit: 'pixels' },
        answer: () => cover(preset('quad'), { rule: 'top-left', cull: 'none' }).covered,
        why: 'Exatamente 16 × 16 = 256: as bordas de cima e da esquerda entram, as de baixo e da direita não.',
      },
    },
    {
      id: 'fino',
      title: 'Área sem pixel',
      hypothesis: '“Um triângulo com área maior que 1 pixel² cobre pelo menos um pixel.” Vale sempre?',
      question: {
        kind: 'choice',
        options: [
          { id: 'sempre', label: 'Vale sempre.' },
          { id: 'nao', label: 'Existe contraexemplo.' },
        ],
      },
      setup: { ...base, ...load('fino') },
      task: 'Mova os vértices até ter um triângulo com mais de 1 px² de área e **zero** pixels cobertos.',
      reached: (o, s) => !s.second && Number(o.area) > 1 && Number(o.covered) === 0 && s.cull === 'none',
      measure: (o) => (Number(o.covered) === 0 ? 'nao' : 'sempre'),
      explain: 'Explique onde o triângulo ficou em relação aos centros, e que efeito isso tem em movimento.',
      reference: 'O que decide é o **centro** do pixel. Um triângulo comprido e mais fino que um pixel passa entre duas linhas de centros e some. Ao mover a câmera, ele aparece e desaparece aos pedaços: cintilação de cabos, grades e cabelo. Mais amostras por pixel, ou menos geometria ao longe (LOD), reduzem isso.',
      verify: {
        ask: 'O que NÃO ajuda nesse problema?',
        question: {
          kind: 'choice',
          options: [
            { id: 'culling', label: 'Ligar o backface culling.' },
            { id: 'msaa', label: 'Mais amostras por pixel.' },
            { id: 'lod', label: 'Trocar por uma malha mais simples à distância.' },
          ],
        },
        answer: () => 'culling',
        why: 'Culling descarta triângulos de costas. O fino está de frente, e mesmo assim nenhuma amostra o encontra.',
      },
    },
    {
      id: 'perspectiva',
      title: 'O meio não é o meio',
      hypothesis: 'Na aresta do piso, um vértice está a `w = 1` (atributo 0) e o outro a `w = 6` (atributo 1). Na **metade da aresta na tela**, o atributo com perspectiva é maior, igual ou menor que 0,5?',
      question: {
        kind: 'choice',
        options: [
          { id: 'menor', label: 'Menor.' },
          { id: 'igual', label: 'Igual.' },
          { id: 'maior', label: 'Maior.' },
        ],
      },
      setup: { ...base, ...load('piso'), px: 16, py: 17 },
      task: 'No piso original, inspecione um pixel coberto com atributo **afim** entre 0,45 e 0,55.',
      reached: (o, s) => sameShape(s, 'piso') && o.inside === true && Number(o.affine) >= 0.45 && Number(o.affine) <= 0.55,
      measure: (o) => (Number(o.perspective) < Number(o.affine) - 0.01 ? 'menor' : Number(o.perspective) > Number(o.affine) + 0.01 ? 'maior' : 'igual'),
      explain: 'Explique, pensando no piso real, por que metade da tela não é metade do caminho.',
      reference: 'Na metade da tela o valor é (0,5 · 1/6) ÷ (0,5 · 1 + 0,5 · 1/6) = 1/7 ≈ 0,14. A metade próxima ocupa muito mais tela do que a distante: andando metade dos pixels, andou-se só um sétimo do piso. Interpolar linearmente na tela deforma texturas em superfícies inclinadas.',
      verify: {
        ask: 'Se os dois vértices tivessem o mesmo `w`, qual seria o valor na metade?',
        question: { kind: 'number', tolerance: 0.001 },
        answer: () => interpolate([{ x: 0, y: 0, w: 3, attr: 0 }, { x: 0, y: 0, w: 3, attr: 1 }, { x: 0, y: 0, w: 3, attr: 0 }], [0.5, 0.5, 0]).perspective,
        why: 'Com `w` igual, os 1/w se cancelam e as duas interpolações coincidem: 0,5.',
      },
    },
  ],
  criteria: ['Calcular as três edge functions de um ponto e decidir se está dentro.', 'Dizer por que a regra top-left existe.', 'Calcular um atributo com e sem correção de perspectiva em um caso simples.'],
  real: [{ kind: 'program', program: 'cobertura', param: (s) => encode(s), why: 'As mesmas edge functions em C++ com inteiros: pixels cobertos por este triângulo, com a regra top-left.' }],
  realNote: 'O programa é um rasterizador de software. A rasterização real é feita por hardware fixo da GPU, que não é observado aqui.',
  relatedLabs: [],
};
