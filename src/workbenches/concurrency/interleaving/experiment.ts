import { allDone, replay } from '../machine';
import type { Experiment } from '../../types';
import { correct, exploration, programs, variables, type Config } from './model';

export interface State extends Config {
  schedule: number[];
  /** Passos da agenda já mostrados. */
  step: number;
  seed: number;
}
export const base: State = { scenario: 'counter', protection: 'none', threads: 2, times: 1, schedule: [], step: 0, seed: 1 };
export const runOf = (s: State) => replay(programs(s), variables(s), s.schedule);
const main = (s: Config, vars: Record<string, number>) => (s.scenario === 'counter' ? vars.kills : vars.gold);
const results = (c: Config) => exploration(c).outcomes.map((o) => main(c, o.vars));

export const experiment: Experiment<State> = {
  id: 'interleaving',
  workbench: 'concorrencia',
  kind: 'simulation',
  title: 'Interleaving: escolha a ordem',
  objective: 'Construir, passo a passo, uma ordem de execução que perde uma atualização, e reconhecer que proteção elimina todas elas.',
  prerequisites: [{ lessonId: 'cpp-concurrency', why: 'threads, data race e mutex' }],
  terms: [
    { term: 'interleaving', meaning: 'Uma das ordens possíveis em que os passos de várias threads se intercalam.' },
    { term: 'lost update', meaning: 'Uma atualização que some porque outra thread gravou por cima um valor calculado a partir de uma leitura antiga.' },
    { term: 'race condition', meaning: 'O resultado depende da ordem. Pode existir mesmo sem *data race*.' },
    { term: 'data race', meaning: 'Em C++: duas threads acessam o mesmo lugar, ao menos uma escreve, sem sincronização e sem atômicos. O comportamento é indefinido.' },
    { term: 'compare_exchange', meaning: 'Grava só se o valor ainda é o esperado; senão, devolve o atual para tentar de novo.' },
  ],
  model:
    'Cada thread é uma lista de passos indivisíveis. A cada instante, **um** passo de **uma** thread acontece, sobre uma memória única. A ordem é sua, ou da seed. O modelo também percorre **todas** as ordens e conta quantas levam a cada resultado.',
  parameters: [
    { name: 'Cenário', effect: 'Contador de abates, ou compra com ouro compartilhado (verificar e depois gastar).' },
    { name: 'Proteção', effect: 'O que cada thread executa.' },
    { name: 'Threads e repetições', effect: 'Quantas, e quantos incrementos cada uma.' },
    { name: 'Seed', effect: 'Completa a ordem com escolhas sorteadas, reproduzíveis.' },
  ],
  actions: ['Executar o próximo passo de uma thread.', 'Desfazer e tentar outra ordem.', 'Completar com a seed.', 'Carregar uma ordem que leva a um resultado da tabela.'],
  initial: base,
  observe: (s) => {
    const { states, used } = runOf(s);
    const m = states.at(-1)!;
    const done = allDone(programs(s), m);
    const e = exploration(s);
    return {
      result: done ? main(s, m.vars) : null,
      items: done && s.scenario === 'gold' ? m.vars.items : null,
      ok: done ? correct(s, m.vars) : null,
      steps: used.length,
      schedules: e.schedules,
      good: e.outcomes.filter((o) => correct(s, o.vars)).reduce((t, o) => t + o.schedules, 0),
      distinct: e.outcomes.length,
    };
  },
  observables: [
    { key: 'result', label: 'Resultado desta ordem', help: 'abates, ou ouro restante' },
    { key: 'items', label: 'Itens comprados nesta ordem' },
    { key: 'ok', label: 'Esta ordem está correta' },
    { key: 'steps', label: 'Passos executados' },
    { key: 'schedules', label: 'Ordens possíveis', help: 'no modelo, contadas uma a uma' },
    { key: 'good', label: 'Ordens que dão certo' },
    { key: 'distinct', label: 'Resultados distintos' },
  ],
  limitations: [
    'Contagem de ordens **não é probabilidade**. Em uma máquina real o escalonador, as caches e a carga tornam algumas ordens muito mais comuns; um erro raro continua possível.',
    'Com “int, sem proteção”, o programa C++ tem data race e **comportamento indefinido**: nenhum resultado é garantido, nem os desta tabela. O modelo mostra só o que aconteceria se cada passo fosse indivisível e visto por todos na mesma ordem.',
    'Os atômicos daqui são `seq_cst`. Ordens mais fracas são assunto do experimento de ordem de memória.',
    'Um mutex real não é um passo só, e quem espera pode dormir. Nenhum tempo é modelado.',
  ],
  investigations: [
    {
      id: 'minimo',
      title: 'O pior resultado possível',
      hypothesis: 'Duas threads, cada uma incrementa **duas vezes** um contador sem proteção (no modelo). O resultado certo é 4. Qual é o **menor** valor final possível?',
      question: { kind: 'number', unit: 'abates' },
      setup: { ...base, times: 2 },
      task: 'Monte uma ordem que termine com o menor valor. Se travar, abra a tabela de resultados.',
      reached: (o, s) => s.scenario === 'counter' && s.protection === 'none' && s.threads === 2 && s.times === 2 && o.result !== null && Number(o.result) === Math.min(...results(s)),
      measure: (_o, s) => Math.min(...results(s)),
      explain: 'Descreva a ordem: quem lê cedo e grava tarde?',
      reference: 'É 2. A thread A lê 0 e para. B faz o primeiro incremento inteiro (1). A grava 1. B lê 1 para o segundo e para. A faz o segundo inteiro (2). B grava 2. Cada thread perde uma atualização da outra. O 1 não é possível neste modelo: a última escrita vem de uma leitura feita depois de a própria thread já ter gravado pelo menos 1.',
      verify: {
        ask: 'Três threads, um incremento cada, sem proteção: qual o menor valor final?',
        question: { kind: 'number', unit: 'abates' },
        answer: () => Math.min(...results({ scenario: 'counter', protection: 'none', threads: 3, times: 1 })),
        why: 'As três leem 0 e as três gravam 1.',
      },
    },
    {
      id: 'atomico',
      title: 'Atômico resolve?',
      hypothesis: 'Trocamos `int` por `std::atomic<int>`, com `load()`, soma e `store()` em três passos. Ainda há ordens que perdem uma atualização?',
      question: {
        kind: 'choice',
        options: [
          { id: 'nao', label: 'Não: cada acesso agora é atômico.' },
          { id: 'sim', label: 'Sim.' },
        ],
      },
      setup: base,
      task: 'Com essa proteção, 2 threads e 1 incremento, procure uma ordem que termine em 1.',
      reached: (o, s) => s.scenario === 'counter' && s.protection === 'atomic' && s.threads === 2 && s.times === 1 && o.result === 1,
      measure: (o) => (o.ok === false ? 'sim' : 'nao'),
      explain: 'Diferencie o que o atômico eliminou do que ele não eliminou.',
      reference: 'O atômico eliminou o **data race**: o programa passou a ter significado em C++. A **race condition** ficou, porque ler-somar-gravar ainda são três operações, e outra thread cabe no meio. `fetch_add` faz as três em uma só.',
      verify: {
        ask: 'Com `fetch_add`, 2 threads e 2 incrementos cada, quantos resultados distintos existem?',
        question: { kind: 'number', unit: 'resultados' },
        answer: () => exploration({ scenario: 'counter', protection: 'fetch', threads: 2, times: 2 }).outcomes.length,
        why: 'Só o 4. Ainda há várias ordens, mas todas levam ao mesmo valor.',
      },
    },
    {
      id: 'ouro',
      title: 'Verificar e depois gastar',
      hypothesis: `O grupo tem 100 de ouro; dois jogadores compram, ao mesmo tempo, um item de 70. O saldo é \`atomic\`, com \`load()\`, \`if\` e \`fetch_sub(70)\`. O saldo pode terminar negativo?`,
      question: {
        kind: 'choice',
        options: [
          { id: 'nao', label: 'Não: o `if` impede.' },
          { id: 'sim', label: 'Sim.' },
        ],
      },
      setup: { ...base, scenario: 'gold', protection: 'atomic' },
      task: 'Monte uma ordem em que o saldo termine negativo.',
      reached: (o, s) => s.scenario === 'gold' && s.protection === 'atomic' && o.result !== null && Number(o.result) < 0,
      measure: (o) => (Number(o.result) < 0 ? 'sim' : 'nao'),
      explain: 'Explique por que cada operação ser atômica não basta, e o que precisaria ser indivisível.',
      reference: 'As duas threads leem 100, as duas passam no `if`, as duas subtraem: −40. A decisão e a subtração precisam ser **uma** operação em relação às outras threads. Um mutex em volta das duas resolve; `compare_exchange` também, porque a gravação falha se o saldo mudou desde a verificação.',
      verify: {
        ask: 'Com `compare_exchange`, quantos itens são comprados, em **toda** ordem?',
        question: { kind: 'number', unit: 'itens' },
        answer: () => Math.max(...exploration({ scenario: 'gold', protection: 'cas', threads: 2, times: 1 }).outcomes.map((o) => o.vars.items)),
        why: 'Um. A segunda thread falha no `compare_exchange`, recarrega 30, e o `if` a manda desistir.',
      },
    },
  ],
  criteria: ['Escrever uma ordem que perde uma atualização em um caso novo.', 'Diferenciar data race de race condition com um exemplo.', 'Escolher a região que precisa ser indivisível, e não só a operação.'],
  real: [
    { kind: 'program', program: 'contador-atomico', param: (s) => `${Math.max(2, s.threads)}x1000`, why: 'O contador com `fetch_add` e com mutex, em threads de verdade, sempre com o total certo.' },
    { kind: 'program', program: 'compra', param: (s) => String(s.threads), why: 'A compra com `compare_exchange`: o número de itens vendidos é o mesmo em toda execução.' },
  ],
  realNote: 'Os programas reais daqui não têm data race. O caso sem proteção **não é executado de propósito**: com comportamento indefinido, o que ele imprimisse não provaria nada.',
  relatedLabs: ['cpp-concurrency-lab'],
};
