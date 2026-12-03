import type { LabMeta } from '../types';

export const meta: LabMeta = {
  id: 'memory-machine',
  title: 'Máquina de memória: stack, heap e região estática',
  lessonId: 'cpp-stack-heap-lifetime',
  objective:
    'Executar programas pequenos passo a passo vendo onde cada objeto vive, em que instante seu lifetime começa e termina, e o que um ponteiro passa a guardar quando o objeto apontado morre antes dele.',
  simplification:
    'Os endereços são fictícios e curtos; em um processo real de 64 bits eles têm 16 dígitos hexadecimais e mudam a cada execução. O layout do frame aqui é fixo (endereço de retorno, parâmetros, locais na ordem de declaração), mas o padrão C++ não define layout nenhum: um compilador real reordena locais, mantém vários deles só em registradores, alinha o frame e, com otimização, elimina variáveis inteiras. O allocator é um first-fit com blocos de 16 bytes, sem cabeçalhos nem listas por tamanho; allocators reais são bem mais elaborados e não garantem reutilizar de imediato um endereço liberado. O ponto mais importante: os cenários com erro mostram **um** desfecho plausível de comportamento indefinido, sempre o mesmo. Um programa real pode travar, devolver outro valor ou parecer correto, e isso muda com compilador, plataforma e nível de otimização. A máquina só conhece `int` e `int*`, não executa destrutores e sabe para qual objeto cada ponteiro foi criado — informação que não existe em um programa de verdade.',
  experiments: [
    {
      do: 'Em **Chamadas e frames**, avance até a primeira chamada de `strike` terminar e anote o endereço de `doubled`. Antes de continuar: na segunda chamada, `doubled` vai ocupar um endereço novo ou o mesmo? E o que haverá nele antes da inicialização?',
      observe:
        'O mesmo endereço. O frame da segunda chamada é empilhado exatamente onde estava o da primeira, e os locais ainda não inicializados mostram entre parênteses os valores antigos (20 e 15). Retornar não apaga nada: só move o stack pointer.',
    },
    {
      do: 'Em **new e delete**, pare no passo de `delete hp`. Antes de olhar a stack: o que a variável `hp` guarda agora — `nullptr`, lixo ou o mesmo endereço de antes?',
      observe:
        'O mesmo endereço. `delete` encerra o lifetime do objeto e devolve o bloco ao allocator, mas não toca no ponteiro. `hp` vira um dangling pointer até a linha seguinte atribuir `nullptr`.',
    },
    {
      do: 'Em **Leak**, antes de executar, conte: quantos blocos continuam vivos quando `main` termina? Depois avance e observe em que passo cada bloco é marcado como vazado.',
      observe:
        'Três. Dois ficam inalcançáveis quando o frame de `spawnWave` retorna e leva embora o único ponteiro; o terceiro, quando `score` é sobrescrito na linha 10. O programa termina sem crash e com o resultado certo: leaks não aparecem em testes de comportamento.',
    },
    {
      do: 'Em **Endereço de um local**, `before` e `after` leem `*target` sem que nenhuma linha escreva através de `target`. Preveja os dois valores e, depois, compare o endereço de `weakest` com o de `roll`.',
      observe:
        '`before` vale 12 e `after` vale 6. `weakest` e `roll` ocupam o mesmo endereço em momentos diferentes: o frame de `rollDice` foi empilhado sobre o que restou de `findWeakest`. A primeira leitura só “funciona” porque ninguém tinha passado por ali ainda.',
    },
    {
      do: 'Em **Use-after-free**, preveja o valor final de `shots`. Passe o ponteiro do mouse (ou o foco do teclado) sobre `alias` e `arrow` no passo 6 para ver para onde cada um aponta.',
      observe:
        '`shots` vale 0, não 9. O allocator entregou a `arrow` o bloco que `potion` tinha acabado de liberar, e `alias` ainda guardava aquele endereço. A escrita por `alias` corrompeu um objeto que nenhuma linha com o nome `arrow` alterou; depois, `delete alias` destrói a flecha e `delete arrow` vira double free.',
    },
    {
      do: 'Em **static e globais**, preveja `a` e `b`. Em seguida volte ao primeiro passo: quais objetos já existem antes de `main` começar?',
      observe:
        '`a` vale 11 e `b` vale 21. `local` renasce com 0 a cada chamada; `counter` é inicializada uma única vez e acumula. `counter` e `g_wave` já existem antes de `main`, fora da stack e do heap; a diferença entre as duas é só o scope (quem enxerga o nome), não a storage duration.',
    },
  ],
};
