import type { Experiment } from '../../types';
import { matches, QUESTION, result, type Mode, type TestId } from './model';

export interface State {
  test: TestId;
  mode: Mode;
  data: 'plain' | 'relaxed';
  /** Resultado cuja execução-testemunha está aberta. */
  shown: number;
}
const base: State = { test: 'mp', mode: 'seqcst', data: 'plain', shown: 0 };
export const resultOf = (s: State) => result(s.test, s.mode, s.data);
const asked = (s: Pick<State, 'test' | 'mode' | 'data'>): string => {
  const r = result(s.test, s.mode, s.data);
  return r.ub ? 'indefinido' : r.outcomes.some((o) => matches(o.values, QUESTION[s.test])) ? 'permitido' : 'proibido';
};
const POSSIBLE = [
  { id: 'permitido', label: 'Permitido pela linguagem.' },
  { id: 'proibido', label: 'Proibido pela linguagem.' },
  { id: 'indefinido', label: 'Comportamento indefinido.' },
];

export const experiment: Experiment<State> = {
  id: 'memory-order',
  workbench: 'concorrencia',
  kind: 'model',
  title: 'Ordem de memória: o que C++ permite',
  objective: 'Decidir se um resultado é permitido, proibido ou indefinido, pelas relações entre leituras e escritas, e não por uma ordem única de execução.',
  prerequisites: [
    { lessonId: 'cpp-concurrency', why: 'atomic, data race e sincronização' },
    { lessonId: 'cpp-undefined-behavior', why: 'o que significa um programa sem significado' },
  ],
  terms: [
    { term: 'memory_order', meaning: 'Argumento das operações atômicas que diz que garantias de ordem elas dão em relação a outras posições.' },
    { term: 'synchronizes-with', meaning: 'Relação criada quando uma leitura acquire lê o que uma escrita release gravou.' },
    { term: 'happens-before', meaning: 'A ordem do texto de cada thread somada às sincronizações, e o que se deduz em cadeia. O que acontece antes é visível depois.' },
    { term: 'ordem de modificação', meaning: 'Cada posição atômica tem uma ordem única das suas escritas, em que todas as threads concordam.' },
    { term: 'litmus test', meaning: 'Programa mínimo, com poucas threads, feito para perguntar se um resultado é possível.' },
  ],
  model:
    'Não é uma simulação de processador. O modelo enumera **todas** as maneiras de ligar cada leitura a uma escrita e de ordenar as escritas, e descarta as que violam as regras de C++20 no fragmento usado: coerência, *happens-before* por release/acquire, e a ordem total `seq_cst` (forma de C++20). Se alguma execução consistente tem **data race**, o programa inteiro é indefinido e nenhum resultado é listado.',
  parameters: [
    { name: 'Teste', effect: 'O programa mínimo.' },
    { name: 'Ordem', effect: 'A ordem de memória das posições de sincronização.' },
    { name: 'Dado', effect: 'Só em message passing: o dado é um `int` comum ou um atômico `relaxed`.' },
  ],
  actions: ['Trocar a ordem e ver que resultados continuam permitidos.', 'Abrir a execução que justifica um resultado.'],
  initial: base,
  observe: (s) => {
    const r = resultOf(s);
    return { asked: asked(s), allowed: r.ub ? null : r.outcomes.length, consistent: r.ub ? null : r.consistent, candidates: r.candidates, race: r.ub };
  },
  observables: [
    { key: 'asked', label: 'O resultado em questão' },
    { key: 'allowed', label: 'Resultados permitidos' },
    { key: 'consistent', label: 'Execuções consistentes' },
    { key: 'candidates', label: 'Candidatas examinadas' },
    { key: 'race', label: 'Tem data race' },
  ],
  limitations: [
    'Permitido pela linguagem não quer dizer observável na sua máquina: x86-64 e AArch64 são mais fortes do que C++ exige, e cada compilador escolhe instruções.',
    'O fragmento não tem `compare_exchange`, `fetch_add`, fences, `consume`, laços de espera, nem misturas de tamanhos.',
    'A regra de C++ sobre valores “do nada” não é formalizada aqui. Nenhum destes programas precisa dela, porque só gravam constantes.',
    'Permitido e proibido são afirmações sobre a linguagem; a quantidade de execuções não é probabilidade.',
  ],
  investigations: [
    {
      id: 'publicar',
      title: 'A bandeira relaxada',
      hypothesis: 'O dado é atômico `relaxed`, e a bandeira também. A thread 2 viu `ready == 1`. Ela pode ler `data` como **0**?',
      question: { kind: 'choice', options: POSSIBLE },
      setup: base,
      task: 'Em message passing, use dado `relaxed` e bandeira `relaxed`.',
      reached: (_o, s) => s.test === 'mp' && s.mode === 'relaxed' && s.data === 'relaxed',
      measure: (o) => String(o.asked),
      explain: 'Explique que relação faltou entre a escrita do dado e a leitura dele.',
      reference: 'Permitido. `relaxed` garante atomicidade e coerência **de cada posição**, e nenhuma ordem entre posições diferentes. Ver a bandeira não cria *synchronizes-with*, e a escrita do dado não acontece antes da leitura. Com release na escrita da bandeira e acquire na leitura, a cadeia se fecha e o 0 é proibido.',
      verify: {
        ask: 'Com release/acquire na bandeira, o dado pode voltar a ser um `int` comum, sem data race?',
        question: {
          kind: 'choice',
          options: [
            { id: 'sim', label: 'Sim.' },
            { id: 'nao', label: 'Não: todo dado compartilhado precisa ser atômico.' },
          ],
        },
        answer: () => (result('mp', 'relacq', 'plain').ub ? 'nao' : 'sim'),
        why: 'A leitura só acontece depois de ver a bandeira, e aí a escrita *happens-before* ela. Sem acessos concorrentes, não há corrida.',
      },
    },
    {
      id: 'indefinido',
      title: 'O mesmo, com int comum',
      hypothesis: 'Bandeira `relaxed` e dado `int` comum. O que se pode dizer sobre `data == 0` depois de ver a bandeira?',
      question: { kind: 'choice', options: POSSIBLE },
      setup: { ...base, mode: 'relacq', data: 'plain' },
      task: 'Use dado comum e bandeira `relaxed`.',
      reached: (_o, s) => s.test === 'mp' && s.mode === 'relaxed' && s.data === 'plain',
      measure: (o) => String(o.asked),
      explain: 'Explique por que a tabela de resultados some, em vez de mostrar 0 e 42.',
      reference: 'A escrita e a leitura do `int` não estão ordenadas por *happens-before*: data race. A linguagem deixa de definir **o programa inteiro**, e não só aquele valor. Listar “0 ou 42” seria afirmar uma garantia que não existe; o compilador pode, por exemplo, supor que a corrida não ocorre e reordenar ou remover código.',
      verify: {
        ask: 'Executar esse programa mil vezes e ver sempre 42 prova que ele está certo?',
        question: {
          kind: 'choice',
          options: [
            { id: 'nao', label: 'Não.' },
            { id: 'sim', label: 'Sim, na minha máquina.' },
          ],
        },
        answer: () => 'nao',
        why: 'Ausência de falha não é correção. Outra versão do compilador ou outra otimização já pode mudar o resultado.',
      },
    },
    {
      id: 'olhar',
      title: 'Os dois não se veem',
      hypothesis: 'Cada thread grava o seu aviso (`release`) e lê o da outra (`acquire`). As duas podem ler **0**?',
      question: { kind: 'choice', options: POSSIBLE },
      setup: { ...base, test: 'sb', mode: 'seqcst' },
      task: 'No teste de avisar e olhar, troque `seq_cst` por release / acquire.',
      reached: (_o, s) => s.test === 'sb' && s.mode === 'relacq',
      measure: (o) => String(o.asked),
      explain: 'Explique o que release/acquire ordena, e por que aqui não há nada para ordenar.',
      reference: 'Permitido. Release/acquire só sincroniza quando a leitura **lê** o que a outra escreveu. Aqui as duas leram o valor inicial, então nenhuma relação se formou. Com `seq_cst` em tudo, existe uma ordem total das quatro operações, e nela alguma escrita vem antes das duas leituras: o 0,0 é proibido.',
      verify: {
        ask: 'E em IRIW com `seq_cst`, os dois leitores podem discordar sobre qual escrita veio primeiro?',
        question: { kind: 'choice', options: POSSIBLE },
        answer: () => asked({ test: 'iriw', mode: 'seqcst', data: 'plain' }),
        why: 'Discordar exigiria duas ordens totais diferentes. Com release/acquire, seria permitido.',
      },
    },
  ],
  criteria: ['Dizer, para um teste de duas threads, que relação proíbe um resultado.', 'Diferenciar “raro”, “não observado”, “proibido” e “indefinido”.', 'Escolher a ordem mais fraca que ainda garante uma publicação, e justificar.'],
  real: [{ kind: 'program', program: 'mensagem', param: () => '', why: 'Publicação por release/acquire em threads reais, repetida muitas vezes: o dado lido depois da bandeira é sempre o publicado, porque a linguagem garante.' }],
  realNote: 'A execução real confirma o que é **garantido**. Ela não serve para descobrir o que é permitido: não ver um resultado não prova que ele é proibido. Os casos com data race não são executados.',
  relatedLabs: ['cpp-concurrency-lab'],
};
