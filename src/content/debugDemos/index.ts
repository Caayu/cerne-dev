import { code } from '../helpers';
import type { DebugDemo } from './types';

export { suggestedLine, type DebugDemo, type SuggestedBreakpoint } from './types';

/** Catálogo do Debugger Workbench. Os programas são compilados e depurados de verdade em `npm run verify:debugger`. */
export const debugDemos: DebugDemo[] = [
  {
    id: 'variaveis',
    title: 'Variáveis e operações aritméticas',
    objective: 'Ver uma variável passar de espaço reservado a objeto com valor, e descobrir o que a aritmética inteira descarta.',
    files: [
      {
        path: 'main.cpp',
        content: code`
          #include <iostream>

          int main() {
              // Três variáveis inteiras. Cada linha cria um objeto e lhe dá um valor inicial.
              int baseDamage = 17;
              int strength = 5;
              int armor = 4;

              // Divisão entre inteiros: o resultado também é inteiro, e o resto é descartado.
              int half = baseDamage / 2;
              int rest = baseDamage % 2;

              // Um double guarda a parte fracionária, desde que a conta já seja feita em double.
              double exact = baseDamage / 2.0;

              // Uma variável pode aparecer dos dois lados: lê-se o valor antigo, calcula-se, grava-se o novo.
              int total = baseDamage + strength;
              total = total - armor;

              std::cout << "metade " << half << " resto " << rest << '\n';
              std::cout << "exato " << exact << " total " << total << '\n';
              return 0;
          }
        `,
      },
    ],
    breakpoints: [
      { file: 'main.cpp', at: 'int baseDamage = 17;', why: 'Antes da primeira declaração executar: nenhuma variável existe ainda.' },
      { file: 'main.cpp', at: 'total = total - armor;', why: 'Antes da atribuição: compare `total` antes e depois de um Step Over.' },
    ],
    observe: [
      'Na primeira parada, as variáveis estão como *ainda não declaradas*. O espaço delas já existe na pilha, mas o Workbench não mostra os bytes que estavam lá como se fossem valor.',
      'A cada Step Over, a linha destacada é a **próxima** a executar. O ponto ● marca o que mudou desde a parada anterior.',
      'Abra `total` na memória (botão à direita do tipo) e avance: veja quais dos quatro bytes mudam.',
    ],
    questions: [
      'Por que `half` vale 8 e não 8.5? Em que linha a parte fracionária se perdeu?',
      'Quantos bytes ocupam `half` e `exact`? Onde está escrito isso no Workbench?',
      'Os endereços de `baseDamage` e `strength` são vizinhos? Isso é garantido pela linguagem?',
    ],
  },
  {
    id: 'condicoes-loops',
    title: 'Condições e loops',
    objective: 'Acompanhar qual ramo executa, em que ordem as partes de um `for` acontecem e quando uma variável do corpo nasce e some.',
    files: [
      {
        path: 'main.cpp',
        content: code`
          #include <iostream>

          int main() {
              int hp = 10;
              int turn = 0;

              // Três partes: criar i (uma vez), testar a condição (antes de cada volta), incrementar (depois de cada volta).
              for (int i = 1; i <= 4; ++i) {
                  // damage nasce a cada volta e deixa de existir no fim dela.
                  int damage = i * 2;

                  if (damage > 5) {
                      // O escudo absorve parte do golpe forte.
                      damage = damage - 3;
                  }

                  hp = hp - damage;
                  turn = turn + 1;
              }

              // Sai assim que a condição deixa de ser verdadeira; pode não executar nenhuma vez.
              while (hp < 0) {
                  hp = hp + 1;
              }

              std::cout << "turnos " << turn << " hp " << hp << '\n';
              return 0;
          }
        `,
      },
    ],
    breakpoints: [
      { file: 'main.cpp', at: 'int damage = i * 2;', why: 'Início de cada volta: `i` já tem valor e `damage` ainda não.' },
      { file: 'main.cpp', at: 'damage = damage - 3;', why: 'Só é atingido quando a condição do `if` é verdadeira.' },
    ],
    observe: [
      'Use Continuar e conte em quantas voltas o breakpoint dentro do `if` é atingido.',
      'Com Step Over no fim da volta, a linha destacada volta ao `for`: é ali que o incremento e o teste acontecem.',
      'Ao sair do laço, `i` e `damage` aparecem como **fora de escopo**.',
    ],
    questions: [
      'Qual é o valor de `i` quando a condição falha pela primeira vez? Em que parada dá para ver?',
      'No começo da segunda volta, `damage` guarda o valor da volta anterior? O que o Workbench mostra, e por quê?',
      'O `while` executa alguma vez com estes números? Mude `hp` para 5, recompile e confira.',
    ],
  },
  {
    id: 'funcoes',
    title: 'Chamadas de função em vários arquivos',
    objective: 'Entrar em uma função, ver seus parâmetros, voltar a quem chamou e distinguir uma cópia do objeto original.',
    files: [
      {
        path: 'main.cpp',
        content: code`
          #include <iostream>

          #include "combat.h"

          int main() {
              int health = 30;

              // Os valores dos argumentos são copiados para os parâmetros de calculateDamage.
              int damage = calculateDamage(12, 3);

              // applyByValue recebe uma cópia de health: o que ela faz com a cópia fica lá.
              applyByValue(health, damage);
              std::cout << "depois da copia " << health << '\n';

              // applyByReference recebe o próprio health, por referência.
              applyByReference(health, damage);
              std::cout << "depois da referencia " << health << '\n';
              return 0;
          }
        `,
      },
      {
        path: 'combat.h',
        content: code`
          #pragma once

          // Declarações: dizem ao compilador que as funções existem. As definições estão em combat.cpp.
          int clampToZero(int value);
          int calculateDamage(int attack, int armor);
          void applyByValue(int health, int damage);
          void applyByReference(int& health, int damage);
        `,
      },
      {
        path: 'combat.cpp',
        content: code`
          #include "combat.h"

          int clampToZero(int value) {
              if (value < 0) {
                  return 0;
              }
              return value;
          }

          int calculateDamage(int attack, int armor) {
              // Chamada dentro de chamada: enquanto clampToZero executa, esta função espera.
              int reduced = clampToZero(attack - armor);
              return reduced;
          }

          void applyByValue(int health, int damage) {
              // Este health é outro objeto, com outro endereço.
              health = health - damage;
          }

          void applyByReference(int& health, int damage) {
              // health é outro nome para o objeto de quem chamou.
              health = health - damage;
          }
        `,
      },
    ],
    breakpoints: [
      { file: 'main.cpp', at: 'int damage = calculateDamage(12, 3);', why: 'Aqui, Step Into entra em outro arquivo.' },
      { file: 'combat.cpp', at: 'return value;', why: 'Três frames na pilha: `clampToZero`, `calculateDamage` e `main`.' },
      { file: 'main.cpp', at: 'applyByValue(health, damage);', why: 'Compare os endereços de `health` nas duas chamadas seguintes.' },
    ],
    observe: [
      'No Step Into, a aba do editor muda de arquivo e um frame **novo** aparece na call stack.',
      'Selecione o frame de `main` com a execução parada em `clampToZero`: `damage` ainda não tem valor, porque a chamada que o inicializa não terminou.',
      'Use Step Out e leia o valor devolvido na barra de estado.',
      'Em `applyByReference`, selecione `health` e compare o endereço com o de `health` em `main`.',
    ],
    questions: [
      'Por que `health` de `applyByValue` tem um endereço diferente do de `main`?',
      'Qual linha de `main` está destacada quando você seleciona o frame 2? Essa linha já terminou de executar?',
      'O que Step Over faz diferente de Step Into na linha de `calculateDamage`?',
    ],
  },
  {
    id: 'recursao',
    title: 'Recursão e stack frames',
    objective: 'Ver que cada chamada recursiva tem o próprio frame, com os próprios parâmetros e locais.',
    files: [
      {
        path: 'main.cpp',
        content: code`
          #include <iostream>

          int factorial(int n) {
              // Caso base: sem ele, as chamadas nunca parariam de empilhar.
              if (n <= 1) {
                  return 1;
              }

              // Cada chamada espera o resultado da próxima antes de multiplicar.
              int smaller = factorial(n - 1);
              return n * smaller;
          }

          int main() {
              int result = factorial(5);
              std::cout << "5! = " << result << '\n';
              return 0;
          }
        `,
      },
    ],
    breakpoints: [
      { file: 'main.cpp', at: 'return 1;', why: 'O caso base: a pilha está no ponto mais fundo.' },
      { file: 'main.cpp', at: 'return n * smaller;', why: 'O caminho de volta: um frame some a cada parada.' },
    ],
    observe: [
      'No caso base há seis frames. Selecione um por um: `n` tem um valor diferente em cada.',
      'Nos frames que esperam, `smaller` ainda não foi inicializada, pois a chamada que a produz não retornou.',
      'Use Continuar no caminho de volta e acompanhe no Histórico os frames removidos.',
      'Em CPU e Assembly, o stack pointer (`sp`) sobe a cada retorno: a pilha cresce para endereços menores.',
    ],
    questions: [
      'Quantos bytes separam o `sp` de dois frames vizinhos? Olhe o prólogo de `factorial` e diga de onde vem esse número.',
      'O endereço de `n` no frame 0 é maior ou menor que no frame 1? O que isso mostra sobre o sentido em que a pilha cresce?',
      'O que aconteceria sem o caso base? Comente o `if`, recompile com cuidado e observe o sinal recebido.',
    ],
  },
  {
    id: 'ponteiros-referencias',
    title: 'Ponteiros e referências',
    objective: 'Separar o ponteiro (um endereço guardado) do objeto apontado, e a referência (outro nome) dos dois.',
    files: [
      {
        path: 'main.cpp',
        content: code`
          #include <iostream>

          int main() {
              int gold = 100;
              int silver = 250;

              // Um ponteiro guarda um endereço; aqui, o de gold.
              int* purse = &gold;

              // Uma referência é outro nome para gold. Não dá para fazê-la se referir a outro objeto depois.
              int& alias = gold;

              // Escrever através do ponteiro muda o objeto apontado, não o ponteiro.
              *purse = 120;

              // Escrever na referência também muda gold.
              alias = 130;

              // Isto muda o ponteiro: ele passa a guardar outro endereço.
              purse = &silver;
              *purse = 300;

              // Isto NÃO refaz a referência: copia o valor de silver para gold.
              alias = silver;

              // Um ponteiro que não aponta para objeto nenhum.
              int* empty = nullptr;
              purse = empty;

              std::cout << gold << ' ' << silver << ' ' << (purse == nullptr) << '\n';
              return 0;
          }
        `,
      },
    ],
    breakpoints: [
      { file: 'main.cpp', at: '*purse = 120;', why: 'Ponteiro e referência acabaram de ser criados.' },
      { file: 'main.cpp', at: 'purse = &silver;', why: 'Antes de o ponteiro passar a guardar outro endereço.' },
      { file: 'main.cpp', at: 'alias = silver;', why: 'Parece refazer a referência. Confira se refaz.' },
    ],
    observe: [
      'Selecione `purse`: ele tem um endereço próprio **e** guarda outro. Selecione `alias`: o endereço mostrado é o de `gold`.',
      'Expanda `purse` para ver o objeto apontado. Depois de `purse = &silver`, o ponteiro muda e `gold` não.',
      'Abra a memória de `purse` e leia os 8 bytes como ponteiro: é o endereço de `gold`, com os bytes em ordem inversa.',
      'No fim, `purse` aparece como **ponteiro nulo**, sem filhos para expandir.',
    ],
    questions: [
      'Depois de `alias = silver`, o endereço de `alias` mudou? E o valor de `gold`?',
      'Por que os bytes do ponteiro aparecem ao contrário do endereço escrito?',
      'Troque `purse = empty` por `*empty = 1` e recompile. Em que instrução o programa para, e que endereço ela tentou acessar?',
    ],
  },
  {
    id: 'arrays-memoria',
    title: 'Arrays e layout de memória',
    objective: 'Relacionar índice, endereço e tamanho de elemento, e encontrar o padding de uma estrutura nos bytes reais.',
    files: [
      {
        path: 'main.cpp',
        content: code`
          #include <cstdint>
          #include <iostream>

          struct Slot {
              std::uint8_t kind;
              // O compilador pode deixar bytes sem uso aqui, para que price comece em um endereço múltiplo de 4.
              std::int32_t price;
          };

          int main() {
              // Quatro inteiros de 4 bytes, um depois do outro.
              std::int32_t scores[4] = {1, 256, 65536, -1};

              // Um elemento de cada vez: o endereço avança sizeof(int32_t).
              for (int i = 0; i < 4; ++i) {
                  scores[i] = scores[i] + 1;
              }

              // Duas estruturas vizinhas.
              Slot bag[2] = {{7, 1000}, {9, 2000}};
              bag[1].price = 2500;

              // Aritmética de ponteiros: +1 avança um elemento, não um byte.
              Slot* second = bag + 1;

              std::cout << scores[0] << ' ' << second->price << ' ' << sizeof(Slot) << '\n';
              return 0;
          }
        `,
      },
    ],
    breakpoints: [
      { file: 'main.cpp', at: 'for (int i = 0; i < 4; ++i) {', why: 'O array acabou de ser preenchido. Abra `scores` na memória aqui.' },
      { file: 'main.cpp', at: 'scores[i] = scores[i] + 1;', why: 'Com a memória aberta, avance e veja um elemento mudar por volta.' },
      { file: 'main.cpp', at: 'Slot* second = bag + 1;', why: '`bag` está pronto: procure os bytes de padding.' },
    ],
    observe: [
      'Em `scores`, 256 é `00 01 00 00` e 65536 é `00 00 01 00`: o byte menos significativo vem primeiro (little-endian).',
      'Selecione o byte +4 e leia-o como `int32_t`: é `scores[1]`.',
      'Em `bag`, o preço de cada elemento começa 4 bytes depois do tipo. Os três bytes entre eles não pertencem a membro nenhum, e o que houver neles não significa nada.',
    ],
    questions: [
      'Por que `sizeof(Slot)` é 8 se os membros somam 5 bytes?',
      'Quanto vale `second` menos o endereço de `bag`, em bytes? Relacione com `bag + 1`.',
      'Quais bytes de -1 mudam quando ele vira 0? Por que todos?',
    ],
  },
  {
    id: 'construcao-destruicao',
    title: 'Construção e destruição de objetos',
    objective: 'Ver a ordem em que base, membros e corpo do construtor executam, e a ordem inversa na destruição.',
    files: [
      {
        path: 'main.cpp',
        content: code`
          #include <iostream>

          struct Weapon {
              int damage;

              Weapon(int value) : damage(value) {
                  std::cout << "Weapon criada\n";
              }
              ~Weapon() {
                  std::cout << "Weapon destruida\n";
              }
          };

          struct Entity {
              int id;

              Entity(int value) : id(value) {
                  std::cout << "Entity criada\n";
              }
              ~Entity() {
                  std::cout << "Entity destruida\n";
              }
          };

          // Primeiro a base (Entity), depois os membros (weapon, level), por último o corpo do construtor.
          struct Hero : Entity {
              Weapon weapon;
              int level;

              Hero(int heroId, int weaponDamage) : Entity(heroId), weapon(weaponDamage), level(1) {
                  level = level + 1;
                  std::cout << "Hero criado\n";
              }
              ~Hero() {
                  std::cout << "Hero destruido\n";
              }
          };

          int main() {
              {
                  Hero hero(7, 12);
                  std::cout << "dentro do bloco\n";
              }
              // hero já não existe aqui.
              std::cout << "depois do bloco\n";
              return 0;
          }
        `,
      },
    ],
    breakpoints: [
      { file: 'main.cpp', at: 'Hero hero(7, 12);', why: 'Antes de construir. Entre com Step Into.' },
      { file: 'main.cpp', at: 'Entity(int value) : id(value) {', why: 'Construtor da base: o `Hero` ainda não está pronto.' },
      { file: 'main.cpp', at: 'level = level + 1;', why: 'Corpo do construtor: base e membros já existem.' },
      { file: 'main.cpp', at: 'std::cout << "Hero destruido\\n";', why: 'Início da destruição, na ordem inversa.' },
    ],
    observe: [
      'No construtor de `Entity`, suba ao frame de `Hero` e expanda `this`: `weapon` e `level` ainda não foram inicializados, e o ⚠ avisa.',
      'Expanda `this` em `level = level + 1` e avance: só `level` muda.',
      'No console, compare a ordem das mensagens de criação e de destruição.',
    ],
    questions: [
      'Por que `Entity` é criada antes de `Weapon`, se quem tem ambas é `Hero`?',
      'Qual é o endereço de `this` em `Hero` e em `Entity`? Por que coincidem neste programa?',
      'Se você trocar a ordem de `weapon(…)` e `level(1)` na lista de inicialização, a ordem de criação muda? O que o compilador avisa?',
    ],
  },
  {
    id: 'raii-smart-pointers',
    title: 'RAII e smart pointers',
    objective: 'Seguir a posse de um recurso: quem o destrói, em que linha, e o que sobra depois de um `std::move`.',
    files: [
      {
        path: 'main.cpp',
        content: code`
          #include <iostream>
          #include <memory>
          #include <string>
          #include <utility>

          struct Texture {
              std::string name;

              Texture(std::string textureName) : name(std::move(textureName)) {
                  std::cout << "carrega " << name << '\n';
              }
              ~Texture() {
                  std::cout << "libera " << name << '\n';
              }
          };

          // Recebe a posse e a passa para uma variável local: a textura é destruída quando owner sai de escopo.
          void consume(std::unique_ptr<Texture> incoming) {
              std::unique_ptr<Texture> owner = std::move(incoming);
              std::cout << "usa " << owner->name << '\n';
          }

          int main() {
              // unique_ptr: um único dono.
              std::unique_ptr<Texture> grass = std::make_unique<Texture>("grama");
              std::unique_ptr<Texture> stone = std::make_unique<Texture>("pedra");

              // Transfere a posse. Depois disto, grass não possui nada.
              consume(std::move(grass));
              std::cout << "grass vazio: " << (grass == nullptr) << '\n';

              // shared_ptr: vários donos e um contador.
              std::shared_ptr<Texture> water = std::make_shared<Texture>("agua");
              {
                  std::shared_ptr<Texture> other = water;
                  std::cout << "donos " << other.use_count() << '\n';
              }
              std::cout << "donos " << water.use_count() << '\n';
              return 0;
          }
        `,
      },
    ],
    breakpoints: [
      { file: 'main.cpp', at: 'consume(std::move(grass));', why: 'Antes da transferência: `grass` ainda possui a textura.' },
      { file: 'main.cpp', at: 'std::cout << "libera " << name << \'\\n\';', why: 'Dentro do destrutor: a call stack mostra quem o chamou.' },
      { file: 'main.cpp', at: 'std::cout << "donos " << other.use_count() << \'\\n\';', why: 'Dois donos: olhe o contador em `water`.' },
    ],
    observe: [
      'Expanda `grass` antes da chamada e anote o endereço guardado. Depois de `consume`, `grass` guarda nulo: o objeto mudou de dono, não de lugar.',
      'No breakpoint do destrutor, suba a call stack: o destrutor de `unique_ptr` foi chamado no fim de `consume`, sem nenhum `delete` seu.',
      'Dentro de `consume`, `incoming` fica vazio depois do `std::move`. A textura pertence a `owner`, uma variável local, e por isso o momento da destruição é certo. O de um *parâmetro* não seria: a linguagem deixa a implementação escolher entre o retorno da função e o fim da expressão de quem chamou.',
      'Os frames de `std::` aparecem porque a biblioteca padrão é feita de templates compilados junto com o seu código. Step Into os pula; breakpoints e call stack os mostram.',
    ],
    questions: [
      'Em que linha de `consume` a textura é destruída? Quem decide isso?',
      'Qual das texturas é liberada por último, e por quê?',
      'O que muda no contador de `water` quando o bloco de `other` termina?',
    ],
  },
  {
    id: 'alocacao-dinamica',
    title: 'Alocação dinâmica',
    objective: 'Comparar o endereço de um objeto automático com o de um alocado, e ver por que um ponteiro legível pode não ser válido.',
    files: [
      {
        path: 'main.cpp',
        content: code`
          #include <iostream>

          struct Enemy {
              int hp;
              int level;
          };

          int main() {
              // Objeto automático: some quando main termina.
              Enemy local{50, 1};

              // new pede memória ao alocador e constrói o objeto nela. O ponteiro é automático; o objeto, não.
              Enemy* spawned = new Enemy{80, 3};

              // Um array dinâmico: o ponteiro aponta para o primeiro elemento.
              int* damages = new int[3]{5, 10, 15};
              damages[1] = 20;

              spawned->hp = spawned->hp - damages[1];
              std::cout << local.hp << ' ' << spawned->hp << '\n';

              // Quem aloca com new[] libera com delete[].
              delete[] damages;

              // delete destrói o objeto e devolve a memória. O ponteiro continua guardando o mesmo endereço.
              delete spawned;

              // A partir daqui, usar *spawned é comportamento indefinido. Zerar o ponteiro evita o engano.
              spawned = nullptr;
              damages = nullptr;
              return 0;
          }
        `,
      },
    ],
    breakpoints: [
      { file: 'main.cpp', at: 'damages[1] = 20;', why: 'Os dois objetos existem: compare onde estão.' },
      { file: 'main.cpp', at: 'delete spawned;', why: 'Abra a memória apontada por `spawned` antes de avançar.' },
      { file: 'main.cpp', at: 'spawned = nullptr;', why: 'O objeto já foi destruído e o ponteiro ainda guarda o endereço.' },
    ],
    observe: [
      'Abra a memória de `local` e a apontada por `spawned`: a região vem de `/proc/pid/maps`, e o Workbench só diz `[stack]` ou `[heap]` quando o kernel diz.',
      'Acompanhe os bytes de `*spawned` ao passar por `delete`: o alocador pode reescrevê-los. O endereço continua legível — e mesmo assim não há objeto ali.',
      'Depois de `spawned = nullptr`, o ponteiro aparece como nulo.',
    ],
    questions: [
      'Depois de `delete spawned`, por que o GDB ainda consegue ler aquele endereço?',
      'Onde mora o ponteiro `spawned` e onde mora o `Enemy` que ele aponta?',
      'Remova o `delete spawned`. O programa dá algum sinal do vazamento? Compare com o Sandbox e o AddressSanitizer.',
    ],
  },
  {
    id: 'cpp-assembly',
    title: 'Correspondência entre C++ e Assembly',
    objective: 'Executar uma linha de C++ instrução por instrução e ver quais registradores e bytes cada uma altera.',
    files: [
      {
        path: 'main.cpp',
        content: code`
          #include <iostream>

          // Função pequena para caber inteira no painel.
          int scale(int value, int factor) {
              // Sem otimização, cada variável tem um lugar na pilha: ler, operar e gravar são instruções separadas.
              int result = value * factor;
              result = result + 1;
              return result;
          }

          int main() {
              int input = 6;
              // Os argumentos vão em registradores; a chamada guarda para onde voltar.
              int output = scale(input, 7);

              // A condição vira uma comparação, que altera as flags, e um desvio que as consulta.
              if (output > 40) {
                  output = output - 1;
              }

              std::cout << output << '\n';
              return 0;
          }
        `,
      },
    ],
    breakpoints: [
      { file: 'main.cpp', at: 'int output = scale(input, 7);', why: 'Use Step Instruction daqui até entrar em `scale`.' },
      { file: 'main.cpp', at: 'int result = value * factor;', why: 'Quatro ou cinco instruções para uma linha: leitura, multiplicação e gravação.' },
      { file: 'main.cpp', at: 'if (output > 40) {', why: 'Observe as flags N, Z, C e V depois da comparação.' },
    ],
    observe: [
      'Abra **CPU e Assembly**. Cada Step Instruction move o `pc` e marca os registradores que mudaram.',
      'Ao executar a instrução de chamada, o `pc` salta para o começo de `scale` e o registrador de retorno (`x30` no AArch64) recebe o endereço seguinte à chamada.',
      'Dentro do prólogo de `scale`, os parâmetros trazem ⚠: o valor ainda está no registrador e não foi guardado na pilha.',
      'Recompile com `-O2` e compare: `scale` pode desaparecer, e variáveis passam a *otimizada pelo compilador*.',
    ],
    questions: [
      'Quais instruções correspondem a `result = result + 1`? Por que não é uma só?',
      'Que registradores levam `input` e `7` até `scale`? E qual traz o resultado de volta?',
      'Qual instrução decide se o corpo do `if` executa, e que flags ela consulta?',
    ],
  },
];

export const getDebugDemo = (id: string | undefined): DebugDemo | undefined => debugDemos.find((d) => d.id === id);
