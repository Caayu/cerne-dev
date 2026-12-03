import type { Experiment } from '../../types';
import { dot } from '../math';
import { encode, lightDirection, render, shade, surface, type Config } from './model';

export type State = Config;
const base: State = { model: 'lambert', azimuth: 0, elevation: 0, intensity: 1, diffuse: 0.8, specular: 0.6, shininess: 16, ambient: 0.05, normalized: false, stretch: 1, normalMatrix: true, px: 0, py: 0 };
const r = (x: number, d = 3) => Math.round(x * 10 ** d) / 10 ** d || 0;
export const probe = (s: State) => {
  const at = surface(s, s.px, s.py);
  return at && { ...at, shading: shade(s, at.normal) };
};

export const experiment: Experiment<State> = {
  id: 'iluminacao',
  workbench: 'rendering',
  kind: 'model',
  title: 'Iluminação: normais, difusa e especular',
  objective: 'Prever o brilho de um ponto pelo produto escalar, comparar modelos especulares e reconhecer normais transformadas do jeito errado.',
  prerequisites: [{ lessonId: 'cpp-functions-overloading', why: 'funções matemáticas e parâmetros' }],
  terms: [
    { term: 'normal', meaning: 'Vetor de comprimento 1, perpendicular à superfície.' },
    { term: 'produto escalar', meaning: 'Soma dos produtos das coordenadas. Entre vetores de comprimento 1, é o cosseno do ângulo.' },
    { term: 'difusa (Lambert)', meaning: 'Luz espalhada igualmente: proporcional ao cosseno entre a normal e a luz.' },
    { term: 'especular', meaning: 'Reflexo concentrado, que depende de onde o observador está.' },
    { term: 'Phong e Blinn-Phong', meaning: 'Dois modelos empíricos de brilho. Phong compara o raio refletido com o observador; Blinn-Phong, a normal com o vetor do meio entre luz e observador.' },
  ],
  model:
    'Uma luz direcional e o observador em +Z, sobre uma esfera. Difusa = `kd · I · max(0, n·l)`. Phong = `ks · I · max(0, r·v)^s`. Blinn-Phong = `ks · I · max(0, n·h)^s`, com o fator opcional `(s + 8)/8π`. Soma com um ambiente constante. Sem `1/π` na difusa. São modelos **empíricos**, escolhidos por caberem em uma conta.',
  parameters: [
    { name: 'Luz', effect: 'Direção (azimute e elevação) e intensidade.' },
    { name: 'Material', effect: 'kd, ks, expoente e ambiente.' },
    { name: 'Modelo', effect: 'Lambert, Phong ou Blinn-Phong.' },
    { name: 'Escala em X e normais', effect: 'Estica a esfera e escolhe como a normal é transformada.' },
  ],
  actions: ['Clicar na esfera para inspecionar um ponto.', 'Mover a luz.', 'Comparar o tamanho do brilho.'],
  initial: base,
  observe: (s) => {
    const p = probe(s);
    const image = render(s);
    return {
      ndotl: p ? r(p.shading.ndotl) : null,
      diffuse: p ? r(p.shading.diffuse) : null,
      specular: p ? r(p.shading.specular) : null,
      total: p ? r(p.shading.total) : null,
      tangent: p ? r(dot(p.normal, p.tangent)) : null,
      highlight: image.highlight,
      lit: r((image.lit / image.inside) * 100, 1),
      peak: r(image.peak, 2),
      saturated: image.saturated,
    };
  },
  observables: [
    { key: 'ndotl', label: 'n · l no ponto' },
    { key: 'diffuse', label: 'Difusa no ponto' },
    { key: 'specular', label: 'Especular no ponto' },
    { key: 'total', label: 'Soma no ponto' },
    { key: 'tangent', label: 'normal · tangente', help: 'zero se a normal é mesmo perpendicular à superfície' },
    { key: 'highlight', label: 'Pixels no brilho', help: 'especular acima da metade do seu máximo' },
    { key: 'lit', label: 'Pixels com n·l > 0', unit: '%' },
    { key: 'peak', label: 'Maior intensidade' },
    { key: 'saturated', label: 'Pixels acima de 1', help: 'a tela os corta em 1' },
  ],
  limitations: [
    'Sem sombra projetada, luz indireta, atenuação, cor, tonemapping ou espaço de cor. Valores acima de 1 são cortados.',
    'Phong e Blinn-Phong não são modelos físicos: não conservam energia (o fator de normalização é aproximado) e não têm Fresnel. Materiais PBR, como os da Unreal, usam outra formulação.',
    'Um ponto por pixel, sem derivadas nem normal maps.',
  ],
  investigations: [
    {
      id: 'cosseno',
      title: 'O ângulo da luz',
      hypothesis: 'No centro da esfera a normal aponta para você. A luz vem da sua direção e o difuso é 0,8. Girando a luz **60°** para o lado, quanto fica o difuso no centro?',
      question: { kind: 'number', tolerance: 0.01 },
      setup: { ...base },
      task: 'Com kd 0,8, intensidade 1 e elevação 0, leve o azimute a 60° (ou −60°) e inspecione o centro.',
      reached: (_o, s) => Math.abs(s.azimuth) === 60 && s.elevation === 0 && s.px === 0 && s.py === 0 && s.diffuse === 0.8 && s.intensity === 1,
      measure: (o) => Number(o.diffuse),
      explain: 'Explique geometricamente por que a mesma luz rende menos ao bater de lado.',
      reference: 'n·l = cos 60° = 0,5, então 0,8 × 0,5 = 0,4. O mesmo feixe se espalha por uma área maior quando chega inclinado, e cada ponto recebe menos. A 90° chega a zero; além disso o cosseno é negativo, e por isso o `max(0, …)`.',
      verify: {
        ask: 'A luz está exatamente **atrás** da esfera (n·l = −1 no centro). Sem o `max`, qual seria o difuso com kd 0,8?',
        question: { kind: 'number', tolerance: 0.01 },
        answer: () => base.diffuse * shade(base, [0, 0, -1], [0, 0, 1]).ndotl,
        why: 'Seria −0,8: luz negativa, que escureceria o ambiente e as outras luzes somadas.',
      },
    },
    {
      id: 'brilho',
      title: 'O mesmo expoente',
      hypothesis: 'Com o mesmo expoente 16, qual modelo produz o brilho **maior** (mais pixels)?',
      question: {
        kind: 'choice',
        options: [
          { id: 'phong', label: 'Phong.' },
          { id: 'igual', label: 'Iguais: o expoente é o mesmo.' },
          { id: 'blinn', label: 'Blinn-Phong.' },
        ],
      },
      setup: { ...base, model: 'phong', azimuth: 30, elevation: 20 },
      task: 'Com expoente 16 e a luz em (30°, 20°), compare os pixels no brilho de Phong e Blinn-Phong (sem normalização). Termine em Blinn-Phong.',
      reached: (_o, s) => s.model === 'blinn' && s.shininess === 16 && s.azimuth === 30 && s.elevation === 20 && !s.normalized && s.stretch === 1,
      measure: (o, s) => {
        const phong = render({ ...s, model: 'phong' }).highlight;
        return Number(o.highlight) > phong ? 'blinn' : Number(o.highlight) < phong ? 'phong' : 'igual';
      },
      explain: 'Relacione os ângulos: quanto muda o ângulo r–v quando o ângulo n–h muda 10°?',
      reference: 'O ângulo entre a normal e o vetor do meio é, com tudo no mesmo plano, **metade** do ângulo entre o refletido e o observador. O cosseno do ângulo menor cai mais devagar, e o brilho do Blinn-Phong é mais largo. Para um brilho parecido usa-se um expoente algumas vezes maior (perto de 4×). Trocar de modelo sem refazer os materiais muda a aparência.',
      verify: {
        ask: 'Aumentar o expoente de 16 para 128, sem normalização, faz o brilho…',
        question: {
          kind: 'choice',
          options: [
            { id: 'menor', label: 'encolher, com o mesmo valor no centro.' },
            { id: 'maior', label: 'crescer.' },
            { id: 'forte', label: 'encolher e ficar mais forte no centro.' },
          ],
        },
        answer: () => {
          const of = (shininess: number, normalized: boolean) => render({ ...base, model: 'blinn', azimuth: 30, shininess, normalized }).highlight;
          return of(128, false) < of(16, false) ? 'menor' : 'maior';
        },
        why: 'No centro o cosseno é 1, e 1 elevado a qualquer expoente é 1. A normalização existe para que ele fique mais forte ao encolher.',
      },
    },
    {
      id: 'normais',
      title: 'Normais também se transformam',
      hypothesis: 'A esfera é esticada 2× em X. Se a normal for transformada pela **mesma** matriz da posição, ela continua perpendicular à superfície?',
      question: {
        kind: 'choice',
        options: [
          { id: 'sim', label: 'Sim: gira junto com a superfície.' },
          { id: 'nao', label: 'Não, fora dos eixos.' },
        ],
      },
      setup: { ...base, stretch: 1, normalMatrix: false, px: 1, py: 0, azimuth: 40 },
      task: 'Estique para 2, deixe a inversa transposta desligada e inspecione um ponto fora do centro (|x| entre 0,5 e 1,7).',
      reached: (o, s) => s.stretch === 2 && !s.normalMatrix && Math.abs(s.px) >= 0.5 && Math.abs(s.px) <= 1.7 && o.tangent !== null,
      measure: (o) => (Math.abs(Number(o.tangent)) < 0.001 ? 'sim' : 'nao'),
      explain: 'Explique em que direção a normal errada se inclina, e por que escala uniforme não mostraria o defeito.',
      reference: 'Ao esticar em X, a superfície fica mais achatada, e a normal deveria se inclinar **para longe** de X; multiplicada pela mesma matriz, ela se inclina para X. A transformação que preserva a perpendicularidade é a **inversa transposta**: 1/2 em X em vez de 2. Com escala uniforme as duas dão a mesma direção, e o erro só muda o comprimento.',
      verify: {
        ask: 'Para uma escala diag(1, 4, 1), por que fator a componente y da normal deve ser multiplicada (antes de normalizar)?',
        question: { kind: 'number', tolerance: 0.001 },
        answer: () => 0.25,
        why: 'A inversa transposta de uma matriz diagonal é a diagonal dos inversos.',
      },
    },
  ],
  criteria: ['Calcular a difusa de um ponto dados dois vetores.', 'Diferenciar Phong de Blinn-Phong pelo ângulo que cada um mede.', 'Dizer quando a normal precisa da inversa transposta.'],
  real: [{ kind: 'program', program: 'brilho', param: (s) => encode(probe(s)?.normal ?? [0, 0, 1], lightDirection(s.azimuth, s.elevation), s.shininess), why: 'n·l, Phong e Blinn-Phong do ponto inspecionado, calculados em C++.' }],
  realNote: 'A conta é a de um shader, executada na CPU. Nenhum material ou luz da Unreal é reproduzido.',
  relatedLabs: [],
};
