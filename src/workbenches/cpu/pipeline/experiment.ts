import type { Experiment } from '../../types';
import { counts, execute, parse, preset, sameResult } from '../isa/model';
import { schedule, type PipelineConfig } from './model';

export interface State extends PipelineConfig {
  preset: string;
  source: string;
  /** Ciclo mostrado. */
  step: number;
}
export const load = (id: string) => ({ preset: id, source: preset(id).text, step: 0 });
export function scheduleOf(s: State) {
  const { program, errors } = parse(s.source);
  const run = execute(errors.length ? [] : program, preset(s.preset).memory);
  return { errors, run, plan: schedule(run.trace, s) };
}
const base: State = { ...load('load-use'), forwarding: false, branch: 'ex' };
const planOf = (patch: Partial<State>) => scheduleOf({ ...base, ...patch }).plan;

export const experiment: Experiment<State> = {
  id: 'pipeline',
  workbench: 'cpu',
  kind: 'model',
  title: 'Pipeline: dependências e desvios',
  objective: 'Prever onde um pipeline em ordem para, e mudar o código ou o hardware do modelo para eliminar a espera.',
  prerequisites: [
    { lessonId: 'cpp-build-pipeline', why: 'instruções geradas a partir do código' },
    { lessonId: 'cpp-memory-layout', why: 'load e endereço' },
  ],
  terms: [
    { term: 'pipeline', meaning: 'Linha de montagem: cada instrução passa por estágios, e várias ficam em estágios diferentes ao mesmo tempo.' },
    { term: 'IF · ID · EX · MEM · WB', meaning: 'Buscar a instrução; decodificar e ler registradores; executar; acessar a memória; escrever o registrador.' },
    { term: 'stall', meaning: 'Ciclo em que uma instrução espera parada.' },
    { term: 'forwarding', meaning: 'Entregar o resultado direto do estágio que o produziu, sem esperar a escrita no registrador.' },
    { term: 'CPI', meaning: 'Ciclos por instrução.' },
  ],
  model:
    'Pipeline de cinco estágios, **em ordem**, uma instrução por estágio e um ciclo por estágio. Sem forwarding, quem lê espera o `WB` de quem escreveu (o registrador é escrito na primeira metade do ciclo e lido na segunda, em `ID`). Com forwarding, espera o fim de `EX`, ou de `MEM` se foi um load. Desvio tomado: o modelo apostou em “não desvia”, só descobre em `EX`, e joga fora 2 buscas. São **ciclos do modelo**.',
  parameters: [
    { name: 'Forwarding', effect: 'Liga o atalho entre estágios.' },
    { name: 'Desvios', effect: 'Resolvidos em EX, ou previsão perfeita (sem custo).' },
    { name: 'Programa', effect: 'Os mesmos programas do experimento de instruções, editáveis.' },
  ],
  actions: ['Andar ciclo a ciclo.', 'Ligar e desligar o forwarding.', 'Reordenar o programa no editor.'],
  initial: base,
  observe: (s) => {
    const { errors, run, plan } = scheduleOf(s);
    const n = run.trace.length;
    return { instructions: n, cycles: plan.cycles, cpi: n ? Math.round((plan.cycles / n) * 100) / 100 : 0, data: plan.dataStalls, control: plan.controlStalls, ideal: n ? n + 4 : 0, taken: counts(run.trace).taken, same: !errors.length && sameResult(s.source, s.preset) };
  },
  observables: [
    { key: 'instructions', label: 'Instruções' },
    { key: 'cycles', label: 'Ciclos do modelo' },
    { key: 'ideal', label: 'Sem nenhuma espera', unit: 'ciclos', help: 'instruções + 4' },
    { key: 'cpi', label: 'CPI do modelo' },
    { key: 'data', label: 'Stalls por dependência' },
    { key: 'control', label: 'Ciclos perdidos em desvios' },
    { key: 'taken', label: 'Desvios tomados' },
    { key: 'same', label: 'Mesmo resultado do exemplo' },
  ],
  limitations: [
    'É o pipeline de livro-texto. Processadores atuais têm muito mais estágios, executam várias instruções por ciclo e fora de ordem, renomeiam registradores e preveem desvios.',
    'Todo load leva um ciclo em `MEM`: não há cache. `mul` custa o mesmo que `add`.',
    'Um CPI daqui não é o CPI de nenhum processador.',
  ],
  investigations: [
    {
      id: 'load-use',
      title: 'O que o forwarding não resolve',
      hypothesis: 'No programa “Dois danos somados a uma base”, dois `add` usam um valor carregado pela instrução logo antes. Com forwarding **ligado**, quantos stalls sobram?',
      question: { kind: 'number', unit: 'stalls' },
      setup: base,
      task: 'Ligue o forwarding sem mudar o programa.',
      reached: (_o, s) => s.forwarding && s.preset === 'load-use' && s.source === preset('load-use').text,
      measure: (o) => Number(o.data),
      explain: 'Explique em que ciclo o dado fica pronto e em que ciclo ele é pedido.',
      reference: 'O load só tem o dado no fim de `MEM`; o `add` seguinte o quer no começo de `EX`, que seria no mesmo ciclo do `MEM` do load. Falta um ciclo, e nenhum atalho entrega antes de existir. Há dois pares assim: 2 stalls.',
      verify: {
        ask: 'E um `add` seguido de um `sub` que usa o resultado, com forwarding: quantos stalls?',
        question: { kind: 'number', unit: 'stalls' },
        answer: () => planOf({ forwarding: true, source: 'li r1, 1\nadd r2, r1, r1\nsub r3, r2, r1\nhalt' }).dataStalls,
        why: 'O resultado do `add` existe no fim de `EX` e vai direto para o `EX` seguinte.',
      },
    },
    {
      id: 'reordenar',
      title: 'Consertar no código',
      hypothesis: 'Só mudando a **ordem** das instruções desse programa (com forwarding), dá para chegar a 0 stalls sem mudar o resultado?',
      question: {
        kind: 'choice',
        options: [
          { id: 'sim', label: 'Sim.' },
          { id: 'nao', label: 'Não: sempre há um add depois de um load.' },
        ],
      },
      setup: { ...base, forwarding: true },
      task: 'Edite o programa: mova linhas até zerar os stalls por dependência, mantendo o mesmo resultado e as mesmas 9 instruções.',
      reached: (o, s) => s.preset === 'load-use' && s.forwarding && Number(o.data) === 0 && o.same === true && Number(o.instructions) === 9,
      measure: (o) => (Number(o.data) === 0 ? 'sim' : 'nao'),
      explain: 'Explique que instrução você usou para ocupar o ciclo de espera e por que a troca é segura.',
      reference: 'O segundo load não depende das instruções antes dele: pode subir para junto dos outros. Entre cada load e o `add` que o usa fica uma instrução útil. É o que compiladores fazem em *instruction scheduling*. A troca só é válida se não inverte uma dependência nem dois acessos ao mesmo endereço.',
      verify: {
        ask: 'Que informação faltaria ao compilador para subir um load por cima de um **store**?',
        question: {
          kind: 'choice',
          options: [
            { id: 'alias', label: 'Se os dois endereços podem ser o mesmo.' },
            { id: 'valor', label: 'O valor que está sendo guardado.' },
            { id: 'tamanho', label: 'O tamanho da cache.' },
          ],
        },
        answer: () => 'alias',
        why: 'Se o store pode escrever no endereço do load, a ordem muda o resultado. É o problema de aliasing visto do lado do hardware.',
      },
    },
    {
      id: 'desvios',
      title: 'O custo do laço',
      hypothesis: 'A soma de 8 elementos volta ao início do laço 7 vezes. Com desvios resolvidos em `EX`, quantos ciclos são perdidos em desvios?',
      question: { kind: 'number', unit: 'ciclos' },
      setup: { ...base, ...load('load-use'), forwarding: true },
      task: 'Carregue “Soma com acumulador em registrador” com desvios resolvidos em EX.',
      reached: (_o, s) => s.preset === 'registrador' && s.branch === 'ex' && s.source === preset('registrador').text,
      measure: (o) => Number(o.control),
      explain: 'Explique por que o último desvio do laço não custa nada e o que a previsão perfeita muda.',
      reference: 'Cada desvio tomado descarta as 2 instruções buscadas por engano: 7 × 2 = 14. No último, o laço acaba, “não desvia” era a aposta, e nada é descartado. Com previsão perfeita o custo some — processadores reais ficam entre os dois casos, com previsores que aprendem.',
      verify: {
        ask: 'Processando 2 elementos por volta, o mesmo laço perde quantos ciclos em desvios?',
        question: { kind: 'number', unit: 'ciclos' },
        answer: () => 6,
        why: 'São 4 voltas, 3 desvios tomados, 2 ciclos cada.',
      },
    },
  ],
  criteria: ['Desenhar o diagrama de três instruções com uma dependência.', 'Dizer o que o forwarding elimina e o que não elimina.', 'Reordenar um trecho preservando dependências.'],
  real: [{ kind: 'demo', demo: 'cpp-assembly', why: 'O código real e suas dependências, instrução por instrução. O debugger para em cada uma, e por isso não mostra o pipeline.' }],
  realNote: 'Nenhum debugger enxerga estágios ou stalls: isso exige contadores de hardware (Fase 3). A ligação com a execução real é o código gerado e as suas dependências.',
  relatedLabs: ['build-pipeline'],
};
