import type { Lesson } from '../../schema';
import { code } from '../../helpers';
import { epicDoc, epicDocs } from '../../baseline';
import { FragmentationFigure, LifetimeMismatchFigure, MemoryRegionsFigure, StackFramesFigure } from './figures';

export const lesson: Lesson = {
  id: 'cpp-stack-heap-lifetime',
  areaId: 'cpp-foundations',
  title: 'Stack, heap e lifetime',
  subtitle:
    'Onde cada objeto vive, quem decide quando ele morre e por que um ponteiro pode sobreviver ao objeto para o qual aponta.',
  tier: 'fundamental',
  layers: ['fundamentos', 'cpp-padrao', 'custos', 'diagnostico', 'unreal'],
  duration: 85,
  objectives: [
    'Classificar qualquer objeto de um programa pela storage duration (automática, estática ou dinâmica) e dizer onde ele vive.',
    'Simular à mão a call stack de um programa: frames, parâmetros, locais e endereço de retorno, na entrada e na saída de cada chamada.',
    'Distinguir scope, storage e lifetime e apontar a linha em que o lifetime de cada objeto começa e termina.',
    'Explicar o que new e delete fazem, quanto custam em relação à stack e por que código de jogo conta alocações por frame.',
    'Diagnosticar leak, dangling pointer, use-after-free e double free pelo sintoma e escolher a ferramenta que revela a causa.',
    'Dizer quem controla o lifetime de valores, de UObjects e de Actors na Unreal e o que isso muda no código que você escreve.',
  ],
  prerequisites: [
    { lessonId: 'cpp-types-memory', text: 'Tipos, bytes e sizeof: o que é um objeto na memória e o que significa comportamento indefinido.' },
    { lessonId: 'cpp-build-pipeline', text: 'Compilar e executar um programa C++ de um arquivo e ler as mensagens do compilador.' },
  ],
  concepts: ['storage-duration', 'stack-frames', 'heap-allocation', 'object-lifetime', 'memory-bugs'],

  sections: [
    {
      id: 'problema',
      title: 'A mira que aponta para um inimigo que não existe',
      kind: 'problem',
      blocks: [
        {
          type: 'p',
          text: 'Você está escrevendo a mira automática de um RPG de ação. Uma função compara os inimigos próximos, monta um pequeno registro com o mais próximo e o entrega a quem chamou. Para não copiar o struct, você devolve o endereço dele:',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'targeting.cpp',
          code: code`
            struct EnemyInfo {
                int id;
                int distance;
            };

            EnemyInfo* findClosest(int distanceA, int distanceB) {
                EnemyInfo closest{1, distanceA};
                if (distanceB < distanceA) {
                    closest = EnemyInfo{2, distanceB};
                }
                return &closest;
            }

            void lockOn() {
                EnemyInfo* target = findClosest(40, 25);
                logTargeting();
                aimAt(target->id, target->distance);
            }
          `,
          highlight: [11, 15],
          notes: [
            { line: 6, text: '`EnemyInfo*` é um **ponteiro**: um valor que guarda o endereço de um `EnemyInfo`, e não o objeto em si. Ponteiros são o assunto da próxima aula; aqui basta essa ideia.' },
            { line: 7, text: '`closest{1, distanceA}` cria um `EnemyInfo` preenchendo os membros na ordem em que foram declarados: `id = 1`, `distance = distanceA`.' },
            { line: 11, text: '`&closest` é o endereço de `closest`. A função devolve **onde** o objeto está, não uma cópia dele.' },
            { line: 17, text: '`target->id` acessa o membro `id` do objeto que está no endereço guardado em `target`.' },
          ],
        },
        {
          type: 'p',
          text: 'Nos seus testes, a mira trava no inimigo certo. No build otimizado que o resto do time usa, ela às vezes aponta para um inimigo de id 7340032 a uma distância negativa. Acrescentar um log entre as duas últimas linhas faz o defeito mudar de forma; remover `logTargeting()` faz o defeito sumir. Em outra plataforma, o jogo simplesmente fecha.',
        },
        {
          type: 'p',
          text: 'Semanas depois chega outro relato: a cada onda de inimigos o jogo dá uma pequena travada, e depois de duas horas de sessão o consumo de memória dobrou. O profiler aponta para uma função que cria um buffer temporário com `new` toda vez que é chamada — e ela é chamada para cada inimigo, a cada frame.',
        },
        {
          type: 'p',
          text: 'Os dois defeitos têm a mesma raiz. Em TypeScript, você nunca precisou responder a duas perguntas sobre um objeto: **onde ele vive** e **quem decide quando ele deixa de existir**. Em C++, cada objeto tem uma resposta precisa para ambas, e é você quem a escolhe — mesmo quando não percebe que está escolhendo.',
        },
        {
          type: 'callout',
          tone: 'insight',
          title: 'A pergunta desta aula',
          text: 'Para cada objeto do programa: onde está a memória dele, em que instante ele começa a existir, em que instante deixa de existir — e o que acontece com quem ainda guarda o seu endereço depois disso?',
        },
      ],
    },
    {
      id: 'quem-decide',
      title: 'Quem decide quando um objeto morre',
      kind: 'intuition',
      blocks: [
        {
          type: 'p',
          text: 'Em JavaScript e TypeScript a regra é uma só: um objeto existe enquanto alguém consegue alcançá-lo. Um [[garbage-collection|garbage collector]] descobre, de tempos em tempos, o que ficou inalcançável e recupera a memória. Você cria objetos; destruí-los não é problema seu.',
        },
        {
          type: 'p',
          text: 'C++ padrão não tem garbage collector. No lugar dele, a linguagem oferece regras diferentes, e cada objeto segue exatamente uma. O nome técnico dessa escolha é [[storage-duration]]:',
        },
        {
          type: 'table',
          head: ['Storage duration', 'Como se declara', 'Nasce', 'Morre', 'Quem decide'],
          rows: [
            ['**Automática**', 'variável local, parâmetro', 'quando a execução passa pela declaração', 'ao sair do bloco `{ }` em que foi declarada', 'a estrutura do código'],
            ['**Estática**', 'variável global; local marcada com `static`', 'antes de `main`, ou na primeira passagem pela declaração', 'depois que `main` retorna', 'ninguém: vale para o programa inteiro'],
            ['**Dinâmica**', '`new T(...)`', 'quando o `new` executa', 'quando alguém executa `delete` — e só então', 'você, linha por linha'],
          ],
          caption: 'Existe uma quarta, `thread_local` (uma cópia do objeto por thread), que aparece em Concurrency. As três acima cobrem quase todo o código de gameplay.',
        },
        {
          type: 'p',
          text: 'Por tradição, a memória dos objetos automáticos é chamada de [[stack]] e a dos dinâmicos, de [[heap]]. Os nomes descrevem como as implementações funcionam: o padrão C++ define storage duration e não exige que exista uma stack ou um heap. Na prática, em toda plataforma em que você vai publicar um jogo, a correspondência vale.',
        },
        {
          type: 'figure',
          render: MemoryRegionsFigure,
          caption: 'As regiões de memória de um processo típico e a storage duration que cada uma atende. Endereços altos em cima.',
          simplified:
            'O padrão C++ não define este layout; ele é o arranjo usual em sistemas desktop e consoles. Cada thread tem a sua própria stack, o sistema operacional embaralha os endereços a cada execução (ASLR) e um processo real tem várias outras regiões, como as bibliotecas carregadas.',
        },
        {
          type: 'callout',
          tone: 'bridge',
          title: 'Ponte com TypeScript — e onde ela quebra',
          text: 'Pense na stack como as variáveis locais de uma função e no heap como o lugar onde vivem os objetos criados com `new`. Até aí a ponte funciona. Ela quebra em três pontos:',
          items: [
            'Em TypeScript, `const info = { id: 1 }` cria o objeto no heap e a variável guarda uma referência. Em C++, `EnemyInfo info{1, 40};` coloca o objeto **inteiro** dentro do frame da função, sem alocação nenhuma.',
            'Em TypeScript, devolver um objeto criado dentro da função é seguro porque ele vive enquanto houver referência. Em C++, um local morre ao final do bloco **mesmo que alguém ainda guarde o endereço dele**.',
            'Em TypeScript, esquecer um objeto é a forma correta de liberá-lo. Em C++, esquecer o endereço de um objeto criado com `new` é um vazamento permanente.',
          ],
        },
        {
          type: 'compare',
          left: {
            label: 'TypeScript: o objeto sobrevive à função',
            context: 'typescript',
            code: code`
              interface EnemyInfo { id: number; distance: number }

              function findClosest(a: number, b: number): EnemyInfo {
                const closest = { id: 1, distance: a };
                if (b < a) {
                  closest.id = 2;
                  closest.distance = b;
                }
                return closest; // referência: o objeto continua vivo
              }
            `,
          },
          right: {
            label: 'C++: o local morre no fecha-chaves',
            context: 'cpp-standard',
            code: code`
              struct EnemyInfo { int id; int distance; };

              EnemyInfo* findClosest(int a, int b) {
                  EnemyInfo closest{1, a};
                  if (b < a) {
                      closest = EnemyInfo{2, b};
                  }
                  return &closest; // endereço: o objeto morre aqui
              }
            `,
          },
          note: 'As duas funções parecem equivalentes. A diferença está em quem controla o lifetime. À esquerda, o garbage collector mantém o objeto vivo enquanto a referência existir. À direita, `closest` tem storage automático: deixa de existir quando a função retorna, e o endereço devolvido passa a indicar memória que não contém mais objeto nenhum.',
        },
        {
          type: 'callout',
          tone: 'note',
          title: 'Notação mínima de ponteiros para esta aula',
          text: 'Ponteiros e referências têm uma aula própria, a próxima. Aqui você só precisa ler cinco formas:',
          items: [
            '`int* p` declara `p`, uma variável que guarda **o endereço** de um `int`.',
            '`&x` é o endereço da variável `x`.',
            '`*p` é o objeto que está no endereço guardado em `p`: serve para ler e para escrever através do ponteiro.',
            '`p->membro` é o mesmo que `(*p).membro`: o membro do objeto apontado.',
            '`nullptr` é o valor de ponteiro que significa "nenhum objeto".',
          ],
        },
        {
          type: 'check',
          question: {
            id: 'check-automatic-count',
            kind: 'choice',
            skill: 'read',
            concepts: ['storage-duration'],
            prompt: 'No trecho abaixo, quantos objetos têm storage automático?',
            code: {
              context: 'cpp-standard',
              code: code`
                int g_score = 0;

                void addKill(int points) {
                    static int kills = 0;
                    int bonus = points / 2;
                    int* total = new int(points + bonus);
                    kills = kills + 1;
                    g_score = g_score + *total;
                    delete total;
                }
              `,
            },
            options: [
              { text: 'Um: `bonus`', why: 'Parâmetros também são objetos automáticos, e a variável `total` é um local como qualquer outro.' },
              { text: 'Dois: `points` e `bonus`', why: 'Faltou `total`. O ponteiro é uma variável local: quem está no heap é o `int` para o qual ele aponta.' },
              { text: 'Três: `points`, `bonus` e `total`', correct: true, why: 'O parâmetro e os dois locais. `g_score` e `kills` são estáticos; o `int` criado por `new` é dinâmico.' },
              { text: 'Quatro: os três anteriores e o `int` criado por `new`', why: 'O `int` criado por `new` tem storage dinâmico: só deixa de existir no `delete`.' },
            ],
            explanation:
              'Esta linha de `new` cria **dois** objetos: o `int` no heap (dinâmico) e o ponteiro `total` na stack (automático). Separar os dois é o passo mais importante da aula.',
          },
        },
      ],
    },
    {
      id: 'call-stack',
      title: 'A call stack: memória que se organiza sozinha',
      kind: 'model',
      blocks: [
        {
          type: 'p',
          text: 'Toda thread de um programa recebe do sistema operacional, ao ser criada, um bloco contíguo de memória: a sua stack. Um registrador do processador, o **stack pointer**, marca até onde ela está ocupada. Chamar uma função reserva um pedaço desse bloco; retornar devolve o pedaço. Esse pedaço chama-se [[stack-frame]].',
        },
        {
          type: 'steps',
          items: [
            { title: 'Chamada', text: 'O endereço da instrução seguinte à chamada é guardado (o **endereço de retorno**) e a execução salta para a função.' },
            { title: 'Entrada na função', text: 'O stack pointer é ajustado **uma vez**, pelo tamanho total do frame. Parâmetros e todos os locais da função ganham storage nesse instante.' },
            { title: 'Corpo', text: 'Cada local é inicializado quando a execução chega à sua declaração. Antes disso, o storage existe mas contém o que estava ali antes.' },
            { title: 'Retorno', text: 'O valor de retorno é copiado para onde o chamador espera encontrá-lo (um registrador, para tipos pequenos), o stack pointer volta à posição anterior e a execução salta para o endereço de retorno.' },
          ],
        },
        {
          type: 'figure',
          render: StackFramesFigure,
          wide: true,
          caption: 'A stack durante a cadeia de chamadas `main → strike → armor` e logo depois que `armor` retorna. Retornar apenas move o stack pointer: os bytes do frame antigo continuam lá, sem pertencer a ninguém.',
          simplified:
            'O layout dentro de um frame é decisão do compilador e da ABI da plataforma, não do padrão C++. Em x86-64, os primeiros parâmetros viajam em registradores, vários locais nunca chegam a ter endereço na memória, e com otimização um frame inteiro pode desaparecer (inlining). A stack crescer para endereços menores vale para x86-64 e ARM64, as arquiteturas de PCs e consoles atuais.',
        },
        { type: 'p', text: 'Três consequências saem direto desse mecanismo, e as três importam para um jogo:' },
        {
          type: 'list',
          items: [
            '**Alocar na stack é praticamente gratuito.** Não há busca por espaço livre: reservar o frame é uma subtração no stack pointer, liberar é uma soma. O custo não depende de quantos locais a função tem.',
            '**A destruição é determinística.** Um local morre exatamente no fecha-chaves do bloco em que foi declarado, sempre, na ordem inversa da declaração. Não existe "mais tarde".',
            '**Nada é limpo.** O frame seguinte é empilhado sobre os bytes do anterior. Um local sem inicialização contém o que a última função deixou naquele endereço. É por isso que ler um `int` sem valor é comportamento indefinido — e por isso o defeito do início da aula muda quando você acrescenta um log.',
          ],
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'scope.cpp',
          code: code`
            #include <iostream>

            int main() {
                int health = 100;
                {
                    int shield = 25;
                    health = health + shield;
                }
                // shield não existe mais aqui: nem o nome, nem o objeto
                for (int wave = 1; wave <= 2; ++wave) {
                    int spawned = wave * 3;
                    std::cout << "onda " << wave << ": " << spawned << " inimigos\n";
                }
                std::cout << health << '\n';
            }
          `,
          notes: [
            { line: 5, text: 'Um par de chaves sozinho abre um bloco. Serve exatamente para isto: limitar o [[scope]] e o lifetime de um local.' },
            { line: 8, text: 'Aqui termina o lifetime de `shield`. Usar o nome depois desta linha é erro de **compilação**: o compilador conhece os escopos.' },
            { line: 11, text: '`spawned` nasce e morre uma vez por iteração. Isso não custa nada: é o mesmo espaço dentro do frame de `main`, reutilizado.' },
          ],
        },
        {
          type: 'p',
          text: '[[scope]] e [[lifetime]] são coisas diferentes, e confundi-las é a origem do dangling pointer. Scope é uma propriedade do **nome**: a região do código-fonte em que o compilador aceita que você escreva `shield`. Lifetime é uma propriedade do **objeto**: o intervalo de tempo, durante a execução, em que ele existe. Para um local comum, os dois terminam no mesmo fecha-chaves, e o compilador impede o uso do nome fora do scope. Mas um endereço não é um nome: ele pode ser copiado para fora do scope, e o compilador, em geral, não tem como acompanhá-lo.',
        },
        {
          type: 'callout',
          tone: 'cost',
          title: 'Quanto cabe na stack',
          text: 'A stack tem tamanho fixo, decidido quando a thread é criada. Com o linker do MSVC, o padrão é 1 MB; em Linux, o limite usual da thread principal é 8 MB. Threads criadas pelo programa (e pela engine) podem ter outros tamanhos. Ultrapassar o limite — com recursão profunda demais ou com um array local grande, como `int grid[1024 * 1024];`, que pede 4 MB — é um [[stack-overflow]]: o sistema operacional encerra o programa. Dados grandes, ou de tamanho desconhecido, não pertencem à stack.',
        },
        {
          type: 'check',
          question: {
            id: 'check-frames-during-armor',
            kind: 'predict',
            skill: 'trace',
            concepts: ['stack-frames'],
            prompt: 'No programa da figura, quantos frames existem na stack enquanto `armor` executa?',
            accept: ['3', 'três', 'tres'],
            placeholder: 'um número',
            explanation:
              'Três: `main`, `strike` e `armor`. Os frames de quem chamou não desaparecem durante a chamada: ficam embaixo, intactos, esperando o retorno. É por isso que é seguro passar o endereço de um local para uma função que você chama.',
          },
        },
      ],
    },
    {
      id: 'heap',
      title: 'O heap: memória sob encomenda',
      kind: 'deep',
      blocks: [
        {
          type: 'p',
          text: 'A stack resolve o caso em que o objeto pode morrer junto com a função que o criou. Ela não resolve dois casos que aparecem o tempo todo em um jogo: o objeto precisa **sobreviver** à função (um inimigo criado por `spawnWave` continua existindo depois que ela retorna) ou o **tamanho** só é conhecido em tempo de execução (quantos inimigos há nesta onda?). Para esses existe o storage dinâmico.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'heap.cpp',
          code: code`
            #include <iostream>

            int main() {
                int* health = new int(100);
                *health = *health - 30;
                std::cout << *health << '\n';
                delete health;
                health = nullptr;

                int count = 3;
                int* damage = new int[count];
                for (int i = 0; i < count; ++i) {
                    damage[i] = (i + 1) * 10;
                }
                std::cout << damage[2] << '\n';
                delete[] damage;
            }
          `,
          notes: [
            { line: 4, text: '`new int(100)` faz três coisas: pede ao [[allocator]] um bloco onde caiba um `int`, constrói nele o valor 100 e devolve o endereço. A variável `health` é um local comum, na stack; o `int` vive no heap.' },
            { line: 7, text: '`delete` encerra o lifetime do objeto e devolve o bloco ao allocator. **Não altera `health`**, que continua guardando o mesmo endereço.' },
            { line: 8, text: 'Anular o ponteiro não é obrigatório. É uma defesa: usar `nullptr` por engano falha de forma imediata e reconhecível.' },
            { line: 11, text: '`new int[count]` aloca `count` objetos contíguos; o tamanho pode ser calculado em tempo de execução. `damage[i]` acessa o elemento de índice `i`, contando a partir de 0.' },
            { line: 16, text: 'O que foi alocado com `new[]` é liberado com `delete[]`. Trocar as formas é comportamento indefinido.' },
          ],
        },
        {
          type: 'p',
          text: 'O que acontece dentro de `new`? O [[allocator]] é uma biblioteca — código comum, não um recurso do processador — que administra grandes regiões de memória obtidas do sistema operacional e as reparte em blocos. A cada pedido, ele precisa **encontrar** um bloco livre do tamanho certo, **registrar** que o bloco está em uso e, em programas com várias threads, **coordenar** o acesso às próprias estruturas. A cada `delete`, precisa devolver o bloco às suas listas e, quando possível, fundi-lo com vizinhos livres.',
        },
        {
          type: 'table',
          head: ['', 'Stack (automático)', 'Heap (dinâmico)', 'Estático'],
          rows: [
            ['Custo de criar', 'ajuste do stack pointer, feito uma vez por chamada', 'busca no allocator; no pior caso, um pedido ao sistema operacional', 'nenhum em tempo de execução'],
            ['Custo de destruir', 'nenhum além de mover o stack pointer', 'devolver o bloco e atualizar as estruturas do allocator', 'nenhum durante a execução normal'],
            ['Tamanho', 'fixo, conhecido em compilação; total limitado a poucos MB', 'qualquer, decidido em execução', 'fixo, conhecido em compilação'],
            ['Fim do lifetime', 'no fim do bloco', 'no `delete`', 'depois de `main`'],
            ['Localidade de cache', 'excelente: o topo da stack está sempre em uso', 'depende de onde o allocator colocou cada bloco', 'boa, mas é memória compartilhada pelo programa todo'],
            ['Erro típico', 'devolver endereço de local; stack overflow', 'leak, use-after-free, double free', 'estado global escondido; ordem de inicialização'],
          ],
        },
        {
          type: 'figure',
          render: FragmentationFigure,
          caption: 'Fragmentação: há 48 bytes livres no total, mas nenhum trecho contíguo de 32. O pedido não pode ser atendido com os blocos existentes.',
          simplified:
            'Allocators reais agrupam blocos por faixas de tamanho justamente para reduzir este efeito, e guardam metadados que a figura omite. O problema não desaparece: em sessões longas, o padrão de alocações do jogo determina quanta memória fica presa em buracos.',
        },
        {
          type: 'callout',
          tone: 'cost',
          title: 'Por que jogos contam alocações',
          text: 'Um frame a 60 fps dura 16,6 ms; a 120 fps, 8,3 ms. Uma alocação isolada é barata. O problema é a combinação de três fatores:',
          items: [
            '**Quantidade:** código que roda para cada inimigo ou cada projétil transforma uma alocação inocente em milhares por frame.',
            '**Imprevisibilidade:** a maioria das alocações é rápida, mas algumas esperam um lock ou pedem páginas ao sistema operacional, e aparecem como um pico no tempo do frame.',
            '**Dispersão:** objetos relacionados, alocados em momentos diferentes, ficam espalhados pela memória; percorrê-los custa cache misses.',
          ],
        },
        {
          type: 'p',
          text: 'Por isso times de gameplay tratam "alocações por frame" como uma métrica com orçamento — idealmente zero nos caminhos mais executados. Esta aula não traz números absolutos de custo de propósito: eles dependem do allocator, da plataforma e do padrão de uso. O desafio 1 pede que você meça.',
        },
      ],
    },
    {
      id: 'storage-vs-lifetime',
      title: 'Storage não é lifetime',
      kind: 'deep',
      blocks: [
        {
          type: 'p',
          text: 'Até aqui tratamos "ter memória" e "existir" como a mesma coisa. O padrão C++ separa as duas, e é nessa fresta que moram os erros de memória. **Storage** é a memória: bytes reservados em algum lugar. [[lifetime]] é o intervalo em que há um objeto válido nesses bytes: começa quando a inicialização termina e acaba quando o objeto é destruído ou quando sua memória é liberada ou reutilizada.',
        },
        {
          type: 'list',
          items: [
            'Em uma implementação típica, um local tem storage desde a entrada na função, mas o lifetime só começa na declaração. Entre os dois momentos, os bytes existem e não há objeto.',
            'Depois que uma função retorna, os bytes do frame continuam fisicamente na stack. Os lifetimes acabaram.',
            'Depois de `delete`, o bloco volta ao allocator com os bytes antigos intactos, até alguém reutilizá-lo.',
          ],
        },
        {
          type: 'p',
          text: 'Em todos esses casos, ler a memória "funciona", no sentido de que o processador devolve algum valor — com frequência, o valor antigo. Para a linguagem, é comportamento indefinido: o compilador pode assumir que você nunca faz isso e otimizar de acordo. Um [[dangling-pointer]] é exatamente isto: um ponteiro cujo valor é o endereço de um objeto cujo lifetime já acabou.',
        },
        {
          type: 'callout',
          tone: 'insight',
          title: 'A ideia que organiza todos os erros de memória',
          text: 'Um ponteiro é um objeto com o seu próprio lifetime, separado do lifetime daquilo para o qual aponta. Nada na linguagem mantém os dois sincronizados. Se o ponteiro morre primeiro (e era o único), o objeto fica inalcançável: [[memory-leak]]. Se o objeto morre primeiro, o ponteiro fica pendurado: [[dangling-pointer]]. Todo o resto — use-after-free, double free — é o que acontece quando alguém usa um ponteiro pendurado.',
        },
        {
          type: 'figure',
          render: LifetimeMismatchFigure,
          caption: 'As três relações possíveis entre o lifetime de um objeto no heap e o do ponteiro que guarda seu endereço. Só a primeira é correta.',
          simplified:
            'Com mais de um ponteiro para o mesmo objeto, a condição vale para cada um deles: o objeto precisa sobreviver a todos os usos, e exatamente um caminho do programa deve liberá-lo.',
        },
        {
          type: 'table',
          head: ['Erro', 'O que aconteceu', 'Sintoma típico'],
          rows: [
            ['[[memory-leak]]', 'O último ponteiro para um bloco vivo foi perdido antes do `delete`.', 'Nenhum no curto prazo. A memória cresce com o tempo de sessão.'],
            ['[[dangling-pointer]]', 'O objeto morreu; o ponteiro continua guardando o endereço.', 'Nenhum, até o ponteiro ser usado.'],
            ['[[use-after-free]]', 'Leitura ou escrita através de um dangling pointer.', 'Valor "impossível", corrupção de um objeto sem relação, crash longe da causa.'],
            ['[[double-free]]', '`delete` aplicado duas vezes ao mesmo endereço.', 'Crash dentro do allocator, às vezes muito depois.'],
            ['[[stack-overflow]]', 'A stack da thread acabou.', 'Encerramento imediato, em geral com a call stack cheia da mesma função.'],
          ],
        },
        { type: 'h', text: 'E os objetos estáticos?' },
        {
          type: 'p',
          text: 'Globais e locais `static` ocupam uma região fixa do executável ([[static-storage]]) e existem durante todo o programa; por isso um ponteiro para eles não fica dangling. O preço é outro. Qualquer função pode lê-los e alterá-los, o que esconde dependências. A ordem de inicialização entre globais de [[translation-unit|translation units]] diferentes não é definida pela linguagem. E um local `static` guarda estado entre chamadas, o que surpreende quem espera uma função sem memória. Use storage estático para constantes e para o que realmente é único no processo.',
        },
      ],
    },
    {
      id: 'laboratorio',
      title: 'Laboratório: a máquina de memória',
      kind: 'lab',
      blocks: [
        {
          type: 'p',
          text: 'Seis programas pequenos, executados passo a passo. Cada um tem uma pergunta: responda antes de avançar. Em cada passo, observe três coisas: o que mudou (em âmbar), para onde cada ponteiro aponta, e se o alvo ainda existe.',
        },
        { type: 'lab', labId: 'memory-machine' },
        {
          type: 'p',
          text: 'Depois de passar pelos seis, volte ao código do início da aula e simule-o de cabeça. Em que linha `target` fica dangling? O que `logTargeting()` faz com os bytes para os quais ele aponta? Por que remover o log "corrige" o defeito?',
        },
      ],
    },
    {
      id: 'corrigir',
      title: 'Em C++ padrão: três formas de corrigir',
      kind: 'cpp',
      blocks: [
        {
          type: 'p',
          text: 'O defeito de `findClosest` não é "usar ponteiro". É devolver o endereço de algo que morre antes de quem recebe o endereço. Há três correções legítimas, e escolher entre elas é uma decisão de projeto: quem deve ser o dono do objeto?',
        },
        { type: 'h', text: '1. Devolver por valor' },
        {
          type: 'code',
          context: 'cpp-standard',
          code: code`
            EnemyInfo findClosest(int distanceA, int distanceB) {
                EnemyInfo closest{1, distanceA};
                if (distanceB < distanceA) {
                    closest = EnemyInfo{2, distanceB};
                }
                return closest;
            }

            void lockOn() {
                EnemyInfo target = findClosest(40, 25);
                logTargeting();
                aimAt(target.id, target.distance);
            }
          `,
          notes: [
            { line: 6, text: 'O **valor** sai da função; `closest` morre normalmente. Um struct de 8 bytes como este volta em um registrador. Para tipos maiores, os compiladores normalmente constroem o resultado direto na variável do chamador, sem cópia — o assunto de Copy e move semantics.' },
            { line: 10, text: '`target` é um local de `lockOn`: vive exatamente enquanto `lockOn` precisa dele, e nenhum log pode pisar nele.' },
          ],
        },
        {
          type: 'p',
          text: 'É a correção padrão. Em C++, tipos pequenos e médios são passados e devolvidos por valor sem cerimônia. O medo de "copiar o struct", herdado de linguagens em que tudo é referência, quase sempre é infundado — e foi ele que criou o defeito.',
        },
        { type: 'h', text: '2. O chamador fornece a memória' },
        {
          type: 'code',
          context: 'cpp-standard',
          code: code`
            void findClosest(int distanceA, int distanceB, EnemyInfo* result) {
                *result = EnemyInfo{1, distanceA};
                if (distanceB < distanceA) {
                    *result = EnemyInfo{2, distanceB};
                }
            }

            void lockOn() {
                EnemyInfo target{0, 0};
                findClosest(40, 25, &target);
                aimAt(target.id, target.distance);
            }
          `,
          notes: [
            { line: 1, text: 'A função recebe o endereço de um objeto que **já existe** e escreve nele. Não cria nem destrói nada.' },
            { line: 10, text: 'Passar o endereço de um local para uma função que você chama é seguro: o seu frame sobrevive à chamada. Devolver o endereço de um local para quem chamou você nunca é.' },
          ],
        },
        {
          type: 'p',
          text: 'Este formato aparece o tempo todo em APIs de engine, como parâmetro de saída, e é a base da técnica de reutilizar um buffer entre chamadas em vez de alocar um novo a cada vez.',
        },
        { type: 'h', text: '3. Alocar no heap e transferir a responsabilidade' },
        {
          type: 'code',
          context: 'cpp-standard',
          code: code`
            // Quem chama passa a ser responsável por liberar com delete.
            EnemyInfo* findClosest(int distanceA, int distanceB) {
                EnemyInfo* closest = new EnemyInfo{1, distanceA};
                if (distanceB < distanceA) {
                    *closest = EnemyInfo{2, distanceB};
                }
                return closest;
            }

            void lockOn() {
                EnemyInfo* target = findClosest(40, 25);
                aimAt(target->id, target->distance);
                delete target;
            }
          `,
          notes: [
            { line: 1, text: 'O contrato só existe neste comentário. O compilador não o conhece e não o verifica.' },
            { line: 7, text: 'Agora devolver o endereço é válido: o objeto tem storage dinâmico e sobrevive à função. Só o ponteiro local `closest` morre.' },
            { line: 13, text: 'Se alguém acrescentar um `return` antecipado acima desta linha, ou chamar `findClosest` e esquecer o `delete`, há um leak. Se dois lugares fizerem `delete`, há um double free.' },
          ],
        },
        {
          type: 'p',
          text: 'Funciona, e é como muito código C++ antigo foi escrito. O problema está no comentário da primeira linha: a regra de quem libera — o **ownership** — vive na cabeça dos programadores. C++ moderno resolve isso fazendo o próprio tipo carregar a regra: um objeto local cujo fim de lifetime dispara o `delete` automaticamente. A técnica chama-se RAII, e os tipos prontos são os smart pointers (`std::unique_ptr`, `std::shared_ptr`). Eles dependem de classes e destrutores, que vêm nas próximas aulas. Quando chegarmos lá, a regra prática será: **`new` e `delete` escritos à mão quase não aparecem em código C++ moderno**. Você precisa entendê-los para saber o que essas ferramentas automatizam — e para ler o que acontece quando elas não são usadas.',
        },
        { type: 'h', text: 'Containers: o objeto na stack, os elementos no heap' },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'reuse.cpp',
          code: code`
            #include <iostream>
            #include <vector>

            int main() {
                std::vector<int> damage;
                damage.reserve(64);
                for (int frame = 0; frame < 3; ++frame) {
                    damage.clear();
                    for (int i = 0; i < 4; ++i) {
                        damage.push_back(frame * 10 + i);
                    }
                    std::cout << damage.size() << " valores, capacidade " << damage.capacity() << '\n';
                }
            }
          `,
          notes: [
            { line: 5, text: '`std::vector<int>` é o array dinâmico da biblioteca padrão; o tipo entre `<` e `>` é o dos elementos. O objeto `damage` em si é pequeno (três ponteiros, nas implementações usuais) e vive na stack. Os elementos vivem em um bloco do heap que ele administra — e que ele libera sozinho quando `damage` sai de escopo.' },
            { line: 6, text: '`reserve` aloca de uma vez espaço para pelo menos 64 elementos. Sem isso, o vector realocaria e copiaria os elementos várias vezes enquanto cresce.' },
            { line: 8, text: '`clear` remove os elementos e **mantém o bloco**. Do segundo frame em diante, nenhum `push_back` aloca.' },
          ],
        },
        {
          type: 'p',
          text: 'Este é o padrão mais importante da aula para código de jogo: **separar a decisão de onde a memória vive da frequência com que ela é pedida**. O buffer é dinâmico, porque o tamanho varia, mas é alocado uma vez e reutilizado a cada frame.',
        },
      ],
    },
    {
      id: 'unreal',
      title: 'Na Unreal: três regimes de lifetime',
      kind: 'unreal',
      blocks: [
        {
          type: 'p',
          text: 'A Unreal é escrita em C++, então tudo o que você viu continua valendo: locais vivem na stack, `static` existe, e há um allocator por baixo de tudo. O que muda é que a engine acrescenta um regime próprio, com garbage collector, para os objetos dela — e proíbe você de usar `new` neles.',
        },
        {
          type: 'table',
          head: ['O que é', 'Exemplos', 'Como se cria', 'Quem decide o fim'],
          rows: [
            ['Valores comuns', '`FVector`, `FRotator`, `FHitResult`, structs com prefixo `F`, `int32`, `float`', 'como local, membro ou elemento de container', 'o scope ou o objeto que os contém: regras de C++ padrão'],
            ['Objetos `UObject`', 'componentes, data assets, classes com prefixo `U`', '`NewObject<T>()`', 'o garbage collector da engine, quando nenhuma referência conhecida por ele restar'],
            ['Actors', 'classes com prefixo `A`: personagens, projéteis, itens no mundo', '`GetWorld()->SpawnActor<T>(...)`', '`Destroy()` marca o fim; a memória é recuperada em uma coleta posterior'],
          ],
        },
        {
          type: 'code',
          context: 'unreal',
          title: 'EnemySpawner.cpp (trecho)',
          code: code`
            void AEnemySpawner::SpawnWave(int32 Count)
            {
                const FVector Origin = GetActorLocation();

                for (int32 Index = 0; Index < Count; ++Index)
                {
                    const FVector Location = Origin + FVector(Index * 200.0, 0.0, 0.0);
                    AEnemy* Enemy = GetWorld()->SpawnActor<AEnemy>(AEnemy::StaticClass(), Location, FRotator::ZeroRotator);
                    if (IsValid(Enemy))
                    {
                        SpawnedEnemies.Add(Enemy);
                    }
                }
            }
          `,
          notes: [
            { line: 3, text: '`Origin` é um `FVector`: três `double`, 24 bytes, direto no frame desta função. Nenhuma alocação, destruição automática no fecha-chaves. Structs `F` são valores comuns de C++.' },
            { line: 8, text: 'O Actor é criado pela engine, em memória que ela administra. `Enemy` é só um ponteiro local: quando a função retornar, o ponteiro morre e o Actor **continua no mundo**. Aqui isso não é um leak: o mundo mantém a sua própria lista de Actors.' },
            { line: 9, text: '`SpawnActor` pode falhar e devolver `nullptr`. `IsValid` cobre esse caso e também o de objetos já marcados para destruição.' },
            { line: 11, text: '`SpawnedEnemies` é um membro do spawner (um `TArray` de ponteiros para `AEnemy`) declarado com `UPROPERTY()`. É assim que o garbage collector fica sabendo que este objeto referencia aqueles Actors. O porquê e o como estão na aula sobre o modelo de objetos da engine.' },
          ],
        },
        { type: 'p', text: 'Quatro regras saem daqui, e você vai aplicá-las em todo código Unreal:' },
        {
          type: 'list',
          items: [
            '**Nunca use `new` ou `delete` em classes `U` ou `A`.** A engine precisa registrar cada objeto no sistema de reflexão e no garbage collector; `NewObject` e `SpawnActor` fazem isso.',
            '**`Destroy()` não libera a memória na hora.** O Actor sai do mundo e é marcado como inválido; a memória volta em uma coleta posterior. Nesse intervalo, um ponteiro para ele ainda aponta para memória legível, mas para um objeto que não deve mais ser usado. A pergunta correta é `IsValid(Ponteiro)`, não `Ponteiro != nullptr`.',
            '**Um ponteiro C++ comum para um UObject, guardado em um membro sem `UPROPERTY()`, é invisível para o garbage collector.** O objeto pode ser coletado, e o membro vira um dangling pointer exatamente como os desta aula. É um dos erros de memória mais comuns em código de gameplay.',
            '**Structs `F` e tipos básicos seguem C++ padrão.** Um `FHitResult` local morre no fecha-chaves; devolver o endereço dele é o mesmo defeito de `findClosest`.',
          ],
        },
        { type: 'h', text: 'TArray: o mesmo padrão do std::vector' },
        {
          type: 'p',
          text: '`TArray` é o array dinâmico da Unreal. Como o `std::vector`, é um objeto pequeno — na configuração padrão, um ponteiro e dois inteiros, o que dá 16 bytes em uma plataforma de 64 bits (a documentação não cita o número; a prática de campo desta aula manda medir com `sizeof`) — que administra um bloco de elementos no heap da engine. Declarar um `TArray` local é barato; **enchê-lo** aloca.',
        },
        {
          type: 'compare',
          left: {
            label: 'Aloca a cada frame',
            context: 'unreal',
            code: code`
              void AEnemyManager::Tick(float DeltaSeconds)
              {
                  Super::Tick(DeltaSeconds);

                  TArray<AEnemy*> Nearby;
                  CollectEnemiesInRange(Nearby);
                  for (AEnemy* Enemy : Nearby)
                  {
                      Enemy->UpdateThreat(DeltaSeconds);
                  }
              }
            `,
          },
          right: {
            label: 'Reutiliza o bloco',
            context: 'unreal',
            code: code`
              void AEnemyManager::Tick(float DeltaSeconds)
              {
                  Super::Tick(DeltaSeconds);

                  NearbyScratch.Reset();
                  CollectEnemiesInRange(NearbyScratch);
                  for (AEnemy* Enemy : NearbyScratch)
                  {
                      Enemy->UpdateThreat(DeltaSeconds);
                  }
              }
            `,
          },
          note: '`CollectEnemiesInRange` e `UpdateThreat` são funções do seu projeto; `for (AEnemy* Enemy : Nearby)` percorre os elementos, como um `for...of`. À esquerda, o array nasce vazio a cada `Tick`: o primeiro `Add` aloca um bloco, o crescimento pode realocar, e o fecha-chaves libera tudo — 60 vezes por segundo. À direita, `NearbyScratch` é um membro do Actor, e `Reset()` zera a contagem mantendo o bloco: depois dos primeiros frames, o `Tick` não aloca mais. O custo: o bloco fica reservado enquanto o Actor existir, e o membro passa a guardar ponteiros para Actors entre um frame e outro — o que exige `UPROPERTY()` ou esvaziá-lo ao final do `Tick`.',
        },
        {
          type: 'callout',
          tone: 'unreal',
          title: 'Quando o tamanho máximo é pequeno e conhecido',
          text: 'A engine permite trocar o allocator de um container. `TInlineAllocator` não aparece no guia de arrays da documentação: ele é declarado no código-fonte, em `Containers/ContainerAllocationPolicies.h`, e vale ler o comentário do header antes de usar. `TArray<AEnemy*, TInlineAllocator<16>>` guarda até 16 elementos **dentro do próprio objeto** — na stack, se o array for um local — e só recorre ao heap se passar disso. É a versão Unreal de "use a stack quando couber". O custo é um objeto maior, caro de copiar ou de guardar aos milhares.',
        },
        {
          type: 'p',
          text: 'Por fim, a explicação de por que o defeito do início aparece em um build e não em outro. As configurações de build da Unreal diferem em otimização: em **DebugGame**, o código do seu módulo é compilado sem otimizações; em **Development**, com elas. Sem otimização, o compilador mantém cada local em um endereço fixo do frame e raramente reaproveita espaço, então os bytes de um objeto morto tendem a sobreviver mais tempo. Com otimização, locais vão para registradores, frames são fundidos por inlining e a memória é reutilizada de forma agressiva. O defeito é o mesmo nos dois builds; muda apenas por quanto tempo o acaso o esconde.',
        },
      ],
    },
    {
      id: 'blueprint',
      title: 'Em Blueprint: o mesmo modelo, com as arestas cobertas',
      kind: 'blueprint',
      blocks: [
        {
          type: 'p',
          text: 'Blueprint roda sobre o mesmo sistema de objetos, então os regimes continuam lá. Você só não escreve as partes perigosas.',
        },
        {
          type: 'list',
          items: [
            'Uma **variável do Blueprint** é um membro do objeto: vive enquanto o Actor ou o componente viver.',
            'Uma **variável local de função** (painel *Local Variables* de uma função) existe só durante aquela chamada, como um local de C++.',
            'Variáveis de tipos como *Vector*, *Float* ou structs são **valores**: atribuir copia. Variáveis de tipos de objeto (*Object Reference*) são **referências** para objetos administrados pelo garbage collector.',
            'Não existe `delete`. Para Actors, usa-se o nó **Destroy Actor**; para os demais objetos, basta que nada mais os referencie.',
          ],
        },
        {
          type: 'p',
          text: 'O que sobra do problema desta aula em Blueprint é o parente bem-comportado do dangling pointer: uma referência vazia, ou para um Actor que já foi destruído. Usá-la não corrompe memória. A máquina virtual do Blueprint detecta o acesso, registra um erro de runtime no log (quando a referência está vazia, a mensagem costuma começar com `Accessed None`; a documentação não fixa o texto) e segue em frente. O nó **Is Valid** faz a mesma verificação que `IsValid()` em C++. A diferença é o que acontece quando você esquece de verificar: em Blueprint, uma mensagem de erro; em C++, comportamento indefinido.',
        },
        {
          type: 'callout',
          tone: 'cost',
          title: 'O modelo de custo não muda com a linguagem',
          text: 'Um nó como **Get All Actors Of Class** dentro de um **Event Tick** percorre o mundo e monta um array novo a cada frame: a mesma alocação por frame que você aprendeu a evitar em C++, agora escondida atrás de um nó. Saber onde a memória vive é o que permite reconhecer isso em um grafo.',
        },
      ],
    },
    {
      id: 'diagnostico',
      title: 'Diagnóstico: do sintoma à causa',
      kind: 'debug',
      blocks: [
        {
          type: 'p',
          text: 'Erros de memória são caros por uma razão: o sintoma aparece longe da causa — em outra função, em outro sistema, minutos depois. Investigar por tentativa e erro não funciona. O método é reconhecer o padrão do sintoma e usar a ferramenta que aponta a causa.',
        },
        {
          type: 'table',
          head: ['Sintoma', 'Hipótese mais provável', 'Como confirmar'],
          rows: [
            ['Valor absurdo em um objeto que "ninguém alterou"', 'Use-after-free, ou escrita por dangling pointer em outro lugar', 'AddressSanitizer; data breakpoint no endereço corrompido'],
            ['Funciona sem otimização, falha com ela; muda quando se acrescenta um log', 'Leitura de um local morto ou não inicializado', 'Warnings do compilador (`-Wall -Wextra`, `/W4`); AddressSanitizer'],
            ['Crash dentro de `delete` ou do allocator', 'Double free, ou escrita fora dos limites de um bloco, ocorridos **antes**', 'AddressSanitizer, que para na primeira operação inválida, e não no crash'],
            ['Memória cresce de forma constante durante a sessão', 'Leak, ou um container que só cresce', 'Ferramentas de leak; na Unreal, Memory Insights. O comando de console `memreport -full` é usado para o mesmo fim, mas não consta na documentação da 5.8 que consultei: confira no console da sua versão'],
            ['Crash com a mesma função repetida centenas de vezes na call stack', 'Stack overflow por recursão sem condição de parada', 'A própria call stack, no debugger'],
            ['Picos periódicos no tempo de frame', 'Alocações em caminhos muito executados', 'Profiler (Unreal Insights) e contagem de alocações por frame'],
          ],
        },
        { type: 'h', text: 'AddressSanitizer' },
        {
          type: 'p',
          text: 'O AddressSanitizer (ASan) é uma instrumentação que o próprio compilador insere no programa: cada leitura e escrita de memória passa a ser verificada, blocos liberados ficam em quarentena em vez de serem reutilizados de imediato, e o primeiro acesso inválido interrompe o programa com um relatório. Ativa-se com `-fsanitize=address` no GCC e no Clang e com `/fsanitize=address` no MSVC. A documentação do projeto fala em um programa tipicamente duas vezes mais lento, com mais uso de memória; por isso é uma configuração de teste, não de entrega.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'uaf.cpp',
          code: code`
            int main() {
                int* potion = new int(50);
                int* alias = potion;
                delete potion;
                *alias = 0;
                return 0;
            }
          `,
        },
        {
          type: 'code',
          context: 'output',
          title: 'Relatório real do AddressSanitizer (GCC 16.2; linhas internas da biblioteca omitidas)',
          code: code`
            ==2==ERROR: AddressSanitizer: heap-use-after-free on address 0x7959a2fe0010
            WRITE of size 4 at 0x7959a2fe0010 thread T0
                #0 0x000000401223 in main /app/example.cpp:5

            0x7959a2fe0010 is located 0 bytes inside of 4-byte region [0x7959a2fe0010,0x7959a2fe0014)
            freed by thread T0 here:
                #0 0x7d39a45dc17f in operator delete(void*, unsigned long)
                #1 0x0000004011ec in main /app/example.cpp:4

            previously allocated by thread T0 here:
                #0 0x7d39a45db2bf in operator new(unsigned long)
                #1 0x000000401177 in main /app/example.cpp:2

            SUMMARY: AddressSanitizer: heap-use-after-free /app/example.cpp:5 in main
          `,
        },
        {
          type: 'p',
          text: 'Leia o relatório de baixo para cima: onde o bloco foi **alocado** (linha 2), onde foi **liberado** (linha 4) e onde foi **usado depois** (linha 5). São exatamente os três eventos de lifetime desta aula, com arquivo e linha. Sem a ferramenta, este programa normalmente termina em silêncio.',
        },
        { type: 'h', text: 'O que o compilador e o runtime de Debug já fazem' },
        {
          type: 'p',
          text: 'Para o caso direto, `return &local;`, os compiladores avisam: o GCC emite `address of local variable returned` (`-Wreturn-local-addr`) e o MSVC, o warning C4172. Trate esses avisos como erros. Eles cobrem o caso de livro; basta guardar o endereço em um membro de outro objeto ou em um container para o aviso desaparecer, e é essa versão indireta que chega à produção.',
        },
        {
          type: 'p',
          text: 'Com o MSVC, o runtime de Debug preenche memória com padrões reconhecíveis, e vale a pena saber lê-los em um debugger: `0xCD` em memória do heap recém-alocada, `0xDD` em blocos do heap já liberados, `0xFD` nas bordas de cada bloco (para detectar escritas fora dos limites) e, em locais não inicializados quando as verificações de runtime (`/RTC1`) estão ativas, um valor diferente de zero — a documentação do `/RTC` não diz qual; o que se observa no depurador é `0xCC`. Um ponteiro com valor `0xDDDDDDDDDDDDDDDD` conta a história sozinho. Isso é específico do runtime de Debug da Microsoft: não existe em builds otimizados nem em outras plataformas, e a memória que a engine aloca para os objetos dela passa pelos allocators da própria Unreal.',
        },
        {
          type: 'callout',
          tone: 'pitfall',
          title: '"Funcionou" não é evidência',
          text: 'Um programa com use-after-free pode passar em todos os testes, em todas as máquinas do time, por meses. O comportamento é indefinido: nada garante o crash. A única evidência de que um código está correto em relação a lifetime é o raciocínio — "este objeto vive mais do que todos os ponteiros para ele, porque..." — apoiado por ferramentas que verificam cada acesso.',
        },
      ],
    },
    {
      id: 'industria',
      title: 'Como um time profissional decide',
      kind: 'industry',
      blocks: [
        {
          type: 'p',
          text: 'Em uma produção grande, onde cada dado vive é uma decisão de arquitetura, tomada antes de escrever o sistema e cobrada em code review. A sequência de perguntas costuma ser esta, da opção mais barata para a mais cara:',
        },
        {
          type: 'steps',
          items: [
            { title: 'O objeto pode morrer com o scope?', text: 'Então é um local, ou um membro por valor. É o padrão; qualquer outra escolha precisa de um motivo.' },
            { title: 'O tamanho tem um limite pequeno e conhecido?', text: 'Buffer de capacidade fixa (array local, `TInlineAllocator`). Zero alocações; o limite vira um contrato, que precisa ser verificado.' },
            { title: 'O tamanho varia, mas o uso se repete a cada frame?', text: 'Container alocado uma vez e reutilizado (`reserve`, `Reset`). Paga-se memória permanente para comprar tempo de frame previsível.' },
            { title: 'Muitos objetos iguais nascem e morrem o tempo todo?', text: 'Pool: os objetos são criados antecipadamente e reciclados (projéteis, efeitos, números de dano). Troca-se lifetime real por um estado "ativo/inativo" — e ganha-se um novo tipo de bug, o uso de um objeto já reciclado.' },
            { title: 'Tudo é temporário e morre junto?', text: 'Allocator linear por frame (arena): alocar é avançar um ponteiro, como na stack, e liberar é zerar tudo de uma vez no fim do frame.' },
            { title: 'Nenhuma das anteriores?', text: 'Alocação dinâmica com um único dono explícito: em C++ padrão, um smart pointer; na Unreal, o sistema de objetos da engine.' },
          ],
        },
        {
          type: 'callout',
          tone: 'industry',
          title: 'O que se cobra em review',
          text: 'Em um pull request de gameplay, é comum ver comentários como estes — e você deve conseguir respondê-los sobre o seu próprio código:',
          items: [
            '"Quem é o dono deste ponteiro? O que garante que o alvo ainda existe quando ele é usado?"',
            '"Isto aloca dentro do Tick. Quantas vezes por frame, no pior caso?"',
            '"Este buffer local tem 256 KB. Em que thread isso roda, e qual é o tamanho da stack dela?"',
            '"Por que isto é global?"',
          ],
        },
        {
          type: 'callout',
          tone: 'english',
          title: 'Vocabulário em inglês',
          text: 'Em documentação, code review e entrevistas, estes são os termos e o tipo de frase em que aparecem:',
          items: [
            '**dangling pointer** — "This returns a dangling pointer: the local goes out of scope when the function returns."',
            '**to leak, memory leak** — "We leak one buffer per spawned wave."',
            '**use-after-free (UAF)** — "ASan reports a heap-use-after-free in the targeting code."',
            '**to outlive** — "The component must not outlive its owner."',
            '**lifetime, storage duration** — "It has automatic storage duration, so its lifetime ends at the closing brace."',
            '**per-frame allocation, hot path** — "No heap allocations on the hot path."',
            '**scratch buffer, to reserve, to reuse** — "Reserve once and reuse the scratch buffer every frame."',
            '**ownership** — "Who owns this allocation?"',
          ],
        },
      ],
    },
  ],

  mistakes: [
    {
      title: 'Devolver o endereço de um local',
      symptom: 'Valores corretos em um build e lixo em outro; o defeito muda quando se acrescenta um log ou uma chamada de função. Com o GCC, o programa cai na primeira leitura.',
      cause: 'O local tem storage automático: seu lifetime termina no retorno da função. O endereço devolvido aponta para a região da stack que a próxima chamada vai reutilizar.',
      fix: 'Devolva por valor. Se o objeto precisa sobreviver à função, ele não pode ser um local dela: ou o chamador fornece a memória, ou a função aloca dinamicamente e transfere o ownership de forma explícita.',
      code: {
        context: 'cpp-standard',
        code: code`
          int* weakestHealth(int a, int b) {
              int weakest = a < b ? a : b;
              return &weakest;   // warning: address of local variable 'weakest' returned
          }
        `,
      },
    },
    {
      title: 'Sair da função antes do delete',
      symptom: 'Nenhum sintoma imediato. O uso de memória cresce com o tempo de sessão, mais rápido em situações específicas (as que passam pelo caminho de saída antecipada).',
      cause: 'Um `return` antecipado, acrescentado depois, pula o `delete` que está no fim da função. O ponteiro local morre e leva o único endereço do bloco.',
      fix: 'Prefira não alocar: um local resolve a maioria dos casos. Quando alocar, adquira o mais tarde possível e mantenha um único ponto de liberação — ou, a partir da aula de RAII, deixe um objeto local fazer a liberação por você.',
    },
    {
      title: 'Usar um ponteiro depois que outro caminho liberou o objeto',
      symptom: 'Um objeto sem relação aparente com o código suspeito tem um valor "impossível"; crashes intermitentes em lugares diferentes a cada execução.',
      cause: 'Dois ponteiros guardavam o mesmo endereço. Um deles foi usado para o `delete`; o outro continuou em uso. O allocator entregou o mesmo endereço a um objeto novo, que passou a ser alterado pelo ponteiro antigo.',
      fix: 'Defina um único dono para cada alocação e faça os demais ponteiros terem vida mais curta que ele. Para investigar, use o AddressSanitizer: ele mostra onde o bloco foi alocado, liberado e usado.',
    },
    {
      title: 'Liberar com delete o que foi alocado com new[]',
      symptom: 'Em muitos casos, nada visível com tipos simples; corrupção do heap ou crash com tipos que têm destrutor.',
      cause: '`new[]` e `delete[]` formam um par, assim como `new` e `delete`. Misturar as formas é comportamento indefinido: o allocator e o compilador podem guardar informações diferentes para cada uma.',
      fix: 'Mantenha os pares. Melhor: use `std::vector` (ou `TArray` na Unreal) para arrays de tamanho dinâmico e não escreva `new[]`.',
    },
    {
      title: 'Colocar dados grandes ou recursão sem limite na stack',
      symptom: 'O programa fecha de imediato, às vezes só em uma plataforma ou só em uma thread secundária; no debugger, a call stack mostra a mesma função repetida.',
      cause: 'A stack tem tamanho fixo e pequeno (da ordem de 1 MB). Um array local grande ou uma recursão proporcional ao tamanho dos dados a esgota.',
      fix: 'Dados grandes vão para um container com memória dinâmica. Recursão sobre dados de tamanho arbitrário (árvores de cena, grafos de quests) deve ter limite de profundidade ou ser reescrita com uma pilha explícita.',
    },
    {
      title: 'Na Unreal: usar new em um UObject, ou guardar o ponteiro sem UPROPERTY',
      symptom: 'Crash durante a coleta de lixo, ou um membro que "do nada" passa a apontar para um objeto inválido alguns segundos depois de ser preenchido.',
      cause: 'Objetos da engine têm o lifetime decidido pelo garbage collector. Um objeto criado fora de `NewObject`/`SpawnActor` não é registrado; um ponteiro guardado sem `UPROPERTY()` não é visto pelo coletor, que pode destruir o alvo.',
      fix: 'Crie com `NewObject` ou `SpawnActor`, marque membros que referenciam objetos da engine com `UPROPERTY()` e verifique com `IsValid` antes de usar um ponteiro que atravessou frames.',
    },
  ],

  comprehension: [
    {
      id: 'c-what-decides',
      kind: 'choice',
      skill: 'explain',
      concepts: ['storage-duration'],
      prompt: 'O que determina a storage duration de um objeto?',
      options: [
        { text: 'O tipo do objeto: `int`, struct, ponteiro', why: 'Um `int` pode ser automático, estático ou dinâmico. O tipo não decide.' },
        { text: 'A forma como ele é criado: declaração local, global ou `static`, ou `new`', correct: true, why: 'A mesma struct pode viver na stack, na região estática ou no heap, conforme a declaração.' },
        { text: 'O tamanho: objetos pequenos na stack, grandes no heap', why: 'É uma boa diretriz de projeto, mas quem decide é você, pela forma de criar. Um array local enorme vai para a stack — e a estoura.' },
        { text: 'O compilador, de acordo com o nível de otimização', why: 'A otimização muda onde os bytes ficam fisicamente, mas não quando o lifetime começa e termina.' },
      ],
      explanation: 'Storage duration é uma propriedade da declaração. É por isso que você consegue determiná-la lendo o código, sem executá-lo.',
    },
    {
      id: 'c-max-frames',
      kind: 'predict',
      skill: 'trace',
      concepts: ['stack-frames'],
      prompt: 'Qual é o número máximo de frames na stack ao mesmo tempo durante este programa, contando o de `main`?',
      code: {
        context: 'cpp-standard',
        code: code`
          int depth(int n) {
              if (n == 0) {
                  return 0;
              }
              return 1 + depth(n - 1);
          }

          int main() {
              return depth(3);
          }
        `,
      },
      accept: ['5', 'cinco'],
      placeholder: 'um número',
      explanation: 'Cinco: `main`, `depth(3)`, `depth(2)`, `depth(1)` e `depth(0)`. Cada chamada recursiva empilha um frame novo com o seu próprio `n`; nenhum é removido antes de a chamada mais profunda retornar. Troque 3 por um milhão e você tem um stack overflow.',
    },
    {
      id: 'c-call-sequence',
      kind: 'order',
      skill: 'trace',
      concepts: ['stack-frames'],
      prompt: 'Ordene o que acontece quando `main` chama `strike(10)` e a função retorna.',
      items: [
        'O endereço de retorno é guardado',
        'O stack pointer é ajustado para abrir o frame de strike',
        'Os locais de strike são inicializados, um a um, conforme a execução passa por eles',
        'O valor de retorno é copiado para um registrador',
        'O stack pointer volta à posição anterior',
        'A execução continua em main, na instrução seguinte à chamada',
      ],
      explanation: 'O frame é reservado inteiro, de uma vez, na entrada; a inicialização dos locais acontece depois, ao longo do corpo. O valor de retorno precisa sair do frame antes de o stack pointer voltar, porque depois disso o frame não pertence mais a ninguém.',
    },
    {
      id: 'c-after-delete',
      kind: 'choice',
      skill: 'explain',
      concepts: ['heap-allocation'],
      prompt: 'Depois de executar `delete p;`, qual é o valor da variável `p`?',
      options: [
        { text: '`nullptr`: o `delete` anula o ponteiro', why: '`delete` não altera o ponteiro. Se você quer `nullptr`, precisa atribuir.' },
        { text: 'O mesmo endereço de antes, que agora não contém mais um objeto', correct: true, why: 'O bloco voltou ao allocator; `p` continua guardando o endereço e passa a ser um dangling pointer.' },
        { text: 'Zero, porque a memória liberada é zerada', why: 'Nem o ponteiro nem o bloco são zerados. Os bytes antigos costumam continuar lá.' },
        { text: '`p` deixa de existir', why: '`p` é uma variável local, com o seu próprio lifetime; ela continua existindo até o fim do bloco.' },
      ],
      explanation: '`delete p` age sobre o objeto apontado, não sobre `p`. O ponteiro e o objeto têm lifetimes independentes.',
    },
    {
      id: 'c-heap-cost',
      kind: 'choice',
      skill: 'explain',
      concepts: ['heap-allocation'],
      prompt: 'Por que criar um objeto no heap custa mais do que criá-lo na stack?',
      options: [
        { text: 'Porque a memória do heap é fisicamente mais lenta que a da stack', why: 'É a mesma memória RAM. A diferença está no trabalho para administrá-la.' },
        { text: 'Porque o allocator precisa encontrar um bloco livre e manter suas estruturas, enquanto a stack só move um ponteiro', correct: true, why: 'Na stack não há busca nem registro: reservar o frame é uma subtração.' },
        { text: 'Porque `new` sempre faz uma chamada ao sistema operacional', why: 'Só de vez em quando. O allocator pede regiões grandes e as reparte; a maioria dos pedidos é atendida sem o sistema operacional.' },
        { text: 'Porque objetos no heap são copiados ao serem acessados', why: 'Acessar através de um ponteiro não copia o objeto.' },
      ],
      explanation: 'O custo do heap é o custo de uma estrutura de dados de uso geral: procurar, registrar, coordenar threads. A stack é um caso especial em que a ordem de liberação é sempre a inversa da de criação, e por isso dispensa tudo isso.',
    },
    {
      id: 'c-scope-lifetime',
      kind: 'multi',
      skill: 'read',
      concepts: ['object-lifetime', 'storage-duration'],
      prompt: 'Marque as afirmações verdadeiras sobre scope e lifetime em C++.',
      options: [
        { text: 'Scope é uma propriedade do nome; lifetime é uma propriedade do objeto.', correct: true, why: 'Scope é onde o nome pode ser escrito no código; lifetime é quando o objeto existe durante a execução.' },
        { text: 'Um objeto criado com `new` dentro de uma função morre quando a função retorna.', why: 'Storage dinâmico só termina no `delete`. Quem morre no retorno é o ponteiro local.' },
        { text: 'Um local `static` tem scope de função e lifetime até o fim do programa.', correct: true, why: 'O nome só é visível dentro da função, mas o objeto vive na região estática.' },
        { text: 'Enquanto existir um ponteiro para um objeto, o objeto continua vivo.', why: 'Essa é a regra de um garbage collector. Em C++, o ponteiro não tem efeito nenhum sobre o lifetime do alvo.' },
        { text: 'O ponteiro que recebe o resultado de `new` é, ele mesmo, um objeto com o seu próprio lifetime.', correct: true, why: 'É uma variável como outra qualquer; em geral, um local na stack.' },
      ],
      explanation: 'A quarta afirmação é a intuição que você traz de TypeScript e a que mais causa defeitos: em C++, guardar um endereço não mantém nada vivo.',
    },
    {
      id: 'c-find-bugs',
      kind: 'lines',
      skill: 'debug',
      concepts: ['memory-bugs'],
      prompt: 'Marque as duas linhas em que ocorre um erro de memória.',
      code: {
        context: 'cpp-standard',
        code: code`
          int applyPoison(int health, int ticks) {
              int* remaining = new int(health);
              if (ticks <= 0) {
                  return health;
              }
              for (int i = 0; i < ticks; ++i) {
                  *remaining = *remaining - 5;
              }
              delete remaining;
              return *remaining;
          }
        `,
      },
      correctLines: [4, 10],
      explanation: 'Linha 4: o `return` antecipado sai da função sem o `delete`; o bloco vaza. Linha 10: `*remaining` lê um objeto que acabou de ser liberado na linha 9 — use-after-free. A correção mais simples é não alocar: `int remaining = health;`.',
    },
    {
      id: 'c-why-it-works',
      kind: 'choice',
      skill: 'explain',
      concepts: ['memory-bugs', 'object-lifetime'],
      prompt: 'Por que um programa com use-after-free muitas vezes produz o resultado certo nos testes?',
      options: [
        { text: 'Porque o compilador detecta o problema e mantém o objeto vivo por mais tempo', why: 'O compilador não estende lifetimes. Ele assume que o acesso inválido não acontece.' },
        { text: 'Porque liberar não apaga os bytes: enquanto ninguém reutilizar aquela memória, o valor antigo ainda está lá', correct: true, why: 'O resultado depende de outra alocação ou chamada ter passado por aquele endereço, o que varia entre execuções e builds.' },
        { text: 'Porque o sistema operacional só libera a memória de fato quando o processo termina', why: 'A memória continua no processo, mas o allocator pode entregá-la a outro objeto na alocação seguinte.' },
        { text: 'Porque use-after-free só é um problema em programas com várias threads', why: 'O laboratório mostra o defeito em um programa de uma thread só.' },
      ],
      explanation: 'O fim do lifetime não é um evento físico: é uma mudança no que o programa tem direito de fazer com aqueles bytes. Por isso o defeito fica invisível até que outra parte do programa use a mesma memória.',
    },
    {
      id: 'c-unreal-local',
      kind: 'choice',
      skill: 'explain',
      concepts: ['object-lifetime', 'storage-duration'],
      prompt: 'Em uma função de um Actor, você declara `FHitResult Hit;` como variável local. Quando esse objeto deixa de existir?',
      options: [
        { text: 'Quando o garbage collector da Unreal rodar', why: 'O garbage collector cuida de UObjects. `FHitResult` é um struct comum de C++.' },
        { text: 'No fecha-chaves do bloco em que foi declarado', correct: true, why: 'Storage automático, como qualquer local de C++ padrão.' },
        { text: 'Quando o Actor for destruído', why: 'Isso valeria para um membro do Actor, não para um local de uma função.' },
        { text: 'Quando você chamar `Hit.Destroy()`', why: 'Structs `F` não têm esse ciclo de vida; `Destroy` é de Actors.' },
      ],
      explanation: 'O prefixo diz qual regime vale: `F` é um valor comum, `U` e `A` são objetos da engine. Devolver `&Hit` desta função seria exatamente o defeito de `findClosest`.',
    },
  ],

  exercises: [
    {
      id: 'e-return-local',
      title: 'O alvo que morre antes de ser usado',
      kind: 'debug',
      target: 'cpp',
      concepts: ['object-lifetime', 'stack-frames', 'memory-bugs'],
      prompt:
        'Este é o defeito do início da aula, em um programa completo. Compile-o de verdade: **leia o warning** e observe o que acontece na execução. Depois corrija a função para que o resultado saia dela de forma válida, **sem usar `new`**.',
      requirements: [
        'O programa compila sem nenhum warning.',
        'Nenhuma função devolve o endereço de uma variável local.',
        'Não há `new` nem `delete` no programa.',
        'A saída é `alvo 2 a 25m`.',
      ],
      starter: code`
        #include <iostream>

        struct EnemyInfo {
            int id;
            int distance;
        };

        // O resultado precisa continuar válido depois que a função terminar. Decida o
        // que, exatamente, deve ser entregue a quem chamou.
        EnemyInfo* findClosest(int distanceA, int distanceB) {
            EnemyInfo closest{1, distanceA};
            if (distanceB < distanceA) {
                closest = EnemyInfo{2, distanceB};
            }
            // Quanto tempo vive o objeto cujo endereço sai por aqui?
            return &closest;
        }

        int main() {
            // Ajuste como o resultado é recebido e acessado conforme a sua decisão.
            EnemyInfo* target = findClosest(40, 25);
            std::cout << "alvo " << target->id << " a " << target->distance << "m\n";
        }
      `,
      expectedStdout: 'alvo 2 a 25m\n',
      hints: [
        'O warning diz qual variável tem o endereço devolvido. Em que linha termina o lifetime dela? Em que linha o endereço é usado?',
        'O que precisa sair da função é a **informação** (id e distância), não o endereço de onde ela estava guardada.',
        'Troque o tipo de retorno para `EnemyInfo`, devolva `closest` e, em `main`, declare `EnemyInfo target` e use `target.id` e `target.distance`.',
      ],
      solution: {
        code: code`
          #include <iostream>

          struct EnemyInfo {
              int id;
              int distance;
          };

          // Devolve o objeto por valor: o chamador recebe o seu próprio EnemyInfo, que
          // não depende do frame desta função.
          EnemyInfo findClosest(int distanceA, int distanceB) {
              // Objeto automático, no frame da função; morre ao sair dela.
              EnemyInfo closest{1, distanceA};
              if (distanceB < distanceA) {
                  // Substitui o conteúdo quando o segundo inimigo está mais perto.
                  closest = EnemyInfo{2, distanceB};
              }
              // O valor é entregue antes de o local deixar de existir. Para 8 bytes o custo é
              // mínimo, e o compilador pode inclusive eliminar a cópia. Sem new, não há o que
              // liberar.
              return closest;
          }

          int main() {
              // target tem lifetime próprio, até o fim de main.
              EnemyInfo target = findClosest(40, 25);
              // Acesso com ponto, pois target é o objeto e não um endereço.
              std::cout << "alvo " << target.id << " a " << target.distance << "m\n";
          }
        `,
        explanation:
          'Devolver por valor copia a informação para fora antes de o frame desaparecer; `target` passa a ser um local de `main`, com o lifetime de que `main` precisa. Repare no que o programa original fazia no compilador da plataforma: o GCC substitui o endereço devolvido por `nullptr`, e a execução cai na primeira leitura. Outros compiladores devolvem o endereço real, e o programa imprime o valor certo até o dia em que outra chamada reutilize aquele trecho da stack. Os dois comportamentos são permitidos, porque o programa não tem comportamento definido.',
        notes: [
          { line: 10, text: 'O tipo de retorno agora é o próprio struct. Para 8 bytes, a cópia cabe em um registrador.' },
          { line: 25, text: 'Sem ponteiro, o acesso aos membros usa `.` em vez de `->`.' },
        ],
      },
    },
    {
      id: 'e-leak-paths',
      title: 'Revisão: todo caminho de saída libera?',
      kind: 'review',
      target: 'cpp',
      concepts: ['heap-allocation', 'memory-bugs'],
      prompt:
        'A função `hitsToKill` passou nos testes de comportamento: os três resultados impressos estão corretos. O contador `liveBlocks`, que as funções `acquire` e `release` mantêm, mostra que ela vaza. Revise a função: liste **todos** os caminhos pelos quais a execução sai dela e descubra quais deixam um bloco vivo. Corrija mantendo o uso de `acquire` e `release`.',
      requirements: [
        'As três primeiras linhas da saída continuam sendo `3`, `-1` e `1`.',
        'A última linha da saída é `blocos vivos: 0`.',
        'Há exatamente uma chamada a `release` no corpo de `hitsToKill`, e nenhum caminho sai da função com um bloco vivo.',
        'As funções `acquire`, `release` e `main` não foram alteradas.',
      ],
      starter: code`
        #include <iostream>

        int liveBlocks = 0;

        int* acquire(int value) {
            ++liveBlocks;
            return new int(value);
        }

        void release(int* block) {
            --liveBlocks;
            delete block;
        }

        // Quantos golpes de 'damage' são necessários para zerar 'health'?
        // Devolve -1 se o golpe não causa dano.
        // Antes de editar, liste cada return desta função e anote, para cada um, se há
        // um bloco adquirido e ainda não liberado. Depois reorganize para que a
        // liberação tenha um único lugar.
        int hitsToKill(int health, int damage) {
            int* remaining = acquire(health);
            if (damage <= 0) {
                return -1;
            }
            int hits = 0;
            while (*remaining > 0) {
                *remaining = *remaining - damage;
                ++hits;
            }
            if (hits == 1) {
                return hits;
            }
            release(remaining);
            return hits;
        }

        int main() {
            std::cout << hitsToKill(100, 40) << '\n';
            std::cout << hitsToKill(50, 0) << '\n';
            std::cout << hitsToKill(30, 30) << '\n';
            std::cout << "blocos vivos: " << liveBlocks << '\n';
        }
      `,
      expectedStdout: '3\n-1\n1\nblocos vivos: 0\n',
      hints: [
        'Conte os `return` da função. Para cada um, pergunte: o bloco adquirido já foi liberado quando a execução chega aqui?',
        'Dois caminhos saem sem `release`: o de dano inválido e o de um golpe só. O segundo `if` nem precisava existir.',
        'Valide `damage` **antes** de adquirir o bloco, remova o `if (hits == 1)` e deixe um único `release` logo antes do `return` final.',
      ],
      solution: {
        code: code`
          #include <iostream>

          int liveBlocks = 0;

          // Aloca um int no heap e conta o bloco vivo.
          int* acquire(int value) {
              ++liveBlocks;
              return new int(value);
          }

          // Único caminho de devolução: ajusta o contador e libera.
          void release(int* block) {
              --liveBlocks;
              delete block;
          }

          // Quantos golpes de 'damage' são necessários para zerar 'health'?
          // Devolve -1 se o golpe não causa dano.
          int hitsToKill(int health, int damage) {
              // Validação antes de qualquer aquisição: sair aqui não deixa nada para trás.
              if (damage <= 0) {
                  return -1;
              }
              // Adquire apenas quando já se sabe que o bloco será usado.
              int* remaining = acquire(health);
              int hits = 0;
              while (*remaining > 0) {
                  // Cada golpe atualiza o valor guardado no heap através do ponteiro.
                  *remaining = *remaining - damage;
                  ++hits;
              }
              // Liberação única, no caminho de saída que possui o bloco. O ponteiro não é
              // usado depois disto.
              release(remaining);
              return hits;
          }

          int main() {
              std::cout << hitsToKill(100, 40) << '\n';
              std::cout << hitsToKill(50, 0) << '\n';
              std::cout << hitsToKill(30, 30) << '\n';
              // Zero comprova que cada acquire teve o seu release.
              std::cout << "blocos vivos: " << liveBlocks << '\n';
          }
        `,
        explanation:
          'A função original tinha três saídas e só uma liberava. Nenhum teste de comportamento percebe: os resultados estão certos. A correção aplica duas regras que valem para qualquer recurso: adquirir o mais tarde possível (depois das validações) e ter um único ponto de liberação. Em uma revisão real, a pergunta seguinte seria por que isto está no heap: `int remaining = health;` resolve o problema sem nada para liberar, e é a melhor versão desta função. Quando a alocação for mesmo necessária, RAII fará o `release` acontecer em todos os caminhos, inclusive nos que alguém acrescentar no futuro.',
        notes: [
          { line: 21, text: 'A validação vem antes da aquisição: este caminho não tem nada a liberar.' },
          { line: 34, text: 'Único ponto de liberação, logo antes do único `return` que acontece depois da aquisição.' },
        ],
      },
    },
    {
      id: 'e-scratch-buffer',
      title: 'Uma alocação, não uma por frame',
      kind: 'refactor',
      target: 'cpp',
      concepts: ['heap-allocation', 'storage-duration'],
      prompt:
        '`simulateFrame` calcula o dano contra cada inimigo em um buffer temporário. O número de inimigos só é conhecido em tempo de execução, então o buffer é dinâmico — e hoje é alocado e liberado **a cada frame**. Refatore para que o programa faça **uma única** alocação em toda a execução, mantendo o resultado. Decida quem passa a ser responsável por criar e por liberar o buffer.',
      requirements: [
        'A primeira linha da saída continua sendo `soma: 220`.',
        'A segunda linha da saída é `alocacoes: 1`.',
        '`simulateFrame` não chama `allocateScratch`, `new` nem `delete`.',
        'O buffer é liberado com `delete[]` antes do fim de `main`.',
      ],
      starter: code`
        #include <iostream>

        int allocations = 0;

        int* allocateScratch(int count) {
            ++allocations;
            return new int[count];
        }

        // Simula um frame: calcula o dano contra cada inimigo em um buffer
        // temporário e devolve a soma.
        // Pergunte: esta função precisa ser dona do buffer ou apenas usá-lo? A resposta
        // muda o que ela recebe.
        int simulateFrame(int frame, int enemyCount) {
            // Esta aquisição se repete a cada frame.
            int* damage = allocateScratch(enemyCount);
            int total = 0;
            for (int i = 0; i < enemyCount; ++i) {
                damage[i] = frame + i;
                total = total + damage[i];
            }
            delete[] damage;
            return total;
        }

        int main() {
            int enemyCount = 8;  // em um jogo, só conhecido em tempo de execução
            // Quanto tempo o buffer precisa existir para atender todos os frames? Decida
            // onde criá-lo e garanta a liberação correspondente.
            int sum = 0;
            for (int frame = 0; frame < 5; ++frame) {
                sum = sum + simulateFrame(frame, enemyCount);
            }
            std::cout << "soma: " << sum << '\n';
            std::cout << "alocacoes: " << allocations << '\n';
        }
      `,
      expectedStdout: 'soma: 220\nalocacoes: 1\n',
      hints: [
        'O buffer precisa sobreviver a quantas chamadas de `simulateFrame`? Então quem deve ser o dono dele?',
        'Passar para uma função o endereço de memória que pertence a quem chamou é seguro: o chamador sobrevive à chamada.',
        'Em `main`, chame `allocateScratch(enemyCount)` uma vez, antes do laço; acrescente um parâmetro `int* damage` a `simulateFrame`; e faça `delete[]` depois do laço.',
      ],
      solution: {
        code: code`
          #include <iostream>

          int allocations = 0;

          int* allocateScratch(int count) {
              ++allocations;
              return new int[count];
          }

          // Simula um frame: calcula o dano contra cada inimigo no buffer
          // fornecido por quem chama e devolve a soma.
          // Recebe memória emprestada. Não aloca nem libera: não é dona.
          int simulateFrame(int frame, int enemyCount, int* damage) {
              int total = 0;
              for (int i = 0; i < enemyCount; ++i) {
                  // Sobrescreve antes de ler, então o conteúdo do frame anterior não interfere.
                  damage[i] = frame + i;
                  total = total + damage[i];
              }
              // O buffer continua vivo após o retorno, porque pertence ao chamador.
              return total;
          }

          int main() {
              int enemyCount = 8;  // em um jogo, só conhecido em tempo de execução
              // Uma única alocação no heap, fora do laço: evita o custo repetido do alocador.
              int* scratch = allocateScratch(enemyCount);
              int sum = 0;
              for (int frame = 0; frame < 5; ++frame) {
                  // Reutiliza o mesmo bloco em todos os frames.
                  sum = sum + simulateFrame(frame, enemyCount, scratch);
              }
              // Quem alocou libera, e com delete[] porque a alocação foi com new[].
              delete[] scratch;
              std::cout << "soma: " << sum << '\n';
              std::cout << "alocacoes: " << allocations << '\n';
          }
        `,
        explanation:
          'O buffer passou a ter o lifetime de quem precisa dele por mais tempo: `main` aloca, empresta o endereço a cada frame e libera no fim. `simulateFrame` deixou de decidir sobre memória; só usa a que recebe. O trade-off é real e você deve saber defendê-lo: a memória agora fica reservada o tempo todo, e o buffer contém os valores do frame anterior no início de cada chamada (aqui eles são sobrescritos antes de serem lidos). Se existisse um limite máximo pequeno para `enemyCount`, um array local de capacidade fixa eliminaria até essa única alocação. Na Unreal, o mesmo padrão é um `TArray` membro com `Reset()` no início do `Tick`.',
        notes: [
          { line: 13, text: 'O ponteiro recebido aponta para memória do chamador. A função não a libera: não é dona dela.' },
          { line: 27, text: 'Uma alocação, fora do laço.' },
          { line: 34, text: 'Quem alocou libera, com a forma que casa com `new[]`.' },
        ],
      },
    },
    {
      id: 'e-fixed-pool',
      title: 'Um pool de capacidade fixa, sem new',
      kind: 'implement',
      target: 'cpp',
      concepts: ['storage-duration', 'object-lifetime'],
      prompt:
        'Projéteis nascem e morrem o tempo todo; times de gameplay costumam reciclá-los em um **pool**. Implemente o mínimo: dois arrays globais de capacidade fixa (`int damageOf[kCapacity];` declara `kCapacity` inteiros contíguos, acessados por índice a partir de 0) guardam o dano e o estado de cada slot. Como têm storage estático, começam zerados: todos os slots estão livres. Complete `spawnProjectile` e `despawnProjectile` **sem alocar memória**.',
      requirements: [
        '`spawnProjectile` ocupa o slot livre de **menor índice**, grava o dano e devolve o índice; devolve `-1` se não há slot livre.',
        '`despawnProjectile` libera o slot; índices fora do intervalo são ignorados, e liberar um slot já livre não tem efeito.',
        'Não há `new`, `delete` nem containers da biblioteca padrão no programa.',
        'A saída tem três linhas: `-1`, `1 60` e `ativos: 3`.',
      ],
      starter: code`
        #include <iostream>

        const int kCapacity = 4;
        int damageOf[kCapacity];
        bool active[kCapacity];

        // Ocupa o slot livre de menor índice e devolve o índice.
        // Devolve -1 se o pool está cheio.
        int spawnProjectile(int damage) {
            // Examine os slots começando pelo de menor índice.

            // Para o slot examinado, decida se ele está livre.

            // Se estiver, registre que passou a ser usado.

            // Guarde o dano nesse slot.

            // Informe a quem chamou qual slot foi ocupado e encerre a busca. O return
            // abaixo é a resposta para quando nenhum slot serviu.
            return -1;
        }

        // Libera o slot. Ignora índices inválidos.
        void despawnProjectile(int index) {
            // Recuse índices que não correspondem a nenhum slot, antes de tocar nos
            // arrays.

            // Marque o slot como disponível; pense no caso de ele já estar livre.

        }

        int damageAt(int index) {
            if (index < 0 || index >= kCapacity || !active[index]) {
                return 0;
            }
            return damageOf[index];
        }

        int activeCount() {
            int count = 0;
            for (int i = 0; i < kCapacity; ++i) {
                if (active[i]) {
                    ++count;
                }
            }
            return count;
        }

        int main() {
            int a = spawnProjectile(10);
            int b = spawnProjectile(20);
            spawnProjectile(30);
            spawnProjectile(40);
            std::cout << spawnProjectile(50) << '\n';
            despawnProjectile(b);
            despawnProjectile(b);
            int c = spawnProjectile(60);
            std::cout << c << ' ' << damageAt(c) << '\n';
            despawnProjectile(a);
            despawnProjectile(7);
            std::cout << "ativos: " << activeCount() << '\n';
        }
      `,
      expectedStdout: '-1\n1 60\nativos: 3\n',
      hints: [
        'Simule `main` no papel antes de escrever: que índice cada `spawnProjectile` deve devolver? Qual slot está livre quando o projétil de dano 60 nasce?',
        '`spawnProjectile` é um laço sobre os slots que para no primeiro com `active[i]` falso. `despawnProjectile` precisa validar o índice **antes** de usá-lo no array.',
        'No laço: se `!active[i]`, faça `active[i] = true; damageOf[i] = damage; return i;`. Depois do laço, `return -1;`. Em `despawnProjectile`: se o índice estiver fora de `0..kCapacity-1`, `return;` senão `active[index] = false;`.',
      ],
      solution: {
        code: code`
          #include <iostream>

          const int kCapacity = 4;
          int damageOf[kCapacity];
          bool active[kCapacity];

          // Ocupa o slot livre de menor índice e devolve o índice.
          // Devolve -1 se o pool está cheio.
          int spawnProjectile(int damage) {
              // Percorre em ordem crescente, o que garante escolher o menor índice livre. O
              // custo é limitado por kCapacity.
              for (int i = 0; i < kCapacity; ++i) {
                  // Só um slot inativo pode ser ocupado.
                  if (!active[i]) {
                      // Marca a ocupação para a próxima busca não reutilizar o slot.
                      active[i] = true;
                      // Escreve no armazenamento que já existe; nenhuma alocação acontece.
                      damageOf[i] = damage;
                      // Devolve o índice, que funciona como identificador do projétil.
                      return i;
                  }
              }
              return -1;
          }

          // Libera o slot. Ignora índices inválidos.
          void despawnProjectile(int index) {
              // Fora do intervalo não há slot. Acessar o array mesmo assim seria
              // comportamento indefinido.
              if (index < 0 || index >= kCapacity) {
                  return;
              }
              // Liberar é apenas mudar o estado; repetir a operação não causa dano.
              active[index] = false;
          }

          int damageAt(int index) {
              // A ordem das condições protege o acesso: active só é lido com índice válido.
              if (index < 0 || index >= kCapacity || !active[index]) {
                  return 0;
              }
              return damageOf[index];
          }

          int activeCount() {
              int count = 0;
              for (int i = 0; i < kCapacity; ++i) {
                  // Conta apenas os slots em uso.
                  if (active[i]) {
                      ++count;
                  }
              }
              return count;
          }

          int main() {
              int a = spawnProjectile(10);
              int b = spawnProjectile(20);
              spawnProjectile(30);
              spawnProjectile(40);
              std::cout << spawnProjectile(50) << '\n';
              // A segunda chamada com b demonstra que liberar duas vezes é inofensivo.
              despawnProjectile(b);
              despawnProjectile(b);
              int c = spawnProjectile(60);
              std::cout << c << ' ' << damageAt(c) << '\n';
              despawnProjectile(a);
              despawnProjectile(7);
              std::cout << "ativos: " << activeCount() << '\n';
          }
        `,
        explanation:
          'O pool troca o lifetime real dos objetos por um estado: a memória existe do início ao fim do programa (storage estático), e "nascer" e "morrer" viram marcar um slot. O custo de criar um projétil deixa de depender do allocator. Compare com o laboratório: o projétil de dano 60 recebeu o **mesmo slot** que o de dano 20 ocupava, do mesmo jeito que o allocator devolveu o endereço recém-liberado. Quem ainda guardasse o índice `b` depois do `despawn` estaria olhando para outro projétil: o pool elimina a alocação, mas não o equivalente ao dangling pointer. Pools reais guardam um número de geração por slot para detectar exatamente isso.',
        notes: [
          { line: 4, text: 'Storage estático: zerado antes de `main`, então `active` começa todo `false` sem código de inicialização.' },
          { line: 30, text: 'Validar antes de indexar. Escrever fora dos limites de um array é comportamento indefinido, mesmo em um array global.' },
          { line: 34, text: 'Liberar duas vezes é inofensivo neste projeto: o estado é idempotente. Compare com o double free de `delete`.' },
        ],
      },
    },
  ],

  unrealTasks: [
    {
      id: 't-call-stack',
      title: 'Ver os frames no debugger do Visual Studio',
      goal: 'Reconhecer, em um projeto Unreal real, a call stack, os locais de cada frame e o efeito da otimização sobre eles.',
      steps: [
        'Abra a solução de um projeto C++ no Visual Studio e selecione a configuração **DebugGame Editor**.',
        'No `.cpp` de um Actor seu, acrescente a função `ComputeDamage` acima de `BeginPlay` e a chamada dentro dele, como no trecho abaixo (troque `AEnemy` pelo nome da sua classe).',
        'Coloque um breakpoint na linha do `return` de `ComputeDamage` (F9) e inicie com **Debug → Start Debugging** (F5). No editor, coloque o Actor no nível e clique em Play.',
        'Quando a execução parar, abra **Debug → Windows → Call Stack**. Leia de cima para baixo: a sua função, `BeginPlay`, e dezenas de funções da engine.',
        'Abra a janela **Locals**. Dê um duplo clique na linha de `BeginPlay` na Call Stack e veja a janela trocar para os locais daquele frame. Que valor `Damage` mostra, se a inicialização dele ainda não terminou?',
        'Na janela **Watch**, digite `&Doubled` e `&Base` e compare os endereços.',
        'Pare a sessão, troque a configuração para **Development Editor** e repita. Observe o que mudou no breakpoint, nos locais e na call stack.',
      ],
      code: [
        {
          context: 'unreal',
          title: 'Enemy.cpp (trecho)',
          code: code`
            int32 ComputeDamage(int32 Base)
            {
                const int32 Doubled = Base * 2;
                return Doubled + 5;
            }

            void AEnemy::BeginPlay()
            {
                Super::BeginPlay();

                const int32 Damage = ComputeDamage(10);
                UE_LOG(LogTemp, Display, TEXT("Damage: %d"), Damage);
            }
          `,
          notes: [
            { line: 12, text: '`UE_LOG` escreve no Output Log do editor. `LogTemp` é a categoria genérica, `Display` é a severidade e `TEXT("...")` marca o literal como texto da Unreal; `%d` é substituído pelo inteiro.' },
          ],
        },
      ],
      evidence: [
        'Vi a minha função no topo da Call Stack, com `AEnemy::BeginPlay` (ou a minha classe) logo abaixo.',
        'Ao selecionar outro frame, a janela Locals mostrou os locais daquele frame: os frames de baixo continuam existindo durante a chamada.',
        'Em DebugGame Editor, `Damage` mostrou um valor sem sentido antes de ser inicializado.',
        'Em Development Editor, pelo menos um local apareceu como indisponível ou otimizado, ou a função sumiu da call stack: o frame não tem mais o layout do código-fonte.',
      ],
    },
    {
      id: 't-tarray-memory',
      title: 'Medir onde vive a memória de um TArray',
      goal: 'Confirmar com números que o objeto `TArray` é pequeno e fixo, que os elementos vivem em outro lugar, e o que `Reset` e `Empty` fazem com esse bloco.',
      steps: [
        'Em `BeginPlay` de um Actor, depois de `Super::BeginPlay();`, acrescente o trecho abaixo.',
        'Compile, clique em Play e abra **Window → Output Log**. Filtre por `LogTemp`.',
        'Anote os valores das quatro linhas. Antes de olhar: quanto você espera para `sizeof` depois de adicionar 100 elementos?',
        'Acrescente `Damage.Reserve(100);` logo depois da declaração, com mais um log em seguida, e compare `Max` antes e depois do laço.',
      ],
      code: [
        {
          context: 'unreal',
          title: 'BeginPlay (trecho)',
          code: code`
            TArray<int32> Damage;
            UE_LOG(LogTemp, Display, TEXT("vazio: sizeof=%d Num=%d Max=%d Allocated=%d"),
                static_cast<int32>(sizeof(Damage)), Damage.Num(), Damage.Max(), static_cast<int32>(Damage.GetAllocatedSize()));

            for (int32 Index = 0; Index < 100; ++Index)
            {
                Damage.Add(Index);
            }
            UE_LOG(LogTemp, Display, TEXT("cheio: sizeof=%d Num=%d Max=%d Allocated=%d"),
                static_cast<int32>(sizeof(Damage)), Damage.Num(), Damage.Max(), static_cast<int32>(Damage.GetAllocatedSize()));

            Damage.Reset();
            UE_LOG(LogTemp, Display, TEXT("depois de Reset: Num=%d Max=%d"), Damage.Num(), Damage.Max());

            Damage.Empty();
            UE_LOG(LogTemp, Display, TEXT("depois de Empty: Num=%d Max=%d"), Damage.Num(), Damage.Max());
          `,
          notes: [
            { line: 3, text: '`static_cast<int32>(x)` converte explicitamente o valor para `int32`, o tipo que `%d` espera. `sizeof` e `GetAllocatedSize` devolvem um tipo inteiro sem sinal maior.' },
            { line: 10, text: '`Num()` é a quantidade de elementos; `Max()` é a capacidade do bloco; `GetAllocatedSize()` é o tamanho do bloco em bytes.' },
          ],
        },
      ],
      evidence: [
        '`sizeof` foi 16 nas duas medições: o objeto que vive na stack não cresce.',
        '`Allocated` passou de 0 para pelo menos 400 bytes (100 elementos de 4 bytes), e `Max` ficou maior ou igual a 100.',
        'Depois de `Reset`, `Num` foi 0 e `Max` continuou o mesmo; depois de `Empty`, `Max` foi 0.',
        'Com `Reserve(100)`, `Max` já era pelo menos 100 antes do primeiro `Add` e não mudou durante o laço.',
      ],
    },
    {
      id: 't-asan',
      env: 'toolchain',
      title: 'Fazer o AddressSanitizer apontar um use-after-free',
      goal: 'Ver a diferença entre um defeito de memória silencioso e o mesmo defeito relatado com arquivo e linha.',
      steps: [
        'Abra o **x64 Native Tools Command Prompt** e crie uma pasta vazia com o arquivo `uaf.cpp` da seção de diagnóstico.',
        'Compile sem instrumentação: `cl /std:c++20 /EHsc /W4 uaf.cpp`. Execute `uaf.exe` e observe o que acontece.',
        'Compile com o sanitizer: `cl /std:c++20 /EHsc /W4 /Zi /fsanitize=address uaf.cpp`. Execute de novo.',
        'No relatório, localize as três pilhas de chamadas: a do acesso inválido, a de `freed by` e a de `previously allocated by`. Anote a linha de cada uma.',
        'Crie `dangling.cpp` com o programa "Endereço de um local" do laboratório e compile com `/W4`. Leia o warning.',
      ],
      evidence: [
        'Sem o sanitizer, o programa terminou sem relatar erro algum.',
        'Com `/fsanitize=address`, a execução parou com `heap-use-after-free` e o relatório apontou a linha de `*alias = 0;`.',
        'Identifiquei no relatório a linha do `delete` e a linha do `new`.',
        'O compilador emitiu o warning C4172 para `return &weakest;`.',
      ],
    },
  ],

  challenges: [
    {
      id: 'ch-measure-new',
      title: 'Quanto custa um new?',
      text: 'Escreva um programa que execute um milhão de vezes (a) a criação de um `int` local somado a um acumulador e (b) `new int` seguido de `delete`. Registre a sua previsão e depois meça os dois laços com `std::chrono::steady_clock`, compilando com `-O2`. Antes de confiar nos números, responda: por que o compilador pode eliminar um dos laços inteiro, ou os dois? Como você garante que está medindo o que pensa? Em seguida, mude o experimento: guarde mil ponteiros e libere-os em ordem embaralhada antes de alocar de novo. O que muda, e por quê?',
    },
    {
      id: 'ch-stack-bottom',
      title: 'Encontre o fundo da stack',
      text: 'Escreva uma função recursiva que recebe a profundidade atual, declara um array local de 1024 `char`, usa esse array de alguma forma e imprime a profundidade a cada mil chamadas, até o programa cair. A partir do último número impresso, estime o tamanho da stack. Repita com e sem otimização e explique a diferença. Com o MSVC, mude o tamanho da stack com a opção `/STACK` do linker e confirme a sua estimativa. O que este experimento diz sobre algoritmos recursivos que percorrem uma árvore de cena de profundidade arbitrária?',
    },
    {
      id: 'ch-frame-allocator',
      open: true,
      title: 'Problema aberto: um allocator linear por frame',
      text: 'Projete e implemente, em C++ padrão e sem `new` depois da inicialização, um allocator linear sobre um buffer de tamanho fixo: `allocate(bytes, alignment)` devolve um endereço ou `nullptr` quando não cabe, e `reset()` libera tudo de uma vez. Use-o para os temporários de uma simulação de dez mil frames que hoje aloca um buffer por inimigo por frame. **Meça**: alocações no allocator global por frame, antes e depois, e o tempo por frame, com as ressalvas do desafio 1. **Teste**: alinhamento, pedido maior que o espaço restante, e o uso de um endereço obtido antes do `reset()`. **Defenda por escrito**, sem ajuda de IA: como escolheu o tamanho do buffer; o que o jogo faz quando não cabe; que classe de defeito o `reset()` introduz e como um build de Debug poderia expô-la; e em que situações esta técnica é a escolha errada.',
    },
  ],

  mastery: [
    {
      id: 'm-static-trace',
      kind: 'predict',
      skill: 'trace',
      concepts: ['storage-duration', 'object-lifetime'],
      prompt: 'Qual é a saída deste programa?',
      code: {
        context: 'cpp-standard',
        code: code`
          #include <iostream>

          int nextDamage() {
              static int combo = 0;
              int base = 10;
              combo = combo + 1;
              base = base + combo;
              return base;
          }

          int main() {
              int total = 0;
              for (int i = 0; i < 3; ++i) {
                  total = total + nextDamage();
              }
              std::cout << total << '\n';
          }
        `,
      },
      accept: ['36'],
      placeholder: 'um número',
      explanation: '`combo` tem storage estático: é inicializada uma única vez e vale 1, 2 e 3 nas três chamadas. `base` tem storage automático: renasce com 10 a cada chamada. Os retornos são 11, 12 e 13, e a soma é 36. Sem `static`, a saída seria 33.',
    },
    {
      id: 'm-review-dangling',
      kind: 'lines',
      skill: 'review',
      concepts: ['memory-bugs', 'object-lifetime'],
      prompt: 'Em uma revisão de código, marque a linha que cria um dangling pointer e a linha em que ele é desreferenciado.',
      code: {
        context: 'cpp-standard',
        code: code`
          int* strongest(int a, int b) {
              int best = a;
              if (b > a) {
                  best = b;
              }
              return &best;
          }

          int* makeCounter() {
              int* counter = new int(0);
              return counter;
          }

          int main() {
              int* top = strongest(30, 45);
              int* kills = makeCounter();
              *kills = *kills + 1;
              int result = *top + *kills;
              delete kills;
              return result;
          }
        `,
      },
      correctLines: [6, 18],
      explanation: 'Linha 6: `best` é um local de `strongest`; o endereço devolvido deixa de ser válido no retorno. Linha 18: `*top` lê esse endereço, depois de `makeCounter` já ter usado a mesma região da stack. `makeCounter` está correta: devolve o endereço de um objeto dinâmico, que sobrevive à função, e `main` o libera na linha 19.',
    },
    {
      id: 'm-design-scratch',
      kind: 'choice',
      skill: 'design',
      concepts: ['heap-allocation', 'storage-duration'],
      prompt: 'Uma função é chamada para cada inimigo, a cada frame, e precisa de um buffer temporário de no máximo 32 valores `int`, usado só durante a chamada. Qual é a melhor escolha?',
      options: [
        { text: 'Um array local de 32 `int`', correct: true, why: 'São 128 bytes de stack, nenhuma alocação, e o buffer morre com a chamada — exatamente o lifetime necessário.' },
        { text: '`new int[32]` no início da função e `delete[]` no fim', why: 'Funciona, mas paga duas operações no allocator por inimigo por frame, e cada `return` antecipado futuro é um leak em potencial.' },
        { text: 'Um array global `static`, compartilhado por todas as chamadas', why: 'Evita a alocação, mas cria estado compartilhado: quebra se a função for chamada de duas threads ou de forma reentrante.' },
        { text: 'Alocar com `new` na primeira chamada e nunca liberar', why: 'É um leak deliberado, com os mesmos problemas de estado compartilhado do array global.' },
      ],
      explanation: 'Tamanho pequeno e limitado, lifetime igual ao da chamada: é o caso de uso da stack. O heap entra quando o tamanho não tem limite conhecido ou quando o dado precisa sobreviver à função.',
    },
    {
      id: 'm-alive-objects',
      kind: 'multi',
      skill: 'read',
      concepts: ['object-lifetime', 'memory-bugs'],
      prompt: 'Quando a execução chega à linha marcada com o comentário, quais destes objetos ainda estão dentro do seu lifetime?',
      code: {
        context: 'cpp-standard',
        code: code`
          int g_level = 1;

          int* makeBonus() {
              int bonus = 5;
              int* stored = new int(bonus);
              return stored;
          }

          int main() {
              int* a = makeBonus();
              int* b = a;
              delete a;
              // <-- aqui
              return g_level;
          }
        `,
      },
      options: [
        { text: '`g_level`', correct: true, why: 'Storage estático: vive até depois de `main`.' },
        { text: '`bonus`', why: 'Local de `makeBonus`: morreu quando a função retornou.' },
        { text: '`stored`', why: 'Também é um local de `makeBonus`. O valor dele (o endereço) foi copiado para `a`; a variável morreu.' },
        { text: 'O `int` criado por `new`', why: 'Foi destruído por `delete a`.' },
        { text: 'A variável `a`', correct: true, why: 'O ponteiro continua vivo até o fim de `main`. Ele é um dangling pointer, mas existe.' },
        { text: 'A variável `b`', correct: true, why: 'Idem: vive, e guarda o endereço de um objeto que já morreu.' },
      ],
      explanation: 'A questão separa os dois lifetimes: `a` e `b` estão vivos e são dangling ao mesmo tempo. `delete a` não fez nada com `a` nem com `b`; destruiu o objeto para o qual os dois apontavam.',
    },
    {
      id: 'm-order-of-death',
      kind: 'order',
      skill: 'trace',
      concepts: ['stack-frames', 'object-lifetime'],
      prompt: 'Ordene os objetos pelo instante em que o lifetime de cada um termina, do primeiro ao último.',
      code: {
        context: 'cpp-standard',
        code: code`
          int g_total = 0;

          void hit() {
              int damage = 10;
              {
                  int crit = damage * 2;
                  g_total = g_total + crit;
              }
              int* log = new int(g_total);
              delete log;
          }

          int main() {
              int rounds = 1;
              hit();
              return rounds;
          }
        `,
      },
      items: ['crit', 'o int criado por new', 'damage', 'rounds', 'g_total'],
      explanation: '`crit` morre no fecha-chaves do bloco interno; o `int` dinâmico, no `delete`; `damage`, quando `hit` retorna; `rounds`, quando `main` retorna; e `g_total`, que é estático, só depois de `main`. A ordem sai inteira da leitura do código — é isso que "destruição determinística" quer dizer.',
    },
    {
      id: 'm-investigate-hitch',
      kind: 'open',
      skill: 'investigate',
      concepts: ['memory-bugs', 'heap-allocation'],
      prompt: 'Um jogo dá pequenas travadas a cada onda de inimigos, e o uso de memória cresce cerca de 40 MB por hora de sessão. Descreva o seu plano de investigação: que hipóteses você levanta, em que ordem, que ferramenta usa para cada uma e que resultado confirmaria ou descartaria cada hipótese.',
      rubric: [
        'Separa os dois sintomas em hipóteses distintas: picos de frame (alocações em caminho quente) e crescimento contínuo (leak ou container que só cresce).',
        'Propõe medir antes de alterar código: profiler para localizar o pico no frame e uma ferramenta de memória para comparar dois instantes da sessão.',
        'Indica o que procurar no código apontado: `new` ou containers temporários dentro de laços por inimigo, caminhos de saída sem liberação, ponteiros sobrescritos.',
        'Diz como confirmar a correção: contagem de alocações por frame e curva de memória estável em uma sessão longa, e não apenas "parou de travar".',
        'Reconhece que os dois sintomas podem ter causas independentes.',
      ],
      modelAnswer:
        'São dois sintomas, e trato como duas hipóteses até prova em contrário. **Travadas:** suspeito de alocações concentradas no início da onda. Capturo uma sessão com o profiler (na Unreal, Unreal Insights), localizo os frames mais lentos e vejo que funções dominam; conto alocações por frame antes e durante a onda. Se o pico coincide com milhares de alocações em uma função chamada por inimigo, a hipótese está confirmada, e a correção é reutilizar buffers ou pré-alocar. Se o pico está em outro lugar (carregamento de assets, por exemplo), descarto. **Crescimento:** suspeito de leak ou de um container que nunca é esvaziado. Tiro duas fotografias da memória com meia hora de diferença (com o Memory Insights, ou com o comando de console de relatório de memória da engine) e comparo quais categorias cresceram. Com a categoria em mãos, procuro no código caminhos que saem sem liberar, ponteiros sobrescritos e listas que só recebem `Add`. Em C++ padrão, rodo os testes com um detector de leaks. Confirmo a correção com os mesmos instrumentos: alocações por frame dentro do orçamento durante a onda e curva de memória estável em uma sessão de duas horas.',
      explanation: 'O que se avalia é o método: hipóteses separadas, medição antes da mudança, e um critério objetivo para declarar o problema resolvido.',
    },
    {
      id: 'm-asan-report',
      kind: 'choice',
      skill: 'debug',
      concepts: ['memory-bugs'],
      prompt: 'Um relatório do AddressSanitizer diz: `heap-use-after-free`, com WRITE em `Inventory.cpp:41`, `freed by` em `Loot.cpp:88` e `previously allocated by` em `Loot.cpp:12`. Onde está o defeito?',
      options: [
        { text: 'Em `Inventory.cpp:41`: é a linha que executou a operação inválida', why: 'É onde o sintoma apareceu. Mas pode ser o `delete` que aconteceu cedo demais.' },
        { text: 'Em `Loot.cpp:88`: o `delete` não deveria ter sido feito', why: 'Talvez. Ou talvez o inventário não devesse ter guardado esse ponteiro.' },
        { text: 'O relatório mostra os três eventos, mas não diz qual está errado: o defeito é a regra de ownership que deixou um ponteiro em `Inventory` sobreviver a um objeto liberado por `Loot`', correct: true, why: 'É preciso decidir quem é o dono do objeto. Só então se sabe se o erro é liberar cedo ou guardar o ponteiro por tempo demais.' },
        { text: 'Em `Loot.cpp:12`: a alocação deveria ter sido feita na stack', why: 'Nada no relatório indica isso; o objeto precisava ser compartilhado entre dois sistemas.' },
      ],
      explanation: 'A ferramenta entrega fatos: onde nasceu, onde morreu, onde foi usado depois. A correção é uma decisão de projeto sobre lifetimes, e é comum que a linha a mudar não seja nenhuma das três.',
    },
    {
      id: 'm-count-leaks',
      kind: 'predict',
      skill: 'trace',
      concepts: ['heap-allocation', 'memory-bugs'],
      prompt: 'Quantos blocos do heap ainda estão vivos, e inalcançáveis, quando `main` chega ao fim?',
      code: {
        context: 'cpp-standard',
        code: code`
          void loadWave(int count) {
              int* buffer = new int[count];
              if (count > 3) {
                  return;
              }
              delete[] buffer;
          }

          int main() {
              for (int wave = 1; wave <= 6; ++wave) {
                  loadWave(wave);
              }
          }
        `,
      },
      accept: ['3', 'três', 'tres'],
      placeholder: 'um número',
      explanation: 'Para `count` igual a 4, 5 e 6, a função sai pelo `return` antecipado sem o `delete[]`: três blocos, com 15 `int` no total. As ondas pequenas, que são as que um teste rápido exercita, não vazam.',
    },
    {
      id: 'm-unreal-spawn',
      kind: 'choice',
      skill: 'explain',
      concepts: ['object-lifetime', 'storage-duration'],
      prompt: 'Em uma função de um Actor, o código faz `AEnemy* Enemy = GetWorld()->SpawnActor<AEnemy>(...);` e a função retorna sem guardar `Enemy` em lugar nenhum. O que acontece com o Actor criado?',
      options: [
        { text: 'Vaza: como em C++ padrão, sem o ponteiro ninguém consegue mais destruí-lo', why: 'O mundo mantém a própria lista de Actors; ele continua alcançável pela engine.' },
        { text: 'É destruído quando o ponteiro local sai de escopo', why: 'Um ponteiro comum não controla o lifetime do alvo, nem em C++ padrão nem na Unreal.' },
        { text: 'Continua no mundo. O ponteiro local morreu, mas o mundo referencia o Actor; para destruí-lo depois, será preciso encontrá-lo de novo ou ter guardado a referência', correct: true, why: 'O Actor só deixa de existir com `Destroy()` ou quando o nível é descarregado.' },
        { text: 'É coletado no próximo ciclo do garbage collector, porque nenhum `UPROPERTY` aponta para ele', why: 'Actors colocados no mundo são referenciados pelo nível, e isso basta para o coletor.' },
      ],
      explanation: 'O ponteiro local tem storage automático; o Actor segue o regime da engine. Perder o ponteiro não é um leak no sentido de C++, mas é perder o jeito fácil de falar com aquele Actor — por isso o spawner da aula guarda cada um em um array membro.',
    },
    {
      id: 'm-explain-to-ts-dev',
      kind: 'open',
      skill: 'explain',
      concepts: ['stack-frames', 'object-lifetime'],
      prompt: 'Um colega que vem de TypeScript mostra uma função C++ que devolve `&local` e argumenta: "Eu testei e imprime o valor certo, então está funcionando". Escreva a explicação que você daria a ele, usando o modelo de frames, de modo que ele consiga prever quando o programa vai falhar.',
      rubric: [
        'Explica que o local vive no frame da função e que o frame é liberado no retorno, sem que os bytes sejam apagados.',
        'Explica por que o valor certo aparece: nenhuma outra chamada reutilizou aquela região da stack ainda.',
        'Dá uma previsão verificável de falha: uma chamada de função entre o retorno e a leitura, outro nível de otimização ou outro compilador.',
        'Distingue "o programa produziu o valor esperado" de "o programa tem comportamento definido".',
        'Aponta a correção adequada (devolver por valor) e o motivo pelo qual a mesma construção é segura em TypeScript.',
      ],
      modelAnswer:
        'Em TypeScript, o objeto que você devolve vive no heap e o garbage collector o mantém enquanto houver referência. Em C++, `local` vive dentro do frame da função, na stack. Quando a função retorna, o frame é liberado: o stack pointer volta, e aquela região passa a ser espaço livre. Ninguém apaga os bytes, então, se você ler o endereço logo em seguida, o valor antigo ainda está lá — é por isso que o seu teste passou. Mas o lifetime do objeto acabou, e a próxima função chamada vai montar o frame dela exatamente ali. Faça o experimento: chame qualquer função, um `std::cout` por exemplo, entre receber o ponteiro e ler através dele; ou compile com otimização; ou troque de compilador (o GCC devolve `nullptr` nesse caso, e o programa cai). O resultado muda sem que a sua função mude. O programa não "funciona às vezes": ele não tem comportamento definido, e o valor certo é uma das coisas que podem acontecer. A correção é devolver o valor, não o endereço: a cópia sai da função antes de o frame desaparecer.',
      explanation: 'Uma boa resposta não diz apenas "é comportamento indefinido": ela dá ao colega um modelo com o qual ele consegue fazer previsões.',
    },
  ],

  summary: [
    'Todo objeto tem uma **storage duration**: automática (locais, morrem no fim do bloco), estática (globais e `static`, vivem o programa inteiro) ou dinâmica (`new`, vive até o `delete`). Ela é decidida pela forma de declarar, não pelo tipo.',
    'Cada chamada de função empilha um **stack frame** com endereço de retorno, parâmetros e locais. Reservar e liberar é mover o stack pointer: quase gratuito, determinístico, e sem limpar os bytes.',
    'O **heap** atende ao que precisa sobreviver à função ou tem tamanho decidido em execução. Cada `new` e cada `delete` é trabalho para o allocator; por isso código de jogo conta alocações por frame e reutiliza buffers.',
    '**Scope** é do nome, **storage** é a memória, **lifetime** é o intervalo em que há um objeto válido nela. Um endereço pode sair do scope e sobreviver ao lifetime.',
    'Um ponteiro e o objeto apontado têm lifetimes independentes. Ponteiro morre antes: **leak**. Objeto morre antes: **dangling pointer**; usá-lo é **use-after-free**, liberá-lo de novo é **double free**.',
    'Erros de memória são comportamento indefinido: podem "funcionar" por meses. A evidência de correção é o raciocínio sobre lifetimes, apoiado por warnings tratados como erros e pelo AddressSanitizer.',
    'A correção padrão para "devolver o endereço de um local" é **devolver por valor**. `new` e `delete` à mão são raros em C++ moderno; RAII e smart pointers, nas próximas aulas, automatizam a liberação.',
    'Na Unreal: structs `F` e tipos básicos seguem C++ padrão; objetos `U` e Actors são criados com `NewObject` e `SpawnActor` e têm o fim decidido pela engine. Nunca `new`/`delete` neles; use `IsValid` antes de confiar em um ponteiro.',
  ],

  flashcards: [
    {
      id: 'f-storage-durations',
      front: 'Quais são as três storage durations mais usadas e quando termina o lifetime em cada uma?',
      back: '**Automática**: no fim do bloco. **Estática**: depois de `main` retornar. **Dinâmica**: no `delete`, e só nele. (A quarta é `thread_local`.)',
      concepts: ['storage-duration'],
    },
    {
      id: 'f-frame-contents',
      front: 'O que há em um stack frame, e quanto custa criá-lo?',
      back: 'Endereço de retorno, parâmetros e locais da chamada. Criar é subtrair o tamanho do frame do stack pointer, uma vez, na entrada da função; destruir é somar de volta.',
      concepts: ['stack-frames'],
    },
    {
      id: 'f-return-clears',
      front: 'O que acontece com os bytes de um frame quando a função retorna?',
      back: 'Nada: continuam lá, abaixo do stack pointer, sem pertencer a nenhum objeto, até a próxima chamada escrever por cima.',
      concepts: ['stack-frames', 'object-lifetime'],
    },
    {
      id: 'f-new-delete',
      front: 'O que `new int(5)` cria? O que `delete p` altera?',
      back: '`new` cria um `int` no heap e devolve o endereço; a variável que o recebe é outro objeto, em geral na stack. `delete p` destrói o objeto apontado e devolve o bloco; **não** altera `p`.',
      concepts: ['heap-allocation'],
    },
    {
      id: 'f-scope-vs-lifetime',
      front: 'Scope × lifetime: qual é a diferença?',
      back: 'Scope é onde o **nome** pode ser usado no código-fonte (verificado pelo compilador). Lifetime é quando o **objeto** existe durante a execução. Um endereço pode sair do scope e durar mais que o objeto.',
      concepts: ['object-lifetime'],
    },
    {
      id: 'f-dangling',
      front: 'O que é um dangling pointer, e como ele nasce?',
      back: 'Um ponteiro que guarda o endereço de um objeto cujo lifetime acabou. Nasce ao devolver ou guardar o endereço de um local, ou quando outro caminho faz `delete` no objeto.',
      concepts: ['memory-bugs', 'object-lifetime'],
    },
    {
      id: 'f-leak',
      front: 'O que é um memory leak em C++, e por que testes de comportamento não o detectam?',
      back: 'Um bloco dinâmico vivo cujo último ponteiro foi perdido: é impossível liberá-lo. O programa produz os resultados corretos; só o consumo de memória cresce.',
      concepts: ['memory-bugs', 'heap-allocation'],
    },
    {
      id: 'f-uaf-symptom',
      front: 'Por que o sintoma de um use-after-free aparece longe da causa?',
      back: 'O allocator entrega o endereço liberado a um objeto novo. A escrita pelo ponteiro antigo corrompe esse objeto, que pertence a outro sistema e só será lido mais tarde.',
      concepts: ['memory-bugs'],
    },
    {
      id: 'f-per-frame',
      front: 'Por que código de jogo evita alocar por frame, e qual é a técnica básica para evitar?',
      back: 'Alocações somam trabalho, têm duração imprevisível (picos de frame) e espalham dados pela memória. Técnica básica: alocar uma vez e reutilizar (`reserve` e `clear`; na Unreal, um `TArray` membro com `Reset`).',
      concepts: ['heap-allocation'],
    },
    {
      id: 'f-unreal-regimes',
      front: 'Na Unreal, quem decide o fim do lifetime de um `FVector` local, de um `UObject` e de um Actor?',
      back: '`FVector`: o scope, como em C++ padrão. `UObject`: o garbage collector, quando não há mais referências que ele conheça. Actor: `Destroy()` marca o fim; a memória volta em uma coleta posterior.',
      concepts: ['object-lifetime', 'storage-duration'],
    },
    {
      id: 'f-asan-reads',
      front: 'Quais três eventos um relatório `heap-use-after-free` do AddressSanitizer mostra?',
      back: 'Onde o bloco foi usado depois de liberado, onde foi liberado (`freed by`) e onde foi alocado (`previously allocated by`), cada um com a pilha de chamadas.',
      concepts: ['memory-bugs'],
    },
  ],

  glossary: [
    {
      id: 'stack',
      term: 'Stack',
      pt: 'pilha',
      definition: 'Região de memória de cada thread em que vivem os frames das funções em execução. Cresce e encolhe com chamadas e retornos, apenas movendo o stack pointer.',
      usage: 'Small, short-lived objects belong on the stack.',
      aliases: ['call stack'],
      see: ['stack-frame', 'heap'],
    },
    {
      id: 'heap',
      term: 'Heap',
      definition: 'Região de memória administrada por um allocator, de onde saem os blocos pedidos com `new`. O padrão C++ a chama de free store.',
      usage: 'This function allocates on the heap every time it is called.',
      aliases: ['free store'],
      see: ['allocator', 'stack'],
    },
    {
      id: 'stack-frame',
      term: 'Stack frame',
      pt: 'frame',
      definition: 'O trecho da stack que pertence a uma chamada de função: endereço de retorno, parâmetros e variáveis locais. É criado na entrada da função e liberado no retorno.',
      usage: 'Each recursive call pushes a new stack frame.',
      aliases: ['frame', 'activation record'],
      see: ['stack'],
    },
    {
      id: 'storage-duration',
      term: 'Storage duration',
      definition: 'A regra que determina quando a memória de um objeto é obtida e liberada: automática (locais), estática (globais e `static`), dinâmica (`new`) ou de thread (`thread_local`).',
      usage: 'Local variables have automatic storage duration.',
      see: ['lifetime', 'static-storage'],
    },
    {
      id: 'lifetime',
      term: 'Lifetime',
      pt: 'tempo de vida',
      definition: 'O intervalo, durante a execução, em que um objeto existe e pode ser usado: começa quando a inicialização termina e acaba quando ele é destruído ou sua memória é liberada ou reutilizada.',
      usage: 'The reference must not be used after the lifetime of the object has ended.',
      see: ['scope', 'storage-duration'],
    },
    {
      id: 'scope',
      term: 'Scope',
      pt: 'escopo',
      definition: 'A região do código-fonte em que um nome é visível e pode ser usado. É verificado pelo compilador e não é o mesmo que lifetime, que é uma propriedade do objeto em tempo de execução.',
      usage: 'The variable goes out of scope at the closing brace.',
      see: ['lifetime'],
    },
    {
      id: 'dangling-pointer',
      term: 'Dangling pointer',
      pt: 'ponteiro pendurado',
      definition: 'Um ponteiro que guarda o endereço de um objeto cujo lifetime já terminou. Ler ou escrever através dele é comportamento indefinido.',
      usage: 'Returning the address of a local variable leaves the caller with a dangling pointer.',
      see: ['use-after-free', 'lifetime'],
    },
    {
      id: 'memory-leak',
      term: 'Memory leak',
      pt: 'vazamento de memória',
      definition: 'Memória dinâmica que continua alocada depois que o programa perdeu todos os meios de liberá-la, tipicamente porque o último ponteiro para o bloco morreu ou foi sobrescrito.',
      usage: 'The early return leaks the buffer.',
      aliases: ['leak'],
      see: ['heap'],
    },
    {
      id: 'use-after-free',
      term: 'Use-after-free',
      definition: 'Acesso a um bloco de memória dinâmica depois de ele ter sido liberado. Como o allocator pode entregar o mesmo endereço a outro objeto, costuma causar corrupção silenciosa em outro lugar do programa.',
      usage: 'The crash turned out to be a use-after-free in the inventory code.',
      aliases: ['UAF'],
      see: ['dangling-pointer', 'double-free'],
    },
    {
      id: 'double-free',
      term: 'Double free',
      definition: 'Liberar o mesmo bloco de memória duas vezes. É comportamento indefinido e tende a corromper as estruturas internas do allocator.',
      usage: 'Two owners deleting the same pointer results in a double free.',
      see: ['use-after-free'],
    },
    {
      id: 'allocator',
      term: 'Allocator',
      pt: 'alocador',
      definition: 'O código que administra regiões de memória e as reparte em blocos sob demanda. `new` e `delete` usam o allocator global; engines substituem ou complementam esse allocator por outros especializados.',
      usage: 'The engine routes all allocations through its own allocator.',
      see: ['heap'],
    },
    {
      id: 'garbage-collection',
      term: 'Garbage collection',
      pt: 'coleta de lixo',
      definition: 'Gerenciamento automático de memória em que um coletor encontra os objetos que não podem mais ser alcançados e os libera. C++ padrão não tem; a Unreal implementa um para os objetos derivados de UObject.',
      usage: 'Unreal relies on garbage collection for UObjects, not for plain C++ types.',
      aliases: ['GC', 'garbage collector'],
    },
    {
      id: 'stack-overflow',
      term: 'Stack overflow',
      pt: 'estouro de pilha',
      definition: 'Esgotamento da memória reservada para a stack de uma thread, causado por recursão profunda demais ou por locais grandes demais. O sistema operacional encerra o programa.',
      usage: 'Unbounded recursion on a deep hierarchy caused a stack overflow.',
      see: ['stack', 'stack-frame'],
    },
    {
      id: 'static-storage',
      term: 'Static storage',
      pt: 'armazenamento estático',
      definition: 'A memória dos objetos que existem durante todo o programa: variáveis globais e locais declaradas com `static`. É reservada quando o executável é carregado, fora da stack e do heap.',
      usage: 'A function-local static has static storage but block scope.',
      see: ['storage-duration'],
    },
  ],

  references: [
    { title: 'Storage class specifiers', url: 'https://en.cppreference.com/w/cpp/language/storage_duration', source: 'cppreference', note: 'As quatro storage durations e as regras de inicialização de variáveis estáticas.' },
    { title: 'Lifetime', url: 'https://en.cppreference.com/w/cpp/language/lifetime', source: 'cppreference', note: 'A definição formal de quando o lifetime de um objeto começa e termina.' },
    { title: 'new expression', url: 'https://en.cppreference.com/w/cpp/language/new', source: 'cppreference' },
    { title: 'delete expression', url: 'https://en.cppreference.com/w/cpp/language/delete', source: 'cppreference', note: 'Inclui a regra de que new[] casa com delete[].' },
    { title: 'Scope', url: 'https://en.cppreference.com/w/cpp/language/scope', source: 'cppreference' },
    { title: 'R: Resource management', url: 'https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines#s-resource', source: 'Core Guidelines', note: 'As diretrizes de ownership; R.11 recomenda evitar new e delete explícitos.' },
    { title: 'F.43: Never return a pointer or a reference to a local object', url: 'https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines#rf-dangle', source: 'Core Guidelines' },
    { title: 'AddressSanitizer', url: 'https://clang.llvm.org/docs/AddressSanitizer.html', source: 'Compilador', note: 'Documentação do Clang: o que é detectado e o custo típico.' },
    { title: 'AddressSanitizer (MSVC)', url: 'https://learn.microsoft.com/en-us/cpp/sanitizers/asan', source: 'Compilador' },
    { title: 'CRT debug heap details', url: 'https://learn.microsoft.com/en-us/cpp/c-runtime-library/crt-debug-heap-details', source: 'Compilador', note: 'Os padrões 0xCD, 0xDD e 0xFD do runtime de Debug da Microsoft.' },
    { title: '/STACK (Stack allocations)', url: 'https://learn.microsoft.com/en-us/cpp/build/reference/stack-stack-allocations', source: 'Compilador', note: 'O tamanho padrão de 1 MB e como alterá-lo.' },
    { title: 'Compiler Warning (level 1) C4172', url: 'https://learn.microsoft.com/en-us/cpp/error-messages/compiler-warnings/compiler-warning-level-1-c4172', source: 'Compilador' },
    { title: '/RTC (Run-time error checks)', url: 'https://learn.microsoft.com/en-us/cpp/build/reference/rtc-run-time-error-checks', source: 'Compilador', note: 'O que `/RTCs` faz com locais não inicializados: preenche com um valor diferente de zero.' },
    { title: 'Array Containers in Unreal Engine', url: epicDoc('array-containers-in-unreal-engine'), source: 'Epic', note: 'Slack, `Reset`, `Empty`, `Reserve` e `Shrink`: quando um `TArray` aloca e quando devolve memória.' },
    { title: 'UWorld::SpawnActor', url: epicDoc('API/Runtime/Engine/UWorld/SpawnActor'), source: 'Epic', note: 'Referência da API: as sobrecargas de `SpawnActor`.' },
    { title: 'Objects in Unreal Engine', url: epicDocs.objects, source: 'Epic' },
    { title: 'Unreal Object Handling', url: epicDocs.objectHandling, source: 'Epic', note: 'Garbage collection, criação e destruição de UObjects.' },
    { title: 'Actors in Unreal Engine', url: epicDocs.actors, source: 'Epic' },
    { title: 'Build Configurations Reference', url: epicDocs.buildConfigurations, source: 'Epic', note: 'O que é otimizado em DebugGame e em Development.' },
    { title: 'Unreal Insights', url: epicDocs.insights, source: 'Epic' },
  ],
};
