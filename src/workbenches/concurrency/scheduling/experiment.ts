import type { Experiment } from '../../types';
import { simulate, TASK_SETS, type Config } from './model';

export interface State extends Config {
  set: string;
  step: number;
}
export const tasksOf = (s: Pick<State, 'set'>) => TASK_SETS.find((t) => t.id === s.set)!.tasks;
export const resultOf = (s: State) => simulate(tasksOf(s), s);
const base: State = { set: 'calculo', cores: 1, quantum: 2, switchCost: 0, step: 0 };
const at = (p: Partial<State>) => resultOf({ ...base, ...p });

export const experiment: Experiment<State> = {
  id: 'escalonamento',
  workbench: 'concorrencia',
  kind: 'simulation',
  title: 'Concorrência e paralelismo: o escalonador',
  objective: 'Separar “várias tarefas em andamento” de “várias tarefas ao mesmo tempo”, e prever quando mais núcleos ajudam.',
  prerequisites: [{ lessonId: 'cpp-concurrency', why: 'thread e trabalho concorrente' }],
  terms: [
    { term: 'concorrência', meaning: 'Várias tarefas em andamento no mesmo período, ainda que uma por vez.' },
    { term: 'paralelismo', meaning: 'Várias tarefas executando no mesmo instante, em núcleos diferentes.' },
    { term: 'escalonador', meaning: 'Quem decide que tarefa pronta ocupa cada núcleo.' },
    { term: 'quantum', meaning: 'Tempo que uma tarefa ocupa o núcleo antes de voltar para a fila.' },
    { term: 'makespan', meaning: 'Instante em que a última tarefa termina.' },
  ],
  model: 'Fila única **round-robin**: um núcleo livre pega a primeira da fila, executa até o fim do quantum, e a tarefa volta para o fim. Quem espera (disco, rede) sai do núcleo e volta à fila quando a espera acaba. Tudo em unidades inteiras de tempo do modelo.',
  parameters: [
    { name: 'Tarefas', effect: 'Só cálculo, quase só espera, ou uma mistura.' },
    { name: 'Núcleos', effect: 'Quantas executam no mesmo instante.' },
    { name: 'Quantum', effect: 'Com que frequência as tarefas se revezam.' },
    { name: 'Custo da troca', effect: 'Unidades perdidas ao trocar de tarefa em um núcleo.' },
  ],
  actions: ['Andar no tempo.', 'Comparar o mesmo conjunto com outro número de núcleos.', 'Aumentar o custo da troca e procurar o melhor quantum.'],
  initial: { ...base, quantum: 4 },
  observe: (s) => {
    const r = resultOf(s);
    return { makespan: r.makespan, inProgress: r.maxInProgress, simultaneous: r.maxSimultaneous, switches: r.switches, busy: r.busy, use: Math.round((r.busy / (r.makespan * s.cores)) * 1000) / 10 };
  },
  observables: [
    { key: 'makespan', label: 'Fim da última', unit: 'u' },
    { key: 'inProgress', label: 'Máx. em andamento', help: 'começaram e não terminaram' },
    { key: 'simultaneous', label: 'Máx. ao mesmo tempo', help: 'executando no mesmo instante' },
    { key: 'switches', label: 'Trocas de tarefa' },
    { key: 'busy', label: 'Cálculo total', unit: 'u' },
    { key: 'use', label: 'Uso dos núcleos', unit: '%' },
  ],
  limitations: [
    'Não é o escalonador do macOS, do Linux ou do Windows: sem prioridades, afinidade, núcleos diferentes ou migração.',
    'Não há cache, memória compartilhada nem contenção: na prática, tarefas em paralelo disputam recursos e o ganho é menor.',
    'Unidades de tempo são do modelo. Nada aqui é milissegundo.',
  ],
  investigations: [
    {
      id: 'um-nucleo',
      title: 'Concorrente sem ser paralelo',
      hypothesis: 'Um núcleo, quatro tarefas de cálculo de 6 unidades. Com quantum 6, cada uma começa quando a anterior acaba. Com quantum 2, quando a **última** termina?',
      question: { kind: 'number', unit: 'u' },
      setup: { ...base, quantum: 6 },
      task: 'Reduza o quantum para 2, com 1 núcleo e sem custo de troca.',
      reached: (_o, s) => s.set === 'calculo' && s.cores === 1 && s.quantum === 2 && s.switchCost === 0,
      measure: (o) => Number(o.makespan),
      explain: 'Explique o que mudou (em andamento) e o que não mudou (fim), e para que serve revezar.',
      reference: 'O fim é 24 nos dois: o trabalho é o mesmo e há um núcleo. O que mudou: 4 tarefas passam a estar em andamento ao mesmo tempo, com 1 executando por instante. Revezar não acelera o total; dá progresso a todas, o que importa para resposta.',
      verify: {
        ask: 'Com 2 núcleos, quantum 2 e sem custo, quando a última termina?',
        question: { kind: 'number', unit: 'u' },
        answer: () => at({ cores: 2 }).makespan,
        why: '24 unidades de cálculo divididas por 2 núcleos sempre ocupados: 12.',
      },
    },
    {
      id: 'espera',
      title: 'Mais núcleos para quem espera',
      hypothesis: 'Quatro tarefas que calculam 1, esperam o disco 6 e calculam 1. Com 1 núcleo, terminam em 11. Com **4 núcleos**, em quanto?',
      question: { kind: 'number', unit: 'u' },
      setup: { ...base, set: 'espera', cores: 1 },
      task: 'Use o conjunto que espera o disco com 4 núcleos.',
      reached: (_o, s) => s.set === 'espera' && s.cores === 4 && s.switchCost === 0,
      measure: (o) => Number(o.makespan),
      explain: 'Compare com as tarefas de cálculo: por que o ganho é tão diferente?',
      reference: 'Termina em 8: 1 + 6 + 1, o caminho de uma tarefa só. Quadruplicar os núcleos tirou 3 unidades, porque quase todo o tempo é **espera**, e esperas já se sobrepunham com um núcleo. Nas de cálculo, 4 núcleos levam 24 para 6.',
      verify: {
        ask: 'Com 4 núcleos, qual a ocupação deles nesse conjunto?',
        question: { kind: 'number', unit: '%', tolerance: 0.5 },
        answer: () => {
          const r = at({ set: 'espera', cores: 4 });
          return (r.busy / (r.makespan * 4)) * 100;
        },
        why: '8 unidades de cálculo em 4 × 8 = 32 disponíveis: 25%. Núcleo ocioso não é defeito quando o gargalo é a espera.',
      },
    },
    {
      id: 'troca',
      title: 'O preço de revezar',
      hypothesis: 'Um núcleo, quatro tarefas de cálculo, custo de troca 1. Um quantum **maior** termina antes ou depois?',
      question: {
        kind: 'choice',
        options: [
          { id: 'antes', label: 'Antes.' },
          { id: 'igual', label: 'Igual: o trabalho é o mesmo.' },
          { id: 'depois', label: 'Depois.' },
        ],
      },
      setup: { ...base, quantum: 1, switchCost: 1 },
      task: 'Com custo 1, suba o quantum até encontrar o menor fim possível.',
      reached: (o, s) => s.set === 'calculo' && s.cores === 1 && s.switchCost === 1 && Number(o.makespan) === at({ quantum: 6, switchCost: 1 }).makespan,
      measure: () => (at({ quantum: 6, switchCost: 1 }).makespan < at({ quantum: 1, switchCost: 1 }).makespan ? 'antes' : 'igual'),
      explain: 'Explique o que se perde ao escolher o maior quantum.',
      reference: 'Com quantum 1 há uma troca por unidade e o total quase dobra; com 6 (a tarefa inteira), só 3 trocas. O custo é a resposta: com quantum grande, a última tarefa só começa perto do fim. É o mesmo dilema de criar jobs pequenos demais: o trabalho de distribuir passa a dominar.',
      verify: {
        ask: 'Um sistema divide o update de 1 000 NPCs em 1 000 jobs de poucos microssegundos. Qual é a primeira suspeita?',
        question: {
          kind: 'choice',
          options: [
            { id: 'grao', label: 'Granularidade: distribuir custa tanto quanto o trabalho.' },
            { id: 'cores', label: 'Faltam núcleos.' },
            { id: 'ordem', label: 'A ordem dos NPCs está errada.' },
          ],
        },
        answer: () => 'grao',
        why: 'O custo por job é fixo. Agrupar NPCs em lotes o dilui; quanto, só medindo.',
      },
    },
  ],
  criteria: ['Dar um exemplo concorrente e não paralelo, e outro paralelo.', 'Prever se mais núcleos ajudam a partir de cálculo e espera.', 'Explicar o compromisso entre granularidade e custo de troca.'],
  real: [{ kind: 'program', program: 'contador-atomico', param: () => '4x1000', why: 'Threads reais: pause no debugger e veja as outras na lista. A ordem muda a cada execução; o total, não.' }],
  realNote: 'A ordem real é decidida pelo sistema operacional e não se repete. Por isso o programa só imprime resultados que não dependem dela.',
  relatedLabs: ['cpp-concurrency-lab'],
};
