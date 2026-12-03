import type { Experiment } from '../../types';
import { counts, execute, parse, preset, sameResult } from './model';

export interface State {
  preset: string;
  source: string;
  step: number;
}
export const load = (id: string): State => ({ preset: id, source: preset(id).text, step: 0 });
export function runOf(s: State) {
  const { program, errors } = parse(s.source);
  return { program, errors, run: execute(errors.length ? [] : program, preset(s.preset).memory) };
}
const countsOf = (id: string) => counts(runOf(load(id)).run.trace);

export const experiment: Experiment<State> = {
  id: 'instrucoes',
  workbench: 'cpu',
  kind: 'simulation',
  title: 'Instruções: registradores, load e store',
  objective: 'Seguir um laço instrução por instrução e relacionar o código com o que passa pela memória.',
  prerequisites: [
    { lessonId: 'cpp-build-pipeline', why: 'o compilador traduz C++ em instruções' },
    { lessonId: 'cpp-memory-layout', why: 'endereço e elementos vizinhos' },
  ],
  terms: [
    { term: 'registrador', meaning: 'Posição de armazenamento dentro do processador. Aritmética só acontece entre registradores neste modelo.' },
    { term: 'load e store', meaning: 'Carregar da memória para um registrador; escrever de um registrador na memória.' },
    { term: 'desvio (branch)', meaning: 'Instrução que escolhe qual será a próxima.' },
    { term: 'dependência (RAW)', meaning: '*Read after write*: uma instrução lê o que uma anterior escreveu, e por isso não pode vir antes dela.' },
  ],
  model:
    'Uma máquina **inventada para o Cerne**: 8 registradores (`r0` a `r7`) de 32 bits, 32 palavras de memória e 14 instruções, executadas uma por vez, em ordem. Não é AArch64 nem x86-64. Os números são contagens de instruções executadas, e não de ciclos.',
  parameters: [
    { name: 'Programa', effect: 'Um dos exemplos, ou o seu, escrito no editor. Erros são apontados por linha.' },
    { name: 'Passo', effect: 'Qual instrução já foi executada.' },
  ],
  actions: ['Executar passo a passo.', 'Editar o programa e ver as contagens mudarem.', 'Comparar duas versões com Fixar como A.'],
  initial: load('registrador'),
  observe: (s) => {
    const { errors, run } = runOf(s);
    const c = counts(run.trace);
    return { ...c, memory: c.loads + c.stores, result: run.memory[16], end: errors.length ? 'erro de escrita' : { halt: 'terminou', fault: 'falha', limit: 'limite atingido', empty: 'vazio' }[run.end], same: sameResult(s.source, s.preset) };
  },
  observables: [
    { key: 'executed', label: 'Instruções executadas' },
    { key: 'memory', label: 'Acessos à memória', help: 'loads + stores' },
    { key: 'loads', label: 'Loads' },
    { key: 'stores', label: 'Stores' },
    { key: 'alu', label: 'Aritmética e cópia' },
    { key: 'branches', label: 'Desvios' },
    { key: 'taken', label: 'Desvios tomados' },
    { key: 'adjacent', label: 'Dependências entre vizinhas' },
    { key: 'result', label: 'Palavra no endereço 64' },
    { key: 'same', label: 'Mesmo resultado do exemplo' },
    { key: 'end', label: 'Fim' },
  ],
  limitations: [
    'Instruções reais têm outros formatos, modos de endereçamento e tamanhos. Contagens daqui não valem para AArch64 nem x86-64.',
    'Menos instruções não significa menos tempo: instruções reais têm latências diferentes, e o processador executa várias ao mesmo tempo e fora de ordem.',
    'Um compilador com otimização pode remover laços e acessos inteiros. Aqui se executa o que está escrito.',
  ],
  investigations: [
    {
      id: 'acumulador',
      title: 'Onde mora o total',
      hypothesis: 'A soma de 8 danos com o total em registrador faz 9 acessos à memória (8 loads e 1 store). Com o total relido e regravado a cada volta, quantos?',
      question: { kind: 'number', unit: 'acessos' },
      setup: load('registrador'),
      task: 'Carregue “Soma com acumulador em memória” e veja os acessos.',
      reached: (o, s) => s.preset === 'memoria' && o.same === true,
      measure: (o) => Number(o.memory),
      explain: 'Explique de onde vêm os acessos a mais e quando um compilador não pode evitá-los.',
      reference: '8 loads dos elementos, 8 loads do total e 8 stores: 24. Em C++ é a diferença entre somar em uma variável local e em `*total`. Se `total` puder apontar para dentro do próprio array (aliasing), o compilador precisa reler e regravar, porque o próximo elemento pode ter mudado.',
      verify: {
        ask: 'Com 100 elementos, quantos acessos faz a versão com total em memória?',
        question: { kind: 'number', unit: 'acessos' },
        answer: () => 300,
        why: 'Três por elemento. A versão com registrador faria 101.',
      },
    },
    {
      id: 'desenrolar',
      title: 'Menos instruções, mesmo resultado',
      hypothesis: 'O laço da soma executa 38 instruções para 8 elementos. É possível reescrevê-lo com **menos** instruções executadas e o mesmo resultado, ainda lendo os 8 elementos?',
      question: {
        kind: 'choice',
        options: [
          { id: 'sim', label: 'Sim.' },
          { id: 'nao', label: 'Não: são 8 elementos, o trabalho é o mesmo.' },
        ],
      },
      setup: load('registrador'),
      task: 'Edite o programa para processar dois (ou mais) elementos por volta. O total no endereço 64 precisa continuar 100, e os 8 loads também.',
      reached: (o, s) => s.preset === 'registrador' && o.same === true && Number(o.loads) >= 8 && Number(o.executed) < countsOf('registrador').executed,
      measure: () => 'sim',
      explain: 'Explique o que você eliminou e o que essa técnica custa.',
      reference: 'As instruções de controle (`addi` e `blt`) existiam uma vez por elemento. Com dois por volta (`ld r4, [r1]`, `ld r6, [r1+4]`…), elas caem à metade. É *loop unrolling*: o trabalho útil é o mesmo, o controle diminui. Custa tamanho de código e um tratamento para tamanhos que não são múltiplos.',
      verify: {
        ask: 'Desenrolando de 4 em 4 um laço de 10 elementos, quantos sobram fora do laço principal?',
        question: { kind: 'number', unit: 'elementos' },
        answer: () => 10 % 4,
        why: '10 = 2 × 4 + 2. O resto precisa de um laço próprio: o mesmo problema reaparece em SIMD.',
      },
    },
    {
      id: 'desvio',
      title: 'Um desvio que depende dos dados',
      hypothesis: 'As duas versões de “maior dano” dão 30. Qual faz mais desvios **condicionais executados**?',
      question: {
        kind: 'choice',
        options: [
          { id: 'desvio', label: 'A que desvia para pular a cópia.' },
          { id: 'igual', label: 'As duas fazem o mesmo número.' },
        ],
      },
      setup: load('maximo-desvio'),
      task: 'Anote os desvios da versão com desvio e carregue a versão sem desvio interno.',
      reached: (o, s) => s.preset === 'maximo-sem-desvio' && o.same === true,
      measure: () => (countsOf('maximo-desvio').branches > countsOf('maximo-sem-desvio').branches ? 'desvio' : 'igual'),
      explain: 'Explique o que cada desvio depende para ser decidido, e por que isso interessa a um processador real.',
      reference: 'A primeira faz 16 (um por comparação e um por volta); a segunda, 8. O desvio do laço é previsível: só o último é diferente. O da comparação depende dos **dados**. Processadores reais preveem desvios; os que seguem dados irregulares são os mais difíceis de prever. Se trocar por seleção compensa, só medindo.',
      verify: {
        ask: 'Em um update de NPCs, qual `if` tende a ser mais previsível?',
        question: {
          kind: 'choice',
          options: [
            { id: 'vivo', label: '`if (npc.alive)`, com quase todos vivos.' },
            { id: 'critico', label: '`if (roll < critChance)`, com 50% de chance.' },
          ],
        },
        answer: () => 'vivo',
        why: 'Um desvio que quase sempre vai para o mesmo lado é fácil de prever. O sorteado não tem padrão.',
      },
    },
  ],
  criteria: ['Traduzir um laço simples de C++ para load, aritmética, store e desvio.', 'Apontar as dependências de um trecho e dizer quais instruções podem trocar de ordem.', 'Explicar por que contar instruções não mede tempo.'],
  real: [
    { kind: 'program', program: 'acumulador', why: 'As duas somas em C++: compare, na aba Assembly, quantas vezes o total passa pela memória com e sem otimização.' },
    { kind: 'demo', demo: 'cpp-assembly', why: 'Instruções reais da sua máquina, instrução por instrução, com registradores.' },
  ],
  realNote: 'O Assembly real é o da arquitetura do container (AArch64 neste Mac, x86-64 em outra máquina), com outros nomes e outras quantidades. A correspondência é de ideias, e não de instruções.',
  relatedLabs: ['build-pipeline', 'cpp-memory-layout-lab'],
};
