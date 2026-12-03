import type { Experiment } from '../../types';
import { run, type Config } from './model';

export interface State extends Config {
  step: number;
}
const base: State = { isa: 'neon', n: 16, tail: 'scalar', padded: false, layout: 'soa', shift: 0, step: 0 };
const is = (s: State, patch: Partial<State>) => Object.entries(patch).every(([k, v]) => s[k as keyof State] === v);

export const experiment: Experiment<State> = {
  id: 'simd',
  workbench: 'cpu',
  kind: 'simulation',
  title: 'SIMD: lanes, resto e organização',
  objective: 'Dividir um laço em operações vetoriais, tratar o resto corretamente e reconhecer o que a organização dos dados permite.',
  prerequisites: [
    { lessonId: 'cpp-data-oriented', why: 'SoA e acesso contíguo' },
    { lessonId: 'cpp-memory-layout', why: 'alinhamento e linha de cache' },
  ],
  terms: [
    { term: 'SIMD', meaning: '*Single Instruction, Multiple Data*: uma instrução opera sobre vários valores de um registrador largo.' },
    { term: 'lane', meaning: 'Uma das posições do registrador vetorial. Um registrador de 128 bits tem 4 lanes de `float`.' },
    { term: 'intrinsic', meaning: 'Função do compilador que corresponde a uma instrução da arquitetura, como `vsubq_f32`.' },
    { term: 'NEON, SSE e AVX', meaning: 'NEON (Advanced SIMD) é a extensão de 128 bits do AArch64. SSE (128 bits) e AVX (256 bits) são do x86-64. Os intrinsics de uma não existem na outra.' },
  ],
  model:
    'O laço `hp[i] -= dmg[i]` sobre `float`. O modelo divide os elementos em vetores, aplica o tratamento de resto escolhido, executa a conta sobre valores e compara com a versão escalar. Um acesso vetorial **atravessa** quando seus bytes ocupam duas linhas de 64 B. Em AoS (`x, y, z, hp`), o `hp` é reunido e espalhado lane a lane.',
  parameters: [
    { name: 'Extensão', effect: 'NEON e SSE: 4 lanes. AVX: 8. Muda a divisão e os nomes dos intrinsics.' },
    { name: 'Elementos', effect: 'Quantos personagens recebem dano.' },
    { name: 'Resto', effect: 'Escalar; último vetor sobreposto; ou vetor além do fim.' },
    { name: 'Buffer com folga', effect: 'Se existe memória reservada depois do último elemento.' },
    { name: 'Layout', effect: 'SoA (`hp` contíguo) ou AoS.' },
    { name: 'Deslocamento', effect: 'Onde os arrays `hp` e `dmg` começam dentro de uma linha de 64 B (o mesmo para os dois). Só vale em SoA.' },
  ],
  actions: ['Avançar operação por operação e ver as lanes.', 'Trocar de extensão.', 'Testar tamanhos que não são múltiplos das lanes.'],
  initial: base,
  observe: (s) => {
    const r = run(s);
    return {
      vector: r.vectorOps,
      scalar: r.scalarOps,
      loads: r.loads,
      stores: r.stores,
      crossings: r.crossings,
      correct: r.wrong.length === 0,
      bounds: r.outOfBounds ? 'passa do fim do buffer' : 'dentro do buffer',
    };
  },
  observables: [
    { key: 'vector', label: 'Subtrações vetoriais' },
    { key: 'scalar', label: 'Subtrações escalares' },
    { key: 'loads', label: 'Loads' },
    { key: 'stores', label: 'Stores' },
    { key: 'crossings', label: 'Acessos que atravessam linha' },
    { key: 'correct', label: 'Igual à versão escalar' },
    { key: 'bounds', label: 'Limites' },
  ],
  limitations: [
    '**Quatro vezes menos operações não é quatro vezes mais rápido.** Memória, latências, portas de execução, frequência e o próprio compilador decidem o tempo. Só a medição responde (Fase 3).',
    'Há mais extensões (SVE, AVX-512) e mais instruções: máscaras, `vld4q_f32` (que separa campos de um AoS) e gathers. O modelo não as usa.',
    'Atravessar uma linha é permitido pelos loads não alinhados usados aqui. O custo, se houver, depende do processador, e o modelo não o estima.',
    'Compiladores vetorizam laços sozinhos quando conseguem provar que é seguro.',
  ],
  investigations: [
    {
      id: 'resto',
      title: 'Quando n não é múltiplo',
      hypothesis: 'Com NEON, 16 personagens custam 4 subtrações vetoriais e nenhuma escalar. Com **19**, e resto escalar, quantas subtrações no total (vetoriais + escalares)?',
      question: { kind: 'number', unit: 'subtrações' },
      setup: base,
      task: 'Use 19 elementos, NEON, resto escalar.',
      reached: (_o, s) => is(s, { n: 19, isa: 'neon', tail: 'scalar' }),
      measure: (o) => Number(o.vector) + Number(o.scalar),
      explain: 'Explique a conta e o que aconteceria com AVX.',
      reference: '19 = 4 × 4 + 3: 4 vetoriais e 3 escalares, 7. Com AVX, 19 = 2 × 8 + 3: 2 vetoriais e 3 escalares. Vetores mais largos diminuem o corpo e tornam o resto, proporcionalmente, maior.',
      verify: {
        ask: 'Com AVX e 7 elementos, resto escalar, quantas subtrações vetoriais?',
        question: { kind: 'number', unit: 'vetoriais' },
        answer: () => run({ ...base, isa: 'avx', n: 7 }).vectorOps,
        why: 'Nenhuma: 7 não enche um vetor de 8. O código vetorial existe e não é usado.',
      },
    },
    {
      id: 'sobreposto',
      title: 'O truque do vetor sobreposto',
      hypothesis: 'Para evitar o resto escalar, o último vetor começa em `n − 4`, recalculando elementos já feitos. Em `hp[i] -= dmg[i]`, no próprio array, o resultado continua certo com 19 elementos?',
      question: {
        kind: 'choice',
        options: [
          { id: 'certo', label: 'Sim: recalcular dá o mesmo valor.' },
          { id: 'errado', label: 'Não: alguns personagens levam dano duas vezes.' },
        ],
      },
      setup: { ...base, n: 19 },
      task: 'Com 19 elementos, troque o resto para “último vetor sobreposto”.',
      reached: (_o, s) => s.tail === 'overlap' && s.n === 19 && s.isa === 'neon',
      measure: (o) => (o.correct === true ? 'certo' : 'errado'),
      explain: 'Explique em que tipo de operação a sobreposição é segura.',
      reference: 'O vetor de 15 a 18 repete o elemento 15, que já tinha perdido `hp`: ele perde de novo. A sobreposição só serve para operações em que refazer dá o mesmo, como escrever em **outro** array (`out[i] = a[i] - b[i]`). Atualização no lugar acumula.',
      verify: {
        ask: 'Com 18 elementos e NEON, quantos elementos levariam dano duas vezes?',
        question: { kind: 'number', unit: 'elementos' },
        answer: () => run({ ...base, n: 18, tail: 'overlap' }).wrong.length,
        why: 'O último vetor cobre 14 a 17; o 14 e o 15 já tinham sido processados.',
      },
    },
    {
      id: 'organizacao',
      title: 'Os dados decidem',
      hypothesis: 'Com 16 personagens e NEON em SoA, o laço faz 8 loads. Com o `hp` dentro de um struct `{x, y, z, hp}` (AoS), as subtrações vetoriais continuam 4. E os loads?',
      question: { kind: 'number', unit: 'loads' },
      setup: base,
      task: 'Troque o layout para AoS com 16 elementos.',
      reached: (_o, s) => is(s, { layout: 'aos', n: 16, isa: 'neon' }),
      measure: (o) => Number(o.loads),
      explain: 'Explique por que a conta vetorial é a mesma e o trabalho em volta cresce.',
      reference: 'Cada vetor precisa de 4 `hp` que estão a 16 bytes um do outro: 4 loads para reuni-los, mais 1 do dano, por vetor: 5 × 4 = 20. A subtração continua sendo uma por vetor; o que cresceu foi juntar e espalhar. Instruções como `vld4q_f32` reduzem isso, trazendo também `x`, `y` e `z`.',
      verify: {
        ask: 'Qual laço aproveitaria bem o AoS `{x, y, z, hp}` em vetores de 4?',
        question: {
          kind: 'choice',
          options: [
            { id: 'todos', label: 'Um que lê e escreve os quatro campos de cada entidade.' },
            { id: 'hp', label: 'Um que só lê `hp`.' },
            { id: 'nenhum', label: 'Nenhum: AoS não pode ser vetorizado.' },
          ],
        },
        answer: () => 'todos',
        why: 'Se os quatro campos são usados, um vetor traz uma entidade inteira e nada é desperdiçado.',
      },
    },
  ],
  criteria: ['Dividir um laço de n elementos em vetores e resto para 128 e 256 bits.', 'Dizer quando o vetor sobreposto quebra o resultado.', 'Explicar por que contagem de operações não é ganho de desempenho.'],
  real: [{ kind: 'program', program: 'simd', param: (s) => String(s.n), why: 'O mesmo laço com intrinsics da arquitetura em que compila (NEON no AArch64, SSE no x86-64), comparado com a versão escalar.' }],
  realNote: 'O programa usa NEON neste Mac e SSE em x86-64. AVX não é executado: exige `-mavx`, que o debugger não passa, e o x86-64 nativo não foi validado nesta máquina.',
  relatedLabs: ['cpp-data-oriented-lab'],
};
