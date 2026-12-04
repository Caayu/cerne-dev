import type { Lesson } from '../../schema';
import { code } from '../../helpers';
import { epicDocs } from '../../baseline';
import { PipelineFigure, UnrealBuildChainFigure } from './figures';

export const lesson: Lesson = {
  id: 'cpp-build-pipeline',
  areaId: 'cpp-foundations',
  title: 'Do código-fonte ao executável',
  subtitle:
    'Pré-processamento, compilação e linking: as três etapas que explicam os erros mais confusos de C++ — e de qualquer projeto Unreal.',
  tier: 'fundamental',
  layers: ['fundamentos', 'cpp-padrao', 'unreal', 'diagnostico'],
  duration: 75,
  objectives: [
    'Descrever o que cada etapa do build recebe como entrada e produz como saída.',
    'Distinguir declaração de definição e aplicar a One Definition Rule a funções, variáveis e tipos.',
    'Classificar um erro como de pré-processamento, compilação ou linking apenas lendo a mensagem.',
    'Explicar por que C++ separa headers de arquivos .cpp e o que um include guard resolve.',
    'Localizar essas etapas no build de um projeto Unreal e dizer o que UBT e UHT acrescentam.',
  ],
  prerequisites: [
    { text: 'Experiência sólida com alguma linguagem de programação (a formação usa TypeScript como ponte).' },
    { lessonId: 'cerne-intro-files', text: 'Concluir a introdução de C++: tipos, funções, classes em nível de leitura, endereços e arquivos. Nenhuma experiência prévia na Unreal é exigida.' },
  ],
  concepts: ['translation-unit', 'preprocessor', 'declaration-definition', 'object-files', 'linking'],

  sections: [
    {
      id: 'problema',
      title: 'O erro que não aponta para nenhuma linha',
      kind: 'problem',
      blocks: [
        {
          type: 'callout',
          tone: 'note',
          title: 'Antes de ler o diagnóstico',
          text: 'Você já estudou .cpp, .h, funções, parâmetros, classes, ::, void, float e endereços na introdução. Neste erro, AEnemy é um tipo ilustrativo, ApplyDamage é uma função-membro, LNK identifica diagnóstico de linking do MSVC e .obj é um artefato intermediário. __cdecl é uma convenção de chamada e o nome iniciado por ? é um símbolo decorado: por enquanto, reconheça que não são sintaxe que você precisa escrever. virtual e protected serão aprofundados em aulas de classes. O objetivo agora é entender a etapa em que o erro surge, não decorar o diagnóstico inteiro.',
        },
        {
          type: 'p',
          text: 'Você está em um projeto Unreal. Acrescenta uma função `ApplyDamage` à classe `AEnemy`: escreve a assinatura no header, chama a função em outro arquivo e manda compilar. O editor de código não sublinha nada. O build falha com isto:',
        },
        {
          type: 'code',
          context: 'output',
          title: 'Saída do build (MSVC)',
          code: code`
            Enemy.cpp.obj : error LNK2019: unresolved external symbol
              "public: void __cdecl AEnemy::ApplyDamage(float)" (?ApplyDamage@AEnemy@@QEAAXM@Z)
              referenced in function "protected: virtual void __cdecl AEnemy::BeginPlay(void)"
            UnrealEditor-MyGame.dll : fatal error LNK1120: 1 unresolved externals
          `,
        },
        {
          type: 'p',
          text: 'Não há número de linha. O arquivo citado é um `.obj` que você nunca escreveu. O nome da função aparece duas vezes, uma delas como `?ApplyDamage@AEnemy@@QEAAXM@Z`. E o código de erro começa com `LNK`, não com `C`.',
        },
        {
          type: 'p',
          text: 'Quem vem de TypeScript tende a ler isso como “o compilador está confuso”. Não está. A mensagem é exata — mas foi emitida por um programa que **não é o compilador**, em uma etapa que **não existe** no mundo de onde você vem. Enquanto essa etapa for invisível para você, uma classe inteira de erros de C++ e de Unreal vai parecer aleatória.',
        },
        {
          type: 'callout',
          tone: 'insight',
          title: 'A pergunta desta aula',
          text: 'O que acontece, exatamente, entre salvar um `.cpp` e existir um executável? A resposta tem três etapas, e cada uma tem um tipo de erro que só ela pode produzir.',
        },
      ],
    },
    {
      id: 'tres-programas',
      title: 'Três programas, não um',
      kind: 'intuition',
      blocks: [
        {
          type: 'p',
          text: 'Chamamos de “compilar” algo que na verdade são três programas rodando em sequência, cada um consumindo a saída do anterior:',
        },
        {
          type: 'steps',
          items: [
            {
              title: 'Pré-processador',
              text: 'Trabalha com **texto**. Executa as diretivas que começam com `#`: cola o conteúdo de outros arquivos (`#include`), substitui macros (`#define`) e remove trechos condicionais (`#if`). Não sabe o que é uma função nem um tipo.',
            },
            {
              title: 'Compilador',
              text: 'Recebe o texto já expandido de **um** arquivo `.cpp` e o transforma em código de máquina. Faz a análise de sintaxe e de tipos. Produz um [[object-file]] — código ainda incompleto, com lacunas onde ele chama coisas definidas em outro lugar.',
            },
            {
              title: 'Linker',
              text: 'Recebe **todos** os object files e as bibliotecas, preenche as lacunas — conecta cada uso de uma função ao lugar onde ela foi definida — e escreve o executável ou a biblioteca final.',
            },
          ],
        },
        {
          type: 'figure',
          render: PipelineFigure,
          wide: true,
          caption:
            'Dois arquivos `.cpp` geram duas translation units, compiladas de forma independente. Só o linker enxerga o programa inteiro.',
          simplified:
            'O padrão C++ descreve nove fases de tradução; as três etapas acima agrupam essas fases do jeito que as ferramentas reais as expõem. O compilador também passa por representações intermediárias e otimizações que veremos em Modern C++ Engineering.',
        },
        {
          type: 'callout',
          tone: 'bridge',
          title: 'Ponte com TypeScript — e onde ela quebra',
          text: 'O `tsc` carrega o grafo de módulos e verifica o programa **inteiro** de uma vez; um `import` é uma ligação semântica com outro módulo. Em C++, cada `.cpp` é compilado **sozinho**, sem saber que os outros existem, e `#include` não importa nada: ele **cola texto**. O papel de “juntar os módulos” fica com o linker, que lembra um bundler — com uma diferença decisiva: ele não trabalha com código-fonte, e sim com nomes de símbolos em código já compilado. Por isso seus erros não têm linha.',
        },
        {
          type: 'check',
          question: {
            id: 'check-stage-of-types',
            kind: 'choice',
            skill: 'explain',
            concepts: ['object-files'],
            prompt: 'Você passa uma `std::string` para uma função que espera `int`. Qual dos três programas detecta o erro?',
            options: [
              { text: 'O pré-processador', why: 'O pré-processador só manipula texto; ele não conhece tipos.' },
              { text: 'O compilador', correct: true, why: 'A verificação de tipos acontece na compilação, dentro de uma única translation unit.' },
              { text: 'O linker', why: 'O linker só compara nomes de símbolos; não verifica como uma função é chamada.' },
            ],
            explanation:
              'Tudo que depende de entender a linguagem — sintaxe, tipos, overloads — é trabalho do compilador. O linker só confere se cada nome usado tem uma definição.',
          },
        },
      ],
    },
    {
      id: 'translation-unit',
      title: 'Translation unit: a visão de túnel do compilador',
      kind: 'model',
      blocks: [
        {
          type: 'p',
          text: 'O resultado do pré-processamento de um `.cpp` — o arquivo com todos os headers já colados dentro dele — chama-se [[translation-unit]] (TU). **É a única coisa que o compilador vê.** Um projeto com 300 arquivos `.cpp` tem 300 translation units e, para o compilador, são 300 programas sem relação entre si.',
        },
        {
          type: 'p',
          text: 'Isso cria um problema óbvio: se `main.cpp` chama uma função escrita em `player.cpp`, e o compilador de `main.cpp` não enxerga `player.cpp`, como ele verifica os tipos da chamada? A resposta é a distinção mais importante desta aula.',
        },
        {
          type: 'table',
          head: ['', 'Declaração', 'Definição'],
          rows: [
            ['O que diz', 'Isto **existe** e tem esta forma.', 'Isto **é** — aqui está o corpo, ou aqui está a memória.'],
            ['Função', '`int strike(int base);`', '`int strike(int base) { return base * 2; }`'],
            ['Variável global', '`extern int g_score;`', '`int g_score = 0;`'],
            ['Tipo', '`struct Damage;`', '`struct Damage { int amount; };`'],
            ['Quantas vezes', 'Quantas quiser, em qualquer TU.', '**Uma única vez** no programa (com exceções abaixo).'],
            ['Onde costuma ficar', 'No header (`.h`).', 'No arquivo-fonte (`.cpp`).'],
          ],
        },
        {
          type: 'p',
          text: 'Uma [[declaration|declaração]] dá ao compilador o suficiente para verificar um **uso**: nome, tipos dos parâmetros, tipo de retorno. Com ela, o compilador gera a chamada e deixa uma anotação no object file: “preciso do endereço de `strike(int)`; alguém resolva isso depois”. Esse alguém é o linker, que procura a [[definition|definição]].',
        },
        {
          type: 'p',
          text: 'É para isso que existem [[header-file|headers]]. Um header é um arquivo de **declarações** feito para ser colado em várias translation units, de modo que todas concordem sobre a forma das coisas. Não há nada de especial na extensão `.h` — o pré-processador colaria um `.txt` do mesmo jeito.',
        },
        {
          type: 'callout',
          tone: 'insight',
          title: 'One Definition Rule (ODR)',
          text: 'Funções e variáveis não-inline usadas de modo que exija definição e com ligação externa, no caso comum aqui estudado, precisam de uma definição no programa. Inline, templates e tipos têm regras específicas; algumas violações de ODR não exigem diagnóstico. Zero definições: o linker não acha o símbolo. Duas: ele não sabe qual escolher. Os dois erros de linking mais comuns são as duas formas de violar essa regra.',
        },
        {
          type: 'p',
          text: 'Tipos são um caso à parte: a definição de uma `struct` ou `class` precisa estar visível em **cada** TU que cria objetos daquele tipo ou acessa seus membros, porque o compilador precisa do tamanho e do layout. Por isso definições de tipos ficam em headers — e podem se repetir entre TUs, desde que sejam idênticas. O que **não** pode é repetir dentro da **mesma** TU. É esse o trabalho do [[include-guard]].',
        },
        {
          type: 'compare',
          left: {
            label: 'Sem include guard',
            title: 'main.cpp → TU',
            context: 'cpp-standard',
            code: code`
              // colado de combat.h → damage.h
              struct Damage { int amount; };

              // colado de damage.h (include direto)
              struct Damage { int amount; };   // erro
            `,
            highlight: [5],
          },
          right: {
            label: 'Com #pragma once',
            title: 'main.cpp → TU',
            context: 'cpp-standard',
            code: code`
              // colado de combat.h → damage.h
              struct Damage { int amount; };

              // segundo #include "damage.h":
              // o pré-processador não cola nada
            `,
          },
          note: '`#pragma once` diz ao pré-processador: “cole este arquivo no máximo uma vez por translation unit”. Não é parte do padrão C++, mas é suportado por todos os compiladores relevantes e é a convenção da Unreal. A alternativa padrão é o trio `#ifndef X` / `#define X` / `#endif`.',
        },
        {
          type: 'check',
          question: {
            id: 'check-count-tus',
            kind: 'predict',
            skill: 'trace',
            concepts: ['translation-unit'],
            prompt:
              'Um módulo tem 4 arquivos `.cpp` e 9 arquivos `.h`. Cada `.cpp` inclui em média 5 headers. Quantas translation units o compilador processa?',
            accept: ['4', 'quatro'],
            placeholder: 'número',
            explanation:
              'Uma por `.cpp`. Headers não são compilados sozinhos: eles só existem, para o compilador, como texto colado dentro de alguma TU. (É por isso que um erro dentro de um header aparece várias vezes, uma para cada `.cpp` que o inclui.)',
          },
        },
      ],
    },
    {
      id: 'laboratorio',
      title: 'Laboratório: quebre o build de propósito',
      kind: 'lab',
      blocks: [
        {
          type: 'p',
          text: 'O mini-projeto abaixo tem dois headers e três `.cpp`. Percorra as etapas com o projeto intacto e depois use as chaves para introduzir, um de cada vez, os defeitos clássicos. Antes de cada mudança, **preveja em qual etapa o build vai falhar** — é a previsão que constrói o modelo mental, não a leitura.',
        },
        { type: 'lab', labId: 'build-pipeline' },
      ],
    },
    {
      id: 'object-file',
      title: 'Dentro de um object file',
      kind: 'deep',
      blocks: [
        {
          type: 'p',
          text: 'Um [[object-file]] (`.o` no GCC/Clang, `.obj` no MSVC) contém código de máquina e dados de uma translation unit, mais uma **tabela de símbolos**: a lista de nomes que aquela TU *define* e dos que ela *usa sem definir*. Você pode inspecioná-la. No GCC/Clang, com `nm`:',
        },
        {
          type: 'code',
          context: 'output',
          title: 'nm main.o player.o   (resumido)',
          code: code`
            main.o:
                             U _ZN6Player10takeDamageEf
            0000000000000000 T main

            player.o:
            0000000000000000 T _ZN6Player10takeDamageEf
          `,
          notes: [
            { line: 2, text: '`U` (undefined): `main.o` chama esta função, mas não contém seu código. A chamada foi compilada com um endereço em branco.' },
            { line: 3, text: '`T` (text): o código de `main` está neste arquivo, no deslocamento 0 da seção de código.' },
            { line: 6, text: 'O mesmo nome, agora com `T`. É este par `U`/`T` que o linker conecta.' },
          ],
        },
        {
          type: 'p',
          text: 'O nome estranho é o [[name-mangling]]. C++ permite overloads — várias funções com o mesmo nome e parâmetros diferentes — mas o linker só conhece nomes simples. Então o compilador **codifica a assinatura dentro do nome**. `_ZN6Player10takeDamageEf` se lê: nome aninhado (`N…E`), `Player` (6 letras), `takeDamage` (10 letras), parâmetro `float` (`f`). O MSVC usa outro esquema para a mesma função: `?takeDamage@Player@@QEAAXM@Z`.',
        },
        {
          type: 'callout',
          tone: 'insight',
          title: 'Consequência prática',
          text: 'Para o linker, `takeDamage(float)` e `takeDamage(int)` são símbolos tão diferentes quanto `foo` e `bar`. Para funções livres, uma declaração com `float` e uma definição com `int` podem criar overloads distintos: o linker pode não encontrar o símbolo usado. Para uma função-membro definida fora da classe com assinatura que não corresponde a nenhuma declaração, o compilador normalmente rejeita a definição antes do linking.',
        },
        {
          type: 'h',
          text: 'Quando uma definição pode viver no header: inline',
        },
        {
          type: 'p',
          text: 'Se você define uma função comum em um header, cada `.cpp` que o inclui compila sua própria cópia, e o linker encontra várias definições do mesmo símbolo: `multiple definition` (GCC) ou `LNK2005` (MSVC). A palavra-chave `inline` muda o contrato: ela declara que **podem** existir várias definições, desde que idênticas, e instrui o linker a manter uma e descartar as outras.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'damage.h',
          code: code`
            #pragma once

            // Declaração: o corpo está em damage.cpp.
            int applyArmor(int raw, int armor);

            // Definição no header: precisa ser inline.
            inline int clampDamage(int value) {
                return value < 0 ? 0 : value;
            }

            struct Damage {
                int amount;
                // Função definida dentro da classe: implicitamente inline.
                bool isLethal(int health) const { return amount >= health; }
            };
          `,
          notes: [
            { line: 7, text: 'Em C++ moderno, `inline` permite múltiplas definições da entidade sob condições da ODR. A decisão de expandir a função no ponto de chamada é do otimizador, com ou sem a palavra-chave.' },
            { line: 14, text: 'Funções-membro definidas dentro da classe normalmente são implicitamente `inline` (há exceções relacionadas a módulos C++20). Templates têm regras próprias de múltiplas definições e visibilidade para instanciação; não são implicitamente `inline` apenas por serem templates.' },
          ],
        },
        {
          type: 'callout',
          tone: 'cost',
          title: 'O preço de pôr código em headers',
          text: 'Toda definição em header é recompilada em **cada** TU que a inclui, e qualquer alteração nela recompila todas essas TUs. Em um projeto do tamanho de um jogo AAA, mover uma função de um header muito incluído para um `.cpp` pode poupar minutos de build para o time inteiro.',
        },
      ],
    },
    {
      id: 'exemplo-cpp',
      title: 'O pipeline à mão, em C++ padrão',
      kind: 'cpp',
      blocks: [
        {
          type: 'p',
          text: 'IDEs e build systems escondem as etapas atrás de um botão. Vale executá-las separadamente uma vez na vida. O programa tem três arquivos. `Player::takeDamage` se lê “a função `takeDamage` que pertence a `Player`” — classes são assunto de uma aula próxima; aqui basta tratá-la como uma função com nome qualificado.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'player.h',
          code: code`
            #pragma once

            class Player {
            public:
                void takeDamage(float amount);
                float health() const { return m_health; }

            private:
                float m_health = 100.0f;
            };
          `,
          notes: [
            { line: 5, text: 'Apenas a declaração. Quem incluir este header poderá *chamar* `takeDamage`, mas o código dela não está aqui.' },
            { line: 6, text: 'Definida dentro da classe: implicitamente `inline`, pode aparecer em várias TUs.' },
            { line: 9, text: 'O membro precisa estar no header porque toda TU que cria um `Player` precisa saber quantos bytes reservar.' },
          ],
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'player.cpp',
          code: code`
            #include "player.h"

            void Player::takeDamage(float amount) {
                m_health -= amount;
                if (m_health < 0.0f) m_health = 0.0f;
            }
          `,
          notes: [
            { line: 1, text: 'O `.cpp` inclui o próprio header. Assim o compilador confere que a definição bate com a declaração da classe.' },
            { line: 3, text: 'A única definição de `Player::takeDamage` no programa. É ela que gera o símbolo `T` em `player.o`.' },
          ],
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'main.cpp',
          code: code`
            #include <iostream>
            #include "player.h"

            int main() {
                Player hero;
                hero.takeDamage(30.0f);
                std::cout << "HP: " << hero.health() << '\n';
            }
          `,
          notes: [
            { line: 1, text: 'Aspas angulares: procure nos diretórios do sistema/compilador. Aspas duplas: procure primeiro ao lado do arquivo atual.' },
            { line: 6, text: 'O compilador verifica esta chamada contra a declaração e emite uma referência indefinida. `main.cpp` nunca vê `player.cpp`.' },
          ],
        },
        {
          type: 'p',
          text: 'Agora cada etapa, com o comando que a executa isoladamente:',
        },
        {
          type: 'table',
          head: ['Etapa', 'GCC / Clang', 'MSVC (Developer Command Prompt)', 'Produz'],
          rows: [
            ['Só pré-processar', '`g++ -E main.cpp -o main.i`', '`cl /P main.cpp`', '`main.i`: a translation unit como texto'],
            ['Compilar sem linkar', '`g++ -std=c++20 -c main.cpp`', '`cl /std:c++20 /EHsc /c main.cpp`', '`main.o` / `main.obj`'],
            ['Ver símbolos', '`nm -C main.o`', '`dumpbin /symbols main.obj`', 'tabela de símbolos'],
            ['Linkar', '`g++ main.o player.o -o game`', '`link main.obj player.obj /OUT:game.exe`', 'o executável'],
          ],
          caption: '`-C` no `nm` desfaz o name mangling. `/EHsc` habilita o modelo padrão de exceções no MSVC, exigido por `<iostream>`.',
        },
        {
          type: 'h',
          text: 'Bibliotecas: object files empacotados',
        },
        {
          type: 'p',
          text: 'Uma [[static-library|biblioteca estática]] (`.lib`, `.a`) é um arquivo com vários object files dentro; o linker copia para o executável os que forem necessários. Uma [[dynamic-library|biblioteca dinâmica]] (`.dll`, `.so`) é linkada pela metade: o executável guarda apenas “preciso do símbolo X da biblioteca Y”, e a conexão final acontece quando o programa é carregado.',
        },
        {
          type: 'p',
          text: 'No Windows, um símbolo só fica visível fora de uma DLL se for **exportado** explicitamente com `__declspec(dllexport)`, e quem o usa o declara com `__declspec(dllimport)`. Guarde esse detalhe: ele explica uma macro que aparece em toda classe da Unreal.',
        },
      ],
    },
    {
      id: 'na-unreal',
      title: 'Na Unreal: as mesmas três etapas, com duas ferramentas antes',
      kind: 'unreal',
      blocks: [
        {
          type: 'p',
          text: 'Um projeto Unreal é um programa C++ e passa pelas mesmas três etapas. O que muda é que duas ferramentas da engine rodam **antes** do pré-processador.',
        },
        {
          type: 'figure',
          render: UnrealBuildChainFigure,
          wide: true,
          caption:
            'O [[ubt|Unreal Build Tool]] orquestra o build; o [[uht|Unreal Header Tool]] gera código C++ a partir das macros de reflexão. Depois disso, é C++ comum.',
          simplified:
            'O UBT também resolve dependências entre módulos, decide o que está desatualizado e pode distribuir a compilação. A aula “Anatomia de um projeto Unreal” detalha módulos, targets e configurações.',
        },
        {
          type: 'code',
          context: 'unreal',
          title: 'Enemy.h',
          code: code`
            #pragma once

            #include "CoreMinimal.h"
            #include "GameFramework/Actor.h"
            #include "Enemy.generated.h"

            UCLASS()
            class MYGAME_API AEnemy : public AActor
            {
                GENERATED_BODY()

            public:
                void ApplyDamage(float Amount);

            private:
                float Health = 100.0f;
            };
          `,
          notes: [
            { line: 3, text: '`CoreMinimal.h` traz os tipos básicos da engine (`FString`, `FVector`, `int32`…). É o equivalente a um header de fundação.' },
            { line: 5, text: 'Este arquivo **não existe** até o UHT rodar: ele é gerado a partir deste próprio header. Precisa ser o último `#include`.' },
            { line: 7, text: '`UCLASS()` marca a classe para o sistema de reflexão. O UHT a lê como anotação; para o compilador, é uma macro comum que se expande em código gerado.' },
            { line: 8, text: '`MYGAME_API` vira `__declspec(dllexport)` ao compilar o módulo MyGame e `__declspec(dllimport)` em quem o usa. `A` é o prefixo convencional de classes derivadas de `AActor`.' },
            { line: 10, text: '`GENERATED_BODY()` se expande no código que o UHT escreveu em `Enemy.generated.h`: declarações que ligam a classe ao sistema de objetos da engine.' },
            { line: 13, text: 'Uma declaração como qualquer outra. Se nenhum `.cpp` definir `AEnemy::ApplyDamage`, o resultado é o `LNK2019` do início da aula.' },
          ],
        },
        {
          type: 'p',
          text: 'Com o modelo das três etapas, o erro que abriu a aula deixa de ser misterioso. `LNK` é o prefixo do linker do MSVC. `unresolved external symbol` é “símbolo usado, definição não encontrada”. `Enemy.cpp.obj` é o object file que contém a referência. E a função citada em `referenced in function` é onde a chamada está.',
        },
        {
          type: 'callout',
          tone: 'unreal',
          title: 'As três causas de LNK2019 em um projeto Unreal',
          text: 'Em ordem de frequência:',
          items: [
            '**Declarou e não definiu** — ou a definição tem assinatura diferente (um `const` a menos, um parâmetro com outro tipo).',
            '**O módulo que define o símbolo não está nas dependências** do seu `.Build.cs`. O header pode ter chegado por inclusão transitiva, mas a biblioteca do módulo não foi entregue ao linker.',
            '**A classe ou função de outro módulo não foi exportada** — falta a macro `NOMEDOMODULO_API`, então o símbolo existe dentro da DLL, mas não é visível de fora.',
          ],
        },
        {
          type: 'h',
          text: 'Três detalhes do build da Unreal que confundem',
        },
        {
          type: 'list',
          items: [
            '**Um módulo, uma DLL.** No editor, cada módulo é linkado como uma biblioteca dinâmica (`UnrealEditor-MyGame.dll`). É isso que permite recompilar o seu jogo sem recompilar a engine. Em builds empacotados, os módulos costumam ser linkados estaticamente em um único executável.',
            '**[[unity-build|Unity builds]].** Por padrão o UBT concatena vários `.cpp` do módulo em um arquivo só antes de compilar, para reduzir o custo de reprocessar headers. Efeito colateral: um `.cpp` pode compilar “por acidente” porque outro `.cpp` do mesmo lote já incluiu o header que ele esqueceu — e quebrar quando o agrupamento muda.',
            '**Live Coding.** Com o editor aberto, `Ctrl+Alt+F11` recompila as translation units alteradas e substitui o código no processo em execução. Continua sendo compilação e linking; apenas o resultado é aplicado sem reiniciar.',
          ],
        },
        {
          type: 'callout',
          tone: 'pitfall',
          title: 'Por que o .generated.h precisa ser o último include',
          text: '`GENERATED_BODY()` monta o nome da macro que vai expandir a partir de um identificador do arquivo (`CURRENT_FILE_ID`) e do número da linha (`__LINE__`). Cada `.generated.h` redefine `CURRENT_FILE_ID`. Se outro header com código gerado for incluído depois, ele sobrescreve esse identificador e `GENERATED_BODY()` passa a procurar o código de outra classe. O UHT recusa o header antes que isso aconteça.',
        },
      ],
    },
    {
      id: 'blueprint',
      title: 'E o Blueprint nessa história?',
      kind: 'blueprint',
      blocks: [
        {
          type: 'p',
          text: 'Um Blueprint **não passa por nenhuma dessas etapas**. Ele é um asset; quando você clica em *Compile* no editor, o compilador de Blueprints o transforma em bytecode, que é interpretado em tempo de execução por uma máquina virtual dentro da engine. Não há object files nem linker.',
        },
        {
          type: 'table',
          head: ['', 'C++', 'Blueprint'],
          rows: [
            ['Quem transforma', 'Pré-processador, compilador e linker, fora do editor.', 'O compilador de Blueprints, dentro do editor.'],
            ['Resultado', 'Código de máquina em uma DLL ou executável.', 'Bytecode armazenado no próprio asset.'],
            ['Como referências são resolvidas', 'Pelo linker, por nome de símbolo decorado.', 'Em tempo de carga, por caminho do asset e pelo nome registrado no sistema de reflexão.'],
            ['Uma função some', 'Erro de linking (`LNK2019`).', 'O nó fica inválido e o Blueprint deixa de compilar.'],
            ['Custo de iteração', 'Segundos a minutos; mexer em header recompila dependentes.', 'Quase imediato.'],
          ],
        },
        {
          type: 'p',
          text: 'Os dois mundos se encontram no sistema de reflexão: quando um Blueprint chama uma função C++, ele a encontra pelo nome que o UHT registrou. É por isso que renomear uma função exposta em C++ quebra os Blueprints que a usam — e é por isso que a fronteira entre os dois merece projeto, tema da aula “A ponte entre C++ e Blueprint”.',
        },
      ],
    },
    {
      id: 'diagnostico',
      title: 'Diagnóstico: de que etapa é este erro?',
      kind: 'debug',
      blocks: [
        {
          type: 'p',
          text: 'A primeira pergunta diante de um build quebrado é **qual programa falou**. A resposta determina onde procurar.',
        },
        {
          type: 'table',
          head: ['Mensagem típica', 'Etapa', 'Procure por'],
          rows: [
            ['MSVC `C1083: Cannot open include file` · GCC `fatal error: x.h: No such file or directory`', 'Pré-processamento', 'Caminho errado, ou (na Unreal) módulo ausente no `.Build.cs` — sem a dependência, o diretório de includes não é adicionado.'],
            ['MSVC `C2065: undeclared identifier` · GCC `was not declared in this scope`', 'Compilação', 'Falta um `#include` ou uma declaração antes do uso.'],
            ['MSVC `C2011: type redefinition` · GCC `redefinition of`', 'Compilação', 'Header sem include guard colado duas vezes na mesma TU.'],
            ['MSVC `LNK2019: unresolved external symbol` · GCC `undefined reference to`', 'Linking', 'Definição ausente, assinatura divergente, módulo não linkado ou símbolo não exportado.'],
            ['MSVC `LNK2005: already defined` · GCC `multiple definition of`', 'Linking', 'Função ou variável definida em header sem `inline`.'],
          ],
        },
        {
          type: 'list',
          ordered: true,
          items: [
            '**Leia o primeiro erro, não o último.** Um erro de compilação em um header gera uma cascata; os demais costumam ser consequência. `LNK1120` é apenas o resumo (“N símbolos não resolvidos”).',
            '**Em erro de linking, leia o nome decorado do símbolo.** Compare a assinatura com a declaração, caractere por caractere: `const`, referências e tipos de parâmetros fazem parte do nome.',
            '**Em erro “impossível” de compilação, olhe a translation unit.** `/P` (MSVC) ou `-E` (GCC) mostram o texto exato que o compilador recebeu — incluindo o que uma macro fez com o seu código.',
            '**Na Unreal, use a janela de saída do build**, não a lista de erros da IDE, que reordena e trunca as mensagens.',
          ],
        },
        {
          type: 'callout',
          tone: 'english',
          title: 'Vocabulário que você vai ouvir',
          text: 'Em code reviews e entrevistas: *“It compiles but doesn’t link”* (compila, mas não linka), *“You’re missing a definition”*, *“That’s an ODR violation”*, *“Forward-declare it instead of including the header”*, *“This header is included everywhere — touching it triggers a full rebuild.”*',
        },
      ],
    },
    {
      id: 'custo-de-build',
      title: 'Por que builds de C++ são lentos — e por que isso é problema seu',
      kind: 'industry',
      blocks: [
        {
          type: 'p',
          text: 'O modelo de inclusão textual tem um custo estrutural: cada translation unit reprocessa do zero todos os headers que inclui, direta ou indiretamente. Mudar um header muito incluído invalida todas as TUs que o enxergam. Em um jogo grande, isso separa uma iteração de quinze segundos de uma de vinte minutos — multiplicada por todo o time.',
        },
        {
          type: 'p',
          text: 'Por isso a organização de headers é uma responsabilidade de engenharia, não um detalhe de estilo. Três práticas dominam o código profissional:',
        },
        {
          type: 'list',
          items: [
            '**[[forward-declaration|Forward declaration]] em vez de `#include`.** Se um header só usa ponteiros ou referências para um tipo, basta declarar `class AEnemy;`. O `#include` vai para o `.cpp`, e quem inclui o seu header não paga pelo header de `AEnemy`.',
            '**Inclua o que você usa.** Cada arquivo inclui diretamente os headers de que depende, sem contar com inclusões transitivas — é o que impede que um `.cpp` quebre quando alguém limpa os includes de outro arquivo. A Unreal chama essa convenção de *Include What You Use*.',
            '**Headers públicos enxutos.** O que não precisa ser visto por outros módulos fica fora da interface pública.',
          ],
        },
        {
          type: 'compare',
          left: {
            label: 'Include no header',
            title: 'Weapon.h',
            context: 'unreal',
            code: code`
              #pragma once
              #include "Enemy.h"   // arrasta Actor.h e tudo mais

              class UWeapon
              {
                  AEnemy* Target = nullptr;
              };
            `,
            highlight: [2],
          },
          right: {
            label: 'Forward declaration',
            title: 'Weapon.h',
            context: 'unreal',
            code: code`
              #pragma once

              class AEnemy;   // "existe uma classe com este nome"

              class UWeapon
              {
                  AEnemy* Target = nullptr;
              };
            `,
            highlight: [3],
          },
          note: 'Um ponteiro tem o mesmo tamanho para qualquer tipo de objeto apontado, então o compilador não precisa da definição de `AEnemy` para compilar `UWeapon`. Só o `.cpp` que acessa membros de `Target` precisa do `#include "Enemy.h"`. (O exemplo omite as macros de reflexão para isolar a questão dos includes.)',
        },
      ],
    },
  ],

  mistakes: [
    {
      title: 'Declarar no header e definir com assinatura diferente',
      symptom: '`LNK2019` / `undefined reference` para uma função que “claramente existe” no `.cpp`.',
      cause: 'A definição não é a mesma função que a declaração: mudou um tipo, faltou um `const`, ou faltou o qualificador da classe (`void takeDamage(float)` em vez de `void Player::takeDamage(float)`). O compilador aceita as duas como funções distintas.',
      fix: 'Compare o símbolo da mensagem de erro com a definição. Dentro de classes, copie a assinatura do header e acrescente `Classe::`.',
      code: {
        context: 'cpp-standard',
        title: 'player.cpp',
        code: code`
          #include "player.h"

          // Função livre nova, sem relação com Player::takeDamage.
          void takeDamage(float amount) { /* ... */ }
        `,
        highlight: [4],
      },
    },
    {
      title: 'Definir função ou variável global em header',
      symptom: '`LNK2005: already defined in X.obj` / `multiple definition of`.',
      cause: 'Cada `.cpp` que inclui o header compila sua própria cópia da definição. Include guard não ajuda: ele evita repetição dentro de **uma** TU, não entre TUs.',
      fix: 'Mova a definição para um `.cpp` e deixe só a declaração no header (`extern` para variáveis). Se a definição precisa mesmo ficar no header, marque-a `inline`.',
    },
    {
      title: 'Achar que include guard resolve multiple definition',
      symptom: 'O header tem `#pragma once` e o linker ainda reporta definição duplicada.',
      cause: 'Confusão entre os dois escopos da regra de definição única: por translation unit (onde o include guard atua) e por programa (onde só o linker atua).',
      fix: 'Pergunte sempre: a duplicata está dentro de uma TU (erro `C…`, de compilação) ou entre TUs (erro `LNK…`, de linking)?',
    },
    {
      title: 'Dois headers que se incluem mutuamente',
      symptom: 'Erros de “tipo não declarado” em um header que visivelmente inclui o outro.',
      cause: 'Com include guards, o segundo `#include` do ciclo é descartado; um dos headers é processado antes de o tipo de que precisa ter sido declarado.',
      fix: 'Quebre o ciclo com forward declarations e mova os `#include` para os `.cpp`.',
    },
    {
      title: 'Na Unreal: incluir algo depois do .generated.h',
      symptom: 'O UHT falha antes da compilação com `#include found after .generated.h file`.',
      cause: 'O header gerado precisa ser o último include para que `GENERATED_BODY()` encontre o código da classe certa.',
      fix: 'Mantenha `#include "NomeDoArquivo.generated.h"` como a última linha de include do header.',
    },
    {
      title: 'Depender de inclusão transitiva',
      symptom: 'Um `.cpp` que ninguém tocou para de compilar depois que outro arquivo foi alterado ou que um arquivo novo entrou no módulo.',
      cause: 'O arquivo usava um tipo cujo header chegava por acaso — via outro include, ou via unity build.',
      fix: 'Inclua diretamente o header de cada tipo que o arquivo usa.',
    },
  ],

  comprehension: [
    {
      id: 'c-order',
      kind: 'order',
      skill: 'explain',
      concepts: ['preprocessor', 'object-files', 'linking'],
      prompt: 'Ordene o que acontece, do começo ao fim, quando `main.cpp` (que inclui `player.h`) vira parte de um executável.',
      items: [
        'O pré-processador cola o texto de player.h dentro de main.cpp',
        'O compilador verifica sintaxe e tipos da translation unit',
        'É gerado main.o, com uma referência indefinida a Player::takeDamage',
        'O linker encontra a definição de Player::takeDamage em player.o',
        'O executável é escrito com todos os endereços preenchidos',
      ],
      explanation:
        'Texto → translation unit → object file com lacunas → resolução de símbolos → executável. A referência indefinida é normal e esperada: ela só vira erro se, ao final, o linker não achar a definição.',
    },
    {
      id: 'c-classify',
      kind: 'choice',
      skill: 'debug',
      concepts: ['linking', 'declaration-definition'],
      prompt: 'O build falha com a mensagem abaixo. O que ela diz sobre o seu código?',
      code: {
        context: 'output',
        code: code`
          /usr/bin/ld: combat.o: in function \`strike(int)':
          combat.cpp:(.text+0x18): undefined reference to \`applyArmor(int, int)'
          collect2: error: ld returned 1 exit status
        `,
      },
      options: [
        { text: 'Falta um `#include` em combat.cpp.', why: 'Sem a declaração, o erro seria de compilação (“was not declared in this scope”) e combat.o nem existiria.' },
        {
          text: '`combat.cpp` compilou; nenhum object file entregue ao linker define `applyArmor(int, int)`.',
          correct: true,
          why: '`ld` é o linker e ele cita um object file e um símbolo. A declaração existia; a definição não foi encontrada.',
        },
        { text: 'Há duas definições de `applyArmor`.', why: 'Isso geraria “multiple definition”, não “undefined reference”.' },
        { text: '`applyArmor` foi chamada com argumentos de tipos errados.', why: 'Tipos de argumentos são verificados pelo compilador, antes de existir um object file.' },
      ],
      explanation:
        'Três pistas de que é linking: quem fala é `ld`, o arquivo citado é `.o`, e a “posição” é um deslocamento na seção de código (`.text+0x18`), não uma linha.',
    },
    {
      id: 'c-definitions',
      kind: 'multi',
      skill: 'read',
      concepts: ['declaration-definition'],
      prompt: 'Quais destas linhas são **definições** (e portanto não devem aparecer em mais de uma translation unit sem `inline`)?',
      options: [
        { text: '`int rollDice(int sides);`', why: 'Sem corpo: é uma declaração.' },
        { text: '`int g_enemyCount = 0;`', correct: true, why: 'Reserva memória para a variável: é uma definição.' },
        { text: '`extern int g_enemyCount;`', why: '`extern` sem inicializador declara que a variável existe em outro lugar.' },
        { text: '`int rollDice(int sides) { return sides; }`', correct: true, why: 'Tem corpo: é uma definição.' },
        { text: '`class Enemy;`', why: 'Forward declaration: só anuncia o nome do tipo.' },
      ],
      explanation:
        'Definição é o que cria a coisa: o corpo de uma função ou o armazenamento de uma variável. Declarações podem se repetir à vontade.',
    },
    {
      id: 'c-global-in-header',
      kind: 'choice',
      skill: 'trace',
      concepts: ['declaration-definition', 'linking', 'translation-unit'],
      prompt:
        '`config.h` tem `#pragma once` e a linha `int g_maxEnemies = 32;`. Ele é incluído por `spawner.cpp` e por `ai.cpp`. O que acontece no build?',
      options: [
        { text: 'Erro de compilação nos dois arquivos.', why: 'Cada TU, isoladamente, tem uma única definição da variável: está correta.' },
        { text: 'Compila e linka; `#pragma once` garante uma única definição.', why: '`#pragma once` atua dentro de uma TU. Aqui a duplicata está entre duas TUs.' },
        {
          text: 'As duas TUs compilam; o linker falha com definição duplicada de `g_maxEnemies`.',
          correct: true,
          why: '`spawner.o` e `ai.o` definem o mesmo símbolo. Só o linker vê os dois juntos.',
        },
        { text: 'Compila e linka, mas cada arquivo tem sua própria cópia da variável.', why: 'Isso seria o comportamento com `static`, que dá ligação interna — outro assunto, e outro bug.' },
      ],
      explanation:
        'A correção é `extern int g_maxEnemies;` no header e `int g_maxEnemies = 32;` em um único `.cpp` — ou `inline int g_maxEnemies = 32;` no header (C++17).',
    },
    {
      id: 'c-review-header',
      kind: 'lines',
      skill: 'review',
      concepts: ['declaration-definition', 'preprocessor'],
      prompt:
        'Você está revisando este header, que será incluído por vários `.cpp`. Marque as linhas que vão causar erro de **linking**.',
      code: {
        context: 'cpp-standard',
        title: 'inventory.h',
        code: code`
          #include <string>

          struct Item {
              int id;
              int quantity;
          };

          int g_itemCount = 0;

          int totalQuantity(Item a, Item b) {
              return a.quantity + b.quantity;
          }

          void addItem(Item item);

          inline bool isEmpty(Item item) { return item.quantity == 0; }
        `,
      },
      correctLines: [8, 10],
      explanation:
        'Linha 8 define uma variável global e linha 10 define uma função não-inline: cada `.cpp` que incluir o header terá uma cópia, e o linker verá duplicatas. A `struct` (linha 3) é uma definição de tipo, permitida em várias TUs. As linhas 14 e 16 estão corretas. Há ainda um terceiro defeito, que não tem linha: falta o include guard — isso causaria erro de **compilação** se o header fosse colado duas vezes na mesma TU.',
    },
    {
      id: 'c-why-headers',
      kind: 'open',
      skill: 'explain',
      concepts: ['translation-unit', 'declaration-definition'],
      prompt:
        'Um colega vindo de TypeScript pergunta: “Por que C++ me obriga a escrever a assinatura da função duas vezes, uma no `.h` e outra no `.cpp`?”. Responda em poucas frases, sem usar a palavra “convenção”.',
      rubric: [
        'Diz que cada `.cpp` é compilado isoladamente e não enxerga os outros.',
        'Explica que o compilador precisa da declaração para verificar e gerar a chamada.',
        'Diz que o header é o mecanismo para várias TUs compartilharem as mesmas declarações.',
        'Menciona que a definição precisa existir uma única vez, e que o linker conecta uso e definição.',
      ],
      modelAnswer:
        'Porque o compilador de C++ processa um `.cpp` por vez, sem saber que os outros existem. Para verificar e gerar uma chamada a uma função definida em outro arquivo, ele precisa ter visto a forma dela — a declaração. O header é o arquivo que várias translation units colam para concordar sobre essas declarações. Já o corpo da função precisa existir uma única vez no programa, então fica em um `.cpp`; quem conecta as chamadas a ele é o linker.',
      explanation:
        'A duplicação não é burocracia: é consequência direta do modelo de compilação separada. (C++20 introduziu *modules*, que mudam esse modelo, mas a Unreal e a maior parte da indústria ainda trabalham com headers.)',
    },
    {
      id: 'c-rebuild',
      kind: 'multi',
      skill: 'investigate',
      concepts: ['translation-unit', 'object-files'],
      prompt:
        '`main.cpp` inclui `player.h`. `player.cpp` também. `enemy.cpp` não. Quais mudanças obrigam o build system a **recompilar `main.cpp`**?',
      options: [
        { text: 'Alterar o corpo de `Player::takeDamage` em `player.cpp`.', why: 'Só `player.cpp` é recompilado; depois o linker roda de novo.' },
        { text: 'Acrescentar um membro à classe `Player` em `player.h`.', correct: true, why: 'O texto da TU de `main.cpp` mudou — e o tamanho de `Player` também.' },
        { text: 'Corrigir um comentário em `player.h`.', correct: true, why: 'Build systems comparam datas ou conteúdo de arquivos, não significado. O header mudou; quem o inclui é recompilado.' },
        { text: 'Alterar `enemy.cpp`.', why: '`main.cpp` não depende de `enemy.cpp`. O executável é linkado de novo, mas `main.cpp` não é recompilado.' },
      ],
      explanation:
        'Uma TU é recompilada quando o `.cpp` ou **qualquer** header que ele inclui (direta ou indiretamente) muda. É por isso que headers muito incluídos são caros de alterar.',
    },
  ],

  exercises: [
    {
      id: 'e-link-error',
      title: 'Compila, mas não linka',
      kind: 'debug',
      target: 'cpp',
      concepts: ['linking', 'declaration-definition'],
      prompt:
        'Este programa de um arquivo só reproduz o erro do início da aula. Compile-o de verdade, **leia a mensagem do linker** e identifique qual símbolo ele procura. Depois corrija o programa para que o dano final seja `base * 2 + bonus`.',
      requirements: [
        'O programa compila e linka sem erros nem warnings.',
        'A declaração e a definição de `rollDamage` têm exatamente a mesma assinatura.',
        'A saída é `27`.',
      ],
      starter: code`
        #include <iostream>

        int rollDamage(int base, int bonus);

        int main() {
            std::cout << rollDamage(12, 3) << '\n';
        }

        // Leia antes a mensagem do linker. Que assinatura ele procura, e o que esta
        // definição oferece?
        int rollDamage(int base) {
            // Complete o cálculo para refletir a fórmula do dano final do enunciado.
            return base * 2;
        }
      `,
      expectedStdout: '27\n',
      hints: [
        'Antes de mudar qualquer coisa, compile. A mensagem diz `undefined reference to` qual função, com quais tipos de parâmetros?',
        'Quantas funções chamadas `rollDamage` existem neste arquivo, do ponto de vista do compilador? Uma declarada e uma definida — são a mesma?',
        'A definição precisa receber `(int base, int bonus)`. Como está, ela define um overload diferente, que ninguém chama.',
      ],
      solution: {
        code: code`
          #include <iostream>

          // Declaração: basta para o compilador gerar a chamada em main, deixando uma
          // referência a um símbolo que o linker terá de resolver.
          int rollDamage(int base, int bonus);

          int main() {
              // A chamada referencia a versão com dois parâmetros int.
              std::cout << rollDamage(12, 3) << '\n';
          }

          // Definição com a mesma lista de parâmetros. Em C++ os tipos dos parâmetros
          // fazem parte da identidade da função: uma versão com um só parâmetro seria
          // outra função, e a procurada continuaria sem definição.
          int rollDamage(int base, int bonus) {
              // Aplica a fórmula pedida; a multiplicação é feita antes da soma.
              return base * 2 + bonus;
          }
        `,
        explanation:
          'O compilador aceitou o original porque, para ele, havia duas funções válidas: `rollDamage(int, int)`, apenas declarada, e `rollDamage(int)`, definida e nunca usada. A chamada em `main` casou com a declaração, e o object file ficou com uma referência a `rollDamage(int, int)` que ninguém satisfaz. Repare que o erro aparece mesmo com tudo em um arquivo: linking não tem a ver com quantidade de arquivos, e sim com símbolos.',
        notes: [{ line: 15, text: 'Agora o nome decorado da definição é o mesmo que a chamada referencia.' }],
      },
    },
    {
      id: 'e-declare-before-use',
      title: 'O compilador lê de cima para baixo',
      kind: 'implement',
      target: 'cpp',
      concepts: ['declaration-definition', 'translation-unit'],
      prompt:
        'O arquivo abaixo não compila. **Sem mover nem alterar** as três funções, faça-o compilar acrescentando apenas o que falta. Depois responda para si mesmo: se essas funções estivessem em outro `.cpp`, onde ficariam as linhas que você escreveu?',
      requirements: [
        'As definições de `main`, `healthAfterHit` e `mitigate` continuam na mesma ordem e inalteradas.',
        'Você acrescentou apenas declarações.',
        'A saída é `75`.',
      ],
      starter: code`
        #include <iostream>

        // Anuncie a função que main chama: o compilador precisa conhecer retorno,
        // nome e parâmetros, mas ainda não o corpo.

        // Há outra função usada antes de aparecer no arquivo. Anuncie-a também, antes
        // do ponto em que é chamada.

        int main() {
            std::cout << healthAfterHit(100, 35, 10) << '\n';
        }

        int healthAfterHit(int health, int rawDamage, int armor) {
            int remaining = health - mitigate(rawDamage, armor);
            return remaining < 0 ? 0 : remaining;
        }

        int mitigate(int rawDamage, int armor) {
            return rawDamage > armor ? rawDamage - armor : 0;
        }
      `,
      expectedStdout: '75\n',
      hints: [
        'Compile e leia o primeiro erro: em que linha o compilador encontra um nome que ainda não conhece?',
        'O compilador processa a translation unit em uma única passada. No momento em que chega a `main`, o que ele já viu sobre `healthAfterHit`?',
        'Duas linhas bastam: as declarações de `healthAfterHit` e de `mitigate`, antes de `main`.',
      ],
      solution: {
        code: code`
          #include <iostream>

          // Declarações: informam as assinaturas ao compilador, que lê o arquivo de cima
          // para baixo. Não geram código nem ocupam memória.
          int healthAfterHit(int health, int rawDamage, int armor);
          int mitigate(int rawDamage, int armor);

          int main() {
              // Já pode ser compilada, porque healthAfterHit foi declarada acima.
              std::cout << healthAfterHit(100, 35, 10) << '\n';
          }

          int healthAfterHit(int health, int rawDamage, int armor) {
              // Usa mitigate antes da definição dela; é a segunda declaração que permite.
              int remaining = health - mitigate(rawDamage, armor);
              // Impede vida negativa: escolhe 0 ou o valor calculado.
              return remaining < 0 ? 0 : remaining;
          }

          int mitigate(int rawDamage, int armor) {
              // A armadura reduz o dano, mas nunca o torna negativo.
              return rawDamage > armor ? rawDamage - armor : 0;
          }
        `,
        explanation:
          'As duas linhas acrescentadas são exatamente o conteúdo de um header. Um `.h` nada mais é do que esse bloco de declarações extraído para um arquivo que várias translation units podem colar. Diferente de TypeScript ou JavaScript, não há *hoisting* de funções: o que não foi declarado acima do ponto de uso não existe.',
        notes: [
          { line: 5, text: 'Os nomes dos parâmetros são opcionais em declarações, mas documentam a intenção — mantenha-os.' },
        ],
      },
    },
    {
      id: 'e-macro-text',
      title: 'Macros substituem texto, não valores',
      kind: 'read',
      target: 'cpp',
      concepts: ['preprocessor'],
      prompt:
        'Antes de compilar, **preveja a saída** deste programa escrevendo à mão o que o pré-processador produz na linha do `std::cout`. Compile e confira. Depois elimine a macro: substitua-a por uma função `constexpr int doubleDamage(int value)` de modo que a saída seja `30`. (`constexpr` declara que a função *pode* ser avaliada em tempo de compilação.)',
      requirements: [
        'Não resta nenhum `#define` no arquivo.',
        '`doubleDamage` é uma função `constexpr` que recebe e devolve `int`.',
        'A saída é `30`.',
      ],
      starter: code`
        #include <iostream>

        // Antes de editar, escreva à mão o texto que o pré-processador coloca na linha
        // do std::cout. Depois substitua esta macro por uma função que receba um valor
        // já calculado e devolva o dobro dele.
        #define DOUBLE_DAMAGE(x) x * 2

        int main() {
            int base = 10;
            int bonus = 5;
            // Passe a usar a sua função, entregando a ela a soma inteira.
            std::cout << DOUBLE_DAMAGE(base + bonus) << '\n';
        }
      `,
      expectedStdout: '30\n',
      hints: [
        'O pré-processador troca `x` pelo texto do argumento, literalmente. Escreva a expressão resultante e aplique a precedência dos operadores.',
        'A expansão é `base + bonus * 2`, que vale 20. Uma função recebe o **valor** já calculado do argumento.',
        'Escreva `constexpr int doubleDamage(int value) { return value * 2; }` acima de `main` e chame-a.',
      ],
      solution: {
        code: code`
          #include <iostream>

          // Função no lugar da macro: o argumento é avaliado antes da chamada e os tipos
          // são verificados. constexpr permite, sem obrigar, avaliar em compilação.
          constexpr int doubleDamage(int value) {
              // value já é a soma completa, então a precedência não é mais alterada. Com a
              // macro, o texto virava base + bonus * 2.
              return value * 2;
          }

          int main() {
              // Os dois valores continuam sendo definidos como antes.
              int base = 10;
              int bonus = 5;
              // base + bonus vale 15 antes de entrar na função; o dobro é 30.
              std::cout << doubleDamage(base + bonus) << '\n';
          }
        `,
        explanation:
          'A macro produzia `base + bonus * 2` = 20: o pré-processador não sabe o que é uma expressão, só copia caracteres. Parênteses na macro (`((x) * 2)`) corrigiriam este caso, mas macros continuam sem tipo, sem escopo e invisíveis para o debugger. Uma função `constexpr` tem o mesmo custo em tempo de execução — o compilador a expande ou a calcula em tempo de compilação — e obedece às regras da linguagem. A Unreal usa macros onde não há alternativa (reflexão, logging, asserts); para cálculo, use funções.',
      },
    },
  ],

  unrealTasks: [
    {
      id: 't-toolchain',
      env: 'toolchain',
      title: 'Rodar as três etapas à mão com o MSVC',
      goal: 'Ver com os próprios olhos uma translation unit, uma tabela de símbolos e um erro de linking fora de qualquer IDE.',
      steps: [
        'Abra o **x64 Native Tools Command Prompt** (instalado com o Visual Studio) e crie uma pasta vazia.',
        'Crie `player.h`, `player.cpp` e `main.cpp` com o conteúdo da seção “O pipeline à mão”.',
        'Rode `cl /std:c++20 /EHsc /P main.cpp` e abra o `main.i` gerado. Vá até o final: seu código está lá, depois de dezenas de milhares de linhas vindas de `<iostream>`.',
        'Compile sem linkar: `cl /std:c++20 /EHsc /c main.cpp player.cpp`.',
        'Inspecione os símbolos: `dumpbin /symbols main.obj | findstr takeDamage` e o mesmo para `player.obj`.',
        'Linke: `link main.obj player.obj /OUT:game.exe` e execute `game.exe`.',
        'Agora apague o corpo de `Player::takeDamage` em `player.cpp`, recompile só esse arquivo e linke de novo.',
      ],
      evidence: [
        'Vi que `main.i` tem milhares de linhas e nenhuma diretiva `#include`.',
        'Em `main.obj`, `takeDamage` aparece como `UNDEF`; em `player.obj`, aparece associado a uma seção (`SECT…`).',
        '`game.exe` imprimiu `HP: 70`.',
        'Sem a definição, a compilação passou e o `link` falhou com `LNK2019`, citando `main.obj`.',
      ],
    },
    {
      id: 't-generated',
      title: 'Encontrar o código que o UHT gera',
      goal: 'Constatar que as macros de reflexão viram C++ comum antes de o compilador rodar.',
      steps: [
        'Crie um projeto C++ na Unreal (qualquer template, com a opção **C++** selecionada) e deixe a primeira compilação terminar.',
        'No editor, use **Tools → New C++ Class**, escolha **Actor** como classe base e dê o nome `Enemy`.',
        'Feche o editor e compile pelo Visual Studio (**Build → Build Solution**), observando a janela **Output**.',
        'Na pasta do projeto, procure por `Enemy.generated.h` dentro de `Intermediate/Build/`.',
        'Abra o arquivo e localize as macros cujo nome termina em `_GENERATED_BODY`. Compare o número que aparece no nome com a linha de `GENERATED_BODY()` em `Enemy.h`.',
      ],
      evidence: [
        'Na saída do build, vi o UnrealHeaderTool ser executado antes das linhas de compilação dos `.cpp`.',
        'Encontrei `Enemy.generated.h` e `Enemy.gen.cpp` em `Intermediate/Build`.',
        'O número no nome da macro gerada coincide com a linha de `GENERATED_BODY()` no meu header.',
      ],
    },
    {
      id: 't-lnk2019',
      title: 'Provocar e ler um LNK2019 na Unreal',
      goal: 'Reconhecer o erro mais comum de linking no contexto real e praticar a leitura da mensagem.',
      steps: [
        'Em `Enemy.h`, na seção `public:`, declare `void Explode();`.',
        'Em `Enemy.cpp`, dentro de `AEnemy::BeginPlay`, depois de `Super::BeginPlay();`, chame `Explode();`. **Não** escreva a definição.',
        'Compile. Na janela Output, encontre o primeiro erro.',
        'Identifique na mensagem: o prefixo do código de erro, o símbolo procurado, o object file que o referencia e a função onde a chamada está.',
        'Corrija acrescentando em `Enemy.cpp` a definição `void AEnemy::Explode() {}` e compile de novo.',
      ],
      code: [
        {
          context: 'unreal',
          title: 'Enemy.cpp (trecho)',
          code: code`
            void AEnemy::BeginPlay()
            {
                Super::BeginPlay();
                Explode();
            }
          `,
          notes: [
            { line: 3, text: '`Super` é um apelido que a Unreal define para a classe base (`AActor`, aqui). A linha chama a versão de `BeginPlay` da classe base antes da sua.' },
          ],
        },
      ],
      evidence: [
        'O erro foi `LNK2019` e citava `AEnemy::Explode`.',
        'A mensagem dizia `referenced in function` … `AEnemy::BeginPlay`.',
        'Nenhum erro com prefixo `C` apareceu: a compilação em si passou.',
        'Depois de acrescentar a definição, o build concluiu sem erros.',
      ],
    },
  ],

  challenges: [
    {
      id: 'ch-count-lines',
      title: 'Quanto pesa um #include?',
      text: 'Meça o tamanho da translation unit de um arquivo que só contém `int main() {}`, e depois acrescente, um por vez, `<vector>`, `<string>`, `<iostream>` e `<algorithm>`. Registre o número de linhas do arquivo pré-processado em cada caso. Em um projeto Unreal, faça o mesmo com um `.cpp` que inclui `CoreMinimal.h` (o UBT registra a linha de comando do compilador nos arquivos `.rsp` em `Intermediate/Build`). O que os números dizem sobre onde o tempo de build é gasto?',
    },
    {
      id: 'ch-demangle',
      title: 'Decodificar nomes à mão',
      text: 'Sem usar ferramentas, escreva a assinatura C++ de `_ZN5Enemy6attackEi` e de `_ZN9Inventory7addItemEif`. Depois faça o caminho inverso para `void Quest::complete(int)`. Confira com `c++filt` ou com o Compiler Explorer. Por que um `extern "C"` na declaração faz o nome decorado desaparecer — e que recurso da linguagem deixa de funcionar para essa função?',
    },
    {
      id: 'ch-header-design',
      open: true,
      title: 'Problema aberto: projete os headers de um módulo de combate',
      text: 'Um módulo tem os tipos `Weapon`, `Character`, `DamageEvent` e `CombatLog`. `Character` guarda um ponteiro para a `Weapon` equipada; `Weapon` tem uma função que recebe uma referência a `Character`; `DamageEvent` é um struct pequeno passado por valor por todos; `CombatLog` é usado apenas dentro das implementações. Projete os quatro headers: o que cada um inclui, o que cada um declara antecipadamente, e o que fica só nos `.cpp`. Escreva os arquivos, compile-os e **defenda por escrito** cada `#include` que sobrou em um header, estimando quantas TUs são recompiladas quando cada header muda.',
    },
  ],

  mastery: [
    {
      id: 'm-classify-c2065',
      kind: 'choice',
      skill: 'debug',
      concepts: ['object-files', 'preprocessor'],
      prompt: 'Um build da Unreal falha com `error C2065: \'UHealthComponent\': undeclared identifier` em `Enemy.cpp`. Qual é a hipótese mais provável?',
      options: [
        { text: 'O módulo que define `UHealthComponent` não foi linkado.', why: 'Isso seria um erro `LNK`, depois de a compilação passar.' },
        {
          text: 'Na translation unit de `Enemy.cpp`, nenhuma declaração de `UHealthComponent` aparece antes do uso.',
          correct: true,
          why: 'Prefixo `C` = compilador. Ele encontrou um nome que não foi declarado naquela TU: falta um `#include` ou uma forward declaration.',
        },
        { text: '`UHealthComponent` foi definido duas vezes.', why: 'Isso geraria `C2011` (na mesma TU) ou `LNK2005` (entre TUs).' },
        { text: 'O arquivo `HealthComponent.h` não existe no disco.', why: 'Um include que não é encontrado gera `C1083`, um erro fatal de pré-processamento, não `C2065`.' },
      ],
      explanation:
        'O prefixo do código de erro identifica o programa: `C` para o compilador, `LNK` para o linker. `C2065` diz que, no texto que o compilador recebeu, o nome não tinha sido declarado.',
    },
    {
      id: 'm-symbol-kind',
      kind: 'predict',
      skill: 'trace',
      concepts: ['object-files'],
      prompt:
        '`quest.cpp` inclui `inventory.h`, que declara `bool hasItem(int id);`. `quest.cpp` chama `hasItem(7)`; a definição está em `inventory.cpp`. Na saída de `nm quest.o`, qual letra aparece ao lado do símbolo de `hasItem`?',
      accept: ['U', 'u'],
      placeholder: 'uma letra',
      explanation:
        '`U`, de *undefined*: `quest.o` usa o símbolo, mas não contém seu código. Em `inventory.o` o mesmo símbolo aparece como `T`.',
    },
    {
      id: 'm-odr-two-files',
      kind: 'lines',
      skill: 'review',
      concepts: ['declaration-definition', 'linking'],
      prompt:
        'Os dois arquivos abaixo fazem parte do mesmo executável e ambos compilam sem erros. Marque as linhas que, **juntas**, fazem o linking falhar.',
      code: {
        context: 'cpp-standard',
        title: 'spawner.cpp  +  wave.cpp',
        code: code`
          // ---------- spawner.cpp ----------
          int g_spawned = 0;

          int nextWaveSize(int wave) {
              return 4 + wave * 2;
          }

          // ---------- wave.cpp ----------
          extern int g_spawned;

          int nextWaveSize(int wave) {
              return 6 + wave;
          }

          int startWave(int wave) {
              g_spawned += nextWaveSize(wave);
              return g_spawned;
          }
        `,
      },
      correctLines: [4, 11],
      explanation:
        '`nextWaveSize(int)` tem duas definições, uma em cada TU: violação da ODR, reportada como definição duplicada. A variável está correta — definida uma vez (linha 2) e apenas declarada com `extern` na outra TU (linha 9). Note que as duas definições têm corpos diferentes; se uma fosse `inline` em um header e as cópias divergissem, o linker **não** avisaria e o comportamento seria indefinido.',
    },
    {
      id: 'm-inline-meaning',
      kind: 'choice',
      skill: 'explain',
      concepts: ['declaration-definition', 'linking'],
      prompt: 'O que `inline` garante sobre uma função definida em um header?',
      options: [
        { text: 'Que o compilador vai expandir o corpo da função em cada ponto de chamada.', why: 'Expandir ou não é decisão do otimizador; `inline` não o obriga.' },
        {
          text: 'Que o programa pode conter várias definições idênticas da função, uma por translation unit, sem violar a ODR.',
          correct: true,
          why: 'É esse o significado em C++ moderno: o linker mantém uma cópia e descarta as demais.',
        },
        { text: 'Que a função fica visível apenas dentro do arquivo em que foi definida.', why: 'Isso é ligação interna (`static` ou namespace anônimo).' },
        { text: 'Que a função é avaliada em tempo de compilação.', why: 'Isso é `constexpr`/`consteval`.' },
      ],
      explanation:
        'O nome é herança histórica. Hoje `inline` é uma instrução sobre **linking**: “definições múltiplas são esperadas”.',
    },
    {
      id: 'm-ue-chain',
      kind: 'order',
      skill: 'explain',
      concepts: ['preprocessor', 'object-files', 'linking'],
      prompt: 'Ordene o que acontece quando você compila um módulo de jogo da Unreal depois de alterar `Enemy.h`.',
      items: [
        'O UBT lê os arquivos .Target.cs e .Build.cs e determina o que está desatualizado',
        'O UHT lê Enemy.h e regenera Enemy.generated.h e Enemy.gen.cpp',
        'O pré-processador expande os #include e as macros de cada .cpp afetado',
        'O compilador gera um .obj para cada translation unit',
        'O linker produz a DLL do módulo',
      ],
      explanation:
        'As duas primeiras etapas são da Unreal; as três últimas são C++ padrão. O UHT precisa rodar antes porque o `.generated.h` que ele escreve é incluído pelo próprio header.',
    },
    {
      id: 'm-lnk-hypotheses',
      kind: 'open',
      skill: 'investigate',
      concepts: ['linking', 'declaration-definition'],
      prompt:
        'Em um projeto Unreal, `Weapon.cpp` (módulo `MyGame`) chama `UInventoryComponent::AddItem`, uma classe do módulo `MyInventory`. O build falha com `LNK2019: unresolved external symbol` para essa função. O header de `UInventoryComponent` é encontrado normalmente. Liste três hipóteses e, para cada uma, **o que você verificaria** para confirmá-la ou descartá-la.',
      rubric: [
        'Hipótese: a função foi declarada mas não definida, ou a definição tem assinatura diferente — verifica comparando o símbolo do erro com o `.cpp`.',
        'Hipótese: `MyInventory` não está nas dependências de módulo de `MyGame` — verifica o `MyGame.Build.cs`.',
        'Hipótese: a classe não é exportada (falta `MYINVENTORY_API`) — verifica a declaração da classe no header.',
        'Para cada hipótese, descreve uma verificação concreta, não apenas “tentar corrigir”.',
      ],
      modelAnswer:
        '(1) A definição não existe ou não bate com a declaração: abro o `.cpp` de `UInventoryComponent` e comparo a assinatura de `AddItem` com a que aparece decorada na mensagem de erro, inclusive `const` e tipos dos parâmetros. (2) O módulo não está sendo linkado: abro `MyGame.Build.cs` e confiro se `"MyInventory"` está em `PublicDependencyModuleNames` ou `PrivateDependencyModuleNames`; o header pode estar chegando por outro caminho de include. (3) O símbolo não é exportado da DLL: abro o header e confiro se a classe é declarada como `class MYINVENTORY_API UInventoryComponent`; sem a macro, o símbolo existe dentro de `UnrealEditor-MyInventory.dll`, mas não é visível para outros módulos.',
      explanation:
        'Um engenheiro experiente não “tenta coisas” diante de um erro de linking: formula hipóteses a partir do modelo (uso sem definição alcançável) e elimina cada uma com uma verificação barata.',
    },
    {
      id: 'm-extern',
      kind: 'choice',
      skill: 'read',
      concepts: ['declaration-definition'],
      prompt:
        'Um header contém `extern int g_difficulty;` e é incluído por 40 arquivos `.cpp`. Nenhum `.cpp` contém `int g_difficulty`. Dois dos 40 arquivos leem a variável. O que acontece?',
      options: [
        { text: 'Erro de compilação nos 40 arquivos.', why: '`extern` é uma declaração válida; as TUs compilam.' },
        { text: 'Compila e linka; a variável vale 0.', why: 'Nenhuma TU reserva memória para ela: não há o que linkar.' },
        {
          text: 'Tudo compila; o linker reporta símbolo não resolvido, referenciado pelos dois arquivos que usam a variável.',
          correct: true,
          why: 'Só as TUs que **usam** o símbolo geram uma referência. As outras 38 nem o mencionam no object file.',
        },
        { text: 'O linker reporta 40 definições duplicadas.', why: 'Não há nenhuma definição — o problema é o oposto.' },
      ],
      explanation:
        'Declarar sem usar não gera símbolo algum. A referência indefinida só existe nos object files das TUs que realmente leem ou escrevem a variável.',
    },
    {
      id: 'm-macro-expand',
      kind: 'predict',
      skill: 'trace',
      concepts: ['preprocessor'],
      prompt: 'Qual é a saída deste programa?',
      code: {
        context: 'cpp-standard',
        code: code`
          #include <iostream>

          #define CRIT(x) x + x / 2

          int main() {
              std::cout << CRIT(10) * 2 << '\n';
          }
        `,
      },
      accept: ['20'],
      placeholder: 'saída',
      explanation:
        'O pré-processador produz `10 + 10 / 2 * 2`. Pela precedência, `10 / 2 * 2` = 10, e `10 + 10` = 20 — não 30, como sugere a leitura “(dano crítico) × 2”. A macro colou texto no meio de uma expressão maior.',
    },
    {
      id: 'm-forward-decl',
      kind: 'choice',
      skill: 'design',
      concepts: ['translation-unit', 'declaration-definition'],
      prompt:
        '`QuestLog.h` declara uma classe com um membro `AEnemy* LastKilled;` e nenhuma outra menção a `AEnemy`. `QuestLog.h` é incluído por 120 arquivos. O que você escreve no topo de `QuestLog.h`?',
      options: [
        { text: '`#include "Enemy.h"`, porque o tipo é usado.', why: 'Funciona, mas faz 120 TUs reprocessarem `Enemy.h` e tudo que ele inclui, e recompilarem quando ele mudar.' },
        {
          text: '`class AEnemy;` — e o `#include "Enemy.h"` vai para `QuestLog.cpp`.',
          correct: true,
          why: 'Para declarar um ponteiro, o compilador só precisa saber que o tipo existe. A definição completa só é necessária onde membros de `AEnemy` são acessados.',
        },
        { text: 'Nada: o linker resolve o tipo depois.', why: 'O linker não resolve tipos; o compilador precisa ao menos da declaração do nome.' },
        { text: '`extern class AEnemy;`', why: '`extern` se aplica a variáveis e funções, não a declarações de tipo.' },
      ],
      explanation:
        'Forward declaration em headers, include em `.cpp`: é a prática padrão para reduzir acoplamento de compilação, e a primeira coisa que um revisor procura em um header novo.',
    },
    {
      id: 'm-header-error-repeats',
      kind: 'choice',
      skill: 'investigate',
      concepts: ['translation-unit'],
      prompt:
        'Num projeto de C++ padrão compilado arquivo por arquivo, você esquece um `;` em `Stats.h`, que tem `#pragma once`. O build mostra o mesmo erro `C2143` três vezes, sempre no mesmo arquivo e na mesma linha de `Stats.h`. O que isso indica?',
      options: [
        {
          text: 'Três arquivos `.cpp` incluem `Stats.h`, direta ou indiretamente: cada um é uma translation unit compilada à parte, e cada compilação encontra o mesmo texto quebrado.',
          correct: true,
          why: 'O header não é compilado sozinho; o texto dele entra em cada TU que o inclui.',
        },
        { text: 'O compilador fez três passadas pelo header antes de desistir.', why: 'Cada TU é compilada uma vez; as três mensagens vêm de três compilações independentes.' },
        { text: 'O `#pragma once` falhou e o header foi colado três vezes no mesmo `.cpp`.', why: '`#pragma once` impede a repetição dentro de uma TU; o que se repete são as TUs.' },
        { text: 'O linker encontrou três cópias do mesmo símbolo.', why: 'Um erro com prefixo `C` é do compilador; com a compilação falhando, o linker nem roda.' },
      ],
      explanation:
        'Um erro dentro de um header aparece uma vez para cada translation unit que o inclui. Consertar a linha no header resolve todas as mensagens de uma vez; o número de repetições diz quantas TUs dependem dele.',
    },
  ],

  summary: [
    '“Compilar” são três programas: o **pré-processador** (texto), o **compilador** (uma translation unit → um object file) e o **linker** (todos os object files → executável).',
    'O compilador só enxerga uma **translation unit** por vez. Tudo o que ele sabe sobre outros arquivos vem de **declarações** coladas por `#include`.',
    '**Declaração** anuncia; **definição** fornece a definição da entidade. A ODR exige definição única no caso comum de funções e variáveis não-inline com ligação externa usadas de modo que exija definição; há exceções e condições.',
    'Um object file tem símbolos **definidos** e **indefinidos**; o linker casa uns com os outros por **nome decorado**, que inclui os tipos dos parâmetros.',
    'Erro com linha e prefixo `C` é do compilador; erro com `.obj`, símbolo e prefixo `LNK` é do linker. `unresolved external` = zero definições; `already defined` = mais de uma.',
    'Include guard evita repetição **dentro** de uma TU. `inline` permite repetição **entre** TUs.',
    'Na Unreal, **UBT** orquestra e **UHT** gera código antes do pré-processador; depois é C++ padrão. Cada módulo vira uma DLL no editor, e `MODULO_API` exporta símbolos.',
    'Headers custam tempo de build para o time inteiro: prefira forward declarations e inclua apenas o que usa.',
  ],

  flashcards: [
    {
      id: 'f-tu',
      front: 'O que é uma translation unit?',
      back: 'Um arquivo `.cpp` depois do pré-processamento, com todos os headers colados. É a única coisa que o compilador vê em cada compilação.',
      concepts: ['translation-unit'],
    },
    {
      id: 'f-decl-def',
      front: 'Declaração × definição: qual a diferença?',
      back: 'A declaração diz que algo existe e qual é sua forma (pode se repetir). A definição cria: corpo da função ou armazenamento da variável (uma só no programa).',
      concepts: ['declaration-definition'],
    },
    {
      id: 'f-odr',
      front: 'O que a One Definition Rule exige, e quais erros aparecem quando é violada?',
      back: 'Exatamente uma definição de cada função/variável usada. Zero → `unresolved external` / `undefined reference`. Mais de uma → `already defined` / `multiple definition`.',
      concepts: ['declaration-definition', 'linking'],
    },
    {
      id: 'f-include',
      front: 'O que `#include` faz, literalmente?',
      back: 'Substitui a diretiva pelo texto do arquivo indicado. É colagem de texto feita pelo pré-processador — não há noção de módulo.',
      concepts: ['preprocessor'],
    },
    {
      id: 'f-guard-vs-inline',
      front: 'Include guard e `inline` evitam duplicatas em escopos diferentes. Quais?',
      back: 'Include guard: dentro de **uma** translation unit. `inline`: entre translation units (o linker funde as cópias).',
      concepts: ['preprocessor', 'declaration-definition'],
    },
    {
      id: 'f-mangling',
      front: 'Por que existe name mangling?',
      back: 'O linker só conhece nomes simples, mas C++ tem overloads, namespaces e classes. O compilador codifica escopo e tipos dos parâmetros no nome do símbolo.',
      concepts: ['object-files', 'linking'],
    },
    {
      id: 'f-classify',
      front: 'Como saber se um erro é de compilação ou de linking só pela mensagem?',
      back: 'Compilação: cita arquivo-fonte e linha (MSVC: prefixo `C`). Linking: cita object file e símbolo, sem linha (MSVC: prefixo `LNK`; GCC: `ld`).',
      concepts: ['object-files', 'linking'],
    },
    {
      id: 'f-uht-ubt',
      front: 'Qual o papel de UBT e de UHT no build da Unreal?',
      back: 'UBT orquestra: lê `.Target.cs`/`.Build.cs`, chama UHT, compilador e linker. UHT lê as macros de reflexão dos headers e gera `.generated.h` e `.gen.cpp`.',
      concepts: ['preprocessor', 'object-files'],
    },
    {
      id: 'f-api-macro',
      front: 'O que `MYGAME_API` faz em `class MYGAME_API AEnemy`?',
      back: 'Expande para `__declspec(dllexport)` ao compilar o módulo e `dllimport` em quem o usa, tornando os símbolos da classe visíveis fora da DLL do módulo.',
      concepts: ['linking'],
    },
    {
      id: 'f-forward',
      front: 'Quando uma forward declaration basta no lugar de um `#include`?',
      back: 'Quando o header só usa ponteiros ou referências ao tipo, sem acessar membros nem precisar do tamanho. O `#include` vai para o `.cpp`.',
      concepts: ['translation-unit', 'declaration-definition'],
    },
  ],

  glossary: [
    {
      id: 'translation-unit',
      term: 'Translation unit',
      pt: 'unidade de tradução',
      definition: 'Um arquivo-fonte depois do pré-processamento: o `.cpp` com todos os headers expandidos. É a entrada de uma execução do compilador.',
      usage: 'Each .cpp file is compiled as a separate translation unit.',
      aliases: ['TU'],
    },
    {
      id: 'preprocessor',
      term: 'Preprocessor',
      pt: 'pré-processador',
      definition: 'Programa que transforma o texto do código antes da compilação, executando diretivas `#include`, `#define` e `#if`.',
      usage: 'The preprocessor expands macros before the compiler ever sees the code.',
    },
    {
      id: 'header-file',
      term: 'Header file',
      pt: 'header, arquivo de cabeçalho',
      definition: 'Arquivo (`.h`) com declarações destinadas a serem incluídas em várias translation units.',
      usage: 'Keep implementation details out of the public header.',
    },
    {
      id: 'include-guard',
      term: 'Include guard',
      definition: 'Mecanismo que impede um header de ser colado mais de uma vez na mesma translation unit: `#pragma once` ou o trio `#ifndef`/`#define`/`#endif`.',
      usage: 'This header is missing an include guard.',
    },
    {
      id: 'declaration',
      term: 'Declaration',
      pt: 'declaração',
      definition: 'Introduz um nome e sua forma (tipo, assinatura) sem necessariamente criá-lo. Pode aparecer várias vezes.',
      usage: 'The function is declared in the header and defined in the source file.',
      see: ['definition', 'forward-declaration'],
    },
    {
      id: 'definition',
      term: 'Definition',
      pt: 'definição',
      definition: 'Declaração que também cria a entidade: o corpo de uma função, o armazenamento de uma variável ou o conteúdo de um tipo.',
      usage: 'You’re missing a definition for this function.',
      see: ['declaration', 'odr'],
    },
    {
      id: 'odr',
      term: 'One Definition Rule',
      pt: 'regra da definição única',
      definition: 'Regra do C++ que exige exatamente uma definição de cada função e variável não-inline usada no programa, e no máximo uma definição de cada entidade por translation unit.',
      usage: 'Defining that function in a header is an ODR violation.',
      aliases: ['ODR'],
    },
    {
      id: 'forward-declaration',
      term: 'Forward declaration',
      pt: 'declaração antecipada',
      definition: 'Declaração de um tipo sem sua definição (`class AEnemy;`). Suficiente para declarar ponteiros e referências; evita um `#include`.',
      usage: 'Forward-declare the class instead of including its header.',
    },
    {
      id: 'object-file',
      term: 'Object file',
      pt: 'arquivo objeto',
      definition: 'Saída da compilação de uma translation unit (`.o`, `.obj`): código de máquina e dados, mais uma tabela de símbolos definidos e indefinidos.',
      usage: 'The linker combines object files into an executable.',
    },
    {
      id: 'symbol',
      term: 'Symbol',
      pt: 'símbolo',
      definition: 'Nome, em um object file, de uma função ou variável com ligação externa. Pode estar definido ali ou apenas referenciado.',
      usage: 'The symbol is defined in two object files.',
    },
    {
      id: 'linker',
      term: 'Linker',
      definition: 'Programa que combina object files e bibliotecas, resolvendo cada símbolo indefinido contra uma definição, e produz o executável ou a biblioteca.',
      usage: 'It compiles fine but fails at link time.',
    },
    {
      id: 'name-mangling',
      term: 'Name mangling',
      pt: 'decoração de nomes',
      definition: 'Codificação de escopo e tipos de parâmetros no nome de um símbolo, para que overloads e membros de classes tenham nomes únicos para o linker.',
      usage: 'Check the mangled name — the parameter types don’t match.',
    },
    {
      id: 'static-library',
      term: 'Static library',
      pt: 'biblioteca estática',
      definition: 'Arquivo (`.lib`, `.a`) que agrupa object files; o linker copia para o executável os que forem necessários.',
      usage: 'Shipping builds link the engine as static libraries.',
    },
    {
      id: 'dynamic-library',
      term: 'Dynamic library',
      pt: 'biblioteca dinâmica',
      definition: 'Biblioteca (`.dll`, `.so`) carregada em tempo de execução; o executável guarda apenas referências aos símbolos exportados por ela.',
      usage: 'In the editor, each module is built as a separate DLL.',
      aliases: ['DLL', 'shared library'],
    },
    {
      id: 'ubt',
      term: 'Unreal Build Tool',
      definition: 'Ferramenta da Unreal que orquestra o build: lê `.Target.cs` e `.Build.cs`, decide o que compilar e invoca UHT, compilador e linker.',
      usage: 'UBT regenerates the project files from the .Build.cs definitions.',
      aliases: ['UBT'],
    },
    {
      id: 'uht',
      term: 'Unreal Header Tool',
      definition: 'Ferramenta da Unreal que lê as macros de reflexão (`UCLASS`, `UPROPERTY`…) nos headers e gera o código C++ que as implementa.',
      usage: 'UHT fails if the generated header isn’t the last include.',
      aliases: ['UHT'],
    },
    {
      id: 'unity-build',
      term: 'Unity build',
      definition: 'Técnica de build que concatena vários `.cpp` em uma única translation unit para reduzir o reprocessamento de headers. É o padrão do UBT.',
      usage: 'It only compiled because of the unity build — the include is actually missing.',
    },
  ],

  references: [
    { title: 'Phases of translation', url: 'https://en.cppreference.com/w/cpp/language/translation_phases', source: 'cppreference', note: 'As nove fases formais que as três etapas desta aula agrupam.' },
    { title: 'Definitions and ODR', url: 'https://en.cppreference.com/w/cpp/language/definition', source: 'cppreference', note: 'A regra completa, com as exceções para inline, templates e tipos.' },
    { title: 'inline specifier', url: 'https://en.cppreference.com/w/cpp/language/inline', source: 'cppreference' },
    { title: 'Preprocessor', url: 'https://en.cppreference.com/w/cpp/preprocessor', source: 'cppreference' },
    { title: 'SF: Source files', url: 'https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines#s-source', source: 'Core Guidelines', note: 'Diretrizes sobre o que vai em headers e em arquivos-fonte.' },
    { title: 'Linker Tools Error LNK2019', url: 'https://learn.microsoft.com/en-us/cpp/error-messages/tool-errors/linker-tools-error-lnk2019', source: 'Compilador', note: 'Documentação da Microsoft com as causas catalogadas.' },
    { title: 'Unreal Build Tool', url: epicDocs.unrealBuildTool, source: 'Epic' },
    { title: 'Unreal Header Tool', url: epicDocs.unrealHeaderTool, source: 'Epic' },
    { title: 'Unreal Engine Modules', url: epicDocs.modules, source: 'Epic' },
    { title: 'Using Live Coding', url: epicDocs.liveCoding, source: 'Epic' },
    { title: 'Epic C++ Coding Standard', url: epicDocs.codingStandard, source: 'Epic', note: 'Inclui a convenção Include What You Use e as regras de headers.' },
  ],
};
