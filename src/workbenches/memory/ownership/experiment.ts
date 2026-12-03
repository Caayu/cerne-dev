import type { Experiment } from '../../types';
import { leaked, replay, toCode, type Op } from './model';

export interface State {
  ops: Op[];
}
const seq = (ops: Op[], ...codes: string[]): boolean => {
  let i = 0;
  for (const o of ops) if (i < codes.length && toCode(o) === codes[i]) i++;
  return i === codes.length;
};

export const experiment: Experiment<State> = {
  id: 'ownership',
  workbench: 'memoria',
  kind: 'simulation',
  title: 'Ownership: quem libera o quê',
  objective: 'Acompanhar quem é dono de cada objeto, prever o instante da destruição e encontrar os dois jeitos de vazar: sem dono e com donos em círculo.',
  prerequisites: [
    { lessonId: 'cpp-raii-ownership', why: 'RAII e posse' },
    { lessonId: 'cpp-copy-move', why: 'o que `std::move` permite' },
    { lessonId: 'cpp-smart-pointers', why: '`unique_ptr`, `shared_ptr` e `weak_ptr`' },
  ],
  terms: [
    { term: 'ownership (posse)', meaning: 'A responsabilidade de destruir um objeto e devolver a sua memória.' },
    { term: 'RAII', meaning: 'Ligar um recurso ao lifetime de um objeto: o destrutor libera, e a saída do escopo chama o destrutor.' },
    { term: 'bloco de controle', meaning: 'Onde `shared_ptr` guarda os contadores: donos (*strong*) e observadores (*weak*).' },
  ],
  model:
    'Regras de C++ para ponteiro cru, `unique_ptr`, `shared_ptr` e `weak_ptr`. O objeto é destruído quando o contador de donos chega a 0; a memória de um `make_shared` é devolvida quando os dois contadores chegam a 0. No fim do escopo, as variáveis são destruídas na ordem inversa da declaração.',
  parameters: [{ name: 'Sequência de operações', effect: 'O programa inteiro é seu.' }],
  actions: ['Criar, copiar, mover, soltar e observar.', 'Ligar dois NPCs por um membro dono (`partner`) ou observador (`rival`).', 'Encerrar o escopo e ver o que sobra.', 'Tentar o que não compila e o que é indefinido.'],
  initial: { ops: [] },
  observe: (s) => {
    const w = replay(s.ops);
    const first = w.objects.find((o) => o.managed === 'shared');
    return {
      objects: w.objects.length,
      alive: w.objects.filter((o) => o.alive).length,
      destroyed: w.destroyed,
      strong: first?.strong ?? null,
      weak: first?.weak ?? null,
      memory: w.objects.filter((o) => !o.released).length,
      leaked: leaked(w).length,
      ended: w.ended,
      error: w.error ? (w.error.kind === 'compile' ? 'não compila' : 'comportamento indefinido') : 'nenhum',
    };
  },
  observables: [
    { key: 'objects', label: 'Objetos criados' },
    { key: 'alive', label: 'Objetos vivos' },
    { key: 'destroyed', label: 'Destrutores executados' },
    { key: 'strong', label: 'strong do 1º Npc', help: 'donos do primeiro objeto compartilhado' },
    { key: 'weak', label: 'weak do 1º Npc' },
    { key: 'memory', label: 'Alocações ainda reservadas' },
    { key: 'leaked', label: 'Objetos vazados', help: 'vivos e fora do alcance de qualquer variável' },
    { key: 'ended', label: 'Escopo encerrado' },
    { key: 'error', label: 'Erro' },
  ],
  limitations: [
    '`weak` mostra o número de `weak_ptr`. Implementações costumam guardar um a mais, enquanto houver donos; isso não é observável pela interface padrão.',
    'Com `std::shared_ptr<T>(new T)` a memória do objeto e a do controle são duas alocações, e a do objeto sai junto com o último dono. Aqui só existe `make_shared`.',
    'Contadores são atômicos em programas com threads; aqui há uma só.',
    'Ponteiros inteligentes da Unreal (`TUniquePtr`, `TSharedPtr`) e o garbage collector de `UObject` têm regras próprias.',
  ],
  investigations: [
    {
      id: 'mover-compartilhado',
      title: 'Mover um shared_ptr',
      hypothesis: '`s1 = make_shared; s2 = s1; s3 = std::move(s2);` — quanto vale *strong* no fim?',
      question: { kind: 'number' },
      setup: { ops: [] },
      task: 'Execute as três operações.',
      reached: (_o, s) => seq(s.ops, 's1 = std::make_shared<Npc>();', 's2 = s1;', 's3 = std::move(s2);'),
      measure: (o) => Number(o.strong),
      explain: 'Explique por que copiar e mover afetam o contador de formas diferentes.',
      reference: 'Copiar cria mais um dono. Mover transfere a parte de `s2` para `s3`: o número de donos é o mesmo, e `s2` fica vazio. Por isso mover um `shared_ptr` dispensa a atualização atômica dos contadores que a cópia exige.',
      verify: {
        ask: 'Continuando, `s1.reset(); s1 = s3; s3.reset();`. Quanto vale *strong*?',
        question: { kind: 'number' },
        answer: () =>
          replay([
            { t: 's-make', to: 's1' },
            { t: 's-copy', from: 's1', to: 's2' },
            { t: 's-move', from: 's2', to: 's3' },
            { t: 's-reset', on: 's1' },
            { t: 's-copy', from: 's3', to: 's1' },
            { t: 's-reset', on: 's3' },
          ]).objects[0].strong,
        why: '2 → 1 → 2 → 1. O objeto nunca ficou sem dono, então não foi destruído em nenhum momento.',
      },
    },
    {
      id: 'ciclo',
      title: 'Dois NPCs que se possuem',
      hypothesis: '`s1` e `s2` são donos de dois NPCs, e cada NPC é dono do outro por `partner`. Ao encerrar o escopo, quantos destrutores executam?',
      question: { kind: 'number' },
      setup: { ops: [{ t: 's-make', to: 's1' }, { t: 's-make', to: 's2' }] },
      task: 'Ligue `s1->partner = s2` e `s2->partner = s1`, e encerre o escopo.',
      reached: (o, s) => o.ended === true && seq(s.ops, 's1->partner = s2;') && seq(s.ops, 's2->partner = s1;'),
      measure: (o) => Number(o.destroyed),
      explain: 'Explique quem ainda conta como dono depois que `s1` e `s2` foram destruídos, e por que ninguém consegue chegar lá.',
      reference: 'Cada contador cai de 2 para 1, e não para 0: o outro NPC ainda é dono. Um mantém o outro vivo, sem nenhuma variável alcançando o par. Contagem de referências não detecta ciclos.',
      verify: {
        ask: 'Se um dos lados usar o membro observador (`s2->rival = s1`), quantos destrutores executam no fim do escopo?',
        question: { kind: 'number' },
        answer: () => replay([{ t: 's-make', to: 's1' }, { t: 's-make', to: 's2' }, { t: 'link', from: 's1', to: 's2', strong: true }, { t: 'link', from: 's2', to: 's1', strong: false }, { t: 'scope-end' }]).destroyed,
        why: 'Os dois: o primeiro NPC perde o único dono, é destruído, e solta a posse que tinha do segundo. Um observador quebra o círculo porque não conta.',
      },
    },
    {
      id: 'weak-memoria',
      title: 'Destruído, mas ainda ocupando memória',
      hypothesis: '`s1 = make_shared; w = s1; s1.reset();`. O que acontece com o objeto e com a memória dele?',
      question: {
        kind: 'choice',
        options: [
          { id: 'vivo', label: 'Nada: `w` o mantém vivo.' },
          { id: 'tudo', label: 'Destruído, e a memória é devolvida na hora.' },
          { id: 'retida', label: 'Destruído, mas a memória fica reservada.' },
        ],
      },
      setup: { ops: [] },
      task: 'Execute as três operações e compare “objetos vivos” com “alocações ainda reservadas”.',
      reached: (_o, s) => seq(s.ops, 's1 = std::make_shared<Npc>();', 'w = s1;', 's1.reset();'),
      measure: (o) => (Number(o.alive) > 0 ? 'vivo' : Number(o.memory) > 0 ? 'retida' : 'tudo'),
      explain: 'Explique para que `w` ainda precisa de memória se o objeto já não existe.',
      reference: '`w` precisa responder “o objeto ainda existe?”, e a resposta está no bloco de controle. Como `make_shared` põe controle e objeto na mesma alocação, ela só pode ser devolvida quando o último observador sair. É o preço de fazer uma alocação em vez de duas.',
      verify: {
        ask: 'Depois disso, `s2 = w.lock();`. O que `s2` recebe?',
        question: {
          kind: 'choice',
          options: [
            { id: 'novo', label: 'Um NPC novo.' },
            { id: 'antigo', label: 'O NPC antigo, recuperado.' },
            { id: 'vazio', label: 'Um `shared_ptr` vazio.' },
          ],
        },
        answer: () => (replay([{ t: 's-make', to: 's1' }, { t: 'w-from', from: 's1' }, { t: 's-reset', on: 's1' }, { t: 'w-lock', to: 's2' }]).s2 === null ? 'vazio' : 'antigo'),
        why: '`lock()` só devolve um dono se ainda houver objeto. É a pergunta segura que um ponteiro cru não sabe responder.',
      },
    },
    {
      id: 'raw-contra-raii',
      title: 'Zerar não é liberar',
      hypothesis: '`raw = new Weapon; raw = nullptr;` e o escopo termina. Quantos objetos vazam?',
      question: { kind: 'number' },
      setup: { ops: [] },
      task: 'Execute e encerre o escopo. Depois repita com `u1 = std::make_unique<Weapon>()` e `u1.reset()` para comparar.',
      reached: (o, s) => o.ended === true && seq(s.ops, 'raw = new Weapon;', 'raw = nullptr;'),
      measure: (o) => Number(o.leaked),
      explain: 'Explique que informação o tipo `Weapon*` não carrega e `std::unique_ptr<Weapon>` carrega.',
      reference: 'Um ponteiro cru não diz quem deve liberar. Trocar o seu valor apaga a única cópia do endereço, e o objeto continua vivo sem ninguém que o alcance. `unique_ptr` é dono pelo tipo: trocar o valor ou sair do escopo destrói o que ele possuía.',
      verify: {
        ask: 'Uma função faz `Weapon* w = new Weapon;`, chama algo que lança uma exceção e só depois faria `delete w`. O que acontece com o objeto?',
        question: {
          kind: 'choice',
          options: [
            { id: 'ok', label: 'A exceção destrói `*w` ao sair da função.' },
            { id: 'vaza', label: 'Vaza: o `delete` não é alcançado.' },
            { id: 'depois', label: 'É destruído quando a exceção é tratada.' },
          ],
        },
        answer: () => 'vaza',
        why: 'Sair da função destrói a variável `w` (o ponteiro), não o objeto apontado. Com `unique_ptr`, o destrutor da própria variável faz o `delete` em qualquer caminho de saída.',
      },
    },
  ],
  criteria: [
    'Dizer quem é o dono de cada objeto em qualquer linha de um programa com smart pointers.',
    'Prever a linha exata da destruição.',
    'Identificar um ciclo de posse em um diagrama de objetos e escolher qual aresta deve ser `weak_ptr`.',
  ],
  real: [
    { kind: 'demo', demo: 'raii-smart-pointers', why: 'O destrutor chamado sem nenhum `delete` escrito, com a call stack.' },
    { kind: 'program', program: 'ciclo-de-posse', why: 'O mesmo par de NPCs, com e sem ciclo: os contadores e os destrutores são comparados com o modelo.' },
  ],
  relatedLabs: ['cpp-smart-pointers-trace', 'cpp-raii-ownership-trace'],
};
