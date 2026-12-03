import type { Experiment } from '../../types';
import { allDone, replay, stuck, waitCycle, waitingFor } from '../machine';
import { exploration, maxInside, programs, VARS, type Config } from './model';

export interface State extends Config {
  schedule: number[];
  seed: number;
}
const base: State = { scene: 'trade', strategy: 'opposite', seats: 3, schedule: [], seed: 1 };
export const runOf = (s: State) => replay(programs(s), VARS, s.schedule);
export const experiment: Experiment<State> = {
  id: 'deadlock',
  workbench: 'concorrencia',
  kind: 'simulation',
  title: 'Deadlock: ciclo de espera',
  objective: 'Provocar um deadlock escolhendo a ordem, reconhecer o ciclo de espera e comparar estratégias que o tornam impossível.',
  prerequisites: [{ lessonId: 'cpp-concurrency', why: 'mutex e exclusão mútua' }],
  terms: [
    { term: 'deadlock', meaning: 'Um grupo de threads em que cada uma espera algo que outra do grupo segura. Ninguém volta a andar.' },
    { term: 'grafo de espera', meaning: 'Uma seta de cada thread para a dona do mutex que ela quer. Um ciclo nesse grafo é o deadlock.' },
    { term: 'exclusão mútua', meaning: 'No máximo uma thread por vez dentro da região protegida por um mutex.' },
    { term: 'std::scoped_lock', meaning: 'Adquire vários mutexes com um algoritmo que evita deadlock entre eles.' },
  ],
  model: 'A mesma máquina do experimento de interleaving, com mutexes: `lock` só acontece se o mutex está livre; `scoped_lock` espera até poder pegar todos. A aquisição é um passo. O modelo percorre **todas** as ordens e conta as que terminam travadas.',
  parameters: [
    { name: 'Cena', effect: 'Dois jogadores trocam itens (um mutex por mochila), ou uma mesa em que cada um precisa de dois garfos vizinhos.' },
    { name: 'Estratégia', effect: 'Em que ordem cada thread adquire os mutexes.' },
    { name: 'Lugares', effect: 'Participantes da mesa.' },
  ],
  actions: ['Executar um passo de uma thread.', 'Completar com a seed.', 'Carregar uma ordem que trava.'],
  initial: base,
  observe: (s) => {
    const p = programs(s);
    const { states, used } = runOf(s);
    const m = states.at(-1)!;
    const e = exploration(s);
    return {
      status: allDone(p, m) ? 'todas terminaram' : stuck(p, m) ? 'deadlock' : 'em andamento',
      blocked: p.filter((_, t) => waitingFor(p, m, t).length > 0).length,
      cycle: waitCycle(p, m)?.length ?? 0,
      steps: used.length,
      schedules: e.schedules,
      dead: e.deadlocks?.schedules ?? 0,
      possible: e.deadlocks !== null,
    };
  },
  observables: [
    { key: 'status', label: 'Situação' },
    { key: 'blocked', label: 'Threads esperando' },
    { key: 'cycle', label: 'Threads no ciclo de espera' },
    { key: 'steps', label: 'Passos' },
    { key: 'schedules', label: 'Ordens possíveis' },
    { key: 'dead', label: 'Ordens que travam' },
    { key: 'possible', label: 'Deadlock é alcançável' },
  ],
  limitations: [
    'Quantidade de ordens não é probabilidade. Um deadlock com uma ordem em mil pode aparecer só na máquina do jogador.',
    '`scoped_lock` aparece como um passo único. O real tenta, devolve e tenta de novo; o que o modelo preserva é a garantia de não travar entre aqueles mutexes.',
    'Sem tempo, justiça ou fome: uma thread pode ser adiada indefinidamente sem ser deadlock.',
    'Só mutexes. Esperar uma thread com `join`, um evento ou a render thread também forma ciclos.',
  ],
  investigations: [
    {
      id: 'provocar',
      title: 'Provocar o deadlock',
      hypothesis: 'Dois jogadores, cada um segura a própria mochila e quer a do outro. Qual o **menor** número de passos até ninguém poder andar?',
      question: { kind: 'number', unit: 'passos' },
      setup: base,
      task: 'Com “cada um pega primeiro o seu”, chegue ao deadlock com o menor número de passos.',
      reached: (o, s) => s.scene === 'trade' && s.strategy === 'opposite' && o.status === 'deadlock' && o.steps === 2,
      measure: (o) => Number(o.steps),
      explain: 'Explique o ciclo: quem segura o quê, e quem espera quem.',
      reference: 'Dois passos: cada thread pega o primeiro mutex. Daí, 1 segura a mochila 1 e quer a 2; 2 segura a 2 e quer a 1. O grafo de espera tem o ciclo 1 → 2 → 1. Nenhuma solta o que tem, porque o unlock vem depois.',
      verify: {
        ask: 'Em uma mesa de 4 lugares, com a mesma estratégia, quantos passos até o deadlock mais curto?',
        question: { kind: 'number', unit: 'passos' },
        answer: () => 4,
        why: 'Cada um dos quatro pega um garfo: quatro passos, e o ciclo tem quatro threads.',
      },
    },
    {
      id: 'ordem',
      title: 'Uma regra simples',
      hypothesis: 'Todos passam a adquirir sempre o mutex de **menor número** primeiro. Entre todas as ordens possíveis da troca, quantas ainda travam?',
      question: { kind: 'number', unit: 'ordens' },
      setup: base,
      task: 'Troque a estratégia para a ordem global, na troca entre dois jogadores, e execute até o fim.',
      reached: (o, s) => s.scene === 'trade' && s.strategy === 'ordered' && o.status === 'todas terminaram',
      measure: (o) => Number(o.dead),
      explain: 'Explique por que nenhum ciclo consegue se formar.',
      reference: 'Zero. Com uma ordem global, quem espera um mutex só segura mutexes **menores** que ele. Seguindo as setas de espera o número só cresce, e um ciclo exigiria voltar a um menor. É uma prova, e não uma coincidência da contagem.',
      verify: {
        ask: 'Na mesa circular com ordem global, quem adquire em ordem diferente dos outros?',
        question: {
          kind: 'choice',
          options: [
            { id: 'ultimo', label: 'O último: o seu segundo garfo é o de número 1.' },
            { id: 'primeiro', label: 'O primeiro.' },
            { id: 'ninguem', label: 'Ninguém: todos pegam primeiro o da esquerda.' },
          ],
        },
        answer: () => 'ultimo',
        why: 'Seus garfos são o N e o 1. Pela ordem, pega o 1 primeiro — e quebra a simetria que permitia o ciclo.',
      },
    },
    {
      id: 'preco',
      title: 'Sem deadlock, mas a que preço',
      hypothesis: 'Um único mutex para tudo também elimina o deadlock. Em uma mesa de 4, quantas threads podem usar os garfos **ao mesmo tempo** com ele?',
      question: { kind: 'number', unit: 'threads' },
      setup: { ...base, scene: 'table', seats: 4, strategy: 'together' },
      task: 'Na mesa de 4, escolha “um mutex para tudo” e tente deixar mais de uma thread entre o lock e o unlock. Execute ao menos 2 passos.',
      reached: (o, s) => s.scene === 'table' && s.seats === 4 && s.strategy === 'single' && Number(o.steps) >= 2,
      measure: (_o, s) => maxInside(s),
      explain: 'Compare com “todos de uma vez”: o que cada estratégia permite em paralelo?',
      reference: 'Só uma: as regiões foram serializadas. Com um mutex por garfo, duas pessoas opostas usam a mesa ao mesmo tempo. O deadlock some nos dois casos; o paralelismo, só em um. Granularidade de lock é um compromisso entre correção simples e contenção.',
      verify: {
        ask: 'Com `scoped_lock`, na mesa de 6, quantas pessoas podem usar a mesa ao mesmo tempo, no máximo?',
        question: { kind: 'number', unit: 'pessoas' },
        answer: () => maxInside({ scene: 'table', strategy: 'together', seats: 6 }),
        why: 'Cada uma usa 2 garfos, e há 6: no máximo 3, alternadas.',
      },
    },
  ],
  criteria: ['Desenhar o grafo de espera de uma situação descrita em texto.', 'Argumentar por que uma ordem global impede ciclos.', 'Apontar o custo de uma estratégia que elimina o deadlock.'],
  real: [{ kind: 'program', program: 'dois-locks', param: () => '', why: 'Duas threads adquirem os mesmos mutexes em ordens opostas, com `std::scoped_lock`: o programa sempre termina.' }],
  realNote: 'A versão que trava não é oferecida como programa: um deadlock real depende da ordem do dia, e o debugger apenas mostraria um programa parado. O que se executa é a correção.',
  relatedLabs: ['cpp-concurrency-lab'],
};
