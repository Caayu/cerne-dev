import type { Lesson } from '../../schema';
import { code } from '../../helpers';
import { epicDocs } from '../../baseline';
import { BlueprintIsValidFigure, NullOffsetFigure, PointerStatesFigure, ThreeRelationsFigure } from './figures';

const GUIDELINES = 'https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines';

export const lesson: Lesson = {
  id: 'cpp-pointers-references',
  areaId: 'cpp-foundations',
  title: 'Ponteiros e referências',
  subtitle:
    'Valor, endereço e nome: as três formas de chegar a um objeto — e por que escolher entre elas é a primeira decisão de design de toda função em C++ e na Unreal.',
  tier: 'fundamental',
  layers: ['fundamentos', 'cpp-padrao', 'unreal', 'diagnostico'],
  duration: 90,
  objectives: [
    'Distinguir um objeto, o seu endereço e os nomes que dão acesso a ele, e ler `&`, `*` e `->` tanto em declarações quanto em expressões.',
    'Prever, para qualquer sequência de atribuições, o que altera o ponteiro e o que altera o objeto apontado.',
    'Explicar por que uma referência não pode ser reapontada nem ser nula, e o que isso significa para quem a recebe.',
    'Escolher entre valor, `const T&`, `T&` e `T*` para cada parâmetro de uma função e justificar a escolha.',
    'Ler `const` em declarações de ponteiros e referências e dizer exatamente o que cada forma proíbe.',
    'Classificar um ponteiro inválido (nulo, não inicializado, dangling) e diagnosticar um access violation pelo endereço da falha.',
    'Reconhecer as convenções da Unreal: ponteiros para UObjects, referências para structs, out-parameters e `IsValid`.',
  ],
  prerequisites: [
    {
      lessonId: 'cpp-stack-heap-lifetime',
      text: 'Stack, heap e lifetime: o que é um frame de função, quando um objeto nasce e morre, e a ideia de dangling pointer.',
    },
    { lessonId: 'cpp-types-memory', text: 'Tipos e memória: um objeto ocupa bytes em um endereço, e `sizeof` diz quantos.' },
  ],
  concepts: ['pointers', 'references', 'parameter-passing', 'const-basics', 'pointer-validity'],

  sections: [
    /* ---------------------------------------------------------------- */
    {
      id: 'problema',
      title: 'Dois bugs, uma causa',
      kind: 'problem',
      blocks: [
        {
          type: 'p',
          text: 'Você está prototipando combate. O veneno é uma função que recebe o personagem e desconta vida. Você a chama duas vezes e imprime o resultado:',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'poison.cpp',
          code: code`
            #include <iostream>

            struct Character {
                int health = 100;
                int stamina = 50;
            };

            void applyPoison(Character target) {
                target.health -= 10;
            }

            int main() {
                Character hero;
                applyPoison(hero);
                applyPoison(hero);
                std::cout << hero.health << '\n';   // imprime 100
            }
          `,
          highlight: [8],
        },
        {
          type: 'p',
          text: 'O programa compila sem um único warning (GCC com `-Wall -Wextra`), roda, e o herói continua com 100 de vida. Nenhuma linha está “errada” no sentido de TypeScript: a função recebe o personagem e altera um campo dele.',
        },
        {
          type: 'p',
          text: 'Um colega diz “passa por ponteiro”. Você troca o parâmetro para `Character* target`, o acesso para `target->health`, e funciona. Semanas depois, uma magia de área aplica veneno ao “alvo atual” do jogador. Quando não há alvo selecionado, o jogo fecha, e o depurador do Visual Studio para nesta linha com uma mensagem como esta:',
        },
        {
          type: 'code',
          context: 'output',
          title: 'Visual Studio — janela de exceção (redação aproximada; varia entre versões)',
          code: code`
            Exception thrown: read access violation.
            target was nullptr.
          `,
        },
        {
          type: 'p',
          text: 'Os dois bugs têm a mesma raiz. Em C++, **como** uma função recebe um objeto é uma decisão explícita de quem escreve a assinatura, com três respostas possíveis: uma cópia, o endereço, ou outro nome para o original. Em TypeScript essa decisão não existe — a linguagem a toma por você, de acordo com o tipo do valor. Aqui, enquanto você não a tomar conscientemente, vai tomá-la por acidente.',
        },
        {
          type: 'callout',
          tone: 'insight',
          title: 'As perguntas desta aula',
          text: 'Quando escrevo `f(x)`, a função trabalha sobre **o meu** `x` ou sobre outro objeto? E se é sobre o meu: o que garante que ele existe no momento em que a função o usa?',
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: 'intuicao',
      title: 'Valor, endereço e nome',
      kind: 'intuition',
      blocks: [
        {
          type: 'p',
          text: 'Das aulas anteriores: um objeto é uma região de bytes, com um tipo, em um endereço. Uma variável é um **nome** para um objeto. Quando um segundo trecho de código precisa trabalhar com esse objeto, só existem três coisas que você pode entregar a ele:',
        },
        {
          type: 'steps',
          items: [
            {
              title: 'Uma cópia do valor',
              text: '`int b = a;` cria um **segundo objeto**, com bytes próprios, inicializado com o valor do primeiro. A partir daí os dois são independentes.',
            },
            {
              title: 'O endereço',
              text: '`int* p = &a;` cria um objeto novo — um [[pointer|ponteiro]] — cujo valor é o endereço de `a`. Chega-se a `a` através dele, escrevendo `*p`. Mais tarde o ponteiro pode guardar outro endereço, ou nenhum.',
            },
            {
              title: 'Outro nome',
              text: '`int& r = a;` não cria objeto algum: `r` é uma [[reference|referência]], um segundo nome para o mesmo `a`. Tudo o que se faz com `r` se faz com `a`, para sempre.',
            },
          ],
        },
        {
          type: 'figure',
          render: ThreeRelationsFigure,
          wide: true,
          caption:
            'As três relações possíveis com um objeto. Repare no que existe na memória em cada caso: dois `int`, um `int` e um endereço, ou um único `int`.',
          simplified:
            'Os endereços são fictícios. A referência aparece sem armazenamento porque é assim que a linguagem a define; quando ela precisa atravessar uma chamada de função, os compiladores a implementam como um endereço, igual a um ponteiro.',
        },
        {
          type: 'p',
          text: 'Ponteiros e referências são as duas formas de [[indirection|indireção]] da linguagem: chegar a um objeto por um caminho que não é o seu nome original. O que as diferencia é a liberdade desse caminho — o ponteiro pode mudar de alvo e pode não ter alvo; a referência não pode nenhuma das duas coisas.',
        },
        {
          type: 'callout',
          tone: 'bridge',
          title: 'Ponte com TypeScript — e onde ela quebra',
          text: 'Em TypeScript, `const b = a` copia quando `a` é um `number` e compartilha quando `a` é um objeto: quem decide é o **tipo**. Uma variável de objeto em JavaScript é, na prática, um ponteiro que você nunca vê — `enemy.health` já segue o endereço, e `let e = enemy` copia só o endereço. Esse modelo ajuda a entender ponteiros, mas quebra em quatro lugares:',
          items: [
            'A decisão é de **cada declaração**, não do tipo. `Character b = a;` copia o struct inteiro, campo por campo. É isso que aconteceu com o veneno.',
            'C++ tem referência para **variável**. `int& r = a` faz dois nomes serem o mesmo `int` — algo que JavaScript não consegue expressar para um `number`.',
            'O endereço é um valor visível: pode ser guardado, comparado, impresso e até somado.',
            'Não existe garbage collector mantendo o objeto vivo porque alguém aponta para ele. Em JavaScript, ter a referência **garante** que o objeto existe. Em C++, ter o ponteiro não garante nada.',
          ],
        },
        {
          type: 'check',
          question: {
            id: 'check-struct-copy',
            kind: 'choice',
            skill: 'trace',
            concepts: ['parameter-passing'],
            prompt: '`a.health` vale 100. Depois destas duas linhas, quanto vale `a.health`?',
            code: {
              context: 'cpp-standard',
              code: code`
                Character b = a;
                b.health = 0;
              `,
            },
            options: [
              { text: '0', why: 'Seria assim em TypeScript, onde `b` e `a` apontariam para o mesmo objeto. Em C++, `Character b = a;` cria outro objeto.' },
              { text: '100', correct: true, why: '`b` é uma cópia completa de `a`. Alterar a cópia não toca o original.' },
              { text: 'O código não compila', why: 'Copiar um struct é permitido e é o comportamento padrão da inicialização.' },
            ],
            explanation:
              'Em C++, objetos de qualquer tipo — inclusive structs e classes — têm semântica de valor por padrão: inicializar um a partir de outro copia. Compartilhar exige pedir explicitamente, com `*` ou `&` na declaração.',
          },
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: 'modelo',
      title: 'Ponteiro: um objeto que guarda um endereço',
      kind: 'model',
      blocks: [
        {
          type: 'p',
          text: 'Dois operadores e um tipo bastam para quase tudo o que se faz com ponteiros.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          code: code`
            int health = 100;

            int* p = &health;   // p guarda o endereço de health
            *p = 90;            // escreve em health, através de p
            int copy = *p;      // lê health, através de p: copy == 90

            int armor = 30;
            p = &armor;         // p agora guarda outro endereço
            *p = 0;             // escreve em armor; health continua 90
          `,
          notes: [
            {
              line: 3,
              text: '`int*` é um tipo: “ponteiro para `int`”. `&health` aplica o operador [[address-of]], que produz o endereço do objeto. O resultado tem tipo `int*`, e por isso a inicialização é aceita.',
            },
            {
              line: 4,
              text: '`*p` é a [[dereference|desreferência]]: “o objeto cujo endereço está guardado em `p`”. À esquerda do `=`, é onde a escrita acontece.',
            },
            { line: 5, text: 'O mesmo `*p`, agora em uma leitura. Em nenhum momento o valor 90 foi copiado para dentro de `p`: ele continua guardando só um endereço.' },
            { line: 8, text: 'Atribuir a `p`, sem `*`, altera o **ponteiro**. Nenhum `int` foi tocado nesta linha.' },
            { line: 9, text: 'Mesma sintaxe da linha 4, outro objeto atingido. O efeito de `*p = …` depende de para onde `p` aponta **naquele instante**.' },
          ],
        },
        {
          type: 'callout',
          tone: 'insight',
          title: 'A regra de leitura',
          text: '`p = …` muda **para onde** o ponteiro aponta. `*p = …` muda **o objeto** apontado. Quase toda confusão com ponteiros começa em trocar uma pela outra.',
        },
        {
          type: 'table',
          head: ['Símbolo', 'Em uma declaração: faz parte do tipo', 'Em uma expressão: é um operador'],
          rows: [
            ['`*`', '`int* p` — `p` é um ponteiro para `int`', '`*p` — o objeto para o qual `p` aponta'],
            ['`&`', '`int& r` — `r` é uma referência para `int`', '`&x` — o endereço de `x`'],
          ],
          caption:
            'Dois símbolos, quatro significados. Quem decide é a posição: depois de um tipo, em uma declaração, o símbolo modifica o tipo; antes de um valor, em uma expressão, ele opera sobre o valor. (Entre dois valores, `*` ainda é multiplicação e `&` é o “e” bit a bit.)',
        },
        {
          type: 'p',
          text: 'Um ponteiro é um objeto como qualquer outro: tem tipo, tamanho, endereço próprio e lifetime. Nas plataformas de 64 bits em que a Unreal roda, `sizeof(int*)` é 8 — e é 8 também para `Character*`, por maior que `Character` seja. Esse número vem da plataforma; o padrão C++ não o fixa. O tipo apontado não muda o tamanho do ponteiro: ele diz ao compilador **quantos bytes ler** e **como interpretá-los** na hora de desreferenciar.',
        },
        { type: 'h', text: 'Ponteiro para struct: o operador ->' },
        {
          type: 'code',
          context: 'cpp-standard',
          code: code`
            struct Character {
                int health = 100;
                int stamina = 50;
            };

            Character hero;
            Character* target = &hero;

            (*target).health -= 10;   // desreferencia e depois acessa o membro
            target->health -= 10;     // exatamente a mesma coisa
          `,
          notes: [
            {
              line: 9,
              text: 'Os parênteses são obrigatórios: `.` tem precedência maior que `*`. Sem eles, `*target.health` tentaria acessar um membro do ponteiro, e o GCC responde `request for member health in target, which is of pointer type Character* (maybe you meant to use -> ?)`.',
            },
            {
              line: 10,
              text: '`a->b` é uma abreviação de `(*a).b`. Regra prática: use `.` quando o que está à esquerda **é** o objeto (ou uma referência para ele) e `->` quando é um **ponteiro** para ele.',
            },
          ],
        },
        {
          type: 'p',
          text: 'Em TypeScript só existe `.` porque só existe um jeito de chegar a um objeto. Em C++, o operador revela o que você tem na mão. Em código Unreal você verá `->` em quase toda linha, porque Actors e Components são sempre manipulados por ponteiro.',
        },
        { type: 'h', text: 'nullptr: o ponteiro que não aponta para nada' },
        {
          type: 'p',
          text: 'Um ponteiro pode não apontar para objeto algum. Esse estado tem um valor próprio, [[nullptr]], e é a única forma de invalidez que o código consegue **testar**.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          code: code`
            Character* target = nullptr;

            if (target != nullptr) {   // forma explícita
                target->health -= 10;
            }

            if (target) {              // forma idiomática
                target->health -= 10;
            }
          `,
          notes: [
            { line: 7, text: 'Em uma condição, um ponteiro converte para `bool`: nulo vira `false`, qualquer outro valor vira `true`. As duas formas geram o mesmo código; a segunda é a mais comum em código Unreal.' },
          ],
        },
        {
          type: 'p',
          text: 'Desreferenciar um ponteiro nulo é comportamento indefinido — a [[null-pointer-dereference]]. O padrão **não** promete um crash; quem costuma fornecê-lo é o sistema operacional, como veremos na seção sobre validade. `nullptr` existe desde C++11; código antigo usa `NULL` ou `0`, que são inteiros e criam ambiguidade em chamadas de funções sobrecarregadas. Use sempre `nullptr`.',
        },
        {
          type: 'callout',
          tone: 'pitfall',
          title: 'Ponteiro local sem inicializador não é nulo',
          text: '`int* p;` dentro de uma função contém os bytes que já estavam naquele pedaço da stack. Ler esse valor é comportamento indefinido, e o GCC só avisa (`p is used uninitialized`) nos casos que consegue enxergar. Inicialize sempre: `int* p = nullptr;`.',
        },
        { type: 'h', text: 'Referência: outro nome para um objeto que já existe' },
        {
          type: 'code',
          context: 'cpp-standard',
          code: code`
            int health = 100;
            int armor = 30;

            int& r = health;   // r é outro nome para health
            r = 90;            // health == 90
            r = armor;         // NÃO reaponta: copia o valor de armor para health
            r += 1;            // health == 31, armor == 30

            int* p = &r;       // &r é o endereço de health
          `,
          notes: [
            { line: 4, text: 'A inicialização é obrigatória. `int& r;` não compila: `r declared as reference but not initialized`.' },
            {
              line: 6,
              text: 'Não existe sintaxe para fazer `r` passar a nomear outra variável. Depois da inicialização, todo uso de `r` **é** um uso de `health` — inclusive à esquerda do `=`.',
            },
            { line: 9, text: 'Até `&r` e `sizeof(r)` se referem ao objeto nomeado, e não à referência. Não há como observar um “endereço da referência”.' },
          ],
        },
        {
          type: 'table',
          head: ['', 'Ponteiro `T*`', 'Referência `T&`'],
          rows: [
            ['O que é', 'Um objeto que guarda um endereço', 'Outro nome para um objeto que já existe'],
            ['Inicialização', 'Opcional na linguagem (inicialize sempre)', 'Obrigatória'],
            ['Trocar de alvo', 'Sim: `p = &outro;`', 'Nunca'],
            ['Representar “nenhum”', 'Sim: `nullptr`', 'Não: em um programa válido, não existe referência nula'],
            ['Chegar ao objeto', '`*p`, `p->membro`', '`r`, `r.membro` — sem sintaxe extra'],
            ['`sizeof`', 'O do ponteiro (8 em x86-64)', 'O do objeto referido'],
            ['Pode ficar dangling', 'Sim', 'Sim — e não há teste possível'],
            ['Aritmética, arrays', 'Sim', 'Não existem arrays de referências'],
          ],
        },
        {
          type: 'callout',
          tone: 'note',
          title: 'Por que a linguagem tem as duas',
          text: 'Use **referência** quando o objeto sempre existe e o vínculo não muda durante o uso; ela elimina, no tipo, duas classes de erro (nulo e reapontamento acidental). Use **ponteiro** quando “nenhum objeto” é uma resposta legítima, ou quando o alvo muda com o tempo — o “alvo atual” de um personagem é o exemplo clássico.',
        },
        {
          type: 'check',
          question: {
            id: 'check-pointer-or-pointee',
            kind: 'predict',
            skill: 'trace',
            concepts: ['pointers', 'references'],
            prompt: 'O que este trecho imprime? Acompanhe linha a linha: cada atribuição muda um ponteiro ou um `int`?',
            code: {
              context: 'cpp-standard',
              code: code`
                int a = 1;
                int b = 2;
                int* p = &a;
                int& r = b;

                *p = 5;
                p = &b;
                r = a;
                *p += 1;

                std::cout << a << ' ' << b << '\n';
              `,
            },
            accept: ['5 6', '5  6'],
            placeholder: 'dois números',
            explanation:
              '`*p = 5` escreve em `a` (5). `p = &b` só reaponta. `r = a` copia o valor de `a` para `b`, de quem `r` é outro nome (`b` = 5). `*p += 1` escreve em `b`, para onde `p` aponta agora (`b` = 6). Saída: `5 6`.',
          },
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: 'laboratorio',
      title: 'Laboratório: mude o ponteiro, mude o objeto',
      kind: 'lab',
      blocks: [
        {
          type: 'p',
          text: 'Na **Bancada**, cada botão acrescenta uma linha a um programa com dois `int`, um ponteiro `p` e uma referência `r`. Antes de cada clique, diga em voz alta o que vai mudar na memória: o conteúdo de `p`, ou o conteúdo de um `int`? Use também o bloco de escopo para deixar `p` apontando para uma variável que morreu — e veja que nada em `p` denuncia isso.',
        },
        {
          type: 'p',
          text: 'O modo **Chamada de função** antecipa a próxima seção: a mesma função recebendo o mesmo personagem de quatro formas. Passe por ele agora para formar a intuição e volte depois de ler sobre parâmetros.',
        },
        { type: 'lab', labId: 'pointer-bench' },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: 'parametros',
      title: 'Parâmetros: a decisão em cada assinatura',
      kind: 'deep',
      blocks: [
        {
          type: 'p',
          text: 'Passar um argumento é **inicializar o parâmetro** com ele. As regras são as das três declarações que você acabou de ver; por isso as formas de receber um objeto são exatamente estas:',
        },
        {
          type: 'table',
          head: ['Assinatura', 'O que a função recebe', 'Altera o objeto do chamador?', 'Aceita “nenhum”?', 'Use quando'],
          rows: [
            [
              '`void f(Character c)`',
              'Uma cópia, com lifetime próprio no frame da função ([[pass-by-value]])',
              'Não',
              'Não',
              'O tipo é barato de copiar (`int`, `float`, um ponteiro) ou a função precisa mesmo de uma cópia para trabalhar',
            ],
            [
              '`void f(const Character& c)`',
              'Outro nome para o objeto do chamador, somente leitura ([[const-reference]])',
              'Não',
              'Não',
              'Entrada de um tipo que não é barato de copiar. É o padrão para structs e classes',
            ],
            [
              '`void f(Character& c)`',
              'Outro nome para o objeto do chamador ([[pass-by-reference]])',
              'Sim',
              'Não',
              'A função existe para modificar o argumento, e ele sempre existe',
            ],
            ['`void f(Character* c)`', 'Uma cópia do endereço', 'Sim', 'Sim: `nullptr`', '“Nenhum objeto” é uma entrada legítima, e a função trata esse caso'],
            ['`void f(const Character* c)`', 'Uma cópia do endereço, somente leitura', 'Não', 'Sim', 'Entrada opcional'],
          ],
        },
        {
          type: 'p',
          text: `Essa tabela não é gosto pessoal: é o resumo de quatro regras das C++ Core Guidelines. [F.16](${GUIDELINES}#rf-in): parâmetros de entrada vão por valor quando a cópia é barata e por referência para \`const\` nos demais casos. [F.17](${GUIDELINES}#rf-inout): parâmetros de entrada e saída vão por referência não-const. [F.60](${GUIDELINES}#rf-ptr-ref): prefira \`T*\` a \`T&\` quando “sem argumento” é uma opção válida. [F.20](${GUIDELINES}#rf-out): para devolver um resultado, prefira o valor de retorno a um parâmetro de saída. Sobre “barato”, a F.16 dá a ordem de grandeza: até duas ou três palavras de máquina — 16 a 24 bytes em 64 bits.`,
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'As quatro formas em um módulo de combate',
          code: code`
            struct Character {
                int health = 100;
                int maxHealth = 100;
                int armor = 20;
            };

            // Entradas pequenas: por valor.
            int withArmor(int damage, int armor) {
                return damage > armor ? damage - armor : 0;
            }

            // Entrada de um struct, só leitura: referência para const.
            bool isAlive(const Character& c) {
                return c.health > 0;
            }

            // A função existe para modificar o argumento: referência.
            void heal(Character& c, int amount) {
                c.health += amount;
                if (c.health > c.maxHealth) c.health = c.maxHealth;
            }

            // "Nenhum alvo" é uma entrada válida: ponteiro, e a função trata o nulo.
            void healIfPresent(Character* target, int amount) {
                if (target == nullptr) return;
                heal(*target, amount);
            }
          `,
          notes: [
            {
              line: 13,
              text: 'Sem cópia, e o compilador rejeita qualquer escrita em `c`. Quem lê a chamada `isAlive(hero)` sabe, só pela assinatura, que `hero` sai intacto. (Com 12 bytes, este `Character` ainda caberia no “barato de copiar”; structs de gameplay crescem, e começar com `const&` evita reescrever assinaturas depois.)',
            },
            { line: 18, text: 'Sem `const`: a assinatura **anuncia** que o argumento será modificado.' },
            {
              line: 26,
              text: '`*target` transforma o ponteiro, já verificado, em uma referência para o objeto. É assim que se passa de “pode ser nulo” para “não é nulo”: uma vez, na fronteira, e daí em diante o tipo garante.',
            },
          ],
        },
        { type: 'h', text: 'O que se vê no ponto da chamada' },
        {
          type: 'compare',
          left: {
            label: 'Por referência',
            context: 'cpp-standard',
            code: code`
              heal(hero, 25);
            `,
          },
          right: {
            label: 'Por ponteiro',
            context: 'cpp-standard',
            code: code`
              healIfPresent(&hero, 25);
            `,
          },
          note: `Com referência, a chamada é idêntica a uma passagem por valor: só a assinatura diz que \`hero\` pode mudar. Com ponteiro, o \`&\` avisa o leitor no ponto da chamada. Esse é o argumento de quem prefere ponteiros para parâmetros de saída. O argumento contrário pesa mais: ponteiro admite nulo, e cada função passa a ter que decidir o que fazer com ele. As Core Guidelines e o [padrão de código da Epic](${epicDocs.codingStandard}) ficam com a referência — e a Epic compensa a perda de visibilidade com o prefixo \`Out\` no nome do parâmetro.`,
        },
        { type: 'h', text: 'Parâmetros de saída' },
        {
          type: 'p',
          text: 'Um [[out-parameter]] é um parâmetro por referência não-const (ou ponteiro) que a função usa só para **escrever** um resultado. Ele aparece quando o retorno já está ocupado — tipicamente por um `bool` de sucesso — e está por toda parte nas APIs da Unreal.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          code: code`
            // Devolve true se o golpe causa dano; o valor sai pelo terceiro parâmetro.
            bool computeDamage(const Character& attacker, const Character& defender, int& outDamage);

            int damage = 0;
            if (computeDamage(hero, goblin, damage)) {
                goblin.health -= damage;
            }
          `,
          notes: [{ line: 4, text: 'O chamador cria o objeto que vai receber o resultado e o entrega por referência. A função escreve nele.' }],
        },
        { type: 'h', text: 'Nunca devolva o endereço de uma variável local' },
        {
          type: 'code',
          context: 'cpp-standard',
          code: code`
            int& strongest(int a, int b) {
                int result = a > b ? a : b;
                return result;      // referência para um objeto que morre aqui
            }

            int* makeCounter() {
                int counter = 0;
                return &counter;    // idem, com ponteiro
            }
          `,
          highlight: [3, 8],
        },
        {
          type: 'p',
          text: '`result` e `counter` vivem no frame da função, e o frame acaba no `return`. O chamador recebe uma referência ou um ponteiro para memória que já não é de ninguém. Nestes dois casos diretos o GCC avisa — `reference to local variable result returned` e `address of local variable counter returned`, ambos sob `-Wreturn-local-addr` — e o MSVC emite o warning C4172. Basta uma indireção a mais para o aviso sumir, então não conte com ele. Devolver referência ou ponteiro é correto quando o objeto **vive mais que a chamada**: um parâmetro que chegou por referência, um elemento de um array que pertence ao chamador.',
        },
        {
          type: 'callout',
          tone: 'cost',
          title: 'O que cada forma custa',
          text: 'A escolha da assinatura também é uma escolha de custo:',
          items: [
            '**Por valor**: o custo é o da cópia — proporcional ao tamanho do objeto, e maior ainda quando copiar exige alocar memória, como em uma string. Em troca, a função trabalha em dados próprios, sem indireção.',
            '**Por referência ou ponteiro**: copia-se um endereço, em geral em um registrador. Em troca, cada acesso ao objeto passa por uma indireção: primeiro o endereço, depois a memória — que pode não estar no cache.',
            '**Aliasing**: quando uma função recebe duas referências, o compilador precisa supor que elas podem nomear o mesmo objeto, e recarrega valores da memória depois de cada escrita. É por isso que passar um `int` por `const int&` é pior, e não melhor, do que por valor.',
          ],
        },
        {
          type: 'check',
          question: {
            id: 'check-signature-inventory',
            kind: 'choice',
            skill: 'design',
            concepts: ['parameter-passing', 'const-basics'],
            prompt: '`struct Inventory { int slots[64]; };` ocupa 256 bytes. A função `countEmpty` conta quantos slots valem 0 e não altera nada. Qual assinatura expressa isso?',
            options: [
              { text: '`int countEmpty(Inventory inv)`', why: 'Funciona, mas copia 256 bytes a cada chamada sem necessidade.' },
              { text: '`int countEmpty(Inventory& inv)`', why: 'Não copia, mas anuncia que a função pode modificar o inventário — e recusa inventários `const`.' },
              { text: '`int countEmpty(const Inventory& inv)`', correct: true, why: 'Sem cópia, sem possibilidade de escrita, e aceita qualquer `Inventory`.' },
              { text: '`int countEmpty(Inventory* inv)`', why: 'Admite `nullptr` e permite escrita; nenhuma das duas coisas faz parte do contrato.' },
            ],
            explanation:
              'Entrada, somente leitura, de um tipo que não é barato de copiar: `const T&`. É a forma mais comum de parâmetro em código C++ de produção.',
          },
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: 'const',
      title: 'const: prometer que não vai escrever',
      kind: 'cpp',
      blocks: [
        {
          type: 'p',
          text: '`const` em um tipo é uma promessa verificada pelo compilador: “por este nome, ninguém escreve”. Com ponteiros há **dois** objetos envolvidos — o ponteiro e o apontado — e, portanto, dois lugares onde a promessa pode ser feita.',
        },
        {
          type: 'table',
          head: ['Declaração', 'Leia como', 'Reapontar: `p = &b;`', 'Escrever no alvo: `*p = 1;`'],
          rows: [
            ['`int* p`', 'ponteiro para `int`', 'compila', 'compila'],
            ['`const int* p`', 'ponteiro para `const int` — [[pointer-to-const]]', 'compila', '**não compila**'],
            ['`int* const p`', 'ponteiro `const` para `int` — [[const-pointer]]', '**não compila**', 'compila'],
            ['`const int* const p`', 'ponteiro `const` para `const int`', '**não compila**', '**não compila**'],
            ['`const int& r`', 'referência para `const int`', 'não se aplica: referências nunca reapontam', '**não compila**'],
          ],
        },
        {
          type: 'p',
          text: 'Para ler qualquer uma delas, comece pelo nome e ande **da direita para a esquerda**. `int* const p`: “`p` é um `const` ponteiro para `int`”. `const int* p`: “`p` é um ponteiro para `int` que é `const`”. O que está à esquerda do `*` descreve o objeto apontado; o que está à direita descreve o próprio ponteiro. (`const int*` e `int const*` são o mesmo tipo; a Epic e a maior parte da indústria escrevem o `const` na frente.)',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          code: code`
            int health = 100;
            const int* view = &health;    // por view, health é somente leitura

            // *view = 50;                // error: assignment of read-only location '* view'
            health = 50;                  // ok: health em si não é const
            std::cout << *view << '\n';   // imprime 50
          `,
          notes: [
            { line: 4, text: 'A mensagem é a do GCC. O erro acontece na compilação: a promessa não custa nada em tempo de execução.' },
            { line: 5, text: 'O objeto continua mutável por qualquer caminho que não tenha `const`.' },
          ],
        },
        {
          type: 'callout',
          tone: 'insight',
          title: 'const restringe o caminho, não o objeto',
          text: '`const int*` significa “**eu** não vou escrever através deste ponteiro”, e não “este `int` nunca muda”. Outro caminho, sem `const`, pode alterar o objeto — e quem lê por `view` verá a mudança.',
        },
        {
          type: 'p',
          text: 'Acrescentar `const` é uma conversão implícita: `int*` vira `const int*`, `Character&` vira `const Character&`. Remover não é. Daí uma consequência de design: uma função que recebe `const Character&` aceita **qualquer** `Character`, enquanto uma que recebe `Character&` recusa objetos `const`. Marcar como `const` tudo o que a função não modifica amplia quem pode chamá-la. Esse hábito tem nome: *const correctness*.',
        },
        { type: 'h', text: 'Referência para const aceita temporários' },
        {
          type: 'code',
          context: 'cpp-standard',
          code: code`
            int doubled(const int& x) { return x * 2; }
            void reset(int& x) { x = 0; }

            doubled(21);        // ok: a referência para const se liga ao valor temporário
            doubled(10 + 11);   // ok
            // reset(21);       // erro de compilação
          `,
          notes: [
            {
              line: 6,
              text: 'GCC: `cannot bind non-const lvalue reference of type int& to an rvalue of type int`. *Rvalue* é, por ora, “um valor temporário, sem nome”; o termo será estudado a fundo com move semantics.',
            },
          ],
        },
        {
          type: 'p',
          text: 'A linguagem proíbe o segundo caso porque escrever em um valor que desaparece ao fim da expressão é quase sempre um engano. O resultado prático é que `const T&` aceita tudo — variáveis, constantes, resultados de expressões e de outras funções —, mais um motivo para ser a forma padrão de entrada.',
        },
        { type: 'h', text: 'Ponteiros e arrays, o mínimo necessário' },
        {
          type: 'p',
          text: '`int xp[4]` declara um array: quatro `int` contíguos na memória. Somar um inteiro a um ponteiro — a [[pointer-arithmetic]] — não soma bytes: avança **elementos**. `p + 1` é o endereço do próximo `int`, 4 bytes adiante.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          code: code`
            int xp[4] = {10, 20, 30, 40};
            int* p = xp;    // o nome do array converte para ponteiro para o 1º elemento

            std::cout << *p << '\n';         // 10
            std::cout << *(p + 2) << '\n';   // 30
            std::cout << p[2] << '\n';       // 30: p[i] é, por definição, *(p + i)
          `,
        },
        {
          type: 'callout',
          tone: 'warning',
          title: 'Nada confere os limites',
          text: 'A aritmética só é válida dentro do mesmo array (mais a posição logo após o fim, que pode ser calculada mas não desreferenciada). Sair disso é comportamento indefinido, e nenhuma verificação acontece. É por isso que uma função que recebe `int*` para um array precisa receber também o tamanho — e que código novo usa tipos que carregam o tamanho junto: `std::span` em C++20, `TArray` e `TArrayView` na Unreal. Aritmética de ponteiros crua aparece em código de engine de baixo nível; em gameplay, quase nunca.',
        },
        {
          type: 'check',
          question: {
            id: 'check-const-binding',
            kind: 'choice',
            skill: 'read',
            concepts: ['const-basics'],
            prompt: 'O que acontece ao compilar este trecho?',
            code: {
              context: 'cpp-standard',
              code: code`
                void logHealth(Character& c) {
                    std::cout << c.health << '\n';
                }

                const Character boss{};
                logHealth(boss);
              `,
            },
            options: [
              { text: 'Compila e imprime 100.', why: 'A função não escreve em `c`, mas o compilador julga pela assinatura, não pelo corpo.' },
              {
                text: 'Não compila: `Character&` não pode se ligar a um objeto `const`.',
                correct: true,
                why: 'GCC: `binding reference of type Character& to const Character discards qualifiers`.',
              },
              { text: 'Compila, mas é comportamento indefinido.', why: 'A linguagem barra a conversão na compilação; não chega a existir um programa.' },
            ],
            explanation:
              'A função só lê, mas não declarou isso. A correção é na assinatura — `const Character& c` — e não no chamador. Um parâmetro de leitura sem `const` é um defeito de API que se espalha: obriga quem chama a abrir mão do próprio `const`.',
          },
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: 'validade',
      title: 'Validade: o ponteiro não sabe se o alvo existe',
      kind: 'debug',
      blocks: [
        {
          type: 'p',
          text: 'Um ponteiro é só um número. Nada nele registra se há um objeto vivo naquele endereço. Existem três formas de um ponteiro estar inválido, e o código só consegue detectar uma delas.',
        },
        {
          type: 'figure',
          render: PointerStatesFigure,
          wide: true,
          caption:
            'Os quatro estados de um ponteiro. Compare a primeira e a última colunas na linha `if (p)`: para o código, um ponteiro dangling é idêntico a um ponteiro válido.',
          simplified:
            'O resultado de usar um ponteiro inválido é comportamento indefinido em todos os casos; os rótulos descrevem o que costuma acontecer em Windows, Linux e consoles, não uma garantia da linguagem.',
        },
        {
          type: 'table',
          head: ['Estado', 'Como se chega nele', '`if (p)`', 'Usar `*p`'],
          rows: [
            ['Nulo', '`p = nullptr`, ou uma busca que não encontrou nada', '`false` — detectável', 'UB; na prática, falha imediata e fácil de diagnosticar'],
            ['Não inicializado', '`int* p;` local, sem inicializador', 'Ler `p` já é UB', 'UB; endereço imprevisível'],
            [
              'Dangling',
              'O objeto apontado morreu: fim de escopo, `delete`, Actor destruído',
              '`true` — **indistinguível** de um ponteiro válido',
              'UB; pode “funcionar”, corromper outro objeto ou falhar muito depois',
            ],
          ],
        },
        {
          type: 'p',
          text: 'Nulo é o estado **bom** de invalidez: é honesto. Daí a disciplina que você vai ver em todo código profissional — um ponteiro que não aponta para um objeto vivo deve valer `nullptr`. Inicialize com `nullptr`; e, quando o objeto morrer, anule quem apontava para ele (ou use um tipo que faça isso por você, como os que a Unreal oferece).',
        },
        { type: 'h', text: 'Lendo um access violation' },
        {
          type: 'p',
          text: 'Volte ao crash do início. No log de um jogo Unreal, a mesma falha aparece com o endereço que o processador tentou acessar:',
        },
        {
          type: 'code',
          context: 'output',
          title: 'Log de crash (Windows)',
          code: code`
            Unhandled Exception: EXCEPTION_ACCESS_VIOLATION reading address 0x0000000000000004
          `,
        },
        {
          type: 'p',
          text: 'O ponteiro era nulo, mas o endereço não é `0x0`. A explicação está no que `->` faz:',
        },
        {
          type: 'figure',
          render: NullOffsetFigure,
          wide: true,
          caption:
            '`target->stamina` significa “leia um `int` no endereço guardado em `target`, mais o offset de `stamina`”. Com `target` nulo, a conta dá 0 + 4.',
          simplified:
            'Offsets de um struct com quatro `int` de 4 bytes, sem padding. Em structs com tipos de tamanhos diferentes o compilador insere padding, e os offsets mudam.',
        },
        {
          type: 'callout',
          tone: 'insight',
          title: 'A leitura que você vai usar pelo resto da carreira',
          text: 'Um endereço de falha **pequeno** (`0x4`, `0x18`, `0x2B0`) quase sempre é “ponteiro nulo + offset do membro acessado”. Um endereço grande, com cara de endereço de verdade, aponta para um ponteiro dangling ou não inicializado.',
        },
        {
          type: 'callout',
          tone: 'simplification',
          title: 'Padrão × implementação',
          text: 'O padrão C++ diz apenas “comportamento indefinido”. O crash limpo é um serviço do sistema operacional e do hardware: a página de memória que contém o endereço 0 nunca é mapeada, então o acesso gera uma exceção. No Windows, a faixa mais baixa do espaço de endereços não é acessível a aplicações — tipicamente os primeiros 64 KB; o limite real da sua máquina é o campo `lpMinimumApplicationAddress` que [`GetSystemInfo`](https://learn.microsoft.com/en-us/windows/win32/api/sysinfoapi/ns-sysinfoapi-system_info) devolve. Duas consequências: um offset muito grande pode cair fora dessa faixa e **não** falhar; e o otimizador, autorizado pelo padrão a supor que UB não acontece, pode remover um `if (p)` que venha **depois** de uma desreferência de `p`.',
        },
        { type: 'h', text: 'Valores que o depurador mostra' },
        {
          type: 'table',
          head: ['Padrão de bytes', 'O que costuma significar'],
          rows: [
            ['`0xCCCCCCCC…`', 'Variável de stack não inicializada (MSVC, build Debug com `/RTC1`). Valor observado na prática: a documentação diz apenas “diferente de zero”'],
            ['`0xCDCDCDCD…`', 'Memória de heap alocada e ainda não inicializada (CRT de debug da Microsoft)'],
            ['`0xDDDDDDDD…`', 'Memória de heap já liberada (CRT de debug da Microsoft)'],
            ['`0xFEEEFEEE…`', 'Memória liberada e devolvida ao heap do Windows com o processo sob um depurador. Valor observado na prática; não está na documentação da Microsoft'],
          ],
          caption:
            'São convenções do runtime de debug da Microsoft, não do C++. `0xCD`, `0xDD` e `0xFD` (bordas de cada bloco) estão documentados em [CRT debug heap details](https://learn.microsoft.com/en-us/cpp/c-runtime-library/crt-debug-heap-details); os outros dois são conhecimento de campo. A Unreal usa alocadores próprios, e builds Development são otimizados: em um projeto Unreal, não espere encontrar esses padrões.',
        },
        { type: 'h', text: 'Ferramentas' },
        {
          type: 'list',
          items: [
            '**Depurador.** No momento do crash, as janelas *Locals* e *Autos* mostram qual ponteiro é nulo; a *Call Stack* mostra quem o passou. Suba os frames até encontrar onde o valor nasceu.',
            '**AddressSanitizer** (`-fsanitize=address` no GCC e no Clang, `/fsanitize=address` no MSVC). O compilador instrumenta cada acesso à memória e o programa passa a acusar uso de memória liberada no instante em que acontece, dizendo onde ela foi alocada e onde foi liberada. É a ferramenta para dangling pointers, que o depurador sozinho não revela.',
            '**Warnings do compilador.** `-Wall -Wextra` no GCC e no Clang, `/W4` no MSVC. Apanham os casos diretos de ponteiro não inicializado e de endereço de variável local devolvido.',
          ],
        },
        { type: 'h', text: 'Contrato ou verificação?' },
        {
          type: 'p',
          text: 'A reação natural depois do primeiro crash é pôr `if (p)` em toda linha. Isso **esconde** defeitos: a função retorna em silêncio e o sintoma aparece longe da causa. A pergunta certa, parâmetro por parâmetro, é: *nulo é uma entrada legítima aqui?*',
        },
        {
          type: 'list',
          items: [
            '**Sim** — um alvo opcional, uma busca que pode falhar. Receba ponteiro e trate o nulo de forma explícita, com um comportamento definido e documentado.',
            `**Não** — se chegar nulo, é bug de quem chamou. Prefira uma referência: o tipo passa a documentar o contrato. Se precisa ser ponteiro, **afirme** o contrato com uma assertion: \`assert(p != nullptr)\` em C++ padrão; \`check(Ptr)\` ou \`ensure(Ptr)\` na Unreal ([documentação](${epicDocs.asserts})). \`check\` interrompe a execução; \`ensure\` reporta o erro com a call stack e deixa o jogo continuar. Uma falha ruidosa, no lugar certo, vale mais que um retorno silencioso.`,
          ],
        },
        {
          type: 'check',
          question: {
            id: 'check-dangling-if',
            kind: 'choice',
            skill: 'debug',
            concepts: ['pointer-validity'],
            prompt: 'O que é verdade sobre este trecho?',
            code: {
              context: 'cpp-standard',
              code: code`
                int* p = nullptr;
                {
                    int temp = 99;
                    p = &temp;
                }
                if (p) {
                    std::cout << *p << '\n';
                }
              `,
            },
            options: [
              { text: 'O `if` protege o acesso: `p` volta a ser nulo quando `temp` é destruída.', why: 'Nada altera `p` quando o objeto apontado morre. Ele continua guardando o mesmo endereço.' },
              { text: 'O `if` passa e `*p` é comportamento indefinido.', correct: true, why: '`p` é não nulo e aponta para um objeto cujo lifetime acabou na chave de fechamento.' },
              { text: 'Imprime 99, garantidamente, porque a memória da stack ainda não foi reutilizada.', why: 'É o que costuma acontecer — e é exatamente o que faz esse bug passar em testes. Não há garantia alguma.' },
              { text: 'Não compila.', why: 'O compilador não rastreia lifetimes; o código é aceito.' },
            ],
            explanation:
              'Testar contra `nullptr` só detecta o estado nulo. Um ponteiro dangling é não nulo. A proteção contra ele não é um teste: é estrutura — garantir que nenhum ponteiro viva mais do que o objeto para o qual aponta.',
          },
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: 'na-unreal',
      title: 'Na Unreal: ponteiros para objetos, referências para dados',
      kind: 'unreal',
      blocks: [
        {
          type: 'p',
          text: 'A Unreal divide seus tipos em dois mundos, e a divisão é exatamente a desta aula. Tudo o que deriva de `UObject` — Actors, Components, assets; classes com prefixo `U` ou `A` — é criado e destruído pela engine e manipulado **sempre por ponteiro**: `AActor*`, `UStaticMeshComponent*`. Você nunca terá um `AActor` por valor. Já os tipos de dados — `FVector`, `FRotator`, `FHitResult`, `FString`; prefixo `F` — são structs comuns, passados por valor ou por `const&`.',
        },
        {
          type: 'code',
          context: 'unreal',
          title: 'TraceProbe.cpp',
          code: code`
            void ATraceProbe::BeginPlay()
            {
                Super::BeginPlay();

                const FVector Start = GetActorLocation();
                const FVector End = Start + GetActorForwardVector() * 1000.0;

                FHitResult Hit;
                const bool bHit = GetWorld()->LineTraceSingleByChannel(Hit, Start, End, ECC_Visibility);

                if (bHit)
                {
                    AActor* HitActor = Hit.GetActor();
                    if (IsValid(HitActor))
                    {
                        UE_LOG(LogTemp, Warning, TEXT("Trace atingiu: %s"), *HitActor->GetName());
                    }
                }
            }
          `,
          notes: [
            {
              line: 1,
              text: '`ATraceProbe::BeginPlay` — o `::` diz que a função pertence à classe `ATraceProbe`. Classes são assunto das próximas aulas; por ora, leia o corpo como o de uma função comum, que a engine chama quando o Actor entra em jogo.',
            },
            { line: 5, text: '`GetActorLocation()` devolve um `FVector` **por valor**: três `double`, 24 bytes.' },
            { line: 8, text: 'A struct mora no frame desta função. Ninguém a alocou na heap.' },
            {
              line: 9,
              text: 'A assinatura é `LineTraceSingleByChannel(FHitResult& OutHit, const FVector& Start, const FVector& End, ECollisionChannel TraceChannel, …)`: um out-parameter por referência (prefixo `Out`), duas entradas por `const&`, um enum por valor e um `bool` de retorno. `GetWorld()` devolve um `UWorld*` — daí o `->`.',
            },
            { line: 13, text: '`GetActor()` devolve `AActor*`, e pode devolver `nullptr`. Ponteiro, porque “nenhum” é uma resposta válida.' },
            { line: 14, text: '`IsValid` testa duas coisas: o ponteiro não é nulo **e** o objeto não está marcado para destruição.' },
            {
              line: 16,
              text: 'Este `*` **não** é uma desreferência de ponteiro. `GetName()` devolve um `FString` por valor, e `FString` define o operador `*` para devolver o `const TCHAR*` que o `%s` de `UE_LOG` espera. Mesmo símbolo, um quinto significado — desta vez definido pela biblioteca.',
            },
          ],
        },
        { type: 'h', text: 'if (Ptr) × IsValid(Ptr)' },
        {
          type: 'p',
          text: 'Quando você chama `Destroy()` em um Actor, ele não é liberado na hora: é retirado do mundo e marcado para destruição, e a memória só é recuperada mais tarde, pelo garbage collector. Nesse intervalo, um `AActor*` para ele é **não nulo** e aponta para memória ainda alocada — mas para um objeto que não deve mais ser usado. `if (Ptr)` passa. `IsValid(Ptr)` não. Para ponteiros de UObject que atravessam frames, o teste é `IsValid`.',
        },
        {
          type: 'p',
          text: `A engine vai além. Segundo a [documentação de Object Handling](${epicDocs.objectHandling}), quando um Actor ou Component é destruído, as referências a ele que são **visíveis para o sistema de reflexão** — ponteiros declarados com \`UPROPERTY()\` e os guardados em contêineres da engine, como \`TArray\` — são automaticamente anuladas. É a disciplina “ponteiro morto vale nulo” executada pela engine, e é a razão pela qual dangling pointers são raros em código Unreal bem escrito.`,
        },
        {
          type: 'callout',
          tone: 'pitfall',
          title: 'O ponteiro que a engine não enxerga',
          text: `Um membro \`AActor*\` cru, **sem** \`UPROPERTY()\`, é invisível para esse mecanismo: não é anulado quando o Actor morre e não o mantém vivo. É um dangling pointer de C++ puro, dentro de um projeto Unreal. Para membros, a [documentação](${epicDocs.objectPointers}) recomenda \`UPROPERTY()\` com \`TObjectPtr<T>\`; para variáveis locais e parâmetros, ponteiros crus continuam sendo o normal. O porquê completo fica para a aula sobre o modelo de objetos e o garbage collector — por enquanto, a regra é: **membro que aponta para UObject leva \`UPROPERTY()\`**.`,
        },
        { type: 'h', text: 'Cast: um ponteiro que pode voltar nulo' },
        {
          type: 'code',
          context: 'unreal',
          code: code`
            if (APawn* HitPawn = Cast<APawn>(HitActor))
            {
                // Aqui HitPawn é não nulo: o mesmo objeto, visto como APawn.
            }
          `,
          notes: [
            {
              line: 1,
              text: '`Cast<T>` devolve `nullptr` quando o objeto não é do tipo pedido (ou quando a entrada já era nula). Declarar a variável **dentro** da condição do `if` a inicializa, a testa e limita seu escopo ao bloco: o ponteiro só é visível onde é válido.',
            },
          ],
        },
        {
          type: 'callout',
          tone: 'unreal',
          title: 'Convenções da Epic que você já sabe ler',
          text: `Do [padrão de código da Epic](${epicDocs.codingStandard}) e do uso consistente na API:`,
          items: [
            'Parâmetros de saída por referência, com prefixo `Out`: `FHitResult& OutHit`, `TArray<AActor*>& OutActors`.',
            'Entradas de structs por `const&`: `const FVector& Start`, `const FString& Name`.',
            'UObjects por ponteiro: `AActor* Actor`; `const AActor* Actor` quando a função só lê.',
            'Um parâmetro `AActor*` pode chegar nulo, a menos que a função documente o contrário. Verifique, ou afirme com `check`.',
          ],
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: 'blueprint',
      title: 'No Blueprint: os mesmos ponteiros, sem asterisco',
      kind: 'blueprint',
      blocks: [
        {
          type: 'p',
          text: 'Uma variável de Blueprint do tipo *Actor → Object Reference* é um `AActor*` com outro nome. Cuidado com o vocabulário: o que o editor chama de “reference” é o que C++ chama de **ponteiro** — pode estar vazia (`None` é o `nullptr` do Blueprint) e pode ser reapontada com um nó `Set`.',
        },
        {
          type: 'figure',
          render: BlueprintIsValidFigure,
          wide: true,
          caption:
            'O equivalente a `if (IsValid(Target)) { Target->Destroy(); }`. O nó `Is Valid` desvia a execução quando a variável está vazia ou o objeto já foi destruído.',
          simplified: 'Desenho esquemático de um grafo, não uma captura do editor da Unreal.',
        },
        {
          type: 'p',
          text: 'A diferença está no que acontece quando você **não** verifica. O Blueprint não derruba o processo: a máquina virtual confere cada acesso e, se a variável está vazia, ignora aquele nó, registra um erro e segue em frente. Ao encerrar o Play In Editor, o Message Log mostra uma linha parecida com esta:',
        },
        {
          type: 'code',
          context: 'output',
          title: 'Message Log — PIE (redação aproximada; varia entre versões)',
          code: code`
            Blueprint Runtime Error: "Accessed None trying to read property Target".
          `,
        },
        {
          type: 'table',
          head: ['Conceito', 'C++', 'Blueprint'],
          rows: [
            ['Ponteiro para objeto', '`AActor* Target`', 'Variável *Object Reference* (pino azul)'],
            ['Nenhum objeto', '`nullptr`', '`None`'],
            ['Verificar', '`IsValid(Target)`', 'Nó `Is Valid` — há uma versão com pinos de execução e uma função pura que devolve `bool`'],
            ['Usar sem verificar', 'UB; em geral, crash', 'Erro “Accessed None” no log; o nó é ignorado e o grafo continua'],
            ['Parâmetro `const FVector& V`', 'Entrada por referência para const', 'Pino de entrada comum'],
            ['Parâmetro `FVector& OutV`', 'Out-parameter', 'Pino de **saída** do nó'],
            ['Parâmetro `UPARAM(ref) FVector& V`', 'Entrada e saída', 'Pino de entrada por referência (em forma de losango)'],
          ],
        },
        {
          type: 'p',
          text: `As três últimas linhas são a ponte prática entre os dois mundos. Quando uma função C++ é exposta ao Blueprint (assunto de uma aula próxima), um parâmetro por referência não-const vira um pino de **saída**: a engine o interpreta como out-parameter. Para dizer “é uma entrada, passada por referência”, existe o marcador \`UPARAM(ref)\` ([documentação de UFunctions](${epicDocs.functions})).`,
        },
        {
          type: 'callout',
          tone: 'pitfall',
          title: '“Accessed None” não é um aviso',
          text: 'Como o jogo não fecha, é fácil conviver com esse erro. Ele é o mesmo defeito do crash em C++ — uma lógica que supõe um objeto que não existe —, só que silencioso. Trate cada ocorrência como um bug: ou a variável deveria estar preenchida, ou o grafo deveria tratar o caso vazio.',
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: 'producao',
      title: 'Em produção: indireção tem preço, assinatura é contrato',
      kind: 'industry',
      blocks: [
        {
          type: 'p',
          text: 'A cada `->`, o processador precisa primeiro do endereço e só depois do conteúdo. Se o objeto apontado não está no cache, o acesso espera pela memória principal, e isso custa ordens de grandeza mais do que um acesso que acerta o cache. Um array de `Character` guarda os personagens lado a lado; um array de `Character*` guarda endereços de objetos espalhados pela heap, e percorrê-lo é saltar de um para outro — *pointer chasing*. Essa é a razão de fundo do design orientado a dados, que você estudará na área de performance. A semente fica plantada aqui: **ponteiro é flexibilidade paga com indireção**.',
        },
        {
          type: 'p',
          text: 'Em um code review de gameplay, a assinatura é a primeira coisa que se lê, porque é ela que diz o que a função promete. O que um revisor experiente procura:',
        },
        {
          type: 'list',
          items: [
            '`const` ausente em um parâmetro que só é lido.',
            'Cópia acidental de um struct grande — em um parâmetro por valor ou em uma variável local, como `FHitResult Copy = Hit;` onde bastava `const FHitResult& Ref = Hit;`.',
            'Ponteiro desreferenciado sem contrato visível: nem verificação, nem assertion, nem comentário dizendo quem garante que ele não é nulo.',
            'Ponteiro **guardado** além da chamada. Quem garante que o objeto vai viver tanto quanto o ponteiro?',
          ],
        },
        {
          type: 'p',
          text: 'A última pergunta — *quem é o dono deste objeto?* — não tem resposta com as ferramentas desta aula. Ponteiros crus e referências dizem **onde** o objeto está, e nada sobre quem o destrói. As próximas aulas (RAII, smart pointers, e depois o modelo de objetos da Unreal) existem para respondê-la.',
        },
        {
          type: 'callout',
          tone: 'english',
          title: 'Vocabulário de trabalho',
          text: 'Os termos que aparecem em reviews, crash reports e documentação:',
          items: [
            '**dereference** (ou *deref*) — “you are dereferencing a null pointer here”.',
            '**pointee** — o objeto apontado. **To reseat** — reapontar: “references cannot be reseated”.',
            '**pass by value / by reference / by const reference** — no dia a dia, “take it by const ref”.',
            '**out parameter**, **in-out parameter**.',
            '**null check**, **null pointer dereference**. Em crash reports: **access violation** (Windows) e **segmentation fault** ou *segfault* (Linux e sistemas derivados de Unix).',
            '**dangling pointer**, **use-after-free**.',
            '**const correctness** — “this getter is not const-correct”.',
          ],
        },
      ],
    },
  ],

  /* ------------------------------------------------------------------ */
  mistakes: [
    {
      title: 'Passar por valor quando a intenção era modificar',
      symptom: 'A função roda, não há erro nem warning, e o objeto do chamador não muda.',
      cause: 'Um parâmetro `Character target` é um objeto novo, inicializado com uma cópia do argumento. A função altera a cópia, que é destruída no retorno.',
      fix: 'Se a função existe para modificar o argumento, receba `Character&`. Se só lê, receba `const Character&` — assim uma escrita acidental vira erro de compilação.',
      code: {
        context: 'cpp-standard',
        code: code`
          void applyPoison(Character target) {   // cópia
              target.health -= 10;               // altera a cópia
          }
        `,
        highlight: [1],
      },
    },
    {
      title: 'Achar que `r = outro` reaponta a referência',
      symptom: 'Um objeto que “não deveria ter sido tocado” muda de valor; a referência continua nomeando o objeto antigo.',
      cause: 'Depois de inicializada, toda atribuição a uma referência é uma atribuição ao objeto referido. `r = outro` copia o valor de `outro` para ele.',
      fix: 'Se o alvo precisa mudar ao longo do tempo, a ferramenta é um ponteiro. Referência é para vínculos que duram do começo ao fim do escopo.',
      code: {
        context: 'cpp-standard',
        code: code`
          Character& current = hero;
          current = goblin;   // copia TODOS os campos de goblin para hero
        `,
        highlight: [2],
      },
    },
    {
      title: 'Desreferenciar antes de verificar',
      symptom: 'Crash por acesso inválido em uma função que “tem verificação de nulo”.',
      cause: 'A verificação vem depois do primeiro uso. Além de chegar tarde, ela pode ser removida pelo otimizador: como desreferenciar um ponteiro nulo é comportamento indefinido, o compilador pode concluir que, depois de `target->health`, `target` não é nulo.',
      fix: 'Verifique na primeira linha, antes de qualquer uso — ou receba uma referência e elimine a pergunta.',
      code: {
        context: 'cpp-standard',
        code: code`
          void applyPoison(Character* target) {
              int before = target->health;     // já desreferenciou
              if (target == nullptr) return;   // tarde demais
              target->health = before - 10;
          }
        `,
        highlight: [2, 3],
      },
    },
    {
      title: 'Devolver ponteiro ou referência para uma variável local',
      symptom: 'Valores absurdos, ou corretos “às vezes”; o comportamento muda entre Debug e Release, ou ao acrescentar uma chamada de função sem relação.',
      cause: 'A variável vive no frame da função, que deixa de existir no `return`. A memória é reaproveitada pela próxima chamada.',
      fix: 'Devolva por valor. Devolva referência ou ponteiro apenas para objetos que vivem mais que a chamada.',
    },
    {
      title: 'Confundir `const T*` com `T* const`',
      symptom: 'Um erro `assignment of read-only location` onde você esperava poder escrever — ou, pior, nenhum erro onde você esperava estar protegido.',
      cause: 'O `const` à esquerda do `*` protege o **objeto apontado**; à direita, protege o **ponteiro**. São promessas diferentes.',
      fix: 'Leia a declaração da direita para a esquerda a partir do nome. Para “não vou alterar o que me passaram”, a forma é `const T*` (ou `const T&`).',
    },
    {
      title: 'Declarar dois ponteiros com `int* a, b;`',
      symptom: 'Erro `invalid conversion from int* to int` ao atribuir um endereço à segunda variável.',
      cause: 'Na gramática de C++, o `*` pertence ao **nome** que vem a seguir, não ao tipo à esquerda. `int* a, b;` declara `a` como ponteiro e `b` como `int`.',
      fix: `Uma declaração por linha — regra das Core Guidelines ([ES.10](${GUIDELINES}#res-name-one)) e convenção em qualquer base de código profissional.`,
    },
    {
      title: 'Na Unreal: guardar um `AActor*` cru como membro',
      symptom: 'Crash intermitente, minutos depois de um Actor ser destruído. `if (Target)` passa; o acesso seguinte falha.',
      cause: 'Sem `UPROPERTY()`, o garbage collector não enxerga o ponteiro: não o anula quando o Actor é destruído e não considera que ele mantém o objeto vivo.',
      fix: 'Declare o membro com `UPROPERTY()` e use `IsValid` antes de acessar.',
      code: {
        context: 'unreal',
        code: code`
          UPROPERTY()
          TObjectPtr<AActor> Target;
        `,
      },
    },
  ],

  /* ------------------------------------------------------------------ */
  comprehension: [
    {
      id: 'c-trace-two-pointers',
      kind: 'predict',
      skill: 'trace',
      concepts: ['pointers'],
      prompt: 'O que este trecho imprime?',
      code: {
        context: 'cpp-standard',
        code: code`
          int a = 5;
          int b = 9;
          int* p = &a;
          int* q = p;

          *q += 1;
          q = &b;
          *q = *p;

          std::cout << a << ' ' << b << '\n';
        `,
      },
      accept: ['6 6', '6  6'],
      placeholder: 'dois números',
      explanation:
        '`int* q = p;` copia o **endereço**: os dois ponteiros apontam para `a`. `*q += 1` deixa `a` em 6. `q = &b` reaponta só `q`; `p` continua em `a`. `*q = *p` lê `a` (6) e escreve em `b`. Saída: `6 6`.',
    },
    {
      id: 'c-ref-assign',
      kind: 'choice',
      skill: 'trace',
      concepts: ['references'],
      prompt: 'Quais são os valores finais de `a` e de `b`?',
      code: {
        context: 'cpp-standard',
        code: code`
          int a = 10;
          int b = 20;
          int& r = a;
          r = b;
          r = 50;
        `,
      },
      options: [
        { text: '`a` = 10, `b` = 50', why: 'Pressupõe que `r = b` fez `r` passar a nomear `b`. Referências não reapontam.' },
        { text: '`a` = 50, `b` = 20', correct: true, why: '`r` é sempre `a`. `r = b` copiou 20 para `a`; `r = 50` escreveu 50 em `a`. `b` nunca foi alterado.' },
        { text: '`a` = 20, `b` = 50', why: 'A primeira atribuição foi interpretada corretamente, mas a segunda também escreve em `a`.' },
        { text: '`a` = 50, `b` = 50', why: 'Nenhuma linha escreve em `b`.' },
      ],
      explanation: 'Depois da declaração, `r` e `a` são intercambiáveis em qualquer expressão. Substitua mentalmente `r` por `a` e o trecho fica trivial.',
    },
    {
      id: 'c-who-can-modify',
      kind: 'multi',
      skill: 'read',
      concepts: ['parameter-passing', 'const-basics'],
      prompt: 'Com quais destas assinaturas a função `f` consegue alterar o `Character` do chamador?',
      options: [
        { text: '`void f(Character c)`', why: 'Recebe uma cópia.' },
        { text: '`void f(Character& c)`', correct: true, why: '`c` é outro nome para o objeto do chamador.' },
        { text: '`void f(const Character& c)`', why: 'Mesmo objeto, mas o caminho é somente leitura.' },
        { text: '`void f(Character* c)`', correct: true, why: 'Recebe o endereço e pode escrever com `c->`.' },
        { text: '`void f(const Character* c)`', why: 'Ponteiro para const: `c->health = 0` não compila.' },
        { text: '`void f(Character* const c)`', correct: true, why: 'O `const` está no ponteiro, não no alvo: `f` não pode reapontar `c`, mas pode escrever no objeto.' },
      ],
      explanation:
        'Duas perguntas resolvem qualquer assinatura: a função recebe o objeto original ou uma cópia? E o caminho até ele tem `const` do lado do objeto?',
    },
    {
      id: 'c-const-lines',
      kind: 'lines',
      skill: 'read',
      concepts: ['const-basics'],
      prompt: 'Marque todas as linhas que **não compilam**.',
      code: {
        context: 'cpp-standard',
        code: code`
          struct Character { int health = 100; };

          void inspect(const Character& c, const Character* p, Character* const q) {
              int h = c.health;
              c.health = 0;
              h = p->health;
              Character other;
              p = &other;
              q->health = h;
              q = &other;
              p->health = 1;
          }
        `,
      },
      correctLines: [5, 10, 11],
      explanation:
        'Linha 5: `c` é referência para const. Linha 10: `q` é um ponteiro const — não pode ser reapontado (mas a linha 9, que escreve no alvo, é válida). Linha 11: `p` aponta para const — não se escreve através dele (mas a linha 8, que o reaponta, é válida).',
    },
    {
      id: 'c-fault-address',
      kind: 'choice',
      skill: 'debug',
      concepts: ['pointer-validity'],
      prompt:
        'O jogo fecha com `EXCEPTION_ACCESS_VIOLATION reading address 0x0000000000000004` na linha `int s = Target->stamina;`. `Target` é um `Character*`, e `Character` tem dois `int`: `health` e, depois, `stamina`. Qual é a causa mais provável?',
      options: [
        { text: '`Target` é `nullptr`; 4 é o offset de `stamina` dentro do struct.', correct: true, why: 'Endereço nulo + offset do membro = endereço da falha.' },
        { text: '`Target` aponta para um personagem já destruído.', why: 'Um ponteiro dangling guarda um endereço antigo de verdade — um número grande, não 4.' },
        { text: '`stamina` vale 4, um valor inválido.', why: 'O número da mensagem é um endereço de memória, não o conteúdo de uma variável.' },
        { text: 'A stack estourou.', why: 'Um stack overflow é reportado como outra exceção, e em endereços próximos ao limite da stack.' },
      ],
      explanation:
        'Leia o endereço antes de qualquer outra coisa. Pequeno e compatível com o offset de um membro: ponteiro nulo. O próximo passo é subir a call stack e descobrir quem passou o nulo.',
    },
    {
      id: 'c-choose-signatures',
      kind: 'open',
      skill: 'design',
      concepts: ['parameter-passing', 'const-basics'],
      prompt:
        'Escreva a assinatura de cada função e justifique cada parâmetro em uma frase: (a) calcula a distância entre dois `Vec3` (três `double`); (b) aplica um buff de força a um personagem; (c) procura, em um array de inimigos, o mais próximo de uma posição — e pode não achar nenhum; (d) devolve o dobro de um `int`.',
      rubric: [
        'Em (a), recebe os dois `Vec3` por `const&` (ou justifica a passagem por valor pelo tamanho de 24 bytes) e devolve o resultado por valor.',
        'Em (b), recebe o personagem por referência não-const, porque a função existe para modificá-lo e ele sempre existe.',
        'Em (c), o **retorno** é um ponteiro (ou outro tipo que represente ausência), justificado por “pode não achar”; o array chega com seu tamanho.',
        'Em (d), recebe e devolve `int` por valor, e explica por que `const int&` não traria ganho.',
        'Usa `const` em tudo o que a função não modifica.',
      ],
      modelAnswer:
        '(a) `double distance(const Vec3& a, const Vec3& b);` — entradas somente leitura; 24 bytes está no limite do “barato”, e `const&` é a convenção para structs. (b) `void applyStrengthBuff(Character& c, int amount);` — a função existe para alterar o personagem, que sempre existe; a quantidade é um `int`, por valor. (c) `const Enemy* findNearest(const Enemy* enemies, int count, const Vec3& position);` — devolve ponteiro porque “nenhum” é resposta válida; aponta para const porque quem chama só vai consultar; o array vem com o tamanho porque um ponteiro não sabe quantos elementos tem. (d) `int twice(int x);` — copiar um `int` é mais barato que passar seu endereço e acessá-lo por indireção.',
      explanation:
        'Em cada parâmetro, três perguntas: a função precisa do objeto original? Vai modificá-lo? “Nenhum” é uma entrada (ou uma resposta) válida? As respostas escolhem a forma.',
    },
    {
      id: 'c-ref-to-parameter',
      kind: 'choice',
      skill: 'review',
      concepts: ['references', 'pointer-validity'],
      prompt: 'Um colega escreveu esta função e argumenta: “referência não pode ser nula, então é seguro”. O que é verdade?',
      code: {
        context: 'cpp-standard',
        code: code`
          int& maxOf(int a, int b) {
              int& bigger = a > b ? a : b;
              return bigger;
          }
        `,
      },
      options: [
        { text: 'Está correto: referências nunca são inválidas.', why: 'Referências não podem ser nulas, mas podem ficar dangling como qualquer ponteiro.' },
        { text: 'Não compila: uma função não pode devolver uma referência.', why: 'Pode — e é útil quando o objeto referido vive mais que a chamada.' },
        {
          text: 'Compila, e devolve uma referência para um parâmetro que morre no retorno: é uma referência dangling.',
          correct: true,
          why: '`a` e `b` são cópias que vivem no frame de `maxOf`. `bigger` nomeia uma delas.',
        },
        { text: 'Compila e devolve uma cópia do maior valor.', why: 'O tipo de retorno é `int&`: nenhuma cópia é feita.' },
      ],
      explanation:
        '“Não nula” não é “válida”. Com `-Wall -Wextra`, o GCC compila esta função sem nenhum aviso: a indireção pela variável `bigger` basta para esconder o problema. A correção é devolver `int` por valor — ou receber `int& a, int& b`, se a intenção é devolver um dos objetos do chamador.',
    },
  ],

  /* ------------------------------------------------------------------ */
  exercises: [
    {
      id: 'e-poison-by-value',
      title: 'O veneno que não envenena',
      kind: 'debug',
      target: 'cpp',
      concepts: ['parameter-passing', 'references', 'const-basics'],
      prompt:
        'Este é o bug do início da aula, em tamanho real. Compile e execute antes de mexer: o herói recebe quatro cargas de veneno e a saída mostra que nada aconteceu. Corrija **apenas as assinaturas** — o corpo das funções e o `main` estão certos.',
      requirements: [
        '`applyPoison` altera o personagem do chamador.',
        '`printStatus` não copia o personagem e não tem como alterá-lo.',
        '`main` continua exatamente como está.',
        'A saída é `80 4`, e o programa compila sem warnings.',
      ],
      starter: code`
        #include <iostream>

        struct Character {
            int health = 100;
            int poisonStacks = 0;
        };

        // Soma as cargas de veneno e desconta 5 de vida por carga recebida.
        // O chamador precisa enxergar as mudanças feitas aqui? Revise como o parâmetro
        // recebe o personagem.
        void applyPoison(Character target, int stacks) {
            target.poisonStacks += stacks;
            target.health -= 5 * stacks;
        }

        // Esta função só consulta. Escolha uma forma de receber que não duplique o
        // objeto nem permita alterá-lo.
        void printStatus(Character c) {
            std::cout << c.health << ' ' << c.poisonStacks << '\n';
        }

        int main() {
            Character hero;
            applyPoison(hero, 3);
            applyPoison(hero, 1);
            printStatus(hero);
        }
      `,
      expectedStdout: '80 4\n',
      hints: [
        'Quantos objetos `Character` existem durante a execução de `applyPoison(hero, 3)`? Use o modo “Chamada de função” do laboratório se precisar ver.',
        'Para que `target` seja o próprio `hero`, e não uma cópia, o que falta no tipo do parâmetro?',
        '`printStatus` só lê. Qual é a forma padrão de receber, sem copiar, um objeto que a função não vai modificar?',
      ],
      solution: {
        code: code`
          #include <iostream>

          struct Character {
              int health = 100;
              int poisonStacks = 0;
          };

          // Soma as cargas de veneno e desconta 5 de vida por carga recebida.
          // Referência não const: target é o próprio objeto do chamador. Por valor, a
          // função alteraria uma cópia descartada no retorno.
          void applyPoison(Character& target, int stacks) {
              // Acumula as cargas no herói original.
              target.poisonStacks += stacks;
              // Aplica 5 de dano para cada carga recebida nesta chamada.
              target.health -= 5 * stacks;
          }

          // Referência para const: nenhuma cópia, e o compilador impede escrita.
          void printStatus(const Character& c) {
              std::cout << c.health << ' ' << c.poisonStacks << '\n';
          }

          int main() {
              Character hero;
              // A chamada não muda de forma; a assinatura é que define a passagem.
              applyPoison(hero, 3);
              applyPoison(hero, 1);
              // Mostra o efeito acumulado das duas aplicações.
              printStatus(hero);
          }
        `,
        explanation:
          'Dois caracteres resolvem o bug: o `&` em `Character& target` faz o parâmetro ser outro nome para `hero`, em vez de uma cópia. Em `printStatus`, a cópia não causava erro de resultado — só trabalho desnecessário —, e `const Character&` elimina a cópia e ainda impede que alguém, no futuro, altere o personagem dentro de uma função que deveria apenas imprimi-lo. Repare que nenhuma chamada em `main` mudou: com referências, a decisão fica inteira na assinatura.',
        notes: [
          { line: 11, text: 'Referência não-const: a assinatura anuncia que o argumento será modificado.' },
          { line: 19, text: 'Referência para const: sem cópia, somente leitura.' },
        ],
      },
    },
    {
      id: 'e-find-weakest',
      title: 'Buscar um alvo que pode não existir',
      kind: 'implement',
      target: 'cpp',
      concepts: ['pointers', 'pointer-validity', 'const-basics'],
      prompt:
        'Implemente a seleção de alvo de uma habilidade de execução: ela procura o inimigo **vivo** com menos vida. Pode não haver nenhum — e esse caso faz parte do contrato, não é um erro. Escreva as duas funções sem alterar as assinaturas nem o `main`.',
      requirements: [
        '`findWeakest` devolve um ponteiro para o inimigo com menor `health` entre os que têm `health > 0`.',
        '`findWeakest` devolve `nullptr` quando `count` é 0 ou quando nenhum inimigo está vivo.',
        '`report` imprime `alvo: <id>` ou, sem alvo, `sem alvo` — e nunca desreferencia um ponteiro nulo.',
        'Nenhuma das funções modifica os inimigos (o `const` das assinaturas garante isso).',
      ],
      starter: code`
        #include <iostream>

        struct Enemy {
            int id = 0;
            int health = 0;
        };

        // Devolve um ponteiro para o inimigo VIVO (health > 0) com menor health.
        // Devolve nullptr se count for 0 ou se nenhum inimigo estiver vivo.
        const Enemy* findWeakest(const Enemy* enemies, int count) {
            // Defina o que a função responde enquanto nenhum inimigo serviu.

            // Visite os inimigos, respeitando a quantidade recebida.

            // Descarte quem não pode ser alvo segundo o contrato.

            // Decida quando o inimigo da vez substitui o escolhido até agora. Considere
            // a situação em que ainda não há escolhido.

            // Entregue a resposta construída (adapte o return abaixo).
            return nullptr;
        }

        // Imprime "alvo: <id>" ou, quando não há alvo, "sem alvo".
        void report(const Enemy* target) {
            // Trate primeiro a ausência de alvo, antes de qualquer acesso pelo ponteiro.

            // Havendo alvo, mostre o identificador dele no formato pedido.

        }

        int main() {
            Enemy wave[4] = {{1, 40}, {2, 0}, {3, 15}, {4, 60}};

            report(findWeakest(wave, 4));
            wave[2].health = 0;
            report(findWeakest(wave, 4));
            wave[0].health = 0;
            wave[3].health = 0;
            report(findWeakest(wave, 4));
            report(findWeakest(wave, 0));
        }
      `,
      expectedStdout: 'alvo: 3\nalvo: 1\nsem alvo\nsem alvo\n',
      hints: [
        'Comece com `const Enemy* weakest = nullptr;`. Esse valor inicial já é a resposta certa para “não achei ninguém”.',
        '`enemies[i]` é o i-ésimo inimigo; `&enemies[i]` é o endereço dele. O array pertence ao `main`, então devolver esse endereço é seguro.',
        'Ao comparar com o melhor candidato até agora, lembre que ele pode ainda ser nulo: teste `weakest == nullptr` **antes** de ler `weakest->health`.',
      ],
      solution: {
        code: code`
          #include <iostream>

          struct Enemy {
              int id = 0;
              int health = 0;
          };

          // Devolve um ponteiro para o inimigo VIVO (health > 0) com menor health.
          // Devolve nullptr se count for 0 ou se nenhum inimigo estiver vivo.
          const Enemy* findWeakest(const Enemy* enemies, int count) {
              // nullptr representa "ainda não há candidato" e já é a resposta correta para
              // lista vazia ou sem vivos.
              const Enemy* weakest = nullptr;
              // count limita o percurso: um ponteiro não carrega o tamanho do array.
              for (int i = 0; i < count; ++i) {
                  // Guarda o endereço do elemento original, sem copiar o inimigo.
                  const Enemy* candidate = &enemies[i];
                  // Mortos são ignorados.
                  if (candidate->health <= 0) continue;
                  // O curto-circuito de || evita desreferenciar weakest quando ele é nulo.
                  if (weakest == nullptr || candidate->health < weakest->health) {
                      // Só o ponteiro muda; nenhum inimigo é modificado.
                      weakest = candidate;
                  }
              }
              // O endereço continua válido porque o array pertence ao chamador.
              return weakest;
          }

          // Imprime "alvo: <id>" ou, quando não há alvo, "sem alvo".
          void report(const Enemy* target) {
              // Ausência de alvo é um caso previsto do contrato.
              if (target == nullptr) {
                  std::cout << "sem alvo\n";
                  return;
              }
              // Neste ponto o ponteiro é comprovadamente não nulo.
              std::cout << "alvo: " << target->id << '\n';
          }

          int main() {
              // O array vive em main durante todas as consultas.
              Enemy wave[4] = {{1, 40}, {2, 0}, {3, 15}, {4, 60}};

              report(findWeakest(wave, 4));
              wave[2].health = 0;
              report(findWeakest(wave, 4));
              wave[0].health = 0;
              wave[3].health = 0;
              report(findWeakest(wave, 4));
              report(findWeakest(wave, 0));
          }
        `,
        explanation:
          'O ponteiro `weakest` usa os dois poderes que uma referência não tem: começa sem alvo (`nullptr`) e é reapontado a cada candidato melhor. Na comparação, `weakest == nullptr ||` vem primeiro, e o operador `||` só avalia o lado direito quando o esquerdo é falso — por isso `weakest->health` nunca é lido com o ponteiro nulo. Devolver `&enemies[i]` é seguro porque o array vive no `main`, que continua vivo depois do retorno; devolver o endereço de uma variável local de `findWeakest` não seria. E os ponteiros que saem daqui valem apenas enquanto `wave` existir: quem os guarda herda essa responsabilidade.',
        notes: [
          { line: 13, text: 'Ponteiro para const que começa nulo: “ainda não achei ninguém”.' },
          { line: 21, text: 'A ordem importa: o teste de nulo protege a desreferência à direita do `||`.' },
          { line: 33, text: 'O caso sem alvo é tratado de forma explícita, antes de qualquer `->`.' },
        ],
      },
    },
    {
      id: 'e-review-signatures',
      title: 'Code review: três assinaturas erradas',
      kind: 'review',
      target: 'cpp',
      concepts: ['parameter-passing', 'const-basics', 'references'],
      prompt:
        'Este código chegou para o seu review. Ele não compila — e o erro de compilação é o **menor** dos três problemas: os outros dois são silenciosos. Leia as três funções, decida o que cada uma deveria prometer e corrija as assinaturas. Não altere corpos nem o `main`.',
      requirements: [
        '`attackPower` pode ser chamada com um `Stats` constante e não copia o argumento.',
        '`levelUp` altera o `Stats` do chamador.',
        '`swapStats` troca de fato os dois objetos do chamador.',
        'A saída é `32` na primeira linha e `48 36` na segunda.',
      ],
      starter: code`
        #include <iostream>

        struct Stats {
            int strength = 12;
            int agility = 8;
            int vitality = 15;
            int luck = 3;
        };

        // O que esta função promete ao chamador? Ela precisa poder modificar o que
        // recebe?
        int attackPower(Stats& s) {
            return s.strength * 2 + s.agility;
        }

        // O efeito desta função precisa sobreviver ao retorno?
        void levelUp(Stats s) {
            s.strength += 2;
            s.vitality += 3;
        }

        // Para uma troca ser observável, o que cada parâmetro precisa representar?
        void swapStats(Stats a, Stats b) {
            Stats temp = a;
            a = b;
            b = temp;
        }

        int main() {
            const Stats base{};
            std::cout << attackPower(base) << '\n';

            Stats hero;
            Stats rival;
            rival.strength = 20;

            levelUp(hero);
            swapStats(hero, rival);
            std::cout << attackPower(hero) << ' ' << attackPower(rival) << '\n';
        }
      `,
      expectedStdout: '32\n48 36\n',
      hints: [
        'Comece pelo erro que o compilador mostra. Ele reclama do chamador, mas o defeito está na assinatura de uma função que só lê.',
        'Depois de corrigir a compilação, execute. A segunda linha sai `32 48`. Quais duas funções “rodaram sem fazer nada”?',
        'Em `swapStats`, quantos objetos `Stats` existem durante a chamada? Para trocar os dois do chamador, `a` e `b` precisam **ser** esses objetos.',
      ],
      solution: {
        code: code`
          #include <iostream>

          struct Stats {
              int strength = 12;
              int agility = 8;
              int vitality = 15;
              int luck = 3;
          };

          // const& aceita objetos constantes, evita copiar os quatro inteiros e declara
          // que a função só lê.
          int attackPower(const Stats& s) {
              return s.strength * 2 + s.agility;
          }

          // Referência não const: o aumento é gravado no objeto do chamador.
          void levelUp(Stats& s) {
              s.strength += 2;
              s.vitality += 3;
          }

          // Duas referências ligam os parâmetros aos dois objetos originais.
          void swapStats(Stats& a, Stats& b) {
              // Cópia proposital: preserva o conteúdo de a antes de sobrescrevê-lo.
              Stats temp = a;
              // a passa a ter o conteúdo de b.
              a = b;
              // b recebe o conteúdo antigo de a, concluindo a troca.
              b = temp;
          }

          int main() {
              // Objeto constante: só pode ser passado a quem promete não alterar.
              const Stats base{};
              std::cout << attackPower(base) << '\n';

              Stats hero;
              Stats rival;
              rival.strength = 20;

              levelUp(hero);
              swapStats(hero, rival);
              std::cout << attackPower(hero) << ' ' << attackPower(rival) << '\n';
          }
        `,
        explanation:
          'Três assinaturas, três defeitos diferentes. `attackPower(Stats&)` só lê, mas não prometia isso — e por isso recusava o `base` constante; com `const Stats&` ela aceita qualquer `Stats`. `levelUp(Stats)` e `swapStats(Stats, Stats)` são o bug do veneno outra vez: trabalhavam em cópias. Note a assimetria que torna esse tipo de erro perigoso: falta de `const` é denunciada pelo compilador; falta de `&` não é denunciada por ninguém. Em `swapStats`, `Stats temp = a;` continua sendo uma cópia de verdade — e precisa ser, porque é ela que guarda o valor antigo durante a troca.',
        notes: [
          { line: 12, text: 'Entrada somente leitura: aceita objetos const e não copia.' },
          { line: 17, text: 'A função existe para modificar o argumento.' },
          { line: 23, text: 'Duas referências: `a` e `b` são os objetos do chamador.' },
        ],
      },
    },
  ],

  /* ------------------------------------------------------------------ */
  unrealTasks: [
    {
      id: 't-line-trace',
      env: 'unreal',
      title: 'Um line trace com out-parameter',
      goal: 'Escrever, compilar e executar código Unreal que usa as quatro formas de passagem em uma única chamada, e ler o resultado no log.',
      steps: [
        'No projeto C++ que você criou nas aulas anteriores, use **Tools → New C++ Class**, escolha **Actor** como classe base e dê o nome `TraceProbe`.',
        'Em `TraceProbe.cpp`, acrescente os includes e substitua o construtor e `BeginPlay` pelo código abaixo. Mantenha a função `Tick` que o template gerou: remover só a definição produziria o erro de linking da primeira aula.',
        'Feche o editor, compile pelo Visual Studio (**Build → Build Solution**) e abra o projeto de novo.',
        'Arraste um `TraceProbe` do Content Browser para o nível. Gire-o para que o eixo X (seta vermelha) aponte para uma parede ou um cubo a menos de 10 metros.',
        'Abra **Window → Output Log**, filtre por `LogTemp` e aperte **Play**. Observe a linha desenhada no mundo e a mensagem no log.',
        'Pare, gire o Actor para apontar para o céu e aperte **Play** de novo.',
      ],
      code: [
        {
          context: 'unreal',
          title: 'TraceProbe.cpp',
          code: code`
            #include "TraceProbe.h"
            #include "Components/SceneComponent.h"
            #include "DrawDebugHelpers.h"
            #include "Engine/World.h"

            ATraceProbe::ATraceProbe()
            {
                PrimaryActorTick.bCanEverTick = true;   // linha gerada pelo template
                RootComponent = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
            }

            void ATraceProbe::BeginPlay()
            {
                Super::BeginPlay();

                const FVector Start = GetActorLocation();
                const FVector End = Start + GetActorForwardVector() * 1000.0;

                FHitResult Hit;
                const bool bHit = GetWorld()->LineTraceSingleByChannel(Hit, Start, End, ECC_Visibility);

                DrawDebugLine(GetWorld(), Start, End, bHit ? FColor::Green : FColor::Red, false, 10.0f);

                AActor* HitActor = Hit.GetActor();
                UE_LOG(LogTemp, Warning, TEXT("Trace atingiu: %s"), *GetNameSafe(HitActor));
            }
          `,
          notes: [
            {
              line: 9,
              text: 'Dá ao Actor um componente raiz, para que ele tenha posição e rotação no nível. `CreateDefaultSubobject` devolve um `USceneComponent*`. Componentes têm aula própria; aqui, aceite a linha.',
            },
            { line: 17, text: 'A Unreal mede distâncias em centímetros: 1000 unidades são 10 metros.' },
            { line: 25, text: '`GetNameSafe` aceita um ponteiro nulo e devolve o texto `None` nesse caso — por isso não há `IsValid` aqui.' },
          ],
        },
      ],
      evidence: [
        'Com o probe apontado para um objeto, vi uma linha verde por 10 segundos e, no log, `Trace atingiu:` seguido do nome do Actor atingido.',
        'Com o probe apontado para o vazio, a linha ficou vermelha e o log mostrou `Trace atingiu: None`.',
        'Consigo dizer, para cada um dos quatro argumentos de `LineTraceSingleByChannel`, de que forma ele é passado e por quê.',
      ],
    },
    {
      id: 't-null-crash',
      env: 'unreal',
      title: 'Provocar e ler um acesso por ponteiro nulo',
      goal: 'Ver um null pointer dereference no depurador, localizar o ponteiro culpado pela call stack e corrigi-lo com a verificação certa.',
      steps: [
        'Salve o nível. Em `TraceProbe.cpp`, troque `*GetNameSafe(HitActor)` por `*HitActor->GetName()` — sem nenhuma verificação.',
        'Feche o editor. No Visual Studio, com a configuração **Development Editor**, inicie com **F5** (Start Debugging): o editor abre com o depurador anexado.',
        'Deixe o probe apontado para o vazio e aperte **Play**. O Visual Studio interrompe a execução.',
        'Leia a janela de exceção e anote o texto exato e o endereço. A parada pode acontecer um nível abaixo do seu código, dentro de `GetName`, com `this` nulo — `this` é o ponteiro para o objeto no qual a função foi chamada, e você o estudará com classes.',
        'Na janela **Call Stack**, clique no frame `ATraceProbe::BeginPlay`. Em **Locals**, confira o valor de `HitActor`. Se a variável aparecer como otimizada, repita com a configuração **DebugGame Editor**.',
        'Encerre com **Shift+F5**. Corrija: use `HitActor->GetName()` somente dentro de `if (IsValid(HitActor))` e registre outra mensagem no `else`. Compile e repita os dois cenários do exercício anterior.',
      ],
      evidence: [
        'Anotei o texto da exceção e o endereço da falha, e sei explicar por que ele é pequeno.',
        'Encontrei, pela call stack, a linha do meu código que desreferenciou o ponteiro nulo.',
        'A versão corrigida roda sem falhar nos dois cenários: com e sem objeto atingido.',
      ],
    },
    {
      id: 't-accessed-none',
      env: 'unreal',
      title: 'O mesmo defeito, em Blueprint',
      goal: 'Comparar como o Blueprint e o C++ reagem a um ponteiro de objeto vazio.',
      steps: [
        'No Content Browser, crie um **Blueprint Class** com base em **Actor**, chamado `BP_NoneProbe`.',
        'Crie uma variável `Target` do tipo **Actor → Object Reference** e marque **Instance Editable**. Não atribua valor.',
        'No Event Graph, ligue **Event BeginPlay** a um nó **Destroy Actor** cujo pino `Target` recebe a variável `Target`. Compile, ponha uma instância no nível, aperte **Play** e depois pare.',
        'Leia o erro no **Message Log** que se abre ao encerrar o jogo. Repare que o jogo não fechou.',
        'Insira o nó **Is Valid** (a versão com pinos de execução) entre o evento e `Destroy Actor`. Ligue a saída **Is Not Valid** a um **Print String**. Rode de novo: nenhum erro.',
        'Selecione a instância no nível e, no painel Details, atribua algum Actor da cena a `Target`. Rode: o Actor escolhido é destruído.',
      ],
      evidence: [
        'Vi no Message Log um erro de runtime do Blueprint do tipo “Accessed None”, citando a variável `Target`.',
        'Com `Is Valid`, o grafo trata os dois casos — variável vazia e variável preenchida — sem erro.',
        'Sei dizer, em uma frase, por que o mesmo defeito fecha o jogo em C++ e não em Blueprint.',
      ],
    },
    {
      id: 't-asan',
      env: 'toolchain',
      optional: true,
      title: 'AddressSanitizer: fazer um dangling pointer confessar',
      goal: 'Ver uma ferramenta acusar um uso de memória liberada que o programa, sozinho, deixaria passar.',
      steps: [
        'No **x64 Native Tools Command Prompt**, crie `uaf.cpp` com o código abaixo.',
        'Compile sem instrumentação e execute algumas vezes: `cl /EHsc uaf.cpp` e depois `uaf.exe`. Anote o que é impresso.',
        'Compile com o AddressSanitizer: `cl /EHsc /Zi /fsanitize=address uaf.cpp` e execute de novo.',
        'No relatório, localize três blocos: onde a leitura inválida aconteceu, onde a memória foi liberada e onde foi alocada.',
      ],
      code: [
        {
          context: 'cpp-standard',
          title: 'uaf.cpp',
          code: code`
            #include <iostream>

            int main() {
                int* p = new int(42);
                delete p;
                std::cout << *p << '\n';   // usa memória já liberada
            }
          `,
        },
      ],
      evidence: [
        'Sem instrumentação, o programa imprimiu algum número e terminou normalmente.',
        'Com o AddressSanitizer, a execução parou com um relatório `heap-use-after-free`.',
        'Identifiquei no relatório as linhas da leitura, do `delete` e do `new`.',
      ],
    },
  ],

  /* ------------------------------------------------------------------ */
  challenges: [
    {
      id: 'ch-pointer-to-pointer',
      title: 'Um ponteiro para um ponteiro',
      text: 'Escreva `void retarget(Enemy** slot, Enemy* candidate)`: se `candidate` não é nulo e tem menos vida que o inimigo apontado por `*slot` (ou se `*slot` é nulo), a função faz `*slot` apontar para `candidate`. Teste com um `Enemy* currentTarget` no `main`, passando `&currentTarget`. Depois reescreva a função como `void retarget(Enemy*& slot, Enemy* candidate)` e compare as duas versões e as duas chamadas. Explique por escrito, usando apenas o que esta aula ensinou, o que são `Enemy**` e `Enemy*&` — e por que nenhuma das duas é “sintaxe nova”.',
    },
    {
      id: 'ch-same-assembly',
      title: 'Referência e ponteiro no Assembly',
      text: 'No Compiler Explorer (godbolt.org), com `-O2`, escreva `int byRef(const Stats& s)` e `int byPtr(const Stats* s)`, ambas devolvendo `strength * 2 + agility`. Compare o código gerado. Depois acrescente `int byValue(Stats s)` e observe como o struct de 16 bytes chega à função; aumente o struct para 64 bytes e observe de novo. Registre o que viu e separe com cuidado: o que é garantia da linguagem, o que é a convenção de chamada da plataforma, e o que é decisão do otimizador.',
    },
    {
      id: 'ch-target-selector',
      title: 'Projeto aberto: o alvo que pode morrer',
      open: true,
      text: 'Projete e implemente, em C++ padrão e sem assistência de IA, um módulo `TargetSelector` para um combate por turnos: ele guarda o “alvo atual” de um personagem, que pode ser trocado, limpo e consultado. Os inimigos vivem em um array que pertence a outro módulo — e podem morrer, e o array pode ser reorganizado, entre uma consulta e outra. Compare pelo menos três representações para o alvo: um ponteiro cru, um índice no array, e um identificador com número de geração (o slot guarda um contador que aumenta toda vez que é reutilizado). Para cada uma, escreva um teste que mostre quando ela falha, ou explique por que não falha. Entregue o código, os testes e uma defesa de uma página: qual representação você escolheu, que garantias ela dá, quanto custa, e o que você exigiria do módulo dono do array. Esse é, em miniatura, o problema que os ponteiros fracos e o garbage collector da Unreal resolvem.',
    },
  ],

  /* ------------------------------------------------------------------ */
  mastery: [
    {
      id: 'm-three-ways-one-call',
      kind: 'predict',
      skill: 'trace',
      concepts: ['parameter-passing', 'pointers', 'references'],
      prompt: 'A mesma variável é passada de três formas na mesma chamada. O que o programa imprime?',
      code: {
        context: 'cpp-standard',
        code: code`
          void boost(int a, int& b, int* c) {
              a += 100;
              b += 10;
              *c += 1;
          }

          int main() {
              int x = 0;
              boost(x, x, &x);
              std::cout << x << '\n';
          }
        `,
      },
      accept: ['11'],
      placeholder: 'número',
      explanation:
        '`a` é uma cópia de `x`: os 100 somados a ela se perdem no retorno. `b` é outro nome para `x`: `x` passa a 10. `c` guarda o endereço de `x`: `*c += 1` leva `x` a 11. (O GCC, com `-Wextra`, chega a avisar: `parameter a set but not used`.)',
    },
    {
      id: 'm-find-defects',
      kind: 'lines',
      skill: 'debug',
      concepts: ['pointer-validity', 'parameter-passing'],
      prompt: 'Este módulo passa nos testes “na maioria das vezes”. Marque as duas linhas em que há comportamento indefinido — ou em que ele passa a ser possível.',
      code: {
        context: 'cpp-standard',
        title: 'boss.cpp',
        code: code`
          struct Enemy {
              int id = 0;
              int health = 0;
          };

          Enemy* findBoss(Enemy* enemies, int count) {
              for (int i = 0; i < count; ++i) {
                  if (enemies[i].id == 99) return &enemies[i];
              }
              return nullptr;
          }

          int* strongestHealth(Enemy* enemies, int count) {
              int best = 0;
              for (int i = 0; i < count; ++i) {
                  if (enemies[i].health > best) best = enemies[i].health;
              }
              return &best;
          }

          void enrage(Enemy* enemies, int count) {
              Enemy* boss = findBoss(enemies, count);
              boss->health *= 2;
          }
        `,
      },
      correctLines: [18, 23],
      explanation:
        'Linha 18: devolve o endereço de `best`, uma variável local que morre no retorno. Linha 23: `findBoss` devolve `nullptr` quando não há chefe na onda, e `enrage` desreferencia sem verificar. A linha 8 é uma distração: `&enemies[i]` é o endereço de um elemento do array do chamador, que continua vivo.',
    },
    {
      id: 'm-order-pointer-call',
      kind: 'order',
      skill: 'explain',
      concepts: ['parameter-passing', 'pointers'],
      prompt: 'Ordene o que acontece, do início ao fim, na chamada `healIfPresent(&hero, 25)` feita em `main`.',
      code: {
        context: 'cpp-standard',
        code: code`
          void healIfPresent(Character* target, int amount) {
              if (target == nullptr) return;
              target->health += amount;
          }
        `,
      },
      items: [
        'A expressão &hero é avaliada e produz o endereço de hero, um valor do tipo Character*',
        'Um frame é criado para healIfPresent, e o parâmetro target é inicializado com uma cópia desse endereço',
        'O valor guardado em target é comparado com nullptr',
        'O endereço do membro é calculado: valor de target mais o offset de health',
        'A soma é escrita na memória de hero, que está no frame de main',
        'A função retorna: target é destruído, e hero permanece alterado',
      ],
      explanation:
        'A passagem por ponteiro **é** uma passagem por valor — o valor copiado é um endereço. O objeto nunca sai do frame de `main`; a função o alcança por indireção.',
    },
    {
      id: 'm-review-api',
      kind: 'open',
      skill: 'review',
      concepts: ['parameter-passing', 'const-basics', 'pointer-validity'],
      prompt:
        'Um colega abriu um pull request com este header. Reescreva cada assinatura como você a aprovaria e justifique cada mudança em uma frase. Diga também quais funções **devem** continuar usando ponteiro, e por quê.',
      code: {
        context: 'cpp-standard',
        title: 'combat.h',
        code: code`
          bool isInRange(Character* a, Character* b, float range);
          void applyDamage(Character target, int amount);
          Character* findLowestHealth(Character* party, int count);
          int* currentHealth(Character& c);
          void describe(Character& c);
        `,
      },
      rubric: [
        '`isInRange` passa a receber `const Character&` nos dois personagens: só lê, e ambos sempre existem.',
        '`applyDamage` passa a receber `Character&`: por valor, a função alteraria uma cópia.',
        '`findLowestHealth` mantém o ponteiro no retorno (a busca pode não achar ninguém) e justifica isso; discute `const` no array e no retorno.',
        '`currentHealth` passa a devolver `int` por valor: não há razão para expor o endereço de um membro, e devolver ponteiro cria um problema de validade.',
        '`describe` passa a receber `const Character&`: só lê, e sem `const` recusa objetos constantes.',
        'Em algum ponto, distingue “nulo é entrada válida” de “nulo é bug do chamador”.',
      ],
      modelAnswer:
        '`bool isInRange(const Character& a, const Character& b, float range);` — a função só lê e não faz sentido medir distância até “ninguém”; com ponteiros, cada chamada teria de decidir o que fazer com nulo. `void applyDamage(Character& target, int amount);` — por valor, o dano seria aplicado a uma cópia e descartado. `const Character* findLowestHealth(const Character* party, int count);` — continua devolvendo ponteiro porque o grupo pode estar vazio ou morto, e “nenhum” precisa ser representável; o array é só lido, então ganha `const` (se o chamador precisar modificar o resultado, mantém-se a versão não-const, e isso deve ser uma decisão consciente). `int currentHealth(const Character& c);` — devolver `int*` expõe o endereço de um membro, obriga o chamador a desreferenciar e cria um ponteiro que pode sobreviver ao personagem; um `int` por valor não tem nenhum desses problemas. `void describe(const Character& c);` — descrever não modifica, e sem `const` a função não aceitaria um personagem constante.',
      explanation:
        'Um review de assinaturas é um review de contratos. As perguntas são sempre as mesmas: cópia ou original? Leitura ou escrita? Pode faltar? Por quanto tempo o que eu devolvo continua válido?',
    },
    {
      id: 'm-offset-from-address',
      kind: 'predict',
      skill: 'debug',
      concepts: ['pointer-validity'],
      prompt:
        'Um crash report diz `EXCEPTION_ACCESS_VIOLATION reading address 0x0000000000000010`. A linha indicada lê um membro por meio de um `Position*`. Qual membro estava sendo lido: `x`, `y` ou `z`?',
      code: {
        context: 'cpp-standard',
        code: code`
          struct Position {
              double x;
              double y;
              double z;
          };
        `,
      },
      accept: ['z', '.z', '->z', 'p->z'],
      placeholder: 'x, y ou z',
      explanation:
        '`0x10` é 16 em decimal. Cada `double` ocupa 8 bytes: `x` está no offset 0, `y` no 8 e `z` no 16. Ponteiro nulo + 16 = `0x10`. O endereço da falha diz não só que o ponteiro era nulo, mas qual membro o código tentou ler.',
    },
    {
      id: 'm-const-declaration',
      kind: 'choice',
      skill: 'read',
      concepts: ['const-basics', 'pointers'],
      prompt:
        'Uma IA de inimigo guarda o seu alvo. Ao longo do combate, ela pode passar a mirar em outro personagem, mas nunca deve alterar o personagem em que mira. Qual declaração expressa exatamente isso?',
      options: [
        { text: '`const Character* target`', correct: true, why: 'Ponteiro para const: pode ser reapontado, não permite escrever no alvo.' },
        { text: '`Character* const target`', why: 'O contrário do pedido: não pode ser reapontado, e permite alterar o personagem.' },
        { text: '`const Character& target`', why: 'Protege o personagem, mas uma referência nunca troca de alvo.' },
        { text: '`const Character* const target`', why: 'Protege o personagem, mas também proíbe trocar de alvo.' },
      ],
      explanation: 'Leia da direita para a esquerda: `target` é um ponteiro (reapontável) para um `Character` que é `const` (somente leitura por este caminho).',
    },
    {
      id: 'm-reference-facts',
      kind: 'multi',
      skill: 'explain',
      concepts: ['references'],
      prompt: 'Considere `int& r = a;`. Quais afirmações são verdadeiras?',
      options: [
        { text: 'A declaração não compilaria sem o inicializador.', correct: true, why: 'Uma referência precisa ser ligada a um objeto no momento em que é declarada.' },
        { text: '`&r == &a` é verdadeiro.', correct: true, why: 'O endereço de uma referência é o endereço do objeto que ela nomeia.' },
        { text: 'Depois de `r = b;`, `r` passa a ser outro nome para `b`.', why: 'A atribuição copia o valor de `b` para `a`. O vínculo não muda.' },
        { text: 'Se `a` for destruída antes de `r`, usar `r` é comportamento indefinido.', correct: true, why: 'Referências podem ficar dangling exatamente como ponteiros.' },
        { text: 'Antes de usar `r`, é prudente testar `if (&r != nullptr)`.', why: 'Em um programa válido uma referência nunca é nula; o compilador pode supor isso e remover o teste — o GCC avisa exatamente isso.' },
        { text: 'Em 64 bits, `sizeof(r)` é 8.', why: '`sizeof(r)` é o tamanho do objeto referido: aqui, o de um `int`.' },
      ],
      explanation:
        'Uma referência dá duas garantias — foi ligada a um objeto e nunca troca de alvo — e nenhuma sobre o lifetime desse objeto. Tudo o mais se aplica ao objeto nomeado, não à referência.',
    },
    {
      id: 'm-isvalid-window',
      kind: 'choice',
      skill: 'debug',
      concepts: ['pointer-validity'],
      prompt:
        'Em um projeto Unreal, `Target` é um `AActor*` válido. No frame 100, outro sistema chama `Target->Destroy()`. No frame 101, antes de qualquer coleta de lixo, seu código executa as duas verificações abaixo. Quais são os resultados?',
      code: {
        context: 'unreal',
        code: code`
          const bool bNotNull = (Target != nullptr);
          const bool bValid = IsValid(Target);
        `,
      },
      options: [
        { text: '`bNotNull` é `false` e `bValid` é `false`.', why: '`Destroy()` não altera os ponteiros que apontam para o Actor no momento da chamada.' },
        {
          text: '`bNotNull` é `true` e `bValid` é `false`.',
          correct: true,
          why: 'O ponteiro ainda guarda o endereço; o objeto está marcado para destruição, e é isso que `IsValid` consulta.',
        },
        { text: '`bNotNull` é `true` e `bValid` é `true`.', why: '`IsValid` existe justamente para detectar objetos marcados para destruição.' },
        { text: 'Ambas as linhas são comportamento indefinido.', why: 'A memória do Actor só é liberada na coleta de lixo; até lá, consultar seu estado é permitido.' },
      ],
      explanation:
        'Entre `Destroy()` e a coleta de lixo há uma janela em que o ponteiro é não nulo e o objeto não deve ser usado. `if (Target)` não a enxerga; `IsValid(Target)` sim.',
    },
    {
      id: 'm-pointer-arithmetic',
      kind: 'predict',
      skill: 'trace',
      concepts: ['pointers'],
      prompt: 'Aritmética de ponteiros sobre um array de experiência por nível. Qual é o número impresso?',
      code: {
        context: 'cpp-standard',
        code: code`
          int xp[4] = {10, 20, 30, 40};
          int* p = xp;

          p = p + 3;
          *p = *(p - 2) + xp[0];

          std::cout << xp[3] << '\n';
        `,
      },
      accept: ['30'],
      placeholder: 'número',
      explanation:
        '`p + 3` avança três **elementos**: `p` passa a apontar para `xp[3]`. `*(p - 2)` é `xp[1]`, que vale 20. Somado a `xp[0]` (10) dá 30, escrito em `xp[3]`.',
    },
  ],

  /* ------------------------------------------------------------------ */
  summary: [
    'Há três relações possíveis com um objeto: uma **cópia** (outro objeto), um **ponteiro** (um objeto que guarda o endereço) e uma **referência** (outro nome para o mesmo objeto).',
    '`p = …` muda para onde o ponteiro aponta; `*p = …` muda o objeto apontado. `a->b` é `(*a).b`.',
    'Uma referência precisa ser inicializada, nunca troca de alvo e não pode ser nula — mas pode ficar dangling, e nada permite testá-la.',
    'A assinatura é um contrato: valor para tipos baratos, `const T&` para entradas, `T&` para o que a função modifica, `T*` quando “nenhum” é uma entrada válida.',
    '`const` à esquerda do `*` protege o objeto apontado; à direita, protege o ponteiro. `const` restringe um caminho, não o objeto.',
    'Só o estado **nulo** é detectável. Um ponteiro dangling passa em qualquer `if`; a defesa é estrutural — nenhum ponteiro deve viver mais que o seu alvo.',
    'Um access violation em endereço pequeno é “ponteiro nulo + offset do membro”. O crash vem do sistema operacional; para a linguagem, é só comportamento indefinido.',
    'Na Unreal: UObjects por ponteiro, structs por valor ou `const&`, saídas por referência com prefixo `Out`, e `IsValid` em vez de `if (Ptr)` para objetos que podem ter sido destruídos.',
  ],

  /* ------------------------------------------------------------------ */
  flashcards: [
    {
      id: 'f-pointer',
      front: 'O que é um ponteiro?',
      back: 'Um objeto cujo valor é o endereço de outro objeto. Tem tipo (`T*`), tamanho próprio (8 bytes em x86-64) e pode ser reapontado ou valer `nullptr`.',
      concepts: ['pointers'],
    },
    {
      id: 'f-p-vs-star-p',
      front: 'Qual é a diferença entre `p = &b;` e `*p = b;`?',
      back: 'A primeira altera o **ponteiro**: ele passa a guardar o endereço de `b`. A segunda altera o **objeto apontado**: ele recebe uma cópia do valor de `b`.',
      concepts: ['pointers'],
    },
    {
      id: 'f-arrow',
      front: 'O que significa `target->health`?',
      back: '`(*target).health`: desreferencia o ponteiro e acessa o membro. Use `.` quando tem o objeto ou uma referência; `->` quando tem um ponteiro.',
      concepts: ['pointers'],
    },
    {
      id: 'f-reference-rules',
      front: 'Quais são as três regras de uma referência?',
      back: 'Precisa ser inicializada na declaração; nunca passa a nomear outro objeto (`r = x` copia o valor); não pode ser nula em um programa válido.',
      concepts: ['references'],
    },
    {
      id: 'f-param-table',
      front: 'Como escolher a forma de um parâmetro?',
      back: 'Barato de copiar: por valor. Entrada cara: `const T&`. A função modifica o argumento: `T&`. “Nenhum” é uma entrada válida: `T*` (ou `const T*`).',
      concepts: ['parameter-passing'],
    },
    {
      id: 'f-by-value-bug',
      front: 'Uma função altera um campo do parâmetro e o chamador não vê a mudança. Qual é a causa?',
      back: 'O parâmetro foi recebido por valor: a função alterou uma cópia. A correção é receber `T&`.',
      concepts: ['parameter-passing'],
    },
    {
      id: 'f-const-sides',
      front: '`const int* p` × `int* const p`',
      back: '`const int* p`: não se escreve no alvo através de `p`, mas `p` pode ser reapontado. `int* const p`: `p` não pode ser reapontado, mas o alvo pode ser alterado. Leia da direita para a esquerda.',
      concepts: ['const-basics'],
    },
    {
      id: 'f-const-path',
      front: 'Um `const int*` garante que o `int` não muda?',
      back: 'Não. Garante que ninguém escreve **por aquele caminho**. O objeto pode ser alterado por outro nome ou outro ponteiro sem `const`.',
      concepts: ['const-basics'],
    },
    {
      id: 'f-invalid-states',
      front: 'Quais são os três estados inválidos de um ponteiro, e qual deles é detectável?',
      back: 'Nulo, não inicializado e dangling. Só o nulo é detectável com `if (p)`. Um dangling é não nulo e idêntico a um ponteiro válido.',
      concepts: ['pointer-validity'],
    },
    {
      id: 'f-small-address',
      front: 'Crash “reading address 0x0000000000000018”. O que isso sugere?',
      back: 'Um ponteiro nulo usado para acessar um membro que fica no offset 0x18 (24) do objeto: endereço nulo + offset.',
      concepts: ['pointer-validity'],
    },
    {
      id: 'f-isvalid',
      front: 'Na Unreal, quando `if (Ptr)` não basta?',
      back: 'Quando o UObject pode ter sido destruído: entre `Destroy()` e a coleta de lixo o ponteiro é não nulo. `IsValid(Ptr)` testa nulo **e** “marcado para destruição”.',
      concepts: ['pointer-validity'],
    },
    {
      id: 'f-out-param',
      front: 'O que é um out-parameter, e como a Unreal o sinaliza?',
      back: 'Um parâmetro por referência não-const usado para devolver um resultado, como `FHitResult& OutHit`. A convenção da Epic é o prefixo `Out`; em Blueprint ele vira um pino de saída.',
      concepts: ['parameter-passing'],
    },
  ],

  /* ------------------------------------------------------------------ */
  glossary: [
    {
      id: 'pointer',
      term: 'Pointer',
      pt: 'ponteiro',
      definition: 'Um objeto cujo valor é o endereço de outro objeto. Seu tipo, `T*`, diz como interpretar a memória apontada.',
      usage: 'Store a pointer to the current target, and check it before every use.',
      see: ['dereference', 'nullptr', 'reference'],
    },
    {
      id: 'reference',
      term: 'Reference',
      pt: 'referência',
      definition: 'Outro nome para um objeto que já existe. É ligada na declaração, nunca troca de alvo e não pode ser nula em um programa válido.',
      usage: 'Take the inventory by reference so we do not copy it.',
      see: ['pointer', 'const-reference', 'pass-by-reference'],
    },
    {
      id: 'dereference',
      term: 'Dereference',
      pt: 'desreferenciar',
      definition: 'Acessar o objeto cujo endereço está guardado em um ponteiro, com `*p` ou `p->membro`.',
      usage: 'You are dereferencing the pointer before the null check.',
      aliases: ['deref', 'desreferência'],
      see: ['pointer', 'null-pointer-dereference'],
    },
    {
      id: 'address-of',
      term: 'Address-of operator',
      pt: 'operador de endereço',
      definition: 'O operador `&` aplicado a um objeto em uma expressão: `&x` produz o endereço de `x`, com tipo “ponteiro para o tipo de `x`”.',
      usage: 'Use the address-of operator to pass the variable to a function that takes a pointer.',
      see: ['pointer'],
    },
    {
      id: 'nullptr',
      term: 'nullptr',
      pt: 'ponteiro nulo',
      definition: 'O valor de um ponteiro que não aponta para objeto algum. É o único estado inválido que o código consegue testar.',
      usage: 'The function returns nullptr when no enemy is in range.',
      aliases: ['null pointer', 'null'],
      see: ['null-pointer-dereference'],
    },
    {
      id: 'indirection',
      term: 'Indirection',
      pt: 'indireção',
      definition: 'Chegar a um objeto por meio de um endereço, em vez de pelo seu nome. Cada nível de indireção é um acesso extra à memória.',
      usage: 'Storing the structs inline removes one level of indirection.',
      see: ['pointer', 'reference'],
    },
    {
      id: 'pass-by-value',
      term: 'Pass by value',
      pt: 'passagem por valor',
      definition: 'O parâmetro é um objeto novo, inicializado com uma cópia do argumento. Alterações feitas pela função não chegam ao chamador.',
      usage: 'Small types like int and float are passed by value.',
      see: ['pass-by-reference'],
    },
    {
      id: 'pass-by-reference',
      term: 'Pass by reference',
      pt: 'passagem por referência',
      definition: 'O parâmetro é outro nome para o objeto do chamador: nada é copiado, e a função opera sobre o original.',
      usage: 'Pass the character by reference if the function needs to modify it.',
      see: ['pass-by-value', 'const-reference', 'out-parameter'],
    },
    {
      id: 'const-reference',
      term: 'Const reference',
      pt: 'referência para const',
      definition: 'Uma referência pela qual não se pode escrever: `const T&`. É a forma padrão de receber, sem cópia, uma entrada que a função só lê.',
      usage: 'Take the string by const reference.',
      aliases: ['const ref', 'reference to const'],
      see: ['reference', 'pass-by-reference'],
    },
    {
      id: 'pointer-to-const',
      term: 'Pointer to const',
      pt: 'ponteiro para const',
      definition: 'Um ponteiro pelo qual não se pode alterar o objeto apontado: `const T*`. O próprio ponteiro ainda pode ser reapontado.',
      usage: 'The getter returns a pointer to const, so callers cannot modify the component.',
      see: ['const-pointer'],
    },
    {
      id: 'const-pointer',
      term: 'Const pointer',
      pt: 'ponteiro const',
      definition: 'Um ponteiro que não pode ser reapontado depois de inicializado: `T* const`. O objeto apontado ainda pode ser alterado através dele.',
      usage: 'A const pointer must be initialized when it is declared.',
      see: ['pointer-to-const'],
    },
    {
      id: 'null-pointer-dereference',
      term: 'Null pointer dereference',
      pt: 'desreferência de ponteiro nulo',
      definition: 'Usar `*p` ou `p->` com `p` nulo. É comportamento indefinido; nos sistemas operacionais comuns, o resultado típico é o encerramento do processo por acesso inválido.',
      usage: 'The crash is a null pointer dereference in the targeting code.',
      aliases: ['null deref'],
      see: ['nullptr', 'dereference'],
    },
    {
      id: 'out-parameter',
      term: 'Out parameter',
      pt: 'parâmetro de saída',
      definition: 'Um parâmetro, por referência não-const ou por ponteiro, que a função usa para devolver um resultado ao chamador.',
      usage: 'The trace function fills the hit result through an out parameter.',
      aliases: ['output parameter'],
      see: ['pass-by-reference'],
    },
    {
      id: 'pointer-arithmetic',
      term: 'Pointer arithmetic',
      pt: 'aritmética de ponteiros',
      definition: 'Somar ou subtrair inteiros de um ponteiro para percorrer um array. A unidade é o elemento, não o byte: `p + 1` avança `sizeof(T)` bytes.',
      usage: 'Avoid raw pointer arithmetic in gameplay code; use an array view instead.',
      see: ['pointer'],
    },
  ],

  /* ------------------------------------------------------------------ */
  references: [
    { title: 'Pointer declaration', url: 'https://en.cppreference.com/w/cpp/language/pointer', source: 'cppreference', note: 'Ponteiros para objetos, ponteiro nulo, conversões e aritmética.' },
    { title: 'Reference declaration', url: 'https://en.cppreference.com/w/cpp/language/reference', source: 'cppreference', note: 'Regras de ligação, inclusive a de temporários a referências para const.' },
    { title: 'cv (const and volatile) type qualifiers', url: 'https://en.cppreference.com/w/cpp/language/cv', source: 'cppreference' },
    { title: 'nullptr, the pointer literal', url: 'https://en.cppreference.com/w/cpp/language/nullptr', source: 'cppreference' },
    {
      title: 'F: Functions and parameter passing (F.15–F.21, F.60)',
      url: `${GUIDELINES}#s-functions`,
      source: 'Core Guidelines',
      note: 'A origem da tabela de formas de passagem desta aula.',
    },
    { title: 'AddressSanitizer', url: 'https://learn.microsoft.com/en-us/cpp/sanitizers/asan', source: 'Compilador', note: 'Como ativar e ler os relatórios no MSVC.' },
    { title: 'CRT debug heap details', url: 'https://learn.microsoft.com/en-us/cpp/c-runtime-library/crt-debug-heap-details', source: 'Compilador', note: 'Os padrões 0xCD, 0xDD e 0xFD do runtime de Debug da Microsoft.' },
    { title: '/RTC (Run-time error checks)', url: 'https://learn.microsoft.com/en-us/cpp/build/reference/rtc-run-time-error-checks', source: 'Compilador', note: 'O preenchimento de locais não inicializados em builds de Debug.' },
    { title: 'Epic C++ Coding Standard', url: epicDocs.codingStandard, source: 'Epic', note: 'Convenções de const, de ponteiros e do prefixo Out.' },
    { title: 'Unreal Object Handling', url: epicDocs.objectHandling, source: 'Epic', note: 'Anulação automática de referências a Actors e Components destruídos.' },
    { title: 'Object Pointers', url: epicDocs.objectPointers, source: 'Epic', note: 'Quando usar `TObjectPtr` e quando usar ponteiros crus.' },
    { title: 'Asserts', url: epicDocs.asserts, source: 'Epic', note: '`check`, `verify` e `ensure`.' },
  ],
};
