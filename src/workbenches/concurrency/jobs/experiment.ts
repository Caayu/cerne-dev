import type { Experiment } from '../../types';
import { bounds, PRESETS, randomJobs, simulate, type Job, type Queue } from './model';

export interface State {
  preset: string;
  seed: number;
  jobs: Job[];
  workers: number;
  queue: Queue;
  step: number;
}
export const load = (id: string, seed = 1) => ({ preset: id, seed, jobs: id === 'sorteado' ? randomJobs(seed) : PRESETS.find((p) => p.id === id)!.jobs, step: 0 });
export const resultOf = (s: State) => simulate(s.jobs, s.workers, s.queue);
const base: State = { ...load('frame'), workers: 1, queue: 'fifo' };
const run = (id: string, workers: number, queue: Queue = 'fifo') => simulate(load(id).jobs, workers, queue);
const same = (s: State, id: string) => JSON.stringify(s.jobs) === JSON.stringify(load(id).jobs);

export const experiment: Experiment<State> = {
  id: 'jobs',
  workbench: 'concorrencia',
  kind: 'model',
  title: 'Job system: dependências e caminho crítico',
  objective: 'Prever o limite de um grafo de jobs, e achar os casos em que mais workers, ou menos trabalho, não terminam antes.',
  prerequisites: [{ lessonId: 'cpp-concurrency', why: 'threads e fila de trabalho' }],
  terms: [
    { term: 'job', meaning: 'Unidade de trabalho que executa inteira em uma thread, sem ser interrompida no modelo.' },
    { term: 'dependência', meaning: 'B depende de A: B só fica pronto quando A termina.' },
    { term: 'caminho crítico', meaning: 'A sequência de dependências mais longa. Nenhum número de workers termina antes dela.' },
    { term: 'work e span', meaning: 'Soma de todas as durações; e duração do caminho crítico.' },
    { term: 'fila de trabalho', meaning: 'Onde jobs prontos esperam um worker livre.' },
  ],
  model: '*List scheduling*: um worker livre pega um job pronto, pela disciplina da fila, e o executa até o fim. Jobs que ficam prontos juntos entram na ordem de declaração. Distribuir não custa nada. O modelo calcula *work* (T₁), *span* (T∞) e o limite de Graham: `max(T₁/p, T∞) ≤ Tₚ ≤ T₁/p + T∞·(p−1)/p`.',
  parameters: [
    { name: 'Grafo', effect: 'Um exemplo, um sorteado pela seed, ou o seu: durações e dependências são editáveis.' },
    { name: 'Workers', effect: 'De 1 a 8.' },
    { name: 'Fila', effect: 'Primeiro a ficar pronto, último, ou o de maior caminho restante.' },
  ],
  actions: ['Mudar a duração de um job.', 'Acrescentar ou remover uma dependência.', 'Comparar disciplinas de fila.'],
  initial: base,
  observe: (s) => {
    const r = resultOf(s);
    const b = r.span === null ? null : bounds(r.work, r.span, s.workers);
    return {
      makespan: r.cycle ? null : r.makespan,
      work: r.work,
      span: r.span,
      lower: b?.lower ?? null,
      upper: b ? Math.round(b.upper * 100) / 100 : null,
      use: r.makespan && !r.cycle ? Math.round((r.work / (r.makespan * s.workers)) * 1000) / 10 : null,
      blocked: r.blocked.length,
    };
  },
  observables: [
    { key: 'makespan', label: 'Fim do último job', unit: 'u' },
    { key: 'work', label: 'Trabalho total (T₁)', unit: 'u' },
    { key: 'span', label: 'Caminho crítico (T∞)', unit: 'u' },
    { key: 'lower', label: 'Limite inferior', unit: 'u' },
    { key: 'upper', label: 'Limite superior', unit: 'u' },
    { key: 'use', label: 'Uso dos workers', unit: '%' },
    { key: 'blocked', label: 'Jobs que nunca começam' },
  ],
  limitations: [
    'Sem custo de agendamento, sem disputa por cache ou memória, sem roubo de trabalho (*work stealing*), sem afinidade de thread.',
    'Durações são fixas e conhecidas. Em um jogo, variam por frame e só se conhecem medindo.',
    'Não representa o Task Graph, o Tasks System nem o Mass da Unreal.',
  ],
  investigations: [
    {
      id: 'limite',
      title: 'Quantos workers bastam',
      hypothesis: 'O frame tem 28 unidades de trabalho e um caminho crítico de 19. Com fila FIFO, qual o **menor** número de workers que termina em 19?',
      question: { kind: 'number', unit: 'workers' },
      setup: base,
      task: 'No grafo do frame, sem editá-lo e com FIFO, encontre o menor número de workers que termina em 19.',
      reached: (o, s) => same(s, 'frame') && s.queue === 'fifo' && o.makespan === o.span && run('frame', s.workers - 1).makespan > Number(o.span),
      measure: (_o, s) => s.workers,
      explain: 'Por que 28 ÷ 19, menos de 2, não bastou? E por que um quarto worker não muda nada?',
      reference: 'São 3. O limite inferior com 2 workers é `max(28/2, 19) = 19`, mas é só um limite: em FIFO, um worker pega Áudio ou Partículas quando o caminho crítico precisava dele, e termina em 20. Com 3 sempre há um livre para o caminho Input (1) → IA (5) → Animação (6) → Culling (2) → Render (5). Abaixo de 19 nenhum número de workers chega: é preciso encurtar um desses jobs ou remover uma dependência.',
      verify: {
        ask: 'Reduzindo IA de 5 para 2, com 8 workers, em quanto o frame termina?',
        question: { kind: 'number', unit: 'u' },
        answer: () => simulate(load('frame').jobs.map((j) => (j.name === 'IA' ? { ...j, duration: 2 } : j)), 8, 'fifo').makespan,
        why: 'Economizou 3, e o resultado caiu só 1: o caminho por Física (1 + 4 + 6 + 2 + 5 = 18) passou a ser o crítico.',
      },
    },
    {
      id: 'fila',
      title: 'A ordem da fila',
      hypothesis: 'Seis jobs de 2 e um de 8, com 2 workers; o longo é o **último** da fila. Com FIFO termina em 14. Só mudando a disciplina da fila, qual o menor fim?',
      question: { kind: 'number', unit: 'u' },
      setup: { ...load('prioridade'), workers: 2, queue: 'fifo' },
      task: 'Com 2 workers e o grafo original, procure a disciplina de fila que termina antes.',
      reached: (o, s) => same(s, 'prioridade') && s.workers === 2 && Number(o.makespan) === run('prioridade', 2, 'critical').makespan,
      measure: (o) => Number(o.makespan),
      explain: 'Explique por que deixar o longo para o fim desperdiça um worker.',
      reference: 'Termina em 10: o longo ocupa um worker (8) enquanto o outro faz os curtos. São 20 unidades em 2 workers, então 10 é ótimo. Deixado para o fim, ele roda sozinho com o outro worker parado. Priorizar o maior caminho restante é uma heurística boa, e não uma garantia de ótimo.',
      verify: {
        ask: 'Com 4 workers e a melhor disciplina, em quanto termina?',
        question: { kind: 'number', unit: 'u' },
        answer: () => run('prioridade', 4, 'critical').makespan,
        why: 'O job longo de 8 é o caminho crítico: com 4 workers ele manda.',
      },
    },
    {
      id: 'anomalia',
      title: 'Mais workers, mais demora',
      hypothesis: '“Com a mesma fila, acrescentar um worker nunca atrasa o fim.” Vale sempre?',
      question: {
        kind: 'choice',
        options: [
          { id: 'sempre', label: 'Vale sempre.' },
          { id: 'nao', label: 'Existe contraexemplo.' },
        ],
      },
      setup: { ...load('anomalia'), workers: 3, queue: 'fifo' },
      task: 'No grafo de Graham, com FIFO, compare 3 e 4 workers.',
      reached: (_o, s) => same(s, 'anomalia') && s.queue === 'fifo' && s.workers === 4,
      measure: () => (run('anomalia', 4).makespan > run('anomalia', 3).makespan ? 'nao' : 'sempre'),
      explain: 'Siga o diagrama: que job começou mais cedo e atrapalhou qual outro?',
      reference: 'Com 3 workers termina em 12; com 4, em 15. O quarto worker antecipa J4, que libera quatro jobs de 4; eles ocupam todos os workers justamente quando J9 (de 9) fica pronto, e ele começa tarde. É a anomalia de Graham: uma decisão gulosa melhor agora pode piorar o fim. O limite superior continua valendo.',
      verify: {
        ask: 'E se, com 3 workers, **todos** os jobs desse grafo ficarem 1 unidade mais curtos: o fim melhora?',
        question: {
          kind: 'choice',
          options: [
            { id: 'sim', label: 'Sim: menos trabalho, menos tempo.' },
            { id: 'nao', label: 'Não: termina depois.' },
          ],
        },
        answer: () => (simulate(load('anomalia').jobs.map((j) => ({ ...j, duration: j.duration - 1 })), 3, 'fifo').makespan > run('anomalia', 3).makespan ? 'nao' : 'sim'),
        why: 'Termina em 13, e não em 12. As durações novas mudam quem fica livre quando, e J9 volta a começar tarde.',
      },
    },
  ],
  criteria: ['Calcular work, span e os limites de um grafo pequeno.', 'Dizer se vale a pena otimizar um job que não está no caminho crítico.', 'Explicar um ciclo de dependências e como evitá-lo.'],
  real: [{ kind: 'program', program: 'jobs', param: (s) => String(s.workers), why: 'Um grafo de jobs com threads de verdade e contadores de dependência: a ordem entre dependentes é sempre respeitada.' }],
  realNote: 'O programa real confirma as dependências, e não as durações: nenhum tempo é medido aqui.',
  relatedLabs: ['cpp-concurrency-lab', 'perf-frame-anatomy-trace'],
};
