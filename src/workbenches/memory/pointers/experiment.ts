import type { Experiment } from '../../types';
import { aliases, replay, status, toCode, type Op } from './model';

export interface State {
  ops: Op[];
  /** Valor que as instruções oferecidas escrevem. */
  value: number;
}
const STATUS = { null: 'nulo', valid: 'válido', dangling: 'dangling' } as const;
const has = (ops: Op[], ...pattern: ((o: Op) => boolean)[]): boolean => {
  let i = 0;
  for (const o of ops) if (i < pattern.length && pattern[i](o)) i++;
  return i === pattern.length;
};

export const experiment: Experiment<State> = {
  id: 'ponteiros',
  workbench: 'memoria',
  kind: 'simulation',
  title: 'Ponteiros, referências e cópias',
  objective: 'Distinguir copiar um valor, copiar um endereço e dar outro nome ao mesmo objeto — e reconhecer quando um endereço deixou de valer.',
  prerequisites: [
    { lessonId: 'cerne-intro-addresses', why: 'objeto, valor e endereço' },
    { lessonId: 'cpp-pointers-references', why: 'sintaxe de `*`, `&` e referências' },
  ],
  terms: [
    { term: 'indireção', meaning: 'Chegar a um objeto seguindo o endereço guardado em outro.' },
    { term: 'aliasing', meaning: 'Mais de um nome ou ponteiro alcançando o mesmo objeto.' },
    { term: 'dangling pointer', meaning: 'Ponteiro que guarda o endereço de um objeto cujo lifetime terminou.' },
  ],
  model: 'Um programa montado instrução por instrução, com as regras de C++ para cópia, indireção, referência e lifetime codificadas. Cada objeto tem uma posição conceitual e uma **geração**: um objeto novo no mesmo lugar é outro objeto.',
  parameters: [{ name: 'Sequência de instruções', effect: 'O programa inteiro é seu: escolha as instruções e a ordem.' }],
  actions: ['Acrescentar instruções, desfazer a última e recomeçar.', 'Abrir e fechar um bloco, para criar e terminar um objeto.', 'Provocar de propósito um acesso inválido e ver onde o modelo para.'],
  initial: { ops: [], value: 55 },
  observe: (s) => {
    const w = replay(s.ops);
    return {
      hp: w.objects.hp.value,
      shield: w.objects.shield.value,
      copy: w.objects.copy.value,
      p: STATUS[status(w, w.p)] + (w.p.target ? ` → ${w.p.target}` : ''),
      q: STATUS[status(w, w.q)] + (w.q.target ? ` → ${w.q.target}` : ''),
      aliasesHp: aliases(w, 'hp').length,
      instructions: w.log.length,
      error: w.error ? { null: 'ponteiro nulo', dangling: 'ponteiro dangling', compile: 'não compila' }[w.error.kind] : 'nenhum',
    };
  },
  observables: [
    { key: 'hp', label: 'hp' },
    { key: 'shield', label: 'shield' },
    { key: 'copy', label: 'copy' },
    { key: 'p', label: 'p' },
    { key: 'q', label: 'q' },
    { key: 'aliasesHp', label: 'Nomes que alcançam hp', help: 'o próprio nome, a referência e ponteiros válidos' },
    { key: 'error', label: 'Erro' },
  ],
  limitations: [
    'As posições (0, 4, 8, 12) são conceituais: não são endereços de um processo, e o compilador não promete variáveis vizinhas.',
    'Depois de um comportamento indefinido o modelo para e não mostra valores. Um programa real não avisa.',
    'Aritmética de ponteiros, `const`, ponteiros para membros e tipos diferentes de `int` ficam de fora.',
  ],
  investigations: [
    {
      id: 'copia-ou-endereco',
      title: 'O que uma cópia acompanha',
      hypothesis: 'Programa: `copy = hp;` depois `p = &hp;` depois `*p = 55;`. Quanto vale `copy` no fim?',
      question: { kind: 'number' },
      setup: { ops: [] },
      task: 'Monte as três instruções, nessa ordem.',
      reached: (o, s) => o.error === 'nenhum' && has(s.ops, (x) => x.t === 'copy-hp', (x) => x.t === 'point' && x.p === 'p' && x.to === 'hp', (x) => x.t === 'write' && x.p === 'p' && x.v === 55),
      measure: (o) => Number(o.copy),
      explain: 'Explique o que cada uma das três instruções copia, e por que só uma delas altera `hp`.',
      reference: '`copy = hp` copia o **valor** 100 para outro objeto. `p = &hp` copia o **endereço** de `hp` para `p`. `*p = 55` segue o endereço e escreve em `hp`. Nenhuma delas liga `copy` a `hp`.',
      verify: {
        ask: 'Partindo do início: `q = &hp; copy = hp; hp = 10; copy = *q;`. Quanto vale `copy`?',
        question: { kind: 'number' },
        answer: () => replay([{ t: 'point', p: 'q', to: 'hp' }, { t: 'copy-hp' }, { t: 'set', name: 'hp', v: 10 }, { t: 'read', p: 'q' }]).objects.copy.value,
        why: '`*q` lê `hp` **agora**, e agora ele vale 10. A cópia antiga foi substituída por uma leitura nova.',
      },
    },
    {
      id: 'religar-referencia',
      title: 'Tentar religar uma referência',
      hypothesis: '`ref` foi declarada como `int& ref = hp`. Depois de `ref = shield;` e `ref = 1;`, quanto vale `shield`?',
      question: { kind: 'number' },
      setup: { ops: [] },
      task: 'Execute `ref = shield;` e depois `ref = 1;`.',
      reached: (_o, s) => has(s.ops, (x) => x.t === 'ref-assign', (x) => x.t === 'ref-write' && x.v === 1),
      measure: (o) => Number(o.shield),
      explain: 'Explique o que `ref = shield` faz de fato. Compare com uma variável que guarda um objeto em TypeScript.',
      reference: 'Uma referência é ligada na declaração e nunca mais muda. `ref = shield` copia o valor de `shield` para `hp`; `ref = 1` escreve 1 em `hp`. Em TypeScript, atribuir a uma variável troca **para qual** objeto ela aponta — esse comportamento, em C++, é o do ponteiro.',
      verify: {
        ask: 'Depois de `p = &hp; q = p; p = &shield;`, por quantos nomes diferentes dá para alcançar `hp`?',
        question: { kind: 'number' },
        answer: () => aliases(replay([{ t: 'point', p: 'p', to: 'hp' }, { t: 'alias' }, { t: 'point', p: 'p', to: 'shield' }]), 'hp').length,
        why: 'Três: `hp`, `ref` e `*q`. Reapontar `p` não arrasta `q`, que tem a própria cópia do endereço.',
      },
    },
    {
      id: 'mesmo-lugar',
      title: 'Outro objeto no mesmo lugar',
      hypothesis: '`p` aponta para `temp`, o bloco fecha, e um bloco novo cria outro `temp` na mesma posição. `p` voltou a ser válido?',
      question: {
        kind: 'choice',
        options: [
          { id: 'sim', label: 'Sim: o endereço é o mesmo e há um `int` vivo lá.' },
          { id: 'nao', label: 'Não: o objeto que ele apontava terminou.' },
        ],
      },
      setup: { ops: [] },
      task: 'Abra um bloco, aponte `p` para `temp`, feche o bloco e abra outro. Confira o estado de `p`.',
      reached: (_o, s) => has(s.ops, (x) => x.t === 'open', (x) => x.t === 'point' && x.p === 'p' && x.to === 'temp', (x) => x.t === 'close', (x) => x.t === 'open'),
      measure: (o) => (String(o.p).startsWith('válido') ? 'sim' : 'nao'),
      explain: 'Explique por que coincidência de endereço não devolve a validade. Pense em um NPC destruído e outro criado no mesmo lugar.',
      reference: 'Um ponteiro vale para o objeto que existia quando foi obtido. O `temp` novo é outro objeto: usar `p` seria comportamento indefinido, e em um jogo seria tratar o NPC recém-nascido como o que morreu. É o problema que *handles* com geração resolvem.',
      verify: {
        ask: 'Um sistema guarda o `NPC*` do alvo e, a cada frame, confere só `if (target != nullptr)` antes de usá-lo. Quando o NPC é destruído por outro sistema, o teste protege?',
        question: {
          kind: 'choice',
          options: [
            { id: 'sim', label: 'Sim, o ponteiro vira nulo quando o NPC morre.' },
            { id: 'nao', label: 'Não, o ponteiro continua diferente de nulo.' },
          ],
        },
        answer: () => 'nao',
        why: 'Nada atualiza cópias de um endereço. “Não é nulo” e “aponta para um objeto vivo” são perguntas diferentes, e um ponteiro cru só responde à primeira.',
      },
    },
  ],
  criteria: [
    'Dizer, para cada instrução, se ela copia um valor, copia um endereço ou escreve por indireção.',
    'Listar todos os nomes que alcançam um objeto em um ponto do programa.',
    'Explicar por que comparar com `nullptr` não detecta um dangling pointer.',
  ],
  real: [
    { kind: 'demo', demo: 'ponteiros-referencias', why: 'O mesmo raciocínio em um processo: endereços reais, e a referência com o endereço do objeto.' },
    { kind: 'program', program: 'aliasing', why: 'As três primeiras investigações em um programa só, com a saída comparada ao modelo.' },
  ],
  relatedLabs: ['pointer-bench'],
};

export const programText = (ops: Op[]): string[] => ops.map(toCode);
