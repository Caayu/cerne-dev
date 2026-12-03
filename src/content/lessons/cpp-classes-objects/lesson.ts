import type { Lesson } from '../../schema';
import { code } from '../../helpers';
import { epicDocs } from '../../baseline';
import { BlueprintParentCallFigure, DerivedLayoutFigure, ObjectModelFigure, VtableFigure } from './figures';

export const lesson: Lesson = {
  id: 'cpp-classes-objects',
  areaId: 'cpp-foundations',
  title: 'Classes, objetos e ciclo de vida',
  subtitle:
    'De um punhado de bytes a um tipo que protege o próprio estado: invariantes, construção e destruição determinísticas, composição, herança e o mecanismo real por trás de virtual.',
  tier: 'fundamental',
  layers: ['fundamentos', 'cpp-padrao', 'custos', 'unreal', 'tradeoffs'],
  duration: 110,
  objectives: [
    'Projetar uma classe que mantém um invariante e justificar o que é público e o que é privado.',
    'Prever a ordem exata de construção e destruição de um objeto com bases e membros, e de vários objetos em escopos aninhados.',
    'Escolher entre composição e herança para uma relação entre tipos e descrever o layout de memória resultante.',
    'Explicar como uma chamada virtual é resolvida (vptr, vtable, chamada indireta), quanto custa e quando esse custo importa.',
    'Diagnosticar destrutor não virtual, object slicing, override ausente e chamada virtual dentro de construtor.',
    'Ler uma classe de gameplay da Unreal: prefixos, Super, BeginPlay e Tick, e o que não pertence ao construtor.',
  ],
  prerequisites: [
    { lessonId: 'cpp-pointers-references', text: 'Ponteiros e referências: o tipo de um ponteiro, `&`, `->` e passagem por referência.' },
    { lessonId: 'cpp-stack-heap-lifetime', text: 'Stack, heap e lifetime: quando um objeto automático deixa de existir e o que `new` e `delete` fazem.' },
    { lessonId: 'cpp-types-memory', text: 'Tipos e memória: `sizeof`, alinhamento e padding.' },
  ],
  concepts: ['classes-encapsulation', 'constructors-destructors', 'composition-inheritance', 'virtual-dispatch'],

  sections: [
    {
      id: 'problema',
      title: 'Dois defeitos que o compilador aceita',
      kind: 'problem',
      blocks: [
        {
          type: 'p',
          text: 'O protótipo de combate começou com o tipo mais simples possível: um agregado de dois inteiros, que qualquer função recebe por referência e altera.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'combat.cpp',
          code: code`
            struct Character {
                int health = 100;
                int maxHealth = 100;
            };

            void applyPoison(Character& target)  { target.health -= 30; }
            void applyPotion(Character& target)  { target.health += 50; }
            void applyFall(Character& target, int height) { target.health -= height * 4; }
          `,
          highlight: [2],
          notes: [
            { line: 2, text: 'Qualquer função do programa pode ler e escrever este campo. Não existe um lugar que você possa abrir para ver todas as formas de a vida mudar.' },
          ],
        },
        {
          type: 'p',
          text: 'Três semanas e quarenta funções depois, a barra de vida aparece com `180/100` depois de uma poção e com `-20` depois de uma queda. O compilador não reclamou de nada, porque nada está errado para ele: `health` é um `int`, e `-20` é um `int` válido. A regra “a vida fica entre zero e o máximo” existe apenas na cabeça de quem escreveu cada função — e bastou uma delas esquecer.',
        },
        {
          type: 'p',
          text: 'O segundo defeito aparece quando o herói ganha armas diferentes. `Bow` herda de `Weapon`, e o inventário guarda um ponteiro para a classe base:',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'inventory.cpp',
          code: code`
            Weapon* weapon = new Bow;   // Bow herda de Weapon
            weapon->attack();
            delete weapon;              // o destrutor de Bow nunca roda
          `,
          highlight: [3],
        },
        {
          type: 'p',
          text: 'O programa compila e roda. Mas o que o arco reservou ao ser construído nunca é devolvido — e, pelo padrão da linguagem, a terceira linha é comportamento indefinido. Não há mensagem de erro em tempo de execução. O sintoma aparece horas depois, em outro sistema, como memória que só cresce.',
        },
        {
          type: 'callout',
          tone: 'insight',
          title: 'A pergunta desta aula',
          text: 'Os dois defeitos têm a mesma raiz: tratar um objeto como um saco de dados que o resto do programa administra. Como fazer com que o **próprio tipo** garanta que todo objeto nasce válido, permanece válido e morre de forma previsível? C++ tem um mecanismo para cada uma das três coisas — e um quarto, `virtual`, para quando vários tipos precisam responder à mesma chamada.',
        },
        {
          type: 'p',
          text: 'Você já usa `class`, `private`, `constructor` e `extends` em TypeScript. Nesta aula a sintaxe vai parecer familiar e isso é uma armadilha: quase nenhuma das garantias é a mesma. Cada ponte com TypeScript abaixo diz também onde ela quebra.',
        },
      ],
    },
    {
      id: 'objeto-sao-bytes',
      title: 'Um objeto é os próprios bytes',
      kind: 'intuition',
      blocks: [
        {
          type: 'p',
          text: 'Na aula de tipos e memória você viu que um `struct` é um bloco contíguo de bytes, com os campos em sequência e algum padding. Um objeto de uma classe é exatamente isso — nada mais. Não existe cabeçalho escondido, contador de referências nem tabela de propriedades. Declarar `Character hero;` dentro de uma função reserva `sizeof(Character)` bytes na stack daquela função, e esses bytes **são** o objeto.',
        },
        {
          type: 'figure',
          render: ObjectModelFigure,
          wide: true,
          caption:
            'Em TypeScript a variável guarda uma referência para um objeto administrado pelo runtime. Em C++ a variável é o objeto: os campos ficam no lugar onde ela foi declarada, e as funções-membro ficam fora dele, no código do programa.',
          simplified:
            'O layout interno de objetos em um motor JavaScript varia entre implementações; o desenho mostra apenas que há uma indireção e metadados. Do lado de C++, o tamanho de 8 bytes vale para as plataformas desta formação (`int` de 4 bytes) e para uma classe sem funções virtuais — a seção sobre `virtual` mostra o que muda.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'main.cpp',
          code: code`
            #include <cstdio>

            struct Character {
                int health = 100;
                int level  = 1;

                void levelUp() { level += 1; }
            };

            int main() {
                Character hero;            // 8 bytes na stack de main; nenhum new
                Character rival = hero;    // copia os 8 bytes: agora são DOIS objetos
                rival.levelUp();

                std::printf("%d %d %zu\n", hero.level, rival.level, sizeof(Character));
            }
          `,
          notes: [
            { line: 7, text: 'Uma função-membro. Ela não ocupa espaço em cada objeto: é uma função comum no código do programa, que recebe o endereço do objeto como parâmetro escondido (o `this`, que veremos adiante).' },
            { line: 11, text: 'Sem `new` e sem parênteses. Cuidado: `Character hero();` com parênteses vazios **declara uma função** chamada `hero`. Para passar argumentos a um construtor, use chaves ou parênteses com argumentos: `Health hp{100};`.' },
            { line: 12, text: 'Em TypeScript, `const rival = hero` cria um segundo nome para o mesmo objeto. Aqui, cria um segundo objeto com os mesmos valores. Compartilhar exige pedir explicitamente: ponteiro ou referência.' },
            { line: 15, text: 'Imprime `1 2 8`. `std::printf` formata no estilo C: `%d` para `int`, `%s` para texto, `%zu` para tamanhos. Vale se acostumar — o `UE_LOG` da Unreal usa a mesma convenção.' },
          ],
        },
        {
          type: 'callout',
          tone: 'bridge',
          title: 'Ponte com TypeScript — e onde ela quebra',
          text: 'A palavra `class` é a mesma; o que ela produz, não.',
          items: [
            '**Atribuição.** Em TypeScript, atribuir um objeto copia a referência. Em C++, copia o objeto. É por isso que funções recebem `const Character&` quando não querem uma cópia.',
            '**Métodos.** Em JavaScript um método é uma propriedade procurada pelo nome, em tempo de execução, na cadeia de protótipos. Em C++ uma função-membro comum é resolvida **em tempo de compilação**; a chamada é tão barata quanto a de uma função livre e pode ser embutida (inlined). Decidir em tempo de execução é a exceção, e você pede por ela com `virtual`.',
            '**Forma do objeto.** Um objeto JavaScript pode ganhar e perder propriedades. O layout de uma classe C++ é fixado na compilação: `sizeof(Character)` é uma constante.',
            '**Fim da vida.** Em TypeScript o garbage collector recolhe o objeto em algum momento depois que ele fica inalcançável. Em C++ o momento é exato e conhecido ao ler o código — a ideia mais importante desta aula.',
          ],
        },
        {
          type: 'check',
          question: {
            id: 'check-value-copy',
            kind: 'predict',
            skill: 'trace',
            concepts: ['classes-encapsulation'],
            prompt: 'Usando o `Character` acima: depois de `Character hero; Character clone = hero; clone.health = 10;`, quanto vale `hero.health`?',
            accept: ['100'],
            placeholder: 'um número',
            explanation:
              '`clone` é outro objeto, com seus próprios 8 bytes; alterar um não toca o outro. Para que `clone` fosse um segundo nome para `hero` seria preciso declará-lo como referência: `Character& clone = hero;`.',
          },
        },
      ],
    },
    {
      id: 'contrato',
      title: 'Classe: um contrato sobre o próprio estado',
      kind: 'model',
      blocks: [
        {
          type: 'p',
          text: 'Chama-se [[invariant|invariante]] uma condição que precisa ser verdadeira sempre que código de fora pode observar o objeto. Para a vida de um personagem: `0 <= atual <= máximo`. O defeito do início da aula não era uma conta errada; era um invariante sem dono.',
        },
        {
          type: 'p',
          text: 'Uma classe resolve isso de um jeito quase administrativo: ela junta os dados com as **únicas** funções autorizadas a alterá-los. Se o invariante vale ao fim do construtor e cada função pública o preserva, ele vale sempre — e para conferir basta ler uma classe, não o programa inteiro. Esse fechamento chama-se [[encapsulation|encapsulamento]].',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'Health — o invariante tem dono',
          code: code`
            class Health {
            public:
                explicit Health(int max) : m_current(max), m_max(max) {}

                void takeDamage(int amount) {
                    if (amount <= 0) return;
                    m_current = amount >= m_current ? 0 : m_current - amount;
                }

                void heal(int amount) {
                    if (amount <= 0) return;
                    m_current = amount >= m_max - m_current ? m_max : m_current + amount;
                }

                int  current() const { return m_current; }
                bool isDead() const  { return m_current == 0; }

            private:
                int m_current;
                int m_max;
            };
          `,
          notes: [
            { line: 1, text: '`class` e `struct` declaram a mesma coisa. A diferença está logo abaixo: em uma `class`, o que vem antes do primeiro rótulo de acesso é privado.' },
            { line: 2, text: '`public:` é um [[access-specifier]]. Ele não marca um membro, e sim **uma região**: vale para tudo que vem depois, até o próximo rótulo. É diferente de TypeScript, em que o modificador acompanha cada membro.' },
            { line: 3, text: 'O [[constructor|construtor]]: tem o nome da classe e nenhum tipo de retorno. O trecho depois dos dois-pontos é a lista de inicialização, e `explicit` impede conversões implícitas — os dois são explicados na próxima seção. Este construtor confia que `max > 0`; verificar pré-condições (com `assert`, ou `check` na Unreal) é assunto de outra aula.' },
            { line: 7, text: 'A única linha do programa que reduz a vida. A forma da expressão evita produzir um valor negativo, mesmo que por um instante.' },
            { line: 12, text: 'Por que não `m_current + amount > m_max`? Porque a soma de dois `int` grandes pode estourar, e overflow de inteiro com sinal é comportamento indefinido. `m_max - m_current` nunca estoura, dado o invariante.' },
            { line: 15, text: 'O `const` depois dos parênteses declara uma **função-membro const**: ela promete não alterar o objeto, e o compilador cobra a promessa. Só funções assim podem ser chamadas por meio de um `const Health&`.' },
            { line: 18, text: '`private:` — daqui em diante, só as funções-membro de `Health` podem citar estes nomes. Fora da classe, `hp.m_current = -5;` é erro de compilação.' },
            { line: 19, text: 'O prefixo `m_` é só uma convenção comum em C++ padrão para distinguir membros de parâmetros. A Unreal usa outra: `PascalCase`, sem prefixo.' },
            { line: 21, text: 'O ponto e vírgula depois da chave é obrigatório. Esquecê-lo produz erros confusos — em geral apontando para a linha **seguinte**, ou para o próximo header incluído.' },
          ],
        },
        {
          type: 'p',
          text: 'Com isso, o primeiro defeito da aula deixa de poder ser escrito. `applyPotion` não consegue mais somar 50 a um campo: precisa chamar `heal(50)`, e `heal` não ultrapassa o máximo. Quem lê `Health` sabe tudo que pode acontecer com a vida de um personagem.',
        },
        {
          type: 'table',
          head: ['', '`struct`', '`class`'],
          rows: [
            ['Acesso antes do primeiro rótulo', 'público', 'privado'],
            ['Herança sem rótulo (`: Base`)', 'pública', 'privada'],
            ['Pode ter construtor, funções, `private:`', 'sim', 'sim'],
            ['Convenção de uso', 'Dados sem invariante: os campos podem variar de forma independente (`Vec3`, `DamageEvent`).', 'Tipos com invariante: há estados que não podem existir.'],
          ],
          caption:
            'Para a linguagem, as duas únicas diferenças são os padrões de acesso. O resto é convenção — a mesma recomendada pelas C++ Core Guidelines (C.2 e C.8).',
        },
        {
          type: 'callout',
          tone: 'pitfall',
          title: 'Getter e setter para cada campo não é encapsulamento',
          text: 'Uma classe com `getHealth()` e `setHealth(int)` que apenas leem e escrevem o campo é um `struct` com passos extras: qualquer código continua podendo gravar `-20`. Encapsular não é esconder campos, é **expor as operações do domínio** — `takeDamage`, `heal` — e deixar o invariante por conta delas. Se um tipo não tem invariante, use um `struct` com campos públicos e pronto.',
        },
        { type: 'h', text: 'this: o parâmetro escondido' },
        {
          type: 'p',
          text: 'Como `takeDamage` sabe **qual** vida reduzir, se existe uma só cópia da função para todos os objetos? Toda função-membro recebe um parâmetro que você não escreve: o endereço do objeto sobre o qual foi chamada. Dentro da função ele se chama `this` — o [[this-pointer|ponteiro this]].',
        },
        {
          type: 'compare',
          left: {
            label: 'O que você escreve',
            context: 'cpp-standard',
            code: code`
              void Health::takeDamage(int amount) {
                  m_current -= amount;
              }

              hp.takeDamage(30);
            `,
          },
          right: {
            label: 'O que o compilador entende',
            context: 'pseudo',
            lang: 'cpp',
            code: code`
              void Health_takeDamage(Health* this, int amount) {
                  this->m_current -= amount;
              }

              Health_takeDamage(&hp, 30);
            `,
          },
          note: 'Escrever `m_current` dentro de uma função-membro é uma abreviação de `this->m_current`. Em uma função-membro `const`, o parâmetro escondido é `const Health* this` — por isso ela não consegue alterar membros. E, diferente de JavaScript, `this` nunca é “perdido” nem religado: ele é sempre o objeto à esquerda do ponto ou da seta. (O corpo foi reduzido a uma linha para caber na comparação.)',
        },
        { type: 'h', text: 'Declarar no header, definir no .cpp' },
        {
          type: 'p',
          text: 'Em projetos reais a classe é [[declaration|declarada]] em um [[header-file|header]] e suas funções são [[definition|definidas]] em um `.cpp` — a divisão que você conheceu na primeira aula. Fora do corpo da classe, o nome de uma função-membro precisa do prefixo `Classe::`. O `::` é o operador de resolução de escopo: “a `takeDamage` que pertence a `Health`”.',
        },
        {
          type: 'compare',
          left: {
            label: 'Declaração',
            title: 'health.h',
            context: 'cpp-standard',
            code: code`
              #pragma once

              class Health {
              public:
                  explicit Health(int max);

                  void takeDamage(int amount);
                  int  current() const;

              private:
                  int m_current;
                  int m_max;
              };
            `,
          },
          right: {
            label: 'Definição',
            title: 'health.cpp',
            context: 'cpp-standard',
            code: code`
              #include "health.h"

              Health::Health(int max)
                  : m_current(max), m_max(max) {}

              void Health::takeDamage(int amount) {
                  if (amount <= 0) return;
                  m_current = amount >= m_current
                      ? 0 : m_current - amount;
              }

              int Health::current() const {
                  return m_current;
              }
            `,
          },
          note: 'Três detalhes. **(1)** Sem `Health::`, `void takeDamage(int)` definiria uma função livre sem relação com a classe — e o resultado seria o erro de [[linker]] da primeira aula. **(2)** O `const` faz parte da assinatura e se repete na definição; `explicit` aparece só na declaração. **(3)** Os membros privados precisam estar no header mesmo sendo privados: o compilador precisa de `sizeof(Health)` em todo lugar que cria um objeto. Consequência: acrescentar um campo privado recompila todas as [[translation-unit|translation units]] que incluem o header.',
        },
        {
          type: 'check',
          question: {
            id: 'check-const-member',
            kind: 'choice',
            skill: 'read',
            concepts: ['classes-encapsulation'],
            prompt: 'Considerando a classe `Health` desta seção, o que acontece ao compilar a função abaixo?',
            code: {
              context: 'cpp-standard',
              code: code`
                void logAndRegen(const Health& hp) {
                    std::printf("%d\n", hp.current());   // A
                    hp.heal(1);                           // B
                }
              `,
            },
            options: [
              { text: 'Compila; a linha B cura o personagem original.', why: '`hp` é uma referência para `const Health`. Por ela só se pode chamar funções-membro `const`.' },
              {
                text: 'A linha B não compila: `heal` não é uma função-membro `const`.',
                correct: true,
                why: 'Chamar `heal` exigiria passar um `const Health*` onde a função espera `Health* this`. O compilador recusa.',
              },
              { text: 'A linha A não compila: `m_current` é privado.', why: 'A linha A não cita `m_current`; ela chama `current()`, que é pública e `const`.' },
              { text: 'Compila; a linha B altera uma cópia temporária.', why: 'Nenhuma cópia é criada ao chamar uma função por meio de uma referência.' },
            ],
            explanation:
              'O `const` de uma função-membro é o que torna `const Health&` útil: quem recebe a referência pode consultar, mas o compilador prova que não pode alterar.',
          },
        },
      ],
    },
    {
      id: 'construcao',
      title: 'Construção: nascer válido',
      kind: 'model',
      blocks: [
        {
          type: 'p',
          text: 'Um invariante que só passa a valer “depois que alguém chamar `init()`” não é um invariante. O construtor existe para fechar essa janela: é uma função que o compilador chama **sempre**, exatamente uma vez, no instante em que o objeto é criado. Se a classe só tem construtores que exigem argumentos, não há como obter um objeto sem fornecê-los — `Health hp;` simplesmente não compila.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          code: code`
            struct Character {
                int health;          // sem inicializador
            };

            void spawn() {
                Character hero;      // hero.health tem valor indeterminado
                Health hp{100};      // impossível esquecer: o construtor exige o máximo
            }
          `,
          notes: [
            { line: 6, text: 'Sem construtor e sem inicializador, um `int` local fica com o que estiver naquela posição da stack. Ler esse valor é comportamento indefinido.' },
          ],
        },
        { type: 'h', text: 'A lista de inicialização' },
        {
          type: 'p',
          text: 'Entre a lista de parâmetros e o corpo do construtor fica a [[member-initializer-list|lista de inicialização de membros]]: depois de `:`, cada membro seguido do valor com que deve **nascer**. Não é um estilo alternativo de atribuição. Quando a chave `{` do corpo é alcançada, todos os membros **já foram inicializados**; o que você escreve no corpo é atribuição sobre objetos que já existem.',
        },
        {
          type: 'compare',
          left: {
            label: 'Atribuir no corpo',
            context: 'cpp-standard',
            code: code`
              class Enemy {
              public:
                  Enemy(int id, int maxHealth) {
                      m_id = id;
                      m_health = Health(maxHealth);
                  }

              private:
                  const int m_id;
                  Health    m_health;
              };
            `,
            highlight: [3],
          },
          right: {
            label: 'Inicializar na lista',
            context: 'cpp-standard',
            code: code`
              class Enemy {
              public:
                  Enemy(int id, int maxHealth)
                      : m_id(id), m_health(maxHealth) {}

              private:
                  const int m_id;
                  Health    m_health;
              };
            `,
            highlight: [4],
          },
          note: 'A versão da esquerda não compila, e o erro aponta para a linha 3, antes de qualquer atribuição: ao chegar ao corpo, `m_id` e `m_health` já precisariam existir, mas um `const` não pode nascer sem valor e `Health` não tem construtor sem argumentos. Membros `const`, referências e tipos sem construtor padrão **só** podem ser inicializados na lista. Para os demais a lista continua sendo melhor: atribuir no corpo significa construir um valor padrão e descartá-lo em seguida.',
        },
        {
          type: 'p',
          text: 'Quando o valor inicial não depende dos argumentos do construtor, escreva-o junto à declaração do membro. É um [[default-member-initializer]], usado por todo construtor que não mencione aquele membro na própria lista:',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          code: code`
            class Enemy {
            public:
                Enemy() = default;
                explicit Enemy(int level) : m_level(level) {}

            private:
                int    m_level = 1;
                bool   m_isElite = false;
                Health m_health{100};
            };
          `,
          notes: [
            { line: 3, text: 'Ao declarar qualquer construtor, você perde o construtor sem argumentos que o compilador geraria sozinho. `= default` pede esse construtor de volta: ele apenas aplica os inicializadores padrão.' },
            { line: 4, text: 'Aqui `m_level` vem da lista; `m_isElite` e `m_health` vêm dos inicializadores das linhas 8 e 9. `explicit` impede que um `int` vire um `Enemy` por conversão implícita — sem ele, `Enemy e = 5;` compilaria, e uma função que espera `Enemy` aceitaria `5`. Regra prática: todo construtor de um argumento nasce `explicit`.' },
            { line: 9, text: 'Inicializadores de membro aceitam `=` ou chaves, mas não parênteses: `Health m_health(100);` seria lido como a declaração de uma função.' },
          ],
        },
        { type: 'h', text: 'A ordem é a da declaração — sempre' },
        {
          type: 'p',
          text: 'O padrão C++ fixa a ordem em que um objeto é montado: **primeiro as classes base, depois os membros na ordem em que foram declarados na classe, por último o corpo do construtor**. A ordem em que você escreve a lista de inicialização não tem efeito nenhum.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'Um defeito clássico',
          code: code`
            class HealthBar {
            public:
                explicit HealthBar(int max) : m_max(max), m_current(m_max) {}

            private:
                int m_current;   // declarado primeiro: inicializado primeiro
                int m_max;
            };
          `,
          highlight: [3, 6],
          notes: [
            { line: 3, text: 'Parece correto lido da esquerda para a direita. Mas `m_current` é inicializado **antes**, a partir de um `m_max` que ainda não recebeu valor. GCC e Clang avisam com `-Wreorder` (incluído em `-Wall`); no MSVC o aviso equivalente, C5038, vem desligado por padrão.' },
            { line: 6, text: 'A correção robusta não é reordenar a lista: é não fazer um membro depender de outro. `m_current(max), m_max(max)` funciona em qualquer ordem. E escreva a lista sempre na ordem da declaração, para que o código diga o que de fato acontece.' },
          ],
        },
        {
          type: 'callout',
          tone: 'insight',
          title: 'Por que a ordem pertence à classe, e não ao construtor',
          text: 'Uma classe pode ter vários construtores, mas tem um único destrutor — e a destruição precisa acontecer na ordem inversa da construção. Se cada construtor pudesse escolher sua ordem, o destrutor teria de descobrir em tempo de execução qual foi usada. Fixar a ordem na declaração torna o inverso conhecido em tempo de compilação, sem custo.',
        },
        {
          type: 'check',
          question: {
            id: 'check-init-order',
            kind: 'predict',
            skill: 'trace',
            concepts: ['constructors-destructors'],
            prompt: 'O que este programa imprime? (`std::putchar` escreve um caractere.)',
            code: {
              context: 'cpp-standard',
              code: code`
                #include <cstdio>

                struct Step {
                    explicit Step(char id) { std::putchar(id); }
                };

                struct Recipe {
                    Recipe() : m_second('2'), m_first('1') { std::putchar('R'); }

                    Step m_first;
                    Step m_second;
                };

                int main() {
                    Recipe recipe;
                    std::putchar('\n');
                }
              `,
            },
            accept: ['12R'],
            placeholder: 'três caracteres',
            explanation:
              '`m_first` foi declarado antes de `m_second`, então é construído antes, não importa a ordem da lista. O corpo do construtor de `Recipe` roda por último, quando os dois membros já existem.',
          },
        },
      ],
    },
    {
      id: 'destruicao',
      title: 'Destruição: morrer na hora exata',
      kind: 'model',
      blocks: [
        {
          type: 'p',
          text: 'O [[destructor|destrutor]] é o par do construtor: uma função sem parâmetros e sem retorno, chamada `~NomeDaClasse`, que o compilador invoca **automaticamente** quando o lifetime do objeto termina. Para uma variável local, isso acontece na chave que fecha o escopo em que ela foi declarada. Você não chama o destrutor; você não consegue esquecê-lo.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'arena.cpp',
          code: code`
            class ArenaLock {
            public:
                explicit ArenaLock(const char* arena) : m_arena(arena) {
                    std::printf("%s: portao trancado\n", m_arena);
                }
                ~ArenaLock() { std::printf("%s: portao liberado\n", m_arena); }

            private:
                const char* m_arena;
            };

            bool runBossFight(int playerLevel) {
                ArenaLock lock{"Forja"};

                if (playerLevel < 10) {
                    std::puts("nivel insuficiente");
                    return false;
                }

                std::puts("chefe derrotado");
                return true;
            }
          `,
          highlight: [6, 17, 21],
          notes: [
            { line: 6, text: 'O destrutor. Uma classe tem no máximo um: ele não recebe argumentos, então não há o que sobrecarregar.' },
            { line: 13, text: 'O portão é trancado aqui, pelo construtor.' },
            { line: 17, text: 'O compilador insere a chamada a `~ArenaLock()` neste `return`…' },
            { line: 21, text: '…e neste. A função tem duas saídas e nenhuma linha de limpeza escrita à mão. Uma terceira saída acrescentada no futuro estará coberta sem que ninguém precise lembrar.' },
          ],
        },
        {
          type: 'code',
          context: 'output',
          title: 'runBossFight(4); runBossFight(12);',
          code: code`
            Forja: portao trancado
            nivel insuficiente
            Forja: portao liberado
            Forja: portao trancado
            chefe derrotado
            Forja: portao liberado
          `,
        },
        {
          type: 'p',
          text: 'Essa garantia — código que roda em **todo** caminho de saída de um escopo, em um ponto conhecido ao ler o programa — é o que a linguagem tem de mais distintivo. Ligar um recurso ao lifetime de um objeto (adquirir no construtor, devolver no destrutor) tem um nome ruim e famoso: [[raii|RAII]]. Aqui fica só a semente; memória, arquivos, locks e a pergunta “quem é o dono?” são o assunto da aula *RAII e ownership*.',
        },
        {
          type: 'table',
          head: ['Onde o objeto vive', 'Quando o destrutor roda'],
          rows: [
            ['Variável local', 'Na chave que fecha o escopo. Vários objetos no mesmo escopo morrem na ordem **inversa** da construção.'],
            ['Membro de outro objeto', 'Quando o objeto que o contém é destruído — depois do corpo do destrutor dele, na ordem inversa da declaração dos membros.'],
            ['Subobjeto de classe base', 'Depois dos membros da classe derivada (seção sobre herança).'],
            ['Criado com `new`', 'Somente quando alguém executa `delete` sobre ele. Não há chave que o feche.'],
            ['Temporário (`Health(50)` no meio de uma expressão)', 'No fim da expressão completa em que foi criado.'],
          ],
          caption: 'Todas essas regras são garantidas pelo padrão C++, em qualquer compilador.',
        },
        {
          type: 'callout',
          tone: 'bridge',
          title: 'Ponte com TypeScript — e onde ela quebra',
          text: 'JavaScript não tem destrutores: o garbage collector libera **memória** quando quer, e para qualquer outro recurso (arquivo, conexão, lock) você escreve `try { … } finally { … }` em cada uso. O parente mais próximo é a declaração `using` do TypeScript 5.2, que chama `Symbol.dispose` ao sair do escopo — mas ela é opcional e fica a cargo de quem usa o objeto. Em C++ a chave que fecha o escopo já é o `finally`, para todo objeto, e quem decide o que acontece é o autor do tipo, uma única vez.',
        },
        {
          type: 'callout',
          tone: 'note',
          title: 'Na maior parte das classes você não escreve destrutor',
          text: 'Se você não declarar um, o compilador gera um destrutor que destrói cada membro — chamando o destrutor de cada um, na ordem inversa. Uma classe feita de membros que sabem se limpar não precisa de mais nada. Só escreve destrutor a classe que administra **diretamente** um recurso; e, quando isso acontece, a cópia gerada pelo compilador quase sempre fica errada (dois objetos devolveriam o mesmo recurso). Cópia e movimentação têm aula própria.',
        },
      ],
    },
    {
      id: 'laboratorio',
      title: 'Laboratório: veja cada construtor e cada destrutor rodar',
      kind: 'lab',
      blocks: [
        {
          type: 'p',
          text: 'O laboratório executa seis programas pequenos passo a passo e mostra, a cada linha, quais objetos existem, em que estado está cada parte deles e o que já foi impresso. Faça agora os dois primeiros experimentos (**Membros** e **Escopos**): em cada um, escreva sua previsão antes de avançar. Os outros quatro programas usam herança e `virtual`; as próximas seções mandam você de volta para cá na hora certa.',
        },
        { type: 'lab', labId: 'object-lifecycle' },
        {
          type: 'p',
          text: 'Repare em um detalhe que o texto ainda não destacou: em **Membros**, a caixa de `hero` só passa a “vivo” depois que o corpo do construtor termina. Durante a construção existe memória reservada e partes prontas, mas ainda não existe um `Character`.',
        },
      ],
    },
    {
      id: 'composicao-heranca',
      title: 'Composição e herança: ter-um e ser-um',
      kind: 'deep',
      blocks: [
        {
          type: 'p',
          text: 'Há duas maneiras de construir um tipo a partir de outro. As duas colocam um objeto **dentro** do outro; o que muda é a relação entre os tipos.',
        },
        {
          type: 'p',
          text: '[[composition|Composição]] é declarar um membro: um `Character` **tem** um `Health`. Os bytes do `Health` ficam dentro do `Character`, são construídos junto com ele (na ordem de declaração) e destruídos com ele. De fora, ninguém enxerga o `Health` — a não ser pelo que `Character` decidir repassar.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'Composição',
          code: code`
            class Character {
            public:
                Character(const char* name, int maxHealth)
                    : m_name(name), m_health(maxHealth) {}

                void takeDamage(int amount) { m_health.takeDamage(amount); }
                bool isDead() const         { return m_health.isDead(); }

            private:
                const char* m_name;
                Health      m_health;
            };
          `,
          notes: [
            { line: 4, text: 'O membro é construído na lista de inicialização, com os argumentos do construtor dele.' },
            { line: 6, text: '`Character` escolhe o que expor. Aqui ele repassa `takeDamage`, mas não `heal`: quem tem um `Character` não consegue curá-lo por fora.' },
          ],
        },
        {
          type: 'p',
          text: '[[inheritance|Herança]] pública é declarar que um tipo **é** um caso particular de outro: um `Bow` **é** um `Weapon`. A classe derivada recebe todos os membros da base, e toda a interface pública da base passa a ser interface dela.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'Herança',
          code: code`
            class Weapon {
            public:
                explicit Weapon(int damage) : m_damage(damage) {}

                int damage() const { return m_damage; }

            private:
                int m_damage;
            };

            class Bow : public Weapon {
            public:
                explicit Bow(int arrows) : Weapon(12), m_arrows(arrows) {}

                bool canShoot() const { return m_arrows > 0; }

            private:
                int m_arrows;
            };

            void printDamage(const Weapon& weapon) {
                std::printf("%d\n", weapon.damage());
            }

            int main() {
                Bow bow{20};
                printDamage(bow);   // um Bow serve onde se espera um Weapon
            }
          `,
          highlight: [11, 13, 27],
          notes: [
            { line: 11, text: '`: public Weapon` declara a classe base. O `public` importa: sem ele, uma `class` herda de forma **privada**, e a conversão da linha 27 deixa de compilar (o GCC diz que `Weapon` é uma “inaccessible base”).' },
            { line: 13, text: 'O construtor da base é chamado na lista de inicialização, pelo nome da classe. Se você omitir, o compilador tenta o construtor sem argumentos da base — que aqui não existe.' },
            { line: 15, text: '`Bow` herda `m_damage`, mas não pode citá-lo: ele é `private` de `Weapon`. A derivada usa a base pela interface pública, como qualquer outro código. Existe um nível intermediário, `protected` (visível para derivadas), mas dados protegidos enfraquecem o invariante da base: use-o para funções, raramente para campos.' },
            { line: 27, text: 'Conversão implícita de `Bow&` para `const Weapon&`. É segura porque existe um `Weapon` completo dentro de todo `Bow`.' },
          ],
        },
        {
          type: 'figure',
          render: DerivedLayoutFigure,
          wide: true,
          caption:
            'Fisicamente, herança e composição são a mesma coisa: um objeto embutido em outro. Um `Bow` contém um `Weapon` inteiro — o subobjeto de base — seguido dos próprios membros. A diferença é o que o sistema de tipos permite fazer com isso.',
          simplified:
            'O desenho omite padding e supõe herança simples, sem funções virtuais. Nesse caso MSVC, GCC e Clang colocam o subobjeto de base no início do objeto derivado; o padrão só garante essa posição para tipos de layout padrão (standard-layout).',
        },
        {
          type: 'p',
          text: 'A ordem de construção completa agora é: **subobjeto de base → membros na ordem de declaração → corpo do construtor**. A destruição é o espelho: corpo do destrutor → membros na ordem inversa → base. Volte ao laboratório, abra **Herança** e preveja as seis linhas da saída antes de percorrer.',
        },
        { type: 'h', text: 'Qual das duas?' },
        {
          type: 'table',
          head: ['', 'Composição (ter-um)', 'Herança pública (ser-um)'],
          rows: [
            ['O que o tipo novo promete', 'Nada sobre o tipo embutido: ele é um detalhe interno.', 'Tudo que a base promete. Qualquer código escrito para a base precisa funcionar com a derivada.'],
            ['Acoplamento', 'Só com a interface pública do membro.', 'O mais forte da linguagem: a derivada depende da interface, do layout e da ordem de construção da base.'],
            ['Trocar a implementação', 'Local: muda-se o membro e a classe que o contém.', 'Atinge toda a hierarquia e todos os usuários da base.'],
            ['Custo em memória', 'Os bytes do membro.', 'Os bytes da base (mais um ponteiro, se houver funções virtuais).'],
            ['Use quando', 'Um tipo precisa das capacidades de outro. É o caso padrão.', 'Vários tipos precisam ser tratados de modo uniforme por código que só conhece a base — e a frase “todo X é um Y” é verdadeira sem ressalvas.'],
          ],
        },
        {
          type: 'p',
          text: 'O teste da herança não é “X precisa do código de Y”, e sim **substituição**: toda função que recebe um `Weapon&` continua correta se receber um `Bow`? Um `Character` tem inventário, mas não é um inventário; `class Character : public Inventory` daria a todo código do jogo o direito de tratar um personagem como uma lista de itens. Reaproveitar código é motivo para composição.',
        },
        {
          type: 'callout',
          tone: 'bridge',
          title: 'Ponte com TypeScript — e onde ela quebra',
          text: '`class Bow extends Weapon` corresponde a `class Bow : public Weapon`. Mas TypeScript é **estrutural**: um objeto com a forma certa é aceito onde se espera um `Weapon`, tenha ou não declarado isso. C++ é **nominal**: só é um `Weapon` o tipo que herda de `Weapon`. Além disso, em TypeScript todo método pode ser sobrescrito por uma subclasse; em C++, só os que a base declarou `virtual` — o assunto da próxima seção.',
        },
        {
          type: 'check',
          question: {
            id: 'check-is-a',
            kind: 'choice',
            skill: 'design',
            concepts: ['composition-inheritance'],
            prompt: 'Qual destas relações de um RPG é mais bem modelada com herança pública?',
            options: [
              { text: '`Character` e `Inventory`', why: 'Um personagem tem um inventário. Herdar daria a ele toda a interface de uma coleção de itens.' },
              {
                text: '`Sword` e `Weapon`, em um jogo cujo código de combate trata todas as armas por meio de `Weapon&`',
                correct: true,
                why: 'Toda espada é uma arma, e existe código que precisa tratar armas de modo uniforme: os dois requisitos da herança.',
              },
              { text: '`Player` e `Health`', why: 'O jogador tem vida. `Health` é um detalhe cujo invariante ele não deve expor nem alterar.' },
              { text: '`QuestLog` e `Quest`', why: 'Um registro contém missões; ele não é uma missão.' },
            ],
            explanation:
              'Herança pública afirma substituição: o tipo derivado pode ser usado em qualquer lugar que espere a base. Quando a frase natural é “tem um”, “usa um” ou “contém vários”, a relação é composição.',
          },
        },
      ],
    },
    {
      id: 'virtual',
      title: 'Funções virtuais: quem decide é o objeto',
      kind: 'deep',
      blocks: [
        {
          type: 'p',
          text: 'Herança sozinha não resolve o problema das armas. O código de combate recebe um `Weapon&` e chama `attack()`. O compilador conhece apenas o tipo escrito no código — o **tipo estático**, `Weapon` — e, para uma função-membro comum, é com ele que escolhe a função, em tempo de compilação. O objeto do outro lado da referência pode ser um `Bow` (seu **tipo dinâmico**), mas ninguém pergunta a ele.',
        },
        {
          type: 'p',
          text: 'Uma [[virtual-function|função virtual]] inverte isso: a escolha passa a ser feita **em tempo de execução, pelo tipo dinâmico do objeto**. Tratar objetos de tipos diferentes por uma mesma interface, cada um respondendo a seu modo, é o que se chama [[polymorphism|polimorfismo]].',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'weapons.cpp',
          code: code`
            class Weapon {
            public:
                virtual ~Weapon() = default;

                virtual void attack() const = 0;
                virtual const char* name() const { return "arma"; }

                int damage() const { return m_damage; }

            protected:
                explicit Weapon(int damage) : m_damage(damage) {}

            private:
                int m_damage;
            };

            class Sword : public Weapon {
            public:
                Sword() : Weapon(25) {}

                void attack() const override { std::puts("corte"); }
                const char* name() const override { return "espada"; }
            };

            class Bow : public Weapon {
            public:
                Bow() : Weapon(10) {}

                void attack() const override { std::puts("flecha"); }
            };

            void strike(const Weapon& weapon) {
                std::printf("%s (%d): ", weapon.name(), weapon.damage());
                weapon.attack();
            }
          `,
          notes: [
            { line: 3, text: 'Um [[virtual-destructor|destrutor virtual]]. `= default` pede a implementação que o compilador geraria; o que importa é a palavra `virtual`. O motivo vem logo abaixo.' },
            { line: 5, text: '`virtual` torna a função sobrescrevível. `= 0` a declara **virtual pura**: a base não fornece implementação. Uma classe com alguma função virtual pura é **abstrata** — `Weapon w{5};` não compila; só existem objetos das derivadas que implementam tudo.' },
            { line: 6, text: 'Virtual com implementação padrão: a derivada sobrescreve se quiser. `Bow` não sobrescreve e herda `"arma"`.' },
            { line: 8, text: 'Não virtual: o cálculo é o mesmo para toda arma, e a derivada não deve mudá-lo. A chamada é resolvida na compilação. Em C++ uma função só é virtual quando você pede.' },
            { line: 11, text: 'Construtor `protected`: só as derivadas constroem a parte `Weapon`.' },
            { line: 21, text: '[[override]] não muda o comportamento; é uma verificação. O compilador confere que existe na base uma função virtual com exatamente esta assinatura, e recusa o código se não existir.' },
            { line: 34, text: 'Aqui acontece a decisão em tempo de execução. `strike(Sword{})` imprime `espada (25): corte`; `strike(Bow{})` imprime `arma (10): flecha`. A função `strike` foi compilada uma vez e não sabe que `Sword` e `Bow` existem.' },
          ],
        },
        { type: 'h', text: 'Como isso funciona de verdade' },
        {
          type: 'p',
          text: 'O padrão C++ especifica apenas o **resultado**: roda a versão da classe mais derivada do objeto. Ele não diz como. Na prática MSVC, GCC e Clang usam o mesmo mecanismo, e conhecê-lo explica todas as regras e todos os custos do restante desta seção.',
        },
        {
          type: 'list',
          items: [
            'Para cada classe com funções virtuais o compilador gera uma tabela, a [[vtable]]: um array de endereços de função, um slot por função virtual. Existe **uma por classe**, em memória somente de leitura.',
            'Cada **objeto** dessas classes ganha um campo escondido — o *vptr* — com o endereço da vtable da sua classe. É por ele que um objeto “sabe” o que é.',
            'Os construtores preenchem o vptr. Uma função virtual ocupa o mesmo slot em toda a hierarquia; o que muda de uma vtable para outra é o endereço guardado nele.',
          ],
        },
        {
          type: 'figure',
          render: VtableFigure,
          wide: true,
          caption:
            'A chamada `w->attack()` não consulta o tipo do ponteiro. Ela segue o vptr do objeto até a vtable da classe dele, lê o slot de `attack` e chama o endereço encontrado. O slot de `name` na vtable de `Bow` aponta para `Weapon::name`: `Bow` não a sobrescreveu.',
          simplified:
            'vptr e vtable não aparecem no padrão C++; o desenho segue o que os três compiladores fazem em herança simples. Uma vtable real tem outras entradas (informação de tipo para `dynamic_cast`; na Itanium ABI, usada por GCC e Clang, dois slots para o destrutor), e herança múltipla ou virtual usa mais de um vptr por objeto — tema de *Polimorfismo a fundo*.',
        },
        {
          type: 'code',
          context: 'pseudo',
          lang: 'cpp',
          title: 'O que o compilador gera para weapon.attack()',
          code: code`
            vtable = weapon.vptr;    // 1ª leitura de memória: o ponteiro no início do objeto
            fn     = vtable[1];      // 2ª leitura: o slot de attack()
            fn(&weapon);             // chamada indireta: o destino só é conhecido agora
          `,
        },
        {
          type: 'p',
          text: 'Volte ao laboratório e percorra **Chamada virtual**: ele mostra essas três etapas sobre um objeto real, ao lado de uma chamada não virtual feita pelo mesmo ponteiro. Depois continue aqui — cada regra abaixo é uma consequência direta do mecanismo.',
        },
        { type: 'h', text: 'Consequência 1: destrutor de classe base precisa ser virtual' },
        {
          type: 'p',
          text: '`delete weapon;` precisa chamar um destrutor. Se o destrutor de `Weapon` não é virtual, a escolha é feita pelo tipo estático — `~Weapon()` — e a parte `Bow` do objeto nunca é destruída. Mais exatamente: destruir um objeto derivado por um ponteiro para uma base cujo destrutor não é virtual é **comportamento indefinido**. Com `virtual`, o destrutor é procurado na vtable como qualquer outra função virtual, e a destruição começa pela classe certa. É o segundo defeito do início da aula; veja-o acontecer no cenário **delete pela base** do laboratório, com e sem a palavra `virtual`.',
        },
        {
          type: 'callout',
          tone: 'warning',
          title: 'A regra',
          text: 'Se uma classe tem alguma função virtual, declare `virtual ~Classe() = default;`. Mais precisamente (C++ Core Guidelines, C.35): o destrutor de uma classe base é **público e virtual** ou **protegido e não virtual** — a segunda forma proíbe o `delete` pela base em vez de consertá-lo.',
        },
        { type: 'h', text: 'Consequência 2: override pega o erro que ninguém vê' },
        {
          type: 'compare',
          left: {
            label: 'Sem override',
            context: 'cpp-standard',
            code: code`
              // na base: virtual void attack() const;

              class Bow : public Weapon {
              public:
                  void attack() { std::puts("flecha"); }
              };
            `,
            highlight: [5],
          },
          right: {
            label: 'Com override',
            context: 'cpp-standard',
            code: code`
              // na base: virtual void attack() const;

              class Bow : public Weapon {
              public:
                  void attack() override { std::puts("flecha"); }
              };
            `,
            highlight: [5],
          },
          note: 'Falta um `const`. À esquerda o código compila: `Bow::attack()` é uma função **nova**, sem relação com a virtual da base, que apenas a esconde. Uma chamada por `const Weapon&` continua executando a versão da base, sem nenhum aviso em tempo de execução. À direita o compilador recusa — o GCC diz `marked override, but does not override`. Marque com `override` toda função que sobrescreve; a regra custa uma palavra e elimina uma classe inteira de defeitos.',
        },
        { type: 'h', text: 'Consequência 3: durante a construção, o objeto ainda não é o que vai ser' },
        {
          type: 'p',
          text: 'O construtor de `Weapon` roda antes de qualquer parte de `Bow` existir. Enquanto ele roda, o vptr do objeto referencia a vtable de `Weapon`; só quando o construtor de `Bow` começa o vptr é atualizado. Por isso — e isto o padrão garante — uma chamada virtual feita em um construtor ou destrutor executa a versão da **classe cujo construtor ou destrutor está rodando**, nunca a de uma derivada.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          code: code`
            class Weapon {
            public:
                Weapon()          { std::printf("construindo: %s\n", name()); }
                virtual ~Weapon() { std::printf("destruindo: %s\n", name()); }

                virtual const char* name() const { return "arma"; }
            };

            class Bow : public Weapon {
            public:
                const char* name() const override { return "arco"; }
            };

            int main() {
                Bow bow;
                std::printf("em uso: %s\n", bow.name());
            }
          `,
          highlight: [3, 4],
          notes: [
            { line: 3, text: 'Imprime `construindo: arma`. A parte `Bow` ainda não foi construída; chamar uma função dela seria usar membros que não existem.' },
            { line: 4, text: 'Imprime `destruindo: arma`: quando `~Weapon()` roda, a parte `Bow` já foi destruída.' },
            { line: 16, text: 'Imprime `em uso: arco`. Com o objeto completo, o despacho funciona como esperado.' },
          ],
        },
        {
          type: 'p',
          text: 'Se a função chamada for virtual pura, o resultado é comportamento indefinido — na prática, o programa aborta com `pure virtual method called` (GCC) ou com o erro de runtime R6025 (MSVC). Guarde esta consequência: é exatamente por ela que, na Unreal, lógica que depende da classe final não vai no construtor.',
        },
        { type: 'h', text: 'Consequência 4: polimorfismo exige ponteiro ou referência' },
        {
          type: 'code',
          context: 'cpp-standard',
          code: code`
            void inspect(Weapon weapon);          // por valor: o parâmetro é um Weapon novo
            void inspect(const Weapon& weapon);   // por referência: o objeto original, inteiro

            Bow bow;
            Weapon copy = bow;                    // copia só o subobjeto Weapon
            const Weapon& same = bow;             // outro nome para o Bow
          `,
          highlight: [1, 5],
          notes: [
            { line: 5, text: '`copy` tem `sizeof(Weapon)` bytes: não há onde guardar os membros de `Bow`. O construtor de cópia de `Weapon` copia a parte que conhece, e o vptr de `copy` referencia a vtable de `Weapon`. Isso é [[object-slicing]]. (O trecho supõe um `Weapon` não abstrato; se ele fosse abstrato, as linhas 1 e 5 nem compilariam — mais um motivo para bases abstratas.)' },
          ],
        },
        {
          type: 'p',
          text: 'O mesmo vale para contêineres: um `std::vector<Weapon>` guarda objetos `Weapon`, nunca arcos. Para guardar armas de vários tipos é preciso guardar ponteiros — e decidir quem é o dono deles, o que fica para a aula de ownership. Feche o laboratório com o cenário **Slicing**.',
        },
        {
          type: 'check',
          question: {
            id: 'check-static-vs-dynamic',
            kind: 'predict',
            skill: 'trace',
            concepts: ['virtual-dispatch'],
            prompt: 'O programa imprime duas linhas. Qual é a **segunda**?',
            code: {
              context: 'cpp-standard',
              code: code`
                #include <cstdio>

                struct Spell {
                    virtual ~Spell() = default;
                    virtual void cast() const { std::puts("faisca"); }
                    void describe() const { std::puts("magia"); }
                };

                struct Fireball : Spell {
                    void cast() const override { std::puts("bola de fogo"); }
                    void describe() const { std::puts("magia de fogo"); }
                };

                int main() {
                    Fireball fireball;
                    const Spell& spell = fireball;
                    spell.cast();
                    spell.describe();
                }
              `,
            },
            accept: ['magia'],
            placeholder: 'uma linha da saída',
            explanation:
              '`cast` é virtual: a escolha é do objeto, um `Fireball`, e a primeira linha é `bola de fogo`. `describe` não é virtual: o compilador a escolhe pelo tipo estático da expressão, `const Spell&`, e chama `Spell::describe`. `Fireball::describe` existe, mas apenas esconde a da base.',
          },
        },
      ],
    },
    {
      id: 'exemplo-cpp',
      title: 'C++ padrão: as quatro ideias em um programa',
      kind: 'cpp',
      blocks: [
        {
          type: 'p',
          text: 'O programa abaixo é completo e pode ser compilado como está. Ele usa encapsulamento (`Health`), composição (`Combatant` tem um `Health`), herança com funções virtuais (`Weapon`) e depende da ordem de destruição para ser correto. Antes de ler as notas, tente responder: por que `sword` e `bow` são declarados **antes** dos combatentes?',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'duel.cpp',
          code: code`
            #include <cstdio>

            class Health {
            public:
                explicit Health(int max) : m_current(max), m_max(max) {}

                void takeDamage(int amount) {
                    if (amount <= 0) return;
                    m_current = amount >= m_current ? 0 : m_current - amount;
                }

                int  current() const { return m_current; }
                int  max() const     { return m_max; }
                bool isDead() const  { return m_current == 0; }

            private:
                int m_current;
                int m_max;
            };

            class Weapon {
            public:
                virtual ~Weapon() = default;
                virtual int rollDamage() const = 0;
                virtual const char* name() const = 0;
            };

            class Sword : public Weapon {
            public:
                int rollDamage() const override { return 25; }
                const char* name() const override { return "espada"; }
            };

            class Bow : public Weapon {
            public:
                explicit Bow(int arrows) : m_arrows(arrows) {}

                int rollDamage() const override { return m_arrows > 0 ? 40 : 5; }
                const char* name() const override { return "arco"; }

            private:
                int m_arrows;
            };

            class Combatant {
            public:
                Combatant(const char* name, int maxHealth, const Weapon& weapon)
                    : m_name(name), m_health(maxHealth), m_weapon(weapon) {}

                void attack(Combatant& target) const {
                    const int damage = m_weapon.rollDamage();
                    target.m_health.takeDamage(damage);
                    std::printf("%s usa %s: %d de dano, %s fica com %d/%d\n",
                                m_name, m_weapon.name(), damage,
                                target.m_name, target.m_health.current(), target.m_health.max());
                }

                bool isDead() const { return m_health.isDead(); }

            private:
                const char*   m_name;
                Health        m_health;
                const Weapon& m_weapon;
            };

            int main() {
                Sword sword;
                Bow bow{3};

                Combatant knight{"Cavaleiro", 60, sword};
                Combatant archer{"Arqueira", 45, bow};

                knight.attack(archer);
                archer.attack(knight);
                archer.attack(knight);

                std::printf("Cavaleiro caiu? %s\n", knight.isDead() ? "sim" : "nao");
            }
          `,
          notes: [
            { line: 21, text: '`Weapon` é uma interface: só funções virtuais puras e um destrutor virtual. Não tem dados nem construtor declarado.' },
            { line: 48, text: 'A lista segue a ordem de declaração das linhas 61 a 63. Um membro referência **só** pode ser inicializado aqui.' },
            { line: 51, text: 'A única chamada virtual do combate. `Combatant` foi escrito sem conhecer `Sword` nem `Bow`; uma arma nova não exige mexer nesta classe.' },
            { line: 52, text: '`target.m_health` é privado — e compila. O controle de acesso em C++ é por **classe**, não por objeto: uma função-membro de `Combatant` pode acessar os membros privados de qualquer `Combatant`.' },
            { line: 62, text: 'Composição por valor: os 8 bytes do `Health` ficam dentro de cada `Combatant`.' },
            { line: 63, text: 'Uma referência: o combatente **usa** a arma, mas não é dono dela. O objeto referenciado precisa viver mais do que o combatente.' },
            { line: 67, text: 'É a ordem de destruição que garante isso. `sword` e `bow` foram construídos antes de `knight` e `archer`; logo, são destruídos **depois**. Nenhum combatente fica, nem por um instante, com referência para uma arma morta. Inverta as declarações e o programa passa a ter uma referência pendente no fim de `main`.' },
          ],
        },
        {
          type: 'code',
          context: 'output',
          title: 'Saída',
          code: code`
            Cavaleiro usa espada: 25 de dano, Arqueira fica com 20/45
            Arqueira usa arco: 40 de dano, Cavaleiro fica com 20/60
            Arqueira usa arco: 40 de dano, Cavaleiro fica com 0/60
            Cavaleiro caiu? sim
          `,
        },
        {
          type: 'callout',
          tone: 'simplification',
          title: 'O que este exemplo deixa de fora',
          text: 'Um membro referência impede que `Combatant` seja reatribuído (`knight = archer;` não compila) e deixa a validade da arma por conta de quem cria os objetos. Código de produção expressa essa relação com ponteiros e regras explícitas de posse — o tema de *RAII e ownership*. A munição do arco também nunca diminui: `rollDamage` é `const`.',
        },
      ],
    },
    {
      id: 'na-unreal',
      title: 'Na Unreal: as mesmas regras, com um sistema de objetos por cima',
      kind: 'unreal',
      blocks: [
        {
          type: 'p',
          text: 'Uma classe de gameplay da Unreal é uma classe C++: tem construtor, herda de uma base, sobrescreve funções virtuais. Tudo que você viu até aqui vale sem alteração. O que a engine acrescenta é um sistema próprio de objetos, que muda **quem cria e quem destrói** — e, com isso, o que cabe no construtor e no destrutor.',
        },
        {
          type: 'table',
          head: ['Prefixo', 'Significa', 'Exemplos'],
          rows: [
            ['`U`', 'Classe derivada de `UObject`, a base do sistema de objetos da engine.', '`UObject`, `UActorComponent`'],
            ['`A`', 'Classe derivada de `AActor`: algo que pode existir em um nível.', '`AActor`, `APawn`, `ACharacter`'],
            ['`F`', 'Structs e classes C++ comuns, fora do sistema de `UObject`.', '`FVector`, `FString`, `FHitResult`'],
            ['`T`', 'Templates.', '`TArray`, `TMap`'],
            ['`I`', 'Classes de interface.', '`IInterface`'],
            ['`E`', 'Enumerações.', '`ECollisionChannel`'],
            ['`b`', 'Variáveis booleanas (prefixo de variável, não de tipo).', '`bIsDead`, `bCanEverTick`'],
          ],
          caption:
            'Convenção do Epic C++ Coding Standard. O prefixo já diz em qual mundo o tipo vive: `U` e `A` são administrados pela engine; `F` segue as regras de C++ padrão desta aula.',
        },
        {
          type: 'p',
          text: 'A hierarquia central do framework de gameplay é herança pública, do tipo que esta aula descreveu: `UObject` → `AActor` → `APawn` → `ACharacter`. Cada seta é um “é um”. Ao mesmo tempo, um Actor é **composto** de Components (`UStaticMeshComponent`, `UCharacterMovementComponent`…): capacidades entram por composição. A próxima aula de Unreal trata exatamente desse equilíbrio.',
        },
        {
          type: 'code',
          context: 'unreal',
          title: 'EnemyBase.h',
          code: code`
            #pragma once

            #include "CoreMinimal.h"
            #include "GameFramework/Character.h"
            #include "EnemyBase.generated.h"

            UCLASS()
            class MYGAME_API AEnemyBase : public ACharacter
            {
                GENERATED_BODY()

            public:
                AEnemyBase();

                virtual void Tick(float DeltaSeconds) override;

            protected:
                virtual void BeginPlay() override;

            private:
                float Health = 100.0f;
                bool bIsEnraged = false;
            };
          `,
          notes: [
            { line: 8, text: 'Herança pública de `ACharacter`. O prefixo `A` não é opcional: o [[uht|Unreal Header Tool]] confere o nome da classe contra a convenção da classe base.' },
            { line: 13, text: 'A declaração do construtor. Sem argumentos: quem cria Actors é a engine, e ela não saberia o que passar.' },
            { line: 15, text: '`Tick` e `BeginPlay` são funções virtuais de `AActor`. O estilo da Unreal repete `virtual` junto com `override`; para o compilador, `override` sozinho bastaria.' },
            { line: 21, text: 'Inicializadores de membro, como em C++ padrão. Nomes em `PascalCase`, sem `m_`; booleanos com `b`.' },
          ],
        },
        {
          type: 'code',
          context: 'unreal',
          title: 'EnemyBase.cpp',
          code: code`
            #include "EnemyBase.h"

            AEnemyBase::AEnemyBase()
            {
                PrimaryActorTick.bCanEverTick = true;
            }

            void AEnemyBase::BeginPlay()
            {
                Super::BeginPlay();

                UE_LOG(LogTemp, Display, TEXT("%s entrou em jogo com %.0f de vida"), *GetName(), Health);
            }

            void AEnemyBase::Tick(float DeltaSeconds)
            {
                Super::Tick(DeltaSeconds);
            }
          `,
          notes: [
            { line: 5, text: 'O construtor configura **valores padrão da classe** — aqui, que este Actor pode receber `Tick`. É a linha que o modelo de classe do editor gera.' },
            { line: 10, text: '`Super` é um apelido para a classe base (`ACharacter`, aqui), criado pelo código que `GENERATED_BODY()` expande. C++ padrão não tem `super`: você escreveria `ACharacter::BeginPlay()`. Uma chamada qualificada assim **não** passa pela vtable — ela chama exatamente aquela versão.' },
            { line: 12, text: '`UE_LOG(categoria, verbosidade, formato, argumentos…)`. `TEXT("…")` cria o literal no tipo de caractere da engine; os especificadores são os de `printf`; o `*` antes de `GetName()` converte o `FString` devolvido no ponteiro de caracteres que `%s` espera.' },
            { line: 17, text: 'Mesma regra: a implementação da base faz parte do contrato. Sobrescrever sem chamar `Super::` remove o que as classes acima faziam.' },
          ],
        },
        {
          type: 'p',
          text: 'É aqui que o mecanismo desta aula aparece em escala. A engine foi compilada muito antes de `AEnemyBase` existir; ela só conhece `AActor`. O seu `BeginPlay` e o seu `Tick` rodam porque as chamadas que a engine faz são **virtuais**: passam pela vtable do objeto e chegam ao seu código.',
        },
        {
          type: 'table',
          head: ['C++ padrão', 'Classes `U` e `A` da Unreal', 'Por quê'],
          rows: [
            [
              'O construtor roda uma vez por objeto, quando você o cria.',
              'O construtor roda também para criar o **Class Default Object** (CDO): um objeto-modelo por classe, que a engine constrói ao carregar o módulo.',
              'A engine usa esse objeto como molde dos valores padrão. Nesse momento não há mundo, nível nem outros Actors.',
            ],
            [
              'O construtor estabelece o invariante completo.',
              'O construtor define valores padrão e cria Components. Lógica de jogo vai em `BeginPlay`.',
              'Além do CDO: no construtor de uma base, as partes derivadas — C++ ou Blueprint — ainda não existem (a consequência 3).',
            ],
            [
              'Você destrói com `delete`, ou o escopo destrói.',
              'Você nunca dá `delete`. Objetos sem referências são recolhidos pelo garbage collector da engine.',
              'O momento da destruição deixa de ser determinístico. A limpeza de gameplay vai em `EndPlay` (Actors) ou `BeginDestroy` (UObjects), e classes de gameplay raramente declaram destrutor.',
            ],
            [
              'Você cria com uma declaração ou com `new`.',
              'Você pede à engine: `NewObject` para UObjects, `SpawnActor` para Actors.',
              'A engine precisa registrar cada objeto para reflexão, serialização e coleta.',
            ],
          ],
          caption:
            'As regras de C++ continuam valendo; a engine acrescenta as dela. Para tipos `F` — structs e classes comuns — nada muda: construtor, destrutor e escopo funcionam como nesta aula.',
        },
        {
          type: 'callout',
          tone: 'unreal',
          title: 'RAII continua existindo na engine',
          text: 'A própria Unreal usa destrutores determinísticos em tipos `F`. `FScopeLock`, por exemplo, adquire uma seção crítica no construtor e a libera no destrutor — o mesmo desenho do `ArenaLock` desta aula. A regra “não use destrutor” vale para `UObject` e `AActor`, não para a linguagem.',
        },
        {
          type: 'callout',
          tone: 'pitfall',
          title: 'Esquecer Super::BeginPlay()',
          text: 'O compilador não avisa, e o seu código roda normalmente. O que deixa de rodar é o que as classes acima faziam naquele ponto — inclusive o disparo do evento **BeginPlay** de um Blueprint derivado da sua classe. A segunda prática de campo desta aula faz você provocar e observar exatamente isso.',
        },
      ],
    },
    {
      id: 'blueprint',
      title: 'Blueprint: uma classe derivada sem arquivo .cpp',
      kind: 'blueprint',
      blocks: [
        {
          type: 'p',
          text: 'Quando você cria um Blueprint e escolhe uma **Parent Class**, está declarando herança: `BP_Goblin` com parent `AEnemyBase` é, para a engine, uma classe derivada de `AEnemyBase`. Ela herda as variáveis, os Components e o comportamento da classe C++, e pode sobrescrever o que a classe C++ expôs para isso.',
        },
        {
          type: 'figure',
          render: BlueprintParentCallFigure,
          wide: true,
          caption:
            'Colocar um nó **Event BeginPlay** no grafo é sobrescrever. O nó **Parent: BeginPlay** — criado com clique direito no evento, *Add Call to Parent Function* — é o equivalente de `Super::BeginPlay()`: executa a lógica que a classe pai tem para esse evento, quando a classe pai é outro Blueprint.',
          simplified:
            'Representação esquemática, não uma captura do editor. Um Blueprint não tem vtable de C++: seus eventos são encontrados pelo nome, por meio do sistema de reflexão, e executados pela máquina virtual de Blueprints.',
        },
        {
          type: 'p',
          text: 'Há uma assimetria que vale entender. O evento BeginPlay do Blueprint é disparado **de dentro** da implementação C++ de `AActor::BeginPlay`. Por isso o `BeginPlay` da sua classe C++ roda sempre — um Blueprint derivado não tem como pulá-lo — e por isso esquecer `Super::BeginPlay()` em C++ silencia o Blueprint: a chamada que chegaria até `AActor` nunca acontece.',
        },
        {
          type: 'table',
          head: ['Ideia', 'C++', 'Blueprint'],
          rows: [
            ['Declarar a classe derivada', '`class AGoblin : public AEnemyBase`', 'Criar um Blueprint Class escolhendo `EnemyBase` como Parent Class.'],
            ['Sobrescrever um comportamento', '`virtual void BeginPlay() override;`', 'Adicionar o nó de evento (**Event BeginPlay**) ou sobrescrever a função no painel *My Blueprint*.'],
            ['Chamar a versão da base', '`Super::BeginPlay();`', 'Nó **Parent: BeginPlay** (*Add Call to Parent Function*).'],
            ['Estado do objeto', 'Membros da classe.', 'Variáveis do Blueprint, mais as que a classe C++ expôs.'],
            ['Valores padrão', 'Inicializadores de membro e construtor.', 'Painel *Class Defaults* — que edita o objeto-modelo (CDO) da classe Blueprint.'],
            ['Como a chamada é resolvida', 'vtable, em código nativo.', 'Pelo nome, na máquina virtual de Blueprints.'],
          ],
        },
        {
          type: 'p',
          text: 'A divisão de trabalho mais comum em produção sai direto desta tabela: uma classe base em C++ guarda o estado, os invariantes e a lógica cara; Blueprints derivados dela escolhem malhas, sons, números de balanceamento e respondem a eventos. Que funções a classe C++ deixa o Blueprint chamar ou sobrescrever é uma decisão de projeto — o assunto da aula *A ponte entre C++ e Blueprint*.',
        },
      ],
    },
    {
      id: 'custos',
      title: 'Quanto custa — e quando isso importa',
      kind: 'cost',
      blocks: [
        {
          type: 'table',
          head: ['Recurso', 'Custo em tempo', 'Custo em memória'],
          rows: [
            ['`private`, `const`, `explicit`, `override`', 'Nenhum. São verificações de compilação.', 'Nenhum.'],
            ['Função-membro não virtual', 'O de uma função livre; pode ser embutida (inlined). `hp.current()` costuma virar uma leitura de memória.', 'Nenhum por objeto.'],
            ['Construtor e destrutor', 'O código que você escreveu neles. Os implícitos e triviais não geram instruções.', 'Nenhum por objeto.'],
            ['Composição por valor', 'Nenhuma indireção: o membro está dentro do objeto, na mesma região de memória.', 'Os bytes do membro.'],
            ['Chamada virtual', 'Duas leituras de memória dependentes e uma chamada indireta — e a perda do inlining.', 'Um ponteiro por objeto (8 bytes em x86-64), mais o padding que ele provocar.'],
          ],
        },
        {
          type: 'p',
          text: 'Encapsulamento, portanto, é de graça: uma classe com invariante gera o mesmo tipo de código de máquina que o `struct` exposto do início da aula. O único recurso desta aula com custo em tempo de execução é `virtual`, e ele tem três partes de tamanhos bem diferentes.',
        },
        {
          type: 'list',
          items: [
            '**As duas leituras e a chamada indireta.** Baratas quando o objeto e a vtable estão em cache. Raramente são o problema.',
            '**A barreira de otimização.** O compilador não sabe qual função será chamada; logo, não pode embuti-la nem otimizar o código ao redor com base no que ela faz. Em funções minúsculas chamadas milhões de vezes, este costuma ser o custo dominante.',
            '**A previsão de desvio.** O processador tenta adivinhar o destino de uma chamada indireta. Em um laço sobre objetos do mesmo tipo ele acerta quase sempre; sobre tipos misturados em ordem imprevisível, erra com frequência, e cada erro descarta trabalho já iniciado.',
          ],
        },
        {
          type: 'callout',
          tone: 'cost',
          title: 'O vptr também pesa',
          text: 'Em x86-64, `struct Plain { int hp; };` tem 4 bytes. Acrescente um destrutor virtual e o tipo passa a ter 16: 8 do vptr, 4 do `int` e 4 de padding para manter o alinhamento do ponteiro. Para um Actor isso é irrelevante. Para um milhão de partículas, é a diferença entre 4 MB e 16 MB — e entre caber ou não no cache. (Acrescentar mais funções virtuais não aumenta o objeto: elas ocupam slots na vtable, que é uma só por classe.)',
        },
        {
          type: 'p',
          text: 'Quando importa? Um jogo a 60 quadros por segundo tem cerca de 16,6 ms por quadro. Alguns milhares de chamadas virtuais por quadro — o `Tick` de centenas de Actors, as armas de um combate — não aparecem em medição alguma. O custo fica visível em laços apertados sobre **muitos objetos pequenos e heterogêneos**: projéteis, partículas, entidades de simulação em massa. Nesses casos a resposta não é “evitar virtual”, e sim reorganizar os dados, assunto das aulas de desempenho. A regra de trabalho é a de sempre: meça com um profiler antes de decidir.',
        },
        {
          type: 'callout',
          tone: 'note',
          title: 'Às vezes o compilador remove a indireção',
          text: 'Quando o tipo dinâmico é conhecido na compilação — o objeto foi declarado por valor ali mesmo, ou a classe ou a função está marcada `final` — o compilador pode trocar a chamada virtual por uma chamada direta (*devirtualization*). É uma otimização, não uma garantia.',
        },
      ],
    },
    {
      id: 'diagnostico',
      title: 'Diagnóstico: sintomas e onde olhar',
      kind: 'debug',
      blocks: [
        {
          type: 'table',
          head: ['Sintoma', 'Causa provável', 'Como confirmar'],
          rows: [
            [
              'A função da base roda no lugar da versão da derivada.',
              'A função não é `virtual`; ou a assinatura da derivada difere (um `const`, um tipo de parâmetro); ou o objeto foi copiado por valor.',
              'Marque a função da derivada com `override` e compile. Procure parâmetros e contêineres do tipo base **por valor**.',
            ],
            [
              'O destrutor da derivada não roda; memória ou recursos vazam.',
              'Destrutor não virtual em uma base destruída por ponteiro.',
              'GCC e Clang: `-Wdelete-non-virtual-dtor` (incluído em `-Wall`). MSVC: o aviso C4265, desligado por padrão.',
            ],
            [
              'Um membro tem lixo logo depois da construção.',
              'Membro sem inicializador, ou inicializado a partir de outro declarado depois dele.',
              '`-Wreorder` e `-Wuninitialized`; ponha um breakpoint na chave de abertura do corpo do construtor e inspecione os membros.',
            ],
            [
              'O programa aborta com `pure virtual method called` (GCC) ou R6025 (MSVC).',
              'Função virtual pura chamada, direta ou indiretamente, de um construtor ou destrutor da base.',
              'A call stack mostra o construtor ou destrutor da base alguns quadros acima.',
            ],
            [
              'Na Unreal: o **Event BeginPlay** do Blueprint derivado não dispara.',
              'A classe C++ sobrescreveu `BeginPlay` e não chamou `Super::BeginPlay()`.',
              'Leia o `.cpp` da classe pai; procure o `Super::` em cada função sobrescrita.',
            ],
          ],
        },
        {
          type: 'p',
          text: 'O debugger também mostra o mecanismo. No Visual Studio, ao expandir um objeto de uma classe com funções virtuais na janela *Locals* ou *Watch*, aparece o campo `__vfptr`: o vptr. Expandi-lo lista as entradas da vtable, com os nomes das funções para onde apontam — o que revela o tipo dinâmico de um objeto que você só conhece por um ponteiro para a base.',
        },
        {
          type: 'callout',
          tone: 'english',
          title: 'Vocabulário que você vai ouvir',
          text: 'Em code reviews e entrevistas: *“What invariant does this class maintain?”* · *“Initialize it in the member initializer list.”* · *“That base class needs a virtual destructor.”* · *“You’re slicing the object — take it by reference.”* · *“Mark it override.”* · *“Don’t call virtual functions from the constructor.”* · *“Is this really an is-a relationship, or a has-a?”* · *“Prefer composition over inheritance.”* No dia a dia, *ctor* e *dtor* abreviam constructor e destructor, e *base class* / *derived class* são os termos usuais (a Unreal também diz *parent* / *child*).',
        },
      ],
    },
    {
      id: 'industria',
      title: 'Como times decidem: hierarquias rasas, composição por padrão',
      kind: 'industry',
      blocks: [
        {
          type: 'p',
          text: 'Herança é sedutora no começo de um projeto porque os primeiros casos sempre formam uma árvore limpa. O problema aparece quando as capacidades deixam de se alinhar com a árvore:',
        },
        {
          type: 'compare',
          left: {
            label: 'Uma classe por combinação',
            context: 'cpp-standard',
            code: code`
              class Enemy { /* ... */ };
              class FlyingEnemy   : public Enemy { /* ... */ };
              class ShootingEnemy : public Enemy { /* ... */ };

              // Um inimigo que voa E atira herda de quem?
              class FlyingShootingEnemy : public FlyingEnemy {
                  // ...e copia o código de tiro
              };
            `,
            highlight: [6],
          },
          right: {
            label: 'Capacidades como partes',
            context: 'cpp-standard',
            code: code`
              class Enemy {
              public:
                  // ...

              private:
                  Health   m_health;
                  Movement m_movement;   // andar, voar, nadar
                  Attack   m_attack;     // corpo a corpo, à distância
              };
            `,
            highlight: [6, 7, 8],
          },
          note: 'Com N capacidades independentes, a hierarquia precisa de uma classe para cada combinação que o design pedir, e cada pedido novo força uma escolha arbitrária de base. Com composição, cada capacidade é escrita uma vez e combinada livremente. É o raciocínio por trás de Actors e Components na Unreal.',
        },
        {
          type: 'p',
          text: 'Isso não torna herança um erro. Ela continua sendo a ferramenta certa para uma **interface estável com implementações variadas** — `Weapon`, `Ability`, um efeito de status — e é como você se conecta à engine (`AActor`, `UActorComponent`). O que times experientes evitam são hierarquias profundas usadas para compartilhar código.',
        },
        {
          type: 'callout',
          tone: 'industry',
          title: 'O que um revisor procura em uma classe nova',
          text: 'Uma lista que cabe em um code review:',
          items: [
            'Qual é o invariante? Dá para escrevê-lo em uma frase? O construtor o estabelece e toda função pública o preserva?',
            'Existe algum campo público, ou algum setter, que permita quebrá-lo?',
            'Os membros são inicializados na lista, na ordem da declaração, sem depender uns dos outros?',
            'Se há funções virtuais: o destrutor é virtual? Toda sobrescrita tem `override`?',
            'Se há herança: a derivada pode substituir a base em **todo** uso? Ou é reaproveitamento de código que deveria ser um membro?',
            'Algum objeto polimórfico é passado ou guardado por valor?',
            'Na Unreal: o construtor só define padrões e cria Components? Toda função sobrescrita chama `Super::`?',
          ],
        },
      ],
    },
  ],

  mistakes: [
    {
      title: 'Destrutor não virtual em uma classe base polimórfica',
      symptom: 'Recursos da classe derivada nunca são liberados quando o objeto é destruído por um ponteiro para a base. Nenhum erro em tempo de execução.',
      cause: 'Sem `virtual`, `delete base` escolhe o destrutor pelo tipo do ponteiro. O destrutor da derivada e os dos membros dela não rodam; pelo padrão, o comportamento é indefinido.',
      fix: 'Em toda classe com alguma função virtual, declare `virtual ~Classe() = default;`. Compile com `-Wall` no GCC/Clang e leia o aviso `-Wdelete-non-virtual-dtor`.',
      code: {
        context: 'cpp-standard',
        code: code`
          class Weapon {
          public:
              ~Weapon() {}                  // deveria ser: virtual ~Weapon() = default;
              virtual void attack() const;
          };

          Weapon* weapon = new Bow;
          delete weapon;                    // ~Bow() não roda
        `,
        highlight: [3, 8],
      },
    },
    {
      title: 'Confiar na ordem da lista de inicialização',
      symptom: 'Um membro começa com lixo, ou com zero, embora a lista de inicialização “claramente” lhe dê um valor.',
      cause: 'Os membros são inicializados na ordem em que foram declarados na classe. Um inicializador que lê outro membro declarado depois lê memória ainda não inicializada.',
      fix: 'Inicialize cada membro a partir dos parâmetros do construtor, não de outros membros, e escreva a lista na ordem da declaração. Trate `-Wreorder` como erro.',
    },
    {
      title: 'Sobrescrever sem override',
      symptom: 'A versão da classe base continua sendo chamada, embora a derivada “tenha a mesma função”.',
      cause: 'A assinatura não é idêntica — falta um `const`, um parâmetro tem outro tipo — e a derivada declarou uma função nova, que esconde a da base em vez de sobrescrevê-la.',
      fix: 'Escreva `override` em toda função que sobrescreve. O compilador passa a recusar qualquer divergência de assinatura.',
      code: {
        context: 'cpp-standard',
        code: code`
          class Weapon {
          public:
              virtual int rollDamage(int level) const;
          };

          class Bow : public Weapon {
          public:
              int rollDamage(float level) const;   // outra função: não sobrescreve nada
          };
        `,
        highlight: [8],
      },
    },
    {
      title: 'Passar ou guardar um objeto polimórfico por valor',
      symptom: 'Dentro de uma função, ou depois de entrar em um contêiner, o objeto “esquece” que era de uma classe derivada.',
      cause: 'Object slicing: copiar um derivado para uma variável do tipo base copia só o subobjeto de base. A cópia é, de fato, um objeto da classe base.',
      fix: 'Receba objetos polimórficos por referência (`const Weapon&`) e guarde-os por ponteiro. Tornar a base abstrata faz o compilador recusar a cópia por valor.',
    },
    {
      title: 'Chamar função virtual no construtor esperando a versão da derivada',
      symptom: 'A inicialização “personalizada” da derivada não acontece; com função virtual pura, o programa aborta com `pure virtual method called`.',
      cause: 'Enquanto o construtor da base roda, a parte derivada ainda não existe, e o despacho virtual vai para a própria base.',
      fix: 'Passe à base, como argumentos do construtor, os dados de que ela precisa; ou faça a etapa que depende do tipo final depois da construção. Na Unreal, essa etapa é o `BeginPlay`.',
    },
    {
      title: 'Herança privada por acidente',
      symptom: 'Erro de compilação ao passar um objeto da derivada onde se espera a base: `is an inaccessible base of`.',
      cause: 'Em `class Bow : Weapon`, sem a palavra `public`, a herança é privada: a relação “é um” fica invisível para o resto do programa.',
      fix: 'Escreva sempre `class Bow : public Weapon`.',
    },
    {
      title: 'Na Unreal: lógica de jogo no construtor, ou esquecer Super::',
      symptom: 'O editor trava ao abrir, logo depois de uma compilação; ou o evento BeginPlay de um Blueprint derivado nunca dispara.',
      cause: 'O construtor de uma classe `U`/`A` roda para criar o Class Default Object, quando não há mundo nem outros Actors. E uma função sobrescrita que não chama `Super::` corta o que as classes acima faziam.',
      fix: 'No construtor, apenas valores padrão e criação de Components. O que depende do mundo vai em `BeginPlay`, começando por `Super::BeginPlay();`.',
    },
  ],

  comprehension: [
    {
      id: 'c-struct-class',
      kind: 'choice',
      skill: 'explain',
      concepts: ['classes-encapsulation'],
      prompt: 'Para a linguagem C++, qual é a diferença entre `struct` e `class`?',
      options: [
        { text: '`struct` não pode ter funções-membro nem construtor.', why: 'Pode ter os dois, além de membros privados e herança.' },
        { text: 'Objetos de `struct` ficam na stack; objetos de `class` ficam no heap.', why: 'Essa é a regra de C#. Em C++, onde o objeto vive depende de como ele é criado, não do tipo.' },
        {
          text: 'Apenas os padrões de acesso: membros e herança são públicos em `struct` e privados em `class`.',
          correct: true,
          why: 'Todo o resto é idêntico. A escolha entre os dois é convenção: `class` quando há invariante.',
        },
        { text: '`struct` é copiado por valor; `class` é passada por referência.', why: 'Os dois são copiados por valor, a menos que você use uma referência ou um ponteiro.' },
      ],
      explanation:
        'As duas palavras declaram um tipo de classe. A convenção — usar `class` quando existe um invariante a proteger — comunica intenção ao leitor, mas o compilador trata os dois da mesma forma.',
    },
    {
      id: 'c-invariant-api',
      kind: 'multi',
      skill: 'read',
      concepts: ['classes-encapsulation'],
      prompt: 'Uma classe `Stamina` deve garantir `0 <= m_current <= m_max`. Quais destas funções públicas **permitem** que código de fora quebre o invariante?',
      options: [
        { text: '`void set(int value) { m_current = value; }`', correct: true, why: 'Aceita qualquer valor, inclusive negativo ou acima do máximo.' },
        { text: '`int& current() { return m_current; }`', correct: true, why: 'Devolve uma referência para o campo privado: quem a recebe escreve o que quiser, sem passar pela classe.' },
        { text: '`int current() const { return m_current; }`', why: 'Devolve uma cópia do valor e não altera o objeto.' },
        { text: '`bool spend(int cost) { if (cost < 0 || cost > m_current) return false; m_current -= cost; return true; }`', why: 'Só altera o estado quando o resultado continua dentro do intervalo.' },
      ],
      explanation:
        'O invariante vale enquanto **toda** função pública o preservar. Um setter sem validação e um getter que devolve referência não constante são campos públicos disfarçados.',
    },
    {
      id: 'c-lifecycle-order',
      kind: 'order',
      skill: 'trace',
      concepts: ['constructors-destructors', 'composition-inheritance'],
      prompt: '`Bow` herda de `Weapon` e tem um membro `Quiver m_quiver`. Ordene o que acontece em `{ Bow bow; }`, do início ao fim do bloco.',
      items: [
        'Construtor de `Weapon` (subobjeto de base)',
        'Construtor do membro `m_quiver`',
        'Corpo do construtor de `Bow`',
        'Corpo do destrutor de `Bow`',
        'Destrutor do membro `m_quiver`',
        'Destrutor de `Weapon`',
      ],
      explanation:
        'Construção: base, membros na ordem de declaração, corpo. Destruição: o espelho exato. Enquanto o corpo de `~Bow()` roda, o membro e a base ainda estão vivos e podem ser usados.',
    },
    {
      id: 'c-scope-output',
      kind: 'predict',
      skill: 'trace',
      concepts: ['constructors-destructors'],
      prompt: 'O que este programa imprime? Escreva a saída em uma linha, com os espaços entre as palavras.',
      code: {
        context: 'cpp-standard',
        code: code`
          #include <cstdio>

          struct Torch {
              explicit Torch(int n) : id(n) { std::printf("on%d ", id); }
              ~Torch() { std::printf("off%d ", id); }
              int id;
          };

          int main() {
              Torch a{1};
              {
                  Torch b{2};
              }
              Torch c{3};
          }
        `,
      },
      accept: ['on1 on2 off2 on3 off3 off1'],
      placeholder: 'on1 …',
      explanation:
        '`b` morre na chave que fecha o bloco interno, antes de `c` nascer. No fim de `main`, `c` e `a` são destruídos na ordem inversa da construção: `c` primeiro.',
    },
    {
      id: 'c-compose-or-inherit',
      kind: 'choice',
      skill: 'design',
      concepts: ['composition-inheritance'],
      prompt: 'Um `Merchant` precisa de uma lista de itens à venda. Já existe uma classe `Inventory` com `add`, `remove` e `clear`. Qual é o melhor desenho?',
      options: [
        { text: '`class Merchant : public Inventory`', why: 'Todo código do jogo passaria a poder chamar `clear()` no mercador, e a tratá-lo como um inventário qualquer.' },
        {
          text: '`class Merchant` com um membro privado `Inventory m_stock` e funções próprias (`buy`, `sell`)',
          correct: true,
          why: 'O mercador tem um estoque. Ele expõe as operações do seu domínio e mantém as regras de compra e venda em um lugar só.',
        },
        { text: '`class Inventory : public Merchant`', why: 'Inverte a relação: um inventário certamente não é um mercador.' },
        { text: 'Copiar o código de `Inventory` para dentro de `Merchant`', why: 'Duplica a lógica e seus defeitos. Composição reaproveita o código sem duplicar.' },
      ],
      explanation:
        'Herança pública exporta toda a interface da base e promete substituição. Quando o objetivo é reaproveitar uma capacidade, um membro privado dá o mesmo código com um contrato muito menor.',
    },
    {
      id: 'c-virtual-mechanism',
      kind: 'choice',
      skill: 'explain',
      concepts: ['virtual-dispatch'],
      prompt: 'Em MSVC, GCC e Clang, o que o código gerado para `weapon->attack()` faz quando `attack` é virtual?',
      options: [
        { text: 'Compara o nome da classe do objeto com uma lista de nomes, em tempo de execução.', why: 'Não há comparação de nomes. O despacho é um acesso indexado a uma tabela.' },
        {
          text: 'Lê o vptr guardado no objeto, lê o endereço no slot de `attack` da vtable e faz uma chamada indireta.',
          correct: true,
          why: 'Duas leituras de memória e um call indireto. O tipo do ponteiro só serviu para o compilador saber qual slot usar.',
        },
        { text: 'Chama `Weapon::attack`, que por dentro verifica o tipo e repassa para a derivada.', why: 'A função da base não é executada; o desvio acontece antes da chamada.' },
        { text: 'O compilador gera uma cópia da função chamadora para cada classe derivada.', why: 'Isso descreve templates. A função chamadora é compilada uma única vez.' },
      ],
      explanation:
        'O padrão só exige o resultado, mas o mecanismo dos três compiladores é este. Dele saem o custo (indireção, sem inlining) e as regras: destrutor virtual, slicing, comportamento em construtores.',
    },
    {
      id: 'c-find-defects',
      kind: 'lines',
      skill: 'debug',
      concepts: ['virtual-dispatch', 'constructors-destructors'],
      prompt: 'Este programa deveria imprimir `investida` e depois `~Boss: arena liberada`. Marque as **três** linhas que causam os defeitos (a causa, não o lugar onde o sintoma aparece).',
      code: {
        context: 'cpp-standard',
        code: code`
          class Enemy {
          public:
              ~Enemy() { std::puts("~Enemy"); }
              virtual void update() { std::puts("patrulha"); }
          };

          class Boss : public Enemy {
          public:
              ~Boss() { std::puts("~Boss: arena liberada"); }
              void update() const { std::puts("investida"); }
          };

          void tick(Enemy enemy) { enemy.update(); }

          int main() {
              Enemy* boss = new Boss;
              tick(*boss);
              delete boss;
          }
        `,
      },
      correctLines: [3, 10, 13],
      explanation:
        'Linha 3: destrutor não virtual; `delete boss` não chega a `~Boss()`. Linha 10: o `const` a mais faz de `Boss::update` uma função nova, que não sobrescreve a da base — `override` teria transformado isso em erro de compilação. Linha 13: o parâmetro por valor copia apenas a parte `Enemy` (slicing); mesmo com a linha 10 corrigida, `tick` chamaria `Enemy::update`.',
    },
    {
      id: 'c-why-declaration-order',
      kind: 'open',
      skill: 'explain',
      concepts: ['constructors-destructors'],
      prompt: 'Explique, com suas palavras, por que C++ inicializa os membros na ordem da declaração e não na ordem escrita na lista de inicialização de cada construtor.',
      rubric: [
        'Diz que a destruição acontece na ordem inversa da construção.',
        'Observa que uma classe pode ter vários construtores, mas tem um único destrutor.',
        'Conclui que a ordem precisa ser uma propriedade da classe, conhecida em tempo de compilação, e não de cada construtor.',
        'Menciona a consequência prática: um inicializador não deve depender de um membro declarado depois.',
      ],
      modelAnswer:
        'Membros precisam ser destruídos na ordem inversa em que foram construídos, porque um membro pode depender de outro construído antes. A classe tem um só destrutor, mas pode ter vários construtores; se cada um escolhesse sua ordem, o destrutor teria de registrar e consultar, em tempo de execução, qual ordem foi usada naquele objeto. Fixando a ordem na declaração, ela é a mesma para todos os construtores e o destrutor a inverte sem custo. Na prática: a lista de inicialização só diz *com que valor* cada membro nasce, e um membro nunca deve ser inicializado a partir de outro declarado depois dele.',
      explanation:
        'A regra parece arbitrária até se olhar para o destrutor. É um bom exemplo de como C++ troca flexibilidade por algo que pode ser resolvido inteiramente em tempo de compilação.',
    },
  ],

  exercises: [
    {
      id: 'e-init-order',
      title: 'A forja antes da lâmina',
      kind: 'debug',
      target: 'cpp',
      concepts: ['constructors-destructors'],
      prompt:
        'Uma `Smithy` (ferraria) tem uma forja e uma lâmina, e a lâmina só pode ser forjada com a forja acesa. A lista de inicialização foi escrita na ordem certa, mas a saída mostra a lâmina sendo forjada primeiro. Compile, **leia o aviso do compilador** e corrija a classe `Smithy` sem alterar `Forge`, `Blade` nem `main`.',
      requirements: [
        'A forja é acesa antes de a lâmina ser forjada, e apagada depois de a lâmina ser guardada.',
        'O programa compila sem nenhum warning.',
        '`Forge`, `Blade` e `main` continuam exatamente como estavam.',
      ],
      starter: code`
        #include <cstdio>

        class Forge {
        public:
            Forge()  { std::puts("forja acesa"); }
            ~Forge() { std::puts("forja apagada"); }

            int temperature() const { return 1200; }
        };

        class Blade {
        public:
            explicit Blade(int temperature) {
                std::printf("lamina forjada a %d graus\n", temperature);
            }
            ~Blade() { std::puts("lamina guardada"); }
        };

        // Leia o aviso do compilador e responda: o que, nesta classe, determina a ordem
        // em que os membros são construídos? Ajuste isso.
        class Smithy {
        public:
            Smithy() : m_forge(), m_blade(m_forge.temperature()) {}

        private:
            Blade m_blade;
            Forge m_forge;
        };

        int main() {
            Smithy smithy;
        }
      `,
      expectedStdout: 'forja acesa\nlamina forjada a 1200 graus\nlamina guardada\nforja apagada\n',
      hints: [
        'O aviso é `-Wreorder`. Ele cita dois membros e diz qual será inicializado depois de qual. Compare com o que a lista de inicialização sugere.',
        'O que determina a ordem de construção dos membros: a lista depois dos dois-pontos, ou as linhas dentro de `private:`?',
        'Troque a ordem das **declarações** de `m_blade` e `m_forge`. A lista de inicialização já está na ordem que você quer; ela só não tinha poder para impor isso.',
      ],
      solution: {
        code: code`
          #include <cstdio>

          class Forge {
          public:
              Forge()  { std::puts("forja acesa"); }
              ~Forge() { std::puts("forja apagada"); }

              int temperature() const { return 1200; }
          };

          class Blade {
          public:
              explicit Blade(int temperature) {
                  std::printf("lamina forjada a %d graus\n", temperature);
              }
              ~Blade() { std::puts("lamina guardada"); }
          };

          // A lâmina depende da forja, então a forja precisa ser construída primeiro.
          class Smithy {
          public:
              // A lista descreve como inicializar cada membro, mas não define a ordem. Agora
              // ela coincide com a ordem real e pode ser lida sem engano.
              Smithy() : m_forge(), m_blade(m_forge.temperature()) {}

          private:
              // Declarado primeiro: construído primeiro e destruído por último.
              Forge m_forge;
              // Construído depois, quando m_forge já existe; é destruído antes dele. Ler um
              // membro ainda não construído seria comportamento indefinido.
              Blade m_blade;
          };

          int main() {
              // O fim do escopo dispara os destrutores na ordem inversa da construção.
              Smithy smithy;
          }
        `,
        explanation:
          'Os membros são construídos na ordem em que aparecem na classe, e destruídos na ordem inversa; a lista de inicialização não muda isso. No código original, `m_blade` era construído primeiro e chamava `temperature()` sobre uma forja que ainda não existia — comportamento indefinido, que só “funcionava” porque essa função não lê nenhum campo. Esse é o pior tipo de defeito: o que passa nos testes. Repare que a correção consertou também a destruição, sem que você tocasse nela: a lâmina agora é guardada antes de a forja apagar.',
        notes: [
          { line: 28, text: 'A ordem das declarações é a ordem de construção. Quando um membro depende de outro, essa dependência precisa estar visível aqui — vale um comentário.' },
          { line: 24, text: 'Com a lista na mesma ordem da declaração, o código diz o que acontece e o aviso `-Wreorder` desaparece.' },
        ],
      },
    },
    {
      id: 'e-health-invariant',
      title: 'Uma vida que não pode ficar inválida',
      kind: 'implement',
      target: 'cpp',
      concepts: ['classes-encapsulation'],
      prompt:
        'A classe `Health` abaixo compila, mas não protege nada: a vida passa do máximo e fica negativa. Reescreva `takeDamage`, `heal` e `isDead` para que o invariante `0 <= m_current <= m_max` valha depois de **qualquer** sequência de chamadas. Faça isso sem olhar para a versão da aula; depois compare. Não altere `main`.',
      requirements: [
        'Depois de qualquer chamada, `0 <= current() <= máximo`.',
        'Quantidades negativas ou nulas em `takeDamage` e `heal` são ignoradas (dano negativo não cura).',
        'Nenhum campo se tornou público e nenhuma função pública nova permite gravar um valor arbitrário.',
        'A saída é exatamente a esperada.',
      ],
      starter: code`
        #include <cstdio>

        class Health {
        public:
            explicit Health(int max) : m_current(max), m_max(max) {}

            // Mantenha o invariante: 0 <= m_current <= m_max
            void takeDamage(int amount) {
                // Rejeite quantidades que não representam dano.

                // Reduza a vida sem permitir que o limite inferior seja ultrapassado.
                // O desconto simples abaixo ainda não garante isso.
                m_current -= amount;
            }
            void heal(int amount) {
                // Rejeite quantidades que não representam cura.

                // Aumente a vida respeitando o máximo. Considere também um argumento
                // enorme: a conta intermediária precisa continuar válida.
                m_current += amount;
            }

            int  current() const { return m_current; }
            // Com o invariante garantido, qual valor exato de vida significa morte?
            bool isDead() const  { return m_current < 0; }

        private:
            int m_current;
            int m_max;
        };

        int main() {
            Health hp{100};

            hp.takeDamage(30);
            std::printf("%d\n", hp.current());

            hp.heal(50);
            std::printf("%d\n", hp.current());

            hp.takeDamage(-40);
            std::printf("%d\n", hp.current());

            hp.takeDamage(250);
            std::printf("%d %s\n", hp.current(), hp.isDead() ? "morto" : "vivo");
        }
      `,
      expectedStdout: '70\n100\n100\n0 morto\n',
      hints: [
        'Execute o código inicial e anote a saída. Para cada linha diferente da esperada, diga qual parte do invariante foi violada: o limite de baixo ou o de cima.',
        'Cada função precisa de duas decisões: o que fazer com um argumento sem sentido (zero ou negativo) e o que fazer quando o resultado sairia do intervalo.',
        'Em `takeDamage`: se `amount <= 0`, retorne; se `amount >= m_current`, a vida vira 0; senão, subtraia. `heal` é simétrica, com `m_max`. E `isDead` deve comparar com zero usando `==`: com o invariante valendo, a vida nunca é negativa.',
      ],
      solution: {
        code: code`
          #include <cstdio>

          class Health {
          public:
              // A vida começa cheia; explicit impede conversão implícita de int em Health.
              explicit Health(int max) : m_current(max), m_max(max) {}

              void takeDamage(int amount) {
                  // Dano nulo ou negativo é ignorado, senão viraria cura.
                  if (amount <= 0) return;
                  // Compara antes de subtrair: o resultado nunca passa por um valor negativo.
                  m_current = amount >= m_current ? 0 : m_current - amount;
              }

              void heal(int amount) {
                  // Mesma proteção para a cura: valores inválidos não alteram o estado.
                  if (amount <= 0) return;
                  // Compara a cura com o espaço restante. Assim a soma só é feita quando cabe, o
                  // que evita overflow de int com sinal (comportamento indefinido).
                  m_current = amount >= m_max - m_current ? m_max : m_current + amount;
              }

              // Consulta const: lê o estado sem poder alterá-lo.
              int  current() const { return m_current; }
              // Como a vida nunca fica abaixo de zero, morto equivale a vida igual a zero.
              bool isDead() const  { return m_current == 0; }

          private:
              // Privados: só as funções acima podem mudá-los, e é isso que sustenta o
              // invariante.
              int m_current;
              int m_max;
          };

          int main() {
              Health hp{100};

              hp.takeDamage(30);
              std::printf("%d\n", hp.current());

              hp.heal(50);
              std::printf("%d\n", hp.current());

              hp.takeDamage(-40);
              std::printf("%d\n", hp.current());

              hp.takeDamage(250);
              std::printf("%d %s\n", hp.current(), hp.isDead() ? "morto" : "vivo");
          }
        `,
        explanation:
          'O código inicial imprimia `70`, `120`, `160` e `-90 morto`: três violações em quatro linhas. Na solução, cada função valida a entrada e satura o resultado, de modo que nenhum caminho deixa o objeto fora do intervalo. Outras formas são aceitáveis — `std::min` e `std::max`, por exemplo — desde que a conta intermediária não possa estourar. O ganho não está nas quatro linhas de lógica, e sim em onde elas moram: agora existe um único lugar no programa capaz de alterar a vida.',
        notes: [
          { line: 12, text: 'Comparar antes de subtrair evita passar por um valor negativo.' },
          { line: 20, text: '`m_max - m_current` é o espaço que falta até o máximo. Comparar `amount` com ele evita a soma `m_current + amount`, que poderia estourar com um argumento enorme.' },
          { line: 26, text: 'Com o invariante garantido, “morto” é exatamente “vida igual a zero”.' },
        ],
      },
    },
    {
      id: 'e-virtual-dtor',
      title: 'O arco que não devolve as flechas',
      kind: 'debug',
      target: 'cpp',
      concepts: ['virtual-dispatch', 'constructors-destructors'],
      prompt:
        'Este programa tem os dois defeitos mais comuns de hierarquias polimórficas, e o compilador avisa dos dois. Compile, leia os **dois** warnings e explique cada um para si mesmo antes de corrigir. Não altere `main`.',
      requirements: [
        'A chamada `weapon->attack()` executa a versão de `Bow`.',
        '`delete weapon` executa o destrutor de `Bow` e depois o de `Weapon`.',
        'Toda função que sobrescreve está marcada com `override`.',
        'O programa compila sem nenhum warning.',
      ],
      starter: code`
        #include <cstdio>

        class Weapon {
        public:
            // O objeto será destruído através de um ponteiro para a base. O que esta
            // declaração precisa informar para o destrutor certo ser escolhido?
            ~Weapon() { std::puts("~Weapon"); }

            virtual void attack() const { std::puts("golpe"); }
        };

        class Bow : public Weapon {
        public:
            ~Bow() { std::puts("~Bow: flechas devolvidas"); }

            // Compare esta assinatura com a da base, inclusive o que vem depois dos
            // parênteses. Peça ao compilador que verifique a sobrescrita.
            void attack() { std::puts("flecha"); }
        };

        int main() {
            Weapon* weapon = new Bow;
            weapon->attack();
            delete weapon;
        }
      `,
      expectedStdout: 'flecha\n~Bow: flechas devolvidas\n~Weapon\n',
      hints: [
        'Um aviso diz que uma função virtual `was hidden`; o outro fala em `non-virtual destructor`. Cada um aponta para uma linha diferente.',
        'Compare, caractere por caractere, a assinatura de `attack` nas duas classes. Depois acrescente `override` em `Bow::attack` e veja o aviso virar erro.',
        '`Bow::attack` precisa do `const`. E o destrutor de `Weapon` precisa de `virtual`, para que `delete` o procure na vtable do objeto.',
      ],
      solution: {
        code: code`
          #include <cstdio>

          class Weapon {
          public:
              // Destrutor virtual: delete por Weapon* chama primeiro o destrutor do tipo real.
              // Sem isso o comportamento é indefinido.
              virtual ~Weapon() { std::puts("~Weapon"); }

              // Função virtual: a versão é escolhida em execução pelo tipo dinâmico, com uma
              // chamada indireta.
              virtual void attack() const { std::puts("golpe"); }
          };

          class Bow : public Weapon {
          public:
              // override pede ao compilador que confirme a sobrescrita do destrutor virtual.
              ~Bow() override { std::puts("~Bow: flechas devolvidas"); }

              // Com o const, a assinatura coincide com a da base. Sem ele seria uma função
              // nova, e a chamada pela base continuaria usando a versão de Weapon.
              void attack() const override { std::puts("flecha"); }
          };

          int main() {
              // Objeto dinâmico visto por um ponteiro de base.
              Weapon* weapon = new Bow;
              weapon->attack();
              // Executa ~Bow e depois ~Weapon, e libera a memória.
              delete weapon;
          }
        `,
        explanation:
          'O original imprimia `golpe` e `~Weapon`. Primeiro defeito: sem o `const`, `Bow::attack()` era uma função nova que escondia a da base; pelo ponteiro `Weapon*`, a chamada continuava indo para `Weapon::attack`. Segundo: com destrutor não virtual, `delete weapon` escolhia `~Weapon()` pelo tipo do ponteiro e `~Bow()` nunca rodava — comportamento indefinido. As duas correções são uma palavra cada. `override` no destrutor é opcional, mas faz o compilador confirmar que o da base é virtual.',
        notes: [
          { line: 7, text: 'Com `virtual`, o destrutor ganha um slot na vtable e é escolhido pelo tipo dinâmico do objeto.' },
          { line: 21, text: 'Agora a assinatura é idêntica à da base, e `override` garante que continue sendo.' },
        ],
      },
    },
    {
      id: 'e-abstract-ability',
      title: 'Habilidades atrás de uma interface',
      kind: 'implement',
      target: 'cpp',
      concepts: ['virtual-dispatch', 'composition-inheritance'],
      prompt:
        'A função `tryCast` já está pronta e só conhece a classe abstrata `Ability`. Escreva as classes `Fireball` (nome `Fireball`, custo 30) e `Blink` (nome `Blink`, custo 12) para que o programa compile e produza a saída esperada. Não altere `Ability`, `tryCast` nem `main`.',
      requirements: [
        '`Fireball` e `Blink` herdam publicamente de `Ability` e implementam as duas funções virtuais puras.',
        'Toda função sobrescrita está marcada com `override` e tem a mesma assinatura da base, incluindo o `const`.',
        '`Ability`, `tryCast` e `main` não foram alterados.',
        'A saída é exatamente a esperada.',
      ],
      starter: code`
        #include <cstdio>

        class Ability {
        public:
            virtual ~Ability() = default;

            virtual const char* name() const = 0;
            virtual int manaCost() const = 0;
        };

        // Primeira habilidade: declare um tipo que possa ser usado onde se espera uma
        // Ability.

        // Dentro dele, informe o nome da bola de fogo cumprindo o contrato da base.

        // E informe o custo de mana dela, também com a assinatura exata da base.

        // Segunda habilidade: um tipo independente do anterior, ligado à mesma
        // interface.

        // Faça-o responder com o próprio nome.

        // Faça-o responder com o próprio custo, conforme o enunciado.

        // Tenta usar a habilidade: desconta a mana, ou avisa que ela não basta.
        bool tryCast(const Ability& ability, int& mana) {
            if (ability.manaCost() > mana) {
                std::printf("%s: mana insuficiente\n", ability.name());
                return false;
            }
            mana -= ability.manaCost();
            std::printf("%s (-%d)\n", ability.name(), ability.manaCost());
            return true;
        }

        int main() {
            int mana = 50;
            Fireball fireball;
            Blink blink;

            tryCast(fireball, mana);
            tryCast(blink, mana);
            tryCast(fireball, mana);

            std::printf("mana: %d\n", mana);
        }
      `,
      expectedStdout: 'Fireball (-30)\nBlink (-12)\nFireball: mana insuficiente\nmana: 8\n',
      hints: [
        'O primeiro erro de compilação diz que `Fireball` não foi declarado. Depois de declarar a classe, se o erro mudar para “cannot declare variable to be of abstract type”, leia a nota que acompanha: ela lista as funções puras que faltam.',
        'Cada classe tem a forma `class Fireball : public Ability { public: … };`, com duas funções-membro `const` marcadas com `override`.',
        '`const char* name() const override { return "Fireball"; }` e `int manaCost() const override { return 30; }`. `Blink` é igual, com outros valores.',
      ],
      solution: {
        code: code`
          #include <cstdio>

          class Ability {
          public:
              // Destrutor virtual para permitir destruição segura pela interface.
              virtual ~Ability() = default;

              // O "= 0" torna a função pura: Ability não pode ser instanciada.
              virtual const char* name() const = 0;
              virtual int manaCost() const = 0;
          };

          // Herança pública: Fireball pode ser usada como uma Ability.
          class Fireball : public Ability {
          public:
              // Literal de texto com duração estática, então o ponteiro segue válido.
              const char* name() const override { return "Fireball"; }
              // override faz o compilador conferir a assinatura; const permite a chamada por
              // referência constante.
              int manaCost() const override { return 30; }
          };

          // Segunda implementação, sem qualquer mudança em tryCast.
          class Blink : public Ability {
          public:
              // Nome próprio desta habilidade.
              const char* name() const override { return "Blink"; }
              // Custo próprio; não há dado armazenado no objeto, só o comportamento.
              int manaCost() const override { return 12; }
          };

          // Tenta usar a habilidade: desconta a mana, ou avisa que ela não basta.
          // Conhece apenas a interface; a versão chamada é decidida em execução.
          bool tryCast(const Ability& ability, int& mana) {
              if (ability.manaCost() > mana) {
                  std::printf("%s: mana insuficiente\n", ability.name());
                  return false;
              }
              mana -= ability.manaCost();
              std::printf("%s (-%d)\n", ability.name(), ability.manaCost());
              return true;
          }

          int main() {
              int mana = 50;
              Fireball fireball;
              Blink blink;

              tryCast(fireball, mana);
              tryCast(blink, mana);
              tryCast(fireball, mana);

              std::printf("mana: %d\n", mana);
          }
        `,
        explanation:
          '`tryCast` foi escrita e compilada sem saber que `Fireball` e `Blink` existem: ela depende só do contrato de `Ability`. Uma terceira habilidade entra no jogo sem tocar nessa função — é para isso que serve uma interface. Note também o que **não** foi preciso: nenhum construtor, nenhum destrutor, nenhum campo. O destrutor virtual herdado de `Ability` já cobre as derivadas. Uma pergunta para levar adiante: nome e custo são apenas dados; uma única classe `Ability` com dois campos resolveria este caso sem herança. Funções virtuais se justificam quando o **comportamento** varia, não só os valores.',
        notes: [
          { line: 14, text: 'Herança pública: um `Fireball` pode ser passado onde se espera `const Ability&`.' },
          { line: 17, text: 'Mesma assinatura da base, com `const`. Sem ele, `override` acusaria o erro.' },
        ],
      },
    },
    {
      id: 'e-unreal-review',
      title: 'Code review: um Actor que confunde os mundos',
      kind: 'review',
      target: 'unreal',
      concepts: ['constructors-destructors', 'virtual-dispatch'],
      prompt:
        'Um colega abriu um pull request com o Actor abaixo e relatou que “o editor fecha sozinho ao abrir o projeto”. Sem compilar, encontre os quatro problemas ligados ao ciclo de vida, explique cada um com os conceitos desta aula e reescreva os dois trechos. Este exercício não é verificado automaticamente: compare sua resposta com a solução comentada.',
      requirements: [
        'O construtor não acessa o mundo nem executa lógica de jogo.',
        '`BeginPlay` está declarado com `virtual … override` e começa chamando `Super::BeginPlay()`.',
        'A classe não declara destrutor; a limpeza de gameplay está em `EndPlay`, que chama `Super::EndPlay`.',
        'Você consegue explicar por que o editor fechava ao abrir o projeto.',
      ],
      starter: code`
        // TrainingDummy.h (trecho)
        UCLASS()
        class MYGAME_API ATrainingDummy : public AActor
        {
            GENERATED_BODY()

        public:
            ATrainingDummy();
            ~ATrainingDummy();

            void BeginPlay();

        private:
            float Health = 100.0f;
            double SpawnTime = 0.0;
        };

        // TrainingDummy.cpp (trecho)
        ATrainingDummy::ATrainingDummy()
        {
            SpawnTime = GetWorld()->GetTimeSeconds();
            UE_LOG(LogTemp, Display, TEXT("Dummy pronto para o combate"));
        }

        ATrainingDummy::~ATrainingDummy()
        {
            UE_LOG(LogTemp, Display, TEXT("Dummy saiu de jogo"));
        }

        void ATrainingDummy::BeginPlay()
        {
            Health = 100.0f;
        }
      `,
      hints: [
        'Para quais objetos o construtor de uma classe `A` roda? Em qual deles `GetWorld()` não tem um mundo para devolver?',
        'Quem decide quando o destrutor de um Actor roda? Esse momento coincide com “saiu de jogo”?',
        '`BeginPlay` está sem `override` e sem `Super::BeginPlay()`. O que as classes acima de `ATrainingDummy` — e um Blueprint derivado — deixam de fazer?',
      ],
      solution: {
        code: code`
          // TrainingDummy.h (trecho)
          UCLASS()
          class MYGAME_API ATrainingDummy : public AActor
          {
              GENERATED_BODY()

          public:
              // Só o construtor permanece: a limpeza de jogo não pertence a um destrutor.
              ATrainingDummy();

          protected:
              // override obriga a assinatura a coincidir com a da base; sem isso a função
              // poderia nunca ser chamada pela engine.
              virtual void BeginPlay() override;
              // Ponto de encerramento que informa por que o Actor está saindo.
              virtual void EndPlay(const EEndPlayReason::Type EndPlayReason) override;

          private:
              float Health = 100.0f;
              double SpawnTime = 0.0;
          };

          // TrainingDummy.cpp (trecho)
          ATrainingDummy::ATrainingDummy()
          {
              // O construtor só configura o próprio objeto. Ele roda também para o CDO, quando
              // não existe mundo: chamar GetWorld ali derrubava o editor.
              PrimaryActorTick.bCanEverTick = false;
          }

          void ATrainingDummy::BeginPlay()
          {
              // Preserva o comportamento da classe base antes do código próprio.
              Super::BeginPlay();

              // Aqui o Actor está em jogo, então o mundo existe.
              SpawnTime = GetWorld()->GetTimeSeconds();
              UE_LOG(LogTemp, Display, TEXT("%s pronto para o combate"), *GetName());
          }

          void ATrainingDummy::EndPlay(const EEndPlayReason::Type EndPlayReason)
          {
              UE_LOG(LogTemp, Display, TEXT("%s saiu de jogo"), *GetName());

              // A base é chamada depois da limpeza própria.
              Super::EndPlay(EndPlayReason);
          }
        `,
        explanation:
          '**(1)** O construtor roda também para o Class Default Object, criado quando o módulo é carregado. Esse objeto não pertence a mundo algum: `GetWorld()` devolve nulo e a linha seguinte desreferencia um ponteiro nulo — o editor cai ao abrir. **(2)** O log “pronto para o combate” no construtor seria emitido para o CDO e para cada instância criada no editor, sem jogo rodando. **(3)** O destrutor de um Actor roda quando o garbage collector da engine decide, não quando o Actor sai de jogo; a limpeza de gameplay pertence a `EndPlay`. **(4)** `BeginPlay` sem `override` não é conferido contra a base, e sem `Super::BeginPlay()` corta o que `AActor` faz naquele ponto, incluindo o evento BeginPlay de Blueprints derivados. O valor inicial de `Health` já está no inicializador do membro; repeti-lo em `BeginPlay` era ruído.',
        notes: [
          { line: 14, text: 'Na base, `BeginPlay` e `EndPlay` são `protected`; manter o mesmo nível evita ampliar a interface pública do Actor.' },
          { line: 37, text: 'Aqui existe um mundo: o Actor já foi colocado em jogo.' },
          { line: 46, text: 'Em funções de encerramento, a convenção é fazer a sua limpeza primeiro e chamar `Super::` por último — a ordem inversa da inicialização, como nos destrutores.' },
        ],
      },
    },
  ],

  unrealTasks: [
    {
      id: 't-ctor-vs-beginplay',
      title: 'Construtor não é BeginPlay: conte quantas vezes cada um roda',
      goal: 'Observar, no log da engine, que o construtor de um Actor roda em momentos em que não há jogo — e que `BeginPlay` não.',
      steps: [
        'Em um projeto C++ da Unreal (o da aula *Anatomia de um projeto Unreal* serve), use **Tools → New C++ Class**, escolha **Actor** como classe base e dê o nome `TrainingDummy`.',
        'Em `TrainingDummy.cpp`, acrescente as duas linhas de `UE_LOG` do trecho abaixo: uma no construtor, outra em `BeginPlay`, depois de `Super::BeginPlay();`.',
        'Feche o editor, compile pelo Visual Studio (**Build → Build Solution**) e abra o projeto de novo.',
        'Abra **Window → Output Log** e digite `[ctor]` no filtro. Antes de fazer qualquer outra coisa, veja se já existe alguma linha — e com que nome de objeto.',
        'Arraste a classe `TrainingDummy` do Content Browser para o nível, duas vezes. Observe o log a cada vez.',
        'Pressione **Play**. Observe as linhas novas de `[ctor]` e de `[BeginPlay]`. Pare o jogo.',
        'Anote quantas vezes o construtor rodou, com quais nomes, e em quais desses momentos o jogo estava de fato rodando.',
      ],
      code: [
        {
          context: 'unreal',
          title: 'TrainingDummy.cpp (trecho)',
          code: code`
            ATrainingDummy::ATrainingDummy()
            {
                PrimaryActorTick.bCanEverTick = true;

                UE_LOG(LogTemp, Display, TEXT("[ctor] %s"), *GetName());
            }

            void ATrainingDummy::BeginPlay()
            {
                Super::BeginPlay();

                UE_LOG(LogTemp, Display, TEXT("[BeginPlay] %s"), *GetName());
            }
          `,
          notes: [
            { line: 5, text: 'Um log no construtor é aceitável como instrumento de investigação. Remova-o depois: não é lugar para código que dependa do jogo.' },
          ],
        },
      ],
      evidence: [
        'Encontrei, no Output Log ou no arquivo de log em `Saved/Logs`, uma linha `[ctor]` cujo nome começa com `Default__`: o Class Default Object.',
        'Vi linhas `[ctor]` ao colocar o Actor no nível, com o jogo parado.',
        'Ao pressionar Play, apareceram linhas `[ctor]` novas, além das de `[BeginPlay]`.',
        '`[BeginPlay]` só apareceu depois do Play, e nunca para o objeto `Default__`.',
      ],
    },
    {
      id: 't-super-beginplay',
      title: 'Provocar o defeito do Super::BeginPlay() esquecido',
      goal: 'Ver um Blueprint derivado de uma classe C++ deixar de receber o evento BeginPlay quando a classe C++ não chama a implementação da base.',
      steps: [
        'No Content Browser, clique com o botão direito → **Blueprint Class**. Em **All Classes**, procure `TrainingDummy` e crie `BP_TrainingDummy`.',
        'No Event Graph do Blueprint, ligue **Event BeginPlay** a um nó **Print String** com o texto `Blueprint: BeginPlay`. Compile e salve.',
        'Coloque um `BP_TrainingDummy` no nível e pressione Play. Confira o texto na tela e a linha `[BeginPlay]` do C++ no Output Log.',
        'Em `TrainingDummy.cpp`, comente a linha `Super::BeginPlay();`. Feche o editor, compile e abra o projeto de novo.',
        'Pressione Play. Observe o que continua acontecendo e o que parou. Procure também, no Output Log, avisos ou erros que não existiam antes, e anote o texto.',
        'Restaure a linha, recompile e confirme que o comportamento voltou.',
      ],
      evidence: [
        'Com `Super::BeginPlay()`, vi as duas mensagens: a do C++ no log e a do Blueprint na tela.',
        'Sem a chamada, a linha `[BeginPlay]` do C++ continuou aparecendo, mas o Print String do Blueprint não.',
        'O compilador não emitiu nenhum aviso sobre a chamada removida.',
        'Depois de restaurar a linha, o evento do Blueprint voltou a disparar.',
      ],
    },
    {
      id: 't-vfptr',
      env: 'toolchain',
      title: 'Ver o vptr e a vtable no debugger',
      goal: 'Constatar que vptr e vtable são dados reais, visíveis no debugger, e seguir uma chamada virtual até a função certa.',
      steps: [
        'No Visual Studio, crie um projeto **Console App** em C++ e selecione a configuração **Debug | x64**.',
        'Substitua o conteúdo do `.cpp` pelo programa abaixo.',
        'Ponha um breakpoint na linha `weapon->attack();` e pressione **F5**.',
        'Na janela **Locals**, expanda `weapon`. Localize o campo `__vfptr` e expanda-o.',
        'Pressione **F11** (*Step Into*) sobre a chamada e veja em qual função o debugger entra.',
        'Pare a execução. Remova a palavra `virtual` do destrutor de `Weapon`, ponha um breakpoint dentro de `~Bow()` e execute de novo.',
      ],
      code: [
        {
          context: 'cpp-standard',
          title: 'main.cpp',
          code: code`
            #include <cstdio>

            struct Plain { int hp; };
            struct Poly  { virtual ~Poly() = default; int hp; };

            class Weapon {
            public:
                virtual ~Weapon() { std::puts("~Weapon"); }
                virtual void attack() const { std::puts("golpe"); }
            };

            class Bow : public Weapon {
            public:
                ~Bow() { std::puts("~Bow"); }
                void attack() const override { std::puts("flecha"); }

            private:
                int m_arrows = 5;
            };

            int main() {
                std::printf("%zu %zu\n", sizeof(Plain), sizeof(Poly));

                Weapon* weapon = new Bow;
                weapon->attack();
                delete weapon;
            }
          `,
        },
      ],
      evidence: [
        'O programa imprimiu `4 16` na primeira linha.',
        'Em `weapon`, o debugger mostrou o campo `__vfptr`, e as entradas dele citam funções de `Bow`, embora a variável seja um `Weapon*`.',
        'F11 entrou em `Bow::attack`.',
        'Sem `virtual` no destrutor de `Weapon`, o breakpoint em `~Bow()` não foi atingido e a saída não tem a linha `~Bow`.',
      ],
    },
  ],

  challenges: [
    {
      id: 'ch-sizeof',
      title: 'Explique cada byte',
      text: 'Escreva um programa que imprime `sizeof` de: uma classe vazia; uma classe com um `char`; a mesma com uma função virtual; a mesma com três funções virtuais; uma derivada dela que acrescenta um `int`; e uma classe que tem a anterior como **membro**. Antes de executar, escreva sua previsão para cada número. Depois explique cada resultado em termos de vptr, alinhamento e padding. No Compiler Explorer, compare GCC e MSVC para x64; no MSVC, a opção não documentada `/d1reportSingleClassLayoutNome` imprime o layout de uma classe durante a compilação. Algum número mudou entre os compiladores? Qual regra do padrão explica o tamanho da classe vazia?',
    },
    {
      id: 'ch-pure-virtual-call',
      title: 'Provoque um “pure virtual method called”',
      text: 'Crie uma classe abstrata `Weapon` cujo construtor chama uma função virtual pura `attack()`. Compile e leia o que o compilador e o linker dizem. Agora faça o construtor chamar uma função-membro comum `swing()`, que por sua vez chama `attack()`. O que mudou na compilação, e o que acontece ao executar? Explique a diferença entre os dois casos usando o estado do vptr durante a construção. Por fim, redesenhe a classe para que a derivada possa influenciar a construção da base sem chamada virtual — e descreva como a Unreal resolve o mesmo problema com `BeginPlay`.',
    },
    {
      id: 'ch-weapons-design',
      open: true,
      title: 'Problema aberto: armas, efeitos e a explosão de classes',
      text: 'O design do RPG pede três tipos de arma (espada, arco, cajado) e três efeitos (fogo, veneno, roubo de vida). Qualquer arma pode ter **zero, um ou vários** efeitos, e um quarto efeito está previsto. **Projete** dois desenhos: (A) uma classe por combinação, por herança; (B) uma hierarquia mínima de armas com efeitos por composição. **Implemente** o desenho que você escolher em C++ padrão, sem ajuda de IA: classes com invariantes explícitos (a munição do arco nunca fica negativa; a potência de um efeito é sempre positiva), sem campos públicos. **Teste**: escreva um `main` que monta pelo menos quatro armas diferentes, executa ataques por meio de referências ou ponteiros para a classe base e imprime um registro do combate; faça os destrutores imprimirem e confira que todos os objetos são destruídos, na ordem que você previu. **Defenda** por escrito: onde você usou herança e por que a substituição vale; onde usou composição; quantas classes cada desenho exige hoje e com o quarto efeito; quantas chamadas virtuais um ataque custa; como você evitou object slicing; e que parte disso, na Unreal, você imaginaria como classe `A`/`U` e que parte como struct `F`.',
    },
  ],

  mastery: [
    {
      id: 'm-trace-base-members',
      kind: 'predict',
      skill: 'trace',
      concepts: ['constructors-destructors', 'composition-inheritance'],
      prompt: 'Sem executar, escreva a saída exata deste programa. `std::toupper` devolve a letra maiúscula correspondente.',
      code: {
        context: 'cpp-standard',
        code: code`
          #include <cctype>
          #include <cstdio>

          struct Part {
              explicit Part(char c) : id(c) { std::putchar(id); }
              ~Part() { std::putchar(std::toupper(id)); }
              char id;
          };

          struct Base {
              Base()  { std::putchar('b'); }
              ~Base() { std::putchar('B'); }
              Part m_x{'x'};
          };

          struct Derived : Base {
              Derived() : m_z('z'), m_y('y') { std::putchar('d'); }
              ~Derived() { std::putchar('D'); }
              Part m_y;
              Part m_z;
          };

          int main() {
              {
                  Derived object;
                  std::putchar('|');
              }
              std::putchar('\n');
          }
        `,
      },
      accept: ['xbyzd|DZYBX'],
      placeholder: 'onze caracteres',
      explanation:
        'Construção: primeiro a base — e, dentro dela, o membro `m_x` antes do corpo de `Base()`: `x`, `b`. Depois os membros de `Derived` na ordem de declaração, ignorando a lista: `y`, `z`. Por último o corpo: `d`. A destruição é o espelho exato: `D`, `Z`, `Y`, `B`, `X`.',
    },
    {
      id: 'm-review-inventory',
      kind: 'lines',
      skill: 'review',
      concepts: ['classes-encapsulation'],
      prompt: 'Você está revisando esta classe, cujo invariante declarado é `0 <= m_count <= m_capacity`. Marque as **quatro** linhas que você pediria para mudar.',
      code: {
        context: 'cpp-standard',
        code: code`
          class Inventory {
          public:
              Inventory(int capacity) : m_capacity(capacity), m_count(0) {}

              void setCount(int count) { m_count = count; }
              int  count() { return m_count; }
              bool isFull() const { return m_count == m_capacity; }

              int m_capacity;

          private:
              int m_count;
          };
        `,
      },
      correctLines: [3, 5, 6, 9],
      explanation:
        'Linha 3: construtor de um argumento sem `explicit` — um `int` vira `Inventory` por conversão implícita. Linha 5: um setter sem validação permite gravar qualquer valor; a classe deveria oferecer operações como `add` e `remove`. Linha 6: uma consulta que não altera o objeto deve ser `const`, ou não poderá ser chamada por `const Inventory&`. Linha 9: campo público que participa do invariante — basta alguém reduzir `m_capacity` para invalidar o objeto. A linha 7 está correta.',
    },
    {
      id: 'm-debug-leak',
      kind: 'choice',
      skill: 'debug',
      concepts: ['virtual-dispatch'],
      prompt: 'O jogo guarda itens como `Item*` e os destrói com `delete item;`. Depois que `Shield`, derivada de `Item`, ganhou um membro que aloca memória, a ferramenta de memória passou a acusar um vazamento a cada escudo destruído. `Item` tem funções virtuais. Qual é a hipótese mais provável?',
      options: [
        { text: 'O destrutor de `Shield` foi declarado sem `override`.', why: '`override` em destrutor é só uma verificação; sua ausência não muda o comportamento.' },
        {
          text: 'O destrutor de `Item` não é virtual, então `delete item` não executa o destrutor de `Shield` nem o dos membros dele.',
          correct: true,
          why: 'É o padrão clássico: funcionava “por acaso” enquanto as derivadas não tinham nada a liberar.',
        },
        { text: 'A vtable de `Shield` ocupa memória que nunca é liberada.', why: 'A vtable é um dado estático, um por classe; não é alocada por objeto.' },
        { text: '`Shield` foi copiado por valor em algum ponto (slicing).', why: 'Slicing produziria um `Item` sem a parte `Shield`, não um vazamento a cada `delete`.' },
      ],
      explanation:
        'O defeito existia desde o primeiro `delete` pela base; só ficou visível quando uma derivada passou a ter algo a liberar. Por isso a regra é estrutural — destrutor virtual em toda base polimórfica — e não “quando precisar”.',
    },
    {
      id: 'm-order-virtual-delete',
      kind: 'order',
      skill: 'trace',
      concepts: ['virtual-dispatch', 'constructors-destructors'],
      prompt: '`Bow` herda de `Weapon`, cujo destrutor é virtual; as duas classes têm membros com destrutor. Ordene o que acontece em `delete weapon;`, sendo `weapon` um `Weapon*` que aponta para um `Bow`.',
      items: [
        'O vptr do objeto é lido e o destrutor de `Bow` é encontrado na vtable',
        'Corpo de `~Bow()`',
        'Destrutores dos membros de `Bow`, na ordem inversa da declaração',
        'Corpo de `~Weapon()`',
        'Destrutores dos membros de `Weapon`',
        'A memória do objeto é devolvida ao heap',
      ],
      explanation:
        'A vtable só decide **por onde começar**. A partir daí vale a ordem fixa de destruição — corpo, membros, base — repetida em cada nível da hierarquia. A memória só é liberada depois que não existe mais nenhum objeto nela.',
    },
    {
      id: 'm-design-item-holder',
      kind: 'open',
      skill: 'design',
      concepts: ['composition-inheritance', 'classes-encapsulation'],
      prompt: 'Baú, mercador e jogador guardam itens. Um colega propõe uma classe `ItemHolder` com um `std::vector<Item>` e as funções públicas `add`, `remove` e `clear`, e que `Chest`, `Merchant` e `Player` herdem publicamente dela. `Item` é a base de uma hierarquia polimórfica. Avalie a proposta e descreva o que você faria.',
      rubric: [
        'Aplica o teste de substituição: pergunta se existe código que precisa tratar os três de modo uniforme, em vez de assumir que sim.',
        'Aponta que a herança pública expõe `add`, `remove` e `clear` em todos, atropelando regras próprias (limite de peso do jogador, pagamento no mercador).',
        'Propõe composição: um membro privado para o armazenamento, com operações do domínio em cada classe.',
        'Identifica o object slicing em `std::vector<Item>` com `Item` polimórfico.',
        'Se propõe uma interface comum, mantém-na estreita e justifica com um uso concreto.',
      ],
      modelAnswer:
        'A proposta usa herança para reaproveitar código, e o preço é alto: como a herança é pública, qualquer código pode chamar `clear()` no jogador ou `add()` no mercador sem pagar, e as regras de cada tipo deixam de ter um dono. Eu faria de `ItemHolder` (ou de um contêiner simples) um **membro privado** de cada classe; `Player` exporia `pickUp` e `drop` com a checagem de peso, e `Merchant` exporia `buy` e `sell`. Só criaria uma interface comum se surgisse código que realmente precise tratar os três de forma uniforme — por exemplo, uma tela de transferência — e ela teria apenas o necessário para esse uso. Há ainda um defeito independente do desenho: `std::vector<Item>` guarda objetos `Item` por valor, então toda espada ou poção inserida é fatiada para a parte `Item`. Itens polimórficos precisam ser guardados por ponteiro, com uma regra clara de quem é o dono.',
      explanation:
        'A pergunta de fundo é sempre a mesma: a relação é “é um”, com substituição valendo em todo uso, ou “tem um”? Reaproveitar implementação é motivo para um membro, não para uma base.',
    },
    {
      id: 'm-virtual-in-ctor',
      kind: 'predict',
      skill: 'read',
      concepts: ['virtual-dispatch'],
      prompt: 'O que este programa imprime? Escreva as duas palavras, separadas por um espaço.',
      code: {
        context: 'cpp-standard',
        code: code`
          #include <cstdio>

          class Unit {
          public:
              Unit() { std::printf("%s ", kind()); }
              virtual ~Unit() = default;

              virtual const char* kind() const { return "unit"; }
              void report() const { std::printf("%s\n", kind()); }
          };

          class Archer : public Unit {
          public:
              const char* kind() const override { return "archer"; }
          };

          int main() {
              Archer archer;
              archer.report();
          }
        `,
      },
      accept: ['unit archer'],
      placeholder: 'duas palavras',
      explanation:
        'No construtor de `Unit`, a parte `Archer` ainda não existe e o despacho vai para `Unit::kind`. Depois da construção, `report` — uma função não virtual da base — chama `kind()` por meio de `this`, e essa chamada é virtual: roda `Archer::kind`. Uma função não virtual pode perfeitamente fazer chamadas virtuais.',
    },
    {
      id: 'm-true-statements',
      kind: 'multi',
      skill: 'explain',
      concepts: ['classes-encapsulation', 'constructors-destructors'],
      prompt: 'Marque todas as afirmações **verdadeiras** sobre C++ padrão.',
      options: [
        { text: 'Por meio de um `const T&` só é possível chamar funções-membro declaradas `const`.', correct: true, why: 'É o que faz a referência constante valer alguma coisa.' },
        { text: '`private` impede que um objeto acesse os campos de **outro** objeto da mesma classe.', why: 'O acesso é controlado por classe, não por objeto: uma função-membro enxerga os campos privados de qualquer objeto da sua classe.' },
        { text: 'Os membros são inicializados na ordem de declaração, qualquer que seja a ordem da lista de inicialização.', correct: true, why: 'A lista só define os valores, nunca a ordem.' },
        { text: 'O corpo do construtor roda antes da inicialização dos membros.', why: 'É o contrário: quando o corpo começa, bases e membros já foram inicializados.' },
        { text: 'Variáveis locais de um mesmo escopo são destruídas na ordem inversa em que foram construídas.', correct: true, why: 'Garantia do padrão, e a base de RAII.' },
        { text: 'Declarar um membro `private` aumenta o tamanho do objeto ou o custo de acessá-lo.', why: 'Controle de acesso existe só na compilação; não muda um byte do objeto nem uma instrução do programa.' },
      ],
      explanation:
        'Três garantias para levar: `const` é verificado pelo compilador; a ordem de construção pertence à classe; a destruição é o espelho da construção.',
    },
    {
      id: 'm-unreal-bp-silent',
      kind: 'choice',
      skill: 'investigate',
      concepts: ['virtual-dispatch'],
      prompt: 'Depois que um programador acrescentou `virtual void BeginPlay() override;` a `AEnemyBase` para registrar o inimigo em um sistema de IA, os designers relatam que o **Event BeginPlay** de todos os Blueprints derivados de `AEnemyBase` parou de disparar. O registro na IA funciona. Por onde você começa?',
      options: [
        { text: 'Pelos Blueprints: os nós de evento devem ter sido corrompidos pela recompilação.', why: 'Todos pararam ao mesmo tempo, depois de uma mudança em C++. A causa comum está na classe base.' },
        {
          text: 'Pelo corpo de `AEnemyBase::BeginPlay`: conferir se ele chama `Super::BeginPlay()`.',
          correct: true,
          why: 'Sem a chamada, o código das classes acima — que inclui o disparo do evento para Blueprints — deixa de rodar. O sintoma bate exatamente.',
        },
        { text: 'Pelo construtor de `AEnemyBase`: `bCanEverTick` deve estar desligado.', why: 'Isso afetaria `Tick`, não `BeginPlay`.' },
        { text: 'Pela declaração: `BeginPlay` não deveria ter `override`.', why: '`override` apenas verifica a assinatura; removê-lo não muda o comportamento.' },
      ],
      explanation:
        'Sobrescrever uma função virtual **substitui** a implementação da base, a menos que você a chame. Em um framework, a implementação da base costuma carregar parte do contrato; daí a convenção de chamar `Super::` em toda função sobrescrita.',
    },
    {
      id: 'm-design-api',
      kind: 'choice',
      skill: 'design',
      concepts: ['classes-encapsulation'],
      prompt: 'Uma classe `Quiver` (aljava) precisa garantir `0 <= m_arrows <= m_capacity`. Qual interface pública protege melhor o invariante?',
      options: [
        { text: '`int& arrows();` — devolve uma referência, para evitar cópias.', why: 'Entrega o campo privado a quem chamar; o invariante deixa de ter dono.' },
        { text: '`void setArrows(int n);` e `int getArrows() const;`', why: 'O setter aceita qualquer `n`. Validá-lo ajudaria, mas ainda obrigaria todo chamador a refazer a conta `atual - 1`.' },
        {
          text: '`bool takeArrow();`, `int refill(int amount);` e `int arrows() const;`',
          correct: true,
          why: 'Cada função é uma operação do domínio que só leva o objeto de um estado válido a outro. O chamador não tem como produzir um estado inválido.',
        },
        { text: 'Um `struct` com `arrows` e `capacity` públicos e um comentário descrevendo a regra.', why: 'Um comentário não é verificado por ninguém. É o desenho do início da aula.' },
      ],
      explanation:
        'Projete a interface a partir das operações que fazem sentido para o tipo, não a partir dos campos. Se toda função pública preserva o invariante, ele vale sempre.',
    },
    {
      id: 'm-explain-scope-exit',
      kind: 'open',
      skill: 'explain',
      concepts: ['constructors-destructors'],
      prompt: 'Uma função `bool saveGame(const char* path)` abre um arquivo e tem cinco `return` espalhados por validações. Um colega vindo de JavaScript propõe copiar a chamada de fechamento antes de cada `return`. Explique a alternativa idiomática em C++ e que garantia da linguagem a sustenta.',
      rubric: [
        'Propõe um objeto local cujo destrutor fecha o arquivo.',
        'Afirma que o destrutor de um objeto local roda em toda saída do escopo, em um ponto determinado.',
        'Aponta a vantagem de manutenção: um sexto `return` acrescentado depois já está coberto.',
        'Relaciona com `try`/`finally` e diz onde a comparação quebra: em C++ a regra é escrita uma vez, no tipo, e não em cada uso.',
      ],
      modelAnswer:
        'Em C++ o arquivo seria representado por um objeto local que o abre no construtor e o fecha no destrutor. O padrão garante que o destrutor de uma variável local roda quando o escopo termina, por qualquer caminho — cada um dos cinco `return`, ou o fim da função — e na ordem inversa da construção. Assim, o fechamento é escrito uma única vez, dentro do tipo, e nenhum chamador consegue esquecê-lo; um `return` novo acrescentado no futuro está coberto automaticamente. É o papel que `try`/`finally` cumpre em JavaScript, com a diferença de que lá a limpeza é responsabilidade de cada trecho que usa o recurso, e aqui é do autor do tipo. Essa ligação entre recurso e lifetime de um objeto chama-se RAII.',
      explanation:
        'Destruição determinística transforma “lembrar de limpar” em uma propriedade do tipo. É a ideia sobre a qual a aula de RAII e ownership vai construir.',
    },
  ],

  summary: [
    'Um objeto C++ é só os próprios bytes, no lugar onde foi declarado. Funções-membro ficam fora dele e recebem seu endereço pelo parâmetro escondido `this`.',
    'Uma classe existe para manter um **invariante**: o construtor o estabelece, toda função pública o preserva, e `private` impede que o resto do programa o quebre. Isso não custa nada em tempo de execução.',
    'Construção: bases, depois membros **na ordem de declaração**, depois o corpo do construtor. A lista de inicialização define valores, nunca a ordem.',
    'Destruição: o espelho exato da construção, em um ponto conhecido ao ler o código — a chave que fecha o escopo. É a garantia que sustenta RAII.',
    'Composição (ter-um) é o padrão; herança pública (ser-um) só quando a derivada pode substituir a base em todo uso. Nos dois casos, um objeto fica embutido no outro.',
    'Uma chamada virtual é resolvida pelo objeto, em tempo de execução: vptr → vtable → chamada indireta. Custa um ponteiro por objeto, uma indireção e a perda do inlining.',
    'Quatro regras saem do mecanismo: destrutor virtual em toda base polimórfica; `override` em toda sobrescrita; nada de chamada virtual esperando a derivada em construtor; objetos polimórficos por ponteiro ou referência, nunca por valor.',
    'Na Unreal valem as mesmas regras, mais as da engine: o construtor também cria o Class Default Object, então lógica de jogo vai em `BeginPlay`; a engine destrói os objetos, então a limpeza vai em `EndPlay`; e toda função sobrescrita chama `Super::`.',
  ],

  flashcards: [
    {
      id: 'f-struct-class',
      front: 'Qual é a única diferença entre `struct` e `class` para o compilador?',
      back: 'O acesso padrão: público em `struct`, privado em `class` (para membros e para herança). Convenção: `class` quando há invariante.',
      concepts: ['classes-encapsulation'],
    },
    {
      id: 'f-invariant',
      front: 'O que é o invariante de uma classe, e quem o garante?',
      back: 'Uma condição verdadeira sempre que código de fora pode observar o objeto. O construtor a estabelece; cada função pública a preserva; `private` impede acesso por fora.',
      concepts: ['classes-encapsulation'],
    },
    {
      id: 'f-const-member',
      front: 'O que significa o `const` em `int current() const;`?',
      back: 'A função não altera o objeto: recebe `this` como ponteiro para `const`. Só funções assim podem ser chamadas por meio de `const T&`.',
      concepts: ['classes-encapsulation'],
    },
    {
      id: 'f-init-order',
      front: 'Em que ordem um objeto é construído?',
      back: 'Classes base → membros na ordem de **declaração** → corpo do construtor. A ordem da lista de inicialização é ignorada.',
      concepts: ['constructors-destructors'],
    },
    {
      id: 'f-init-list-required',
      front: 'Que membros só podem ser inicializados na lista de inicialização?',
      back: 'Membros `const`, referências e tipos sem construtor padrão. No corpo do construtor só existe atribuição, e eles já precisariam existir.',
      concepts: ['constructors-destructors'],
    },
    {
      id: 'f-destruction-order',
      front: 'Quando roda o destrutor de uma variável local, e em que ordem?',
      back: 'Na chave que fecha o escopo, por qualquer caminho de saída. Vários objetos: ordem inversa da construção. Dentro de um objeto: corpo → membros (inverso) → base.',
      concepts: ['constructors-destructors'],
    },
    {
      id: 'f-is-a-test',
      front: 'Qual é o teste para usar herança pública?',
      back: 'Substituição: todo código que funciona com a base precisa funcionar com a derivada. Se o motivo é só reaproveitar código, use um membro (composição).',
      concepts: ['composition-inheritance'],
    },
    {
      id: 'f-derived-layout',
      front: 'O que existe, fisicamente, dentro de um objeto de classe derivada?',
      back: 'Um subobjeto completo da classe base, seguido dos membros próprios da derivada. É por isso que `Derived*` converte para `Base*`.',
      concepts: ['composition-inheritance'],
    },
    {
      id: 'f-virtual-call',
      front: 'Como MSVC, GCC e Clang executam `p->f()` quando `f` é virtual?',
      back: 'Leem o vptr no objeto, leem o endereço no slot de `f` da vtable e fazem uma chamada indireta. Decide o tipo dinâmico do objeto, não o tipo do ponteiro.',
      concepts: ['virtual-dispatch'],
    },
    {
      id: 'f-virtual-dtor',
      front: 'Por que uma classe base polimórfica precisa de destrutor virtual?',
      back: 'Sem ele, `delete` por ponteiro para a base escolhe o destrutor pelo tipo estático: a parte derivada não é destruída e o comportamento é indefinido.',
      concepts: ['virtual-dispatch'],
    },
    {
      id: 'f-slicing',
      front: 'O que é object slicing?',
      back: 'Copiar um objeto derivado para uma variável do tipo base: só o subobjeto de base é copiado, e a cópia é de fato um objeto da base. Evita-se com ponteiro ou referência.',
      concepts: ['virtual-dispatch'],
    },
    {
      id: 'f-unreal-ctor',
      front: 'Na Unreal, por que lógica de jogo não vai no construtor de um Actor?',
      back: 'O construtor roda também para criar o Class Default Object, sem mundo nem outros Actors, e antes de as partes derivadas existirem. Lógica de jogo vai em `BeginPlay`, depois de `Super::BeginPlay()`.',
      concepts: ['constructors-destructors', 'virtual-dispatch'],
    },
  ],

  glossary: [
    {
      id: 'class',
      term: 'class',
      pt: 'classe',
      definition:
        'Tipo definido pelo programador que reúne dados (membros) e as funções que operam sobre eles. Com a palavra `class`, o acesso padrão é privado.',
      usage: 'This class owns the invariant, so nothing outside it should touch those fields.',
      see: ['struct', 'encapsulation', 'invariant'],
    },
    {
      id: 'struct',
      term: 'struct',
      definition:
        'O mesmo que uma classe, com acesso e herança públicos por padrão. Por convenção, usado para agregados de dados sem invariante.',
      usage: 'Make it a plain struct: there is no invariant to protect.',
      see: ['class', 'access-specifier'],
    },
    {
      id: 'encapsulation',
      term: 'encapsulation',
      pt: 'encapsulamento',
      definition:
        'Restringir o acesso ao estado de um objeto às funções da própria classe, de modo que o invariante possa ser verificado lendo apenas a classe.',
      usage: 'Exposing a setter for every field is not encapsulation.',
      see: ['invariant', 'access-specifier'],
    },
    {
      id: 'invariant',
      term: 'invariant',
      pt: 'invariante',
      definition:
        'Condição sobre o estado de um objeto que é verdadeira sempre que código externo pode observá-lo: do fim do construtor ao início do destrutor, entre chamadas de funções públicas.',
      usage: 'What invariant does this class maintain?',
      aliases: ['class invariant'],
      see: ['encapsulation', 'constructor'],
    },
    {
      id: 'access-specifier',
      term: 'access specifier',
      pt: 'especificador de acesso',
      definition:
        'Os rótulos `public:`, `protected:` e `private:`. Cada um vale para todos os membros declarados depois dele, até o próximo rótulo. São verificados só em tempo de compilação.',
      usage: 'Move that helper under the private access specifier.',
      see: ['class', 'struct'],
    },
    {
      id: 'constructor',
      term: 'constructor',
      pt: 'construtor',
      definition:
        'Função-membro com o nome da classe e sem tipo de retorno, chamada automaticamente quando um objeto é criado. Sua tarefa é estabelecer o invariante.',
      usage: 'The constructor should leave the object in a valid state.',
      aliases: ['ctor'],
      see: ['member-initializer-list', 'destructor', 'invariant'],
    },
    {
      id: 'destructor',
      term: 'destructor',
      pt: 'destrutor',
      definition:
        'Função-membro `~Classe()`, sem parâmetros nem retorno, chamada automaticamente quando o lifetime do objeto termina. Depois do seu corpo, os membros e as bases são destruídos na ordem inversa da construção.',
      usage: 'The destructor runs when the object goes out of scope.',
      aliases: ['dtor'],
      see: ['constructor', 'raii', 'virtual-destructor'],
    },
    {
      id: 'member-initializer-list',
      term: 'member initializer list',
      pt: 'lista de inicialização de membros',
      definition:
        'O trecho `: a(x), b(y)` entre a assinatura e o corpo de um construtor. Define com que valor cada base e cada membro é **inicializado**; não define a ordem, que é sempre a da declaração.',
      usage: 'Initialize it in the member initializer list instead of assigning in the body.',
      aliases: ['initializer list', 'mem-initializer list'],
      see: ['constructor', 'default-member-initializer'],
    },
    {
      id: 'default-member-initializer',
      term: 'default member initializer',
      pt: 'inicializador padrão de membro',
      definition:
        'Valor inicial escrito junto à declaração do membro (`int m_level = 1;`). É usado por todo construtor que não menciona o membro na própria lista de inicialização.',
      usage: 'Give the field a default member initializer so every constructor starts from the same value.',
      see: ['member-initializer-list'],
    },
    {
      id: 'this-pointer',
      term: 'this',
      pt: 'ponteiro this',
      definition:
        'Parâmetro implícito de toda função-membro não estática: o endereço do objeto sobre o qual a função foi chamada. Em funções-membro `const`, aponta para `const`.',
      usage: 'Inside a const member function, this is a pointer to const.',
      see: ['class'],
    },
    {
      id: 'inheritance',
      term: 'inheritance',
      pt: 'herança',
      definition:
        'Relação em que uma classe derivada contém um subobjeto da classe base e, se a herança for pública, pode ser usada onde a base é esperada (“é um”).',
      usage: 'Use public inheritance only when the derived class really is-a base.',
      see: ['composition', 'virtual-function', 'object-slicing'],
    },
    {
      id: 'composition',
      term: 'composition',
      pt: 'composição',
      definition:
        'Construir um tipo declarando objetos de outros tipos como membros (“tem um”). O membro é um detalhe interno: seu contrato não passa para o tipo que o contém.',
      usage: 'Prefer composition over inheritance.',
      see: ['inheritance'],
    },
    {
      id: 'virtual-function',
      term: 'virtual function',
      pt: 'função virtual',
      definition:
        'Função-membro cuja implementação é escolhida em tempo de execução pelo tipo dinâmico do objeto. Declarada com `virtual` na base; `= 0` a torna pura, e a classe, abstrata.',
      usage: 'That function has to be virtual if derived classes are meant to customize it.',
      see: ['vtable', 'override', 'polymorphism'],
    },
    {
      id: 'vtable',
      term: 'vtable',
      pt: 'tabela de funções virtuais',
      definition:
        'Tabela de endereços de função que os compiladores geram para cada classe com funções virtuais. Cada objeto guarda um ponteiro escondido para a vtable da sua classe (o vptr). É um detalhe de implementação, não parte do padrão C++.',
      usage: 'The call goes through the vtable, so the compiler cannot inline it.',
      aliases: ['virtual table', 'vptr', 'vftable'],
      see: ['virtual-function', 'polymorphism'],
    },
    {
      id: 'override',
      term: 'override',
      definition:
        'Especificador que declara a intenção de sobrescrever uma função virtual da base. O compilador recusa o código se não houver na base uma função virtual com a mesma assinatura.',
      usage: 'Mark it override so the compiler catches a signature mismatch.',
      see: ['virtual-function'],
    },
    {
      id: 'polymorphism',
      term: 'polymorphism',
      pt: 'polimorfismo',
      definition:
        'Tratar objetos de tipos diferentes por uma mesma interface. Nesta aula: polimorfismo dinâmico, por funções virtuais, que exige acesso por ponteiro ou referência.',
      usage: 'Runtime polymorphism only works through a pointer or a reference.',
      aliases: ['runtime polymorphism', 'dynamic dispatch'],
      see: ['virtual-function', 'vtable', 'object-slicing'],
    },
    {
      id: 'virtual-destructor',
      term: 'virtual destructor',
      pt: 'destrutor virtual',
      definition:
        'Destrutor declarado `virtual` na classe base, para que `delete` por um ponteiro para a base execute o destrutor da classe real do objeto. Sem ele, esse `delete` é comportamento indefinido.',
      usage: 'That base class needs a virtual destructor.',
      see: ['destructor', 'virtual-function'],
    },
    {
      id: 'object-slicing',
      term: 'object slicing',
      definition:
        'Perda da parte derivada quando um objeto de classe derivada é copiado para um objeto do tipo base. A cópia tem o tamanho, os membros e o comportamento da base.',
      usage: 'You are slicing the object: take the parameter by const reference.',
      aliases: ['slicing'],
      see: ['inheritance', 'polymorphism'],
    },
    {
      id: 'raii',
      term: 'RAII',
      definition:
        'Resource Acquisition Is Initialization: ligar um recurso ao lifetime de um objeto, adquirindo-o no construtor e devolvendo-o no destrutor. Depende de a destruição ser determinística.',
      usage: 'Wrap the handle in an RAII type so it is released on every exit path.',
      aliases: ['Resource Acquisition Is Initialization', 'scope guard'],
      see: ['destructor', 'constructor'],
    },
  ],

  references: [
    {
      title: 'Classes',
      url: 'https://en.cppreference.com/w/cpp/language/classes',
      source: 'cppreference',
      note: 'Ponto de entrada: membros, acesso, funções-membro e `this`.',
    },
    {
      title: 'Constructors and member initializer lists',
      url: 'https://en.cppreference.com/w/cpp/language/constructor',
      source: 'cppreference',
      note: 'A seção “Initialization order” é a regra de ordem citada nesta aula.',
    },
    {
      title: 'Destructors',
      url: 'https://en.cppreference.com/w/cpp/language/destructor',
      source: 'cppreference',
      note: 'Sequência de destruição e destrutores virtuais.',
    },
    {
      title: 'virtual function specifier',
      url: 'https://en.cppreference.com/w/cpp/language/virtual',
      source: 'cppreference',
      note: 'Inclui a seção “During construction and destruction”: o que uma chamada virtual faz em construtores e destrutores.',
    },
    {
      title: 'override specifier',
      url: 'https://en.cppreference.com/w/cpp/language/override',
      source: 'cppreference',
    },
    {
      title: 'Abstract class',
      url: 'https://en.cppreference.com/w/cpp/language/abstract_class',
      source: 'cppreference',
      note: 'Funções virtuais puras e o que acontece ao chamá-las durante a construção.',
    },
    {
      title: 'C++ Core Guidelines — C: Classes and class hierarchies',
      url: 'https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines#s-class',
      source: 'Core Guidelines',
      note: 'Regras usadas na aula: C.2 e C.8 (struct × class), C.35 (destrutor de classe base), C.46 (explicit), C.47 (ordem de inicialização), C.82 (virtual em construtor), C.128 (override).',
    },
    {
      title: 'Itanium C++ ABI — Virtual Table Layout',
      url: 'https://itanium-cxx-abi.github.io/cxx-abi/abi.html#vtable',
      source: 'Compilador',
      note: 'A especificação que GCC e Clang seguem para vptr e vtable. Leitura de consulta, para quem quiser ver o mecanismo sem simplificações.',
    },
    {
      title: 'Compiler warnings that are off by default (MSVC)',
      url: 'https://learn.microsoft.com/en-us/cpp/preprocessor/compiler-warnings-that-are-off-by-default',
      source: 'Compilador',
      note: 'Onde estão C4265 (destrutor não virtual) e C5038 (ordem de inicialização).',
    },
    {
      title: 'Epic C++ Coding Standard',
      url: epicDocs.codingStandard,
      source: 'Epic',
      note: 'Convenções de nomes: prefixos `U`, `A`, `F`, `T`, `I`, `E` e `b` para booleanos.',
    },
    {
      title: 'Objects in Unreal Engine',
      url: epicDocs.objects,
      source: 'Epic',
      note: 'O que `UObject` acrescenta a uma classe C++, incluindo o Class Default Object.',
    },
    {
      title: 'Actor Lifecycle',
      url: epicDocs.actorLifecycle,
      source: 'Epic',
      note: 'A sequência de funções entre a criação e a destruição de um Actor: onde entram construtor, `BeginPlay` e `EndPlay`.',
    },
    {
      title: 'Actors',
      url: epicDocs.actors,
      source: 'Epic',
    },
  ],
};
