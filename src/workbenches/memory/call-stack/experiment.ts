import type { Experiment } from '../../types';
import { frameSize, run, type Scenario } from './model';

export interface State {
  scenario: Scenario;
  n: number;
  capacity: number;
  step: number;
}

export const traceOf = (s: State) => run(s.scenario, s.n, s.capacity);

export const experiment: Experiment<State> = {
  id: 'pilha',
  workbench: 'memoria',
  kind: 'simulation',
  title: 'Stack e chamadas de função',
  objective: 'Prever quantos frames e objetos existem a cada instante de uma execução, e separar profundidade da pilha de número de chamadas.',
  prerequisites: [
    { lessonId: 'cerne-intro-functions', why: 'chamar uma função e devolver um valor' },
    { lessonId: 'cpp-stack-heap-lifetime', why: 'lifetime e storage' },
  ],
  terms: [
    { term: 'frame', meaning: 'O trecho da pilha que pertence a **uma** chamada: seus parâmetros, variáveis locais e dados de controle.' },
    { term: 'recursão', meaning: 'Uma função que chama a si mesma. Cada chamada tem o seu próprio frame.' },
    { term: 'caso base', meaning: 'A condição em que a recursão para de se chamar.' },
    { term: 'stack overflow', meaning: 'A pilha não tem espaço para o próximo frame.' },
  ],
  model:
    'Um gravador executa o programa mostrado e fotografa a pilha a cada evento. Cada frame ocupa 16 bytes de controle mais 4 bytes por `int` (8 por ponteiro), arredondado para um múltiplo de 16. O alinhamento de 16 bytes existe nas ABIs x86-64 System V e AArch64; o tamanho exato do frame é escolha do compilador.',
  parameters: [
    { name: 'Programa', effect: 'Qual cadeia de chamadas executar.' },
    { name: 'N', effect: 'O argumento: muda a profundidade, o número de voltas ou o valor.' },
    { name: 'Capacidade da pilha', effect: 'Quantos bytes a pilha do modelo tem antes de estourar.' },
  ],
  actions: ['Avançar, voltar, reproduzir e saltar para qualquer evento.', 'Trocar o programa e o argumento no meio da investigação.', 'Encolher a pilha até estourar.'],
  initial: { scenario: 'calls', n: 30, capacity: 1024, step: 0 },
  observe: (s) => {
    const t = traceOf(s);
    const steps = t.steps.slice(0, Math.min(s.step, t.steps.length - 1) + 1);
    const now = steps.at(-1)!;
    const seen = new Set(steps.flatMap((x) => x.frames.map((f) => f.id)));
    return {
      depth: now.frames.length,
      maxDepth: Math.max(...steps.map((x) => x.frames.length)),
      created: seen.size,
      used: now.used,
      peak: Math.max(...steps.map((x) => x.used)),
      alive: now.frames.reduce((a, f) => a + f.slots.filter((v) => v.alive).length, 0),
      outcome: { start: 'não começou', end: 'terminou', overflow: 'estourou a pilha', undefined: 'comportamento indefinido', call: 'executando', local: 'executando', write: 'executando', 'end-scope': 'executando', return: 'executando' }[now.event],
      result: now.event === 'end' ? t.result : null,
    };
  },
  observables: [
    { key: 'depth', label: 'Frames agora' },
    { key: 'maxDepth', label: 'Maior profundidade até aqui', help: 'conta `main`' },
    { key: 'created', label: 'Frames criados até aqui' },
    { key: 'alive', label: 'Objetos vivos agora' },
    { key: 'used', label: 'Pilha ocupada agora', unit: 'B' },
    { key: 'peak', label: 'Pico da pilha até aqui', unit: 'B' },
    { key: 'result', label: 'Valor devolvido por main' },
    { key: 'outcome', label: 'Situação' },
  ],
  limitations: [
    'As posições são deslocamentos dentro da pilha do modelo, não endereços de um processo. Em x86-64 e AArch64 a pilha real cresce para endereços **menores**; aqui ela cresce para a direita para facilitar a leitura.',
    'Parâmetros e locais podem viver só em registradores, ou sumir, quando o compilador otimiza. Aqui todos têm lugar na pilha.',
    'O tamanho real de um frame depende do compilador, das opções e da plataforma. Uma função que não chama ninguém pode nem ter frame.',
    'Eliminação de chamada em cauda e inlining, que reduzem frames, não são modelados.',
  ],
  investigations: [
    {
      id: 'pico',
      title: 'Quanto da pilha uma cadeia ocupa',
      hypothesis: 'No programa de ataque, com a regra do modelo (16 bytes + 4 por `int`, arredondado a 16): quantos bytes estão ocupados enquanto `applyArmor` executa?',
      question: { kind: 'number', unit: 'bytes' },
      setup: { scenario: 'calls', n: 30, capacity: 1024, step: 0 },
      task: 'Avance até o frame de `applyArmor` existir e registre a observação ali.',
      reached: (o, s) => s.scenario === 'calls' && o.depth === 3,
      measure: (o) => Number(o.used),
      explain: 'Explique de onde vêm os bytes de cada frame e por que os de `main` e `attack` ainda contam.',
      reference: 'Cada frame guarda 16 bytes de controle e as suas variáveis: `main` tem 2 `int` (24 → 32), `attack` tem 4 (32) e `applyArmor` tem 3 (28 → 32). Os três contam porque quem chamou **não terminou**: seus objetos continuam vivos, esperando o retorno.',
      verify: {
        ask: 'Se `applyArmor` ganhasse mais dois `int` locais, qual seria o pico da pilha do modelo?',
        question: { kind: 'number', unit: 'bytes' },
        answer: () => frameSize(8) + frameSize(16) + frameSize(20),
        why: 'O frame passaria a 16 + 20 = 36, que arredonda para 48. O pico vai de 96 para 112: uma variável a mais pode custar 0 ou 16 bytes, conforme a sobra do arredondamento.',
      },
    },
    {
      id: 'recursao',
      title: 'A profundidade da recursão',
      hypothesis: 'Em `countNodes(6)`, quantos frames coexistem no ponto mais fundo, contando `main`?',
      question: { kind: 'number', unit: 'frames' },
      setup: { scenario: 'recursion', n: 6, capacity: 1024, step: 0 },
      task: 'Execute até a primeira chamada voltar do caso base.',
      reached: (o, s) => s.scenario === 'recursion' && s.n === 6 && Number(o.maxDepth) > 2 && Number(o.depth) < Number(o.maxDepth),
      measure: (o) => Number(o.maxDepth),
      explain: 'Explique por que existe um `depth` por frame e em que momento cada um começa a sumir.',
      reference: 'Com N = 6 há chamadas para 6, 5, 4, 3, 2, 1 e 0: sete frames de `countNodes`, mais o de `main`. Nenhum pode sumir antes de o de cima retornar, porque ainda precisa somar 1 ao resultado.',
      verify: {
        ask: 'Com a pilha do modelo em 512 bytes, qual é o maior N que `countNodes(N)` aguenta sem estourar?',
        question: { kind: 'number' },
        answer: () => {
          let n = 0;
          while (!run('recursion', n + 1, 512).overflow) n++;
          return n;
        },
        why: 'Cada frame ocupa 32 bytes; 512 ÷ 32 = 16 frames, um deles de `main`. Sobram 15 chamadas: N de 14 até 0. Repare que o limite depende do tamanho do frame, e não só de N.',
      },
    },
    {
      id: 'chamadas-vs-profundidade',
      title: 'Muitas chamadas, pilha rasa',
      hypothesis: '`fib(5)` faz 15 chamadas a `fib`. Quantos frames existem, no máximo, ao mesmo tempo (contando `main`)?',
      question: { kind: 'number', unit: 'frames' },
      setup: { scenario: 'fib', n: 5, capacity: 2048, step: 0 },
      task: 'Execute até o fim e compare “frames criados” com “maior profundidade”.',
      reached: (o, s) => s.scenario === 'fib' && s.n === 5 && o.outcome === 'terminou',
      measure: (o) => Number(o.maxDepth),
      explain: 'Explique por que 15 chamadas não exigem 15 frames ao mesmo tempo.',
      reference: 'Depois que o ramo da esquerda devolve o resultado, os seus frames somem e o ramo da direita reaproveita o mesmo espaço. A pilha mede o caminho mais longo da árvore de chamadas; o trabalho mede o total de nós.',
      verify: {
        ask: 'Em `fib(6)`, quantos frames de `fib` são **criados** ao todo (sem contar `main`)?',
        question: { kind: 'number', unit: 'frames' },
        answer: () => run('fib', 6, 1e6).framesCreated - 1,
        why: 'Chamadas(6) = 1 + chamadas(5) + chamadas(4) = 1 + 15 + 9 = 25. A profundidade cresceu só 1; o total quase dobrou.',
      },
    },
    {
      id: 'local-devolvido',
      title: 'O endereço que sobreviveu ao objeto',
      hypothesis: '`spawn(50)` devolve o endereço de uma local, e `scan` roda depois. O que o modelo diz de `return *target`?',
      question: {
        kind: 'choice',
        options: [
          { id: '50', label: 'Lê 50: os bytes não foram apagados.' },
          { id: '6', label: 'Lê 6: `scan` escreveu por cima.' },
          { id: 'ub', label: 'Não há resposta: é comportamento indefinido.' },
        ],
      },
      setup: { scenario: 'local-address', n: 50, capacity: 1024, step: 0 },
      task: 'Avance até o fim, observando que objeto ocupa a posição que `target` guarda.',
      reached: (o, s) => s.scenario === 'local-address' && o.outcome === 'comportamento indefinido',
      measure: () => 'ub',
      explain: 'Explique por que “os bytes ainda estão lá” e “a leitura é válida” são afirmações diferentes.',
      reference: 'Um objeto é mais que bytes: ele tem lifetime. Quando `spawn` retorna, `enemyHp` termina, e nenhuma leitura por aquele endereço tem significado na linguagem, mesmo que o hardware leia algo. É por isso que o bug pode “funcionar” hoje e quebrar com outra opção de compilação.',
      verify: {
        ask: 'Qual mudança torna o programa correto?',
        question: {
          kind: 'choice',
          options: [
            { id: 'const', label: 'Declarar `const int enemyHp`.' },
            { id: 'value', label: '`spawn` devolver `int`, por valor.' },
            { id: 'order', label: 'Chamar `scan` antes de `spawn`.' },
            { id: 'ref', label: 'Devolver `int&` em vez de `int*`.' },
          ],
        },
        answer: () => 'value',
        why: 'Só devolver por valor cria um objeto que pertence a quem chamou. `const` não muda o lifetime, a referência teria o mesmo defeito e a ordem das chamadas só muda o que estaria naqueles bytes.',
      },
    },
  ],
  criteria: [
    'Desenhar a pilha de um programa de três funções em qualquer linha, com os objetos vivos.',
    'Dizer, sem executar, a profundidade máxima e o número de chamadas de uma recursão simples e de uma dupla.',
    'Explicar por que devolver o endereço de uma variável local é um erro, mesmo quando “funciona”.',
  ],
  real: [
    { kind: 'demo', demo: 'recursao', why: 'Os frames reais, lidos pelo GDB: compare a distância entre eles com a do modelo.' },
    { kind: 'demo', demo: 'funcoes', why: 'Suba pela call stack e veja as variáveis de cada chamada.' },
    { kind: 'program', program: 'pilha', param: (s) => String(Math.max(0, Math.min(12, s.n))), why: 'A mesma recursão em C++ real, com o N do experimento: o resultado e o número de chamadas são comparados com o modelo.' },
  ],
  relatedLabs: ['memory-machine'],
};
