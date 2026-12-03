import type { Challenge, CodeExercise, Question, UnrealTask } from '../../schema';
import { code } from '../../helpers';

export const comprehension: Question[] = [
  {
    id: 'c-deletable',
    kind: 'multi',
    skill: 'explain',
    concepts: ['ue-project-layout'],
    prompt: 'Quais destes itens você pode apagar de um projeto Unreal sem perder nada que precise ser refeito por uma pessoa?',
    options: [
      { text: '`Intermediate/`', correct: true, why: 'Arquivos temporários do build. O custo é um build completo.' },
      { text: '`Binaries/`', correct: true, why: 'Saída do linker. O custo é um build.' },
      { text: '`Content/`', why: 'Assets são fonte: foram feitos por pessoas no editor e nada os recria.' },
      { text: '`MyGame.sln`', correct: true, why: 'Gerado pelo UBT a partir das regras de build.' },
      { text: '`Config/`', why: 'As configurações do projeto são fonte, mesmo quando é o editor que as grava.' },
      { text: '`DerivedDataCache/`', correct: true, why: 'Cache de assets processados. O custo é tempo de carga.' },
    ],
    explanation:
      'O critério é a procedência: o que uma ferramenta produz a partir da fonte pode ser refeito por ela. `Config/` e `Content/` enganam porque são gravados pelo editor — mas quem decidiu o conteúdo foi uma pessoa.',
  },
  {
    id: 'c-c1083',
    kind: 'choice',
    skill: 'debug',
    concepts: ['ue-modules'],
    prompt:
      'Você acrescentou `#include "InventoryComponent.h"` a `Enemy.cpp`. O arquivo existe em `Plugins/MyInventory/Source/MyInventory/Public/`, e o plugin está habilitado no `.uproject`. O build falha com `C1083: Cannot open include file`. Qual é a causa mais provável?',
    options: [
      { text: 'O plugin precisa ser compilado antes do módulo do jogo, e a ordem está errada.', why: 'A ordem de build é calculada pelo UBT a partir das dependências declaradas. O problema é justamente a declaração.' },
      { text: '`MyGame.Build.cs` não lista `"MyInventory"` entre as dependências.', correct: true, why: 'Sem a dependência, o diretório `Public/` de MyInventory não está entre os caminhos de include de MyGame.' },
      { text: 'Falta a macro `MYINVENTORY_API` na classe do componente.', why: 'Isso causaria um erro de linking (`LNK2019`), não um erro de include.' },
      { text: 'O header deveria estar na pasta `Private/` do plugin.', why: 'É o contrário: em `Private/` ele seria invisível para qualquer outro módulo.' },
    ],
    explanation:
      'Habilitar um plugin o torna disponível para o projeto. O que faz o compilador de **um módulo** enxergar os headers de outro é a dependência declarada no `.Build.cs` desse módulo.',
  },
  {
    id: 'c-private-dep',
    kind: 'choice',
    skill: 'explain',
    concepts: ['ue-modules'],
    prompt:
      'Os headers de `MyInventory` são incluídos apenas em `Enemy.cpp`; nenhum header de `MyGame/Public/` os menciona. Por que `"MyInventory"` deve ir em `PrivateDependencyModuleNames`, e não na lista pública?',
    options: [
      { text: 'Porque dependências privadas são linkadas estaticamente, o que é mais rápido em tempo de execução.', why: 'A lista não muda como o módulo é linkado, e sim para quem a dependência se propaga.' },
      { text: 'Porque assim os módulos que dependem de `MyGame` não herdam os headers de `MyInventory` nem são recompilados quando eles mudam.', correct: true, why: 'A dependência fica contida: é detalhe de implementação de MyGame.' },
      { text: 'Porque a lista pública só aceita módulos da engine.', why: 'As duas listas aceitam qualquer módulo.' },
    ],
    explanation:
      'Pública ou privada é uma pergunta sobre a **interface** do seu módulo. Se nenhum header público seu precisa do outro módulo, ninguém além de você precisa saber que ele existe — e a documentação recomenda preferir essa forma, pelo tempo de compilação.',
  },
  {
    id: 'c-target-word',
    kind: 'predict',
    skill: 'read',
    concepts: ['ue-build-chain'],
    prompt: 'A caixa Solution Configurations do Visual Studio mostra `DebugGame Editor`. Qual das duas palavras é o **target**?',
    accept: ['Editor', 'editor'],
    placeholder: 'uma palavra',
    explanation:
      'A primeira palavra é a configuração (DebugGame: o seu código sem otimização, a engine otimizada); a segunda é o target (Editor). Sem segunda palavra, o target é o Game.',
  },
  {
    id: 'c-source-of-truth',
    kind: 'choice',
    skill: 'explain',
    concepts: ['ue-build-chain', 'ue-project-layout'],
    prompt: 'Qual conjunto de arquivos o UBT usa para decidir **o que** compilar e **com quais dependências**?',
    options: [
      { text: 'A solução `.sln` e os arquivos `.vcxproj`.', why: 'São gerados pelo próprio UBT, para a IDE. O build não depende deles.' },
      { text: 'Os arquivos `.Target.cs` e `.Build.cs` em `Source/` (e nos plugins).', correct: true, why: 'O target lista os módulos de partida; cada `.Build.cs` declara as dependências do seu módulo.' },
      { text: 'Os arquivos `.ini` de `Config/`.', why: 'Configuração é lida pela engine em tempo de execução, não pelo build.' },
      { text: 'Todos os `.cpp` que encontrar em qualquer pasta do projeto.', why: 'Só entram os módulos alcançados a partir do target pela cadeia de dependências.' },
    ],
    explanation:
      'A documentação é explícita: o build segue os arquivos de target, não os arquivos de solução da IDE. Um `.cpp` fora de um módulo, ou em um módulo que nenhum target alcança, simplesmente não é compilado.',
  },
  {
    id: 'c-live-coding',
    kind: 'choice',
    skill: 'explain',
    concepts: ['ue-iteration-loop'],
    prompt: 'Com o editor aberto, você muda o corpo de uma função em `Enemy.cpp` e pressiona `Ctrl+Alt+F11`. O que o Live Coding faz?',
    options: [
      { text: 'Interpreta o `.cpp` alterado, sem compilar.', why: 'C++ não é interpretado em nenhum momento. O que roda é sempre código de máquina.' },
      { text: 'Recompila o que mudou, linka um patch e o aplica aos binários do editor em execução.', correct: true, why: 'Compilação e linking reais; só o reinício é evitado.' },
      { text: 'Fecha o editor, faz um build completo e reabre o projeto.', why: 'Esse é o caminho manual, pela IDE — justamente o que o Live Coding evita.' },
      { text: 'Converte a função em um Blueprint, que o editor pode recompilar sozinho.', why: 'Blueprints e C++ são compilados por caminhos independentes; não há conversão.' },
    ],
    explanation:
      'O Live Coding encurta o ciclo sem mudar a natureza dele: continua havendo um object file novo e uma etapa de linking. Por isso os erros que ele mostra são os mesmos erros de compilador e de linker.',
  },
  {
    id: 'c-gitignore',
    kind: 'lines',
    skill: 'review',
    concepts: ['ue-project-layout'],
    prompt: 'Um colega escreveu este `.gitignore` para o projeto. Marque as linhas que fariam o repositório **perder fonte**.',
    code: {
      lang: 'text',
      context: 'config',
      title: '.gitignore',
      code: code`
        Binaries/
        Intermediate/
        Saved/
        Config/
        .vs/
        *.sln
        Content/Maps/
        DerivedDataCache/
        *.uproject
      `,
    },
    correctLines: [4, 7, 9],
    explanation:
      '`Config/` (linha 4), os mapas em `Content/` (linha 7) e o `.uproject` (linha 9) são fonte: ignorá-los significa que o próximo clone não tem configurações, não tem níveis e não tem projeto. As outras seis linhas ignoram derivados e estado local, como deve ser.',
  },
  {
    id: 'c-explain-artist',
    kind: 'open',
    skill: 'explain',
    concepts: ['ue-project-layout', 'ue-iteration-loop'],
    prompt:
      'Uma artista do time leu em um fórum que “apagar `Intermediate` resolve tudo” e pergunta se pode apagar também `Content`, que está ocupando muito espaço. Explique a diferença em poucas frases, sem usar jargão de compilação.',
    rubric: [
      'Diz que `Intermediate` é produzido por ferramentas a partir de outros arquivos do projeto e pode ser refeito.',
      'Diz que `Content` contém trabalho feito por pessoas, que nenhuma ferramenta recria.',
      'Menciona o custo de apagar `Intermediate` (tempo de reconstrução), em vez de tratá-lo como gratuito.',
      'Aponta uma alternativa segura para liberar espaço (os derivados e caches) ou onde recuperar `Content` se algo for apagado (controle de versão).',
    ],
    modelAnswer:
      '`Intermediate` é rascunho das ferramentas: elas o produzem a partir do código do projeto e conseguem refazê-lo sozinhas, ao custo de alguns minutos de espera na próxima vez. `Content` é o contrário: são os mapas, materiais e modelos que você e o time fizeram à mão. Se apagar, só o controle de versão traz de volta — e só o que já tinha sido enviado. Para liberar espaço, as candidatas são `Intermediate`, `DerivedDataCache` e `Saved`.',
    explanation:
      'A resposta boa não lista pastas: dá o critério (quem produziu o arquivo) e o custo de cada escolha, que é o que permite à pessoa decidir sozinha da próxima vez.',
  },
];

export const exercises: CodeExercise[] = [
  {
    id: 'e-shipping-log',
    title: 'O log que não pode chegar ao jogador',
    kind: 'implement',
    target: 'cpp',
    concepts: ['ue-build-chain', 'preprocessor'],
    prompt:
      'A função abaixo imprime uma linha de diagnóstico a cada chamada. Isso é útil durante o desenvolvimento e inaceitável no build final. O arquivo simula um build Shipping (`UE_BUILD_SHIPPING` vale 1). **Sem apagar** a linha de diagnóstico, faça com que ela não exista nessa configuração — e volte a existir se alguém trocar o valor da macro para 0.',
    requirements: [
      'A linha que imprime `[debug]` continua no arquivo, inalterada.',
      'Com `UE_BUILD_SHIPPING` valendo 1, a saída é apenas `27`.',
      'Com `UE_BUILD_SHIPPING` valendo 0, a linha `[debug]` volta a aparecer antes do `27` (teste trocando o valor).',
      'O programa compila sem warnings nas duas situações.',
    ],
    starter: code`
      #include <iostream>

      #define UE_BUILD_SHIPPING 1

      int computeDamage(int base, int bonus) {
          int result = base * 2 + bonus;
          // Abra aqui um trecho que o pré-processador só mantém quando o build não é
          // Shipping.

          std::cout << "[debug] computeDamage(" << base << ", " << bonus << ") = " << result << '\n';
      // Encerre o trecho condicional logo após a linha de diagnóstico: o resultado
      // precisa continuar sendo devolvido nos dois builds.

          return result;
      }

      int main() {
          std::cout << computeDamage(12, 3) << '\n';
      }
    `,
    expectedStdout: '27\n',
    hints: [
      'Você não quer um `if` que decide em tempo de execução: quer que o texto da linha nem chegue ao compilador. Qual programa do pipeline remove texto?',
      'As diretivas são `#if CONDICAO` e `#endif`, cada uma em sua própria linha, em volta do trecho.',
      'A condição é “não é Shipping”: `#if !UE_BUILD_SHIPPING`.',
    ],
    solution: {
      code: code`
        #include <iostream>

        // Simula a configuração do build. É resolvida antes da compilação.
        #define UE_BUILD_SHIPPING 1

        int computeDamage(int base, int bonus) {
            // O cálculo existe em todas as configurações.
            int result = base * 2 + bonus;
        // Com a macro valendo 1, a condição é falsa e o pré-processador remove o
        // trecho: o compilador nem o vê, então não há custo em execução.
        #if !UE_BUILD_SHIPPING
            std::cout << "[debug] computeDamage(" << base << ", " << bonus << ") = " << result << '\n';
        #endif
            // Fora do bloco condicional, para a função sempre devolver o dano.
            return result;
        }

        int main() {
            // Esta saída é o produto do programa, não diagnóstico, por isso permanece.
            std::cout << computeDamage(12, 3) << '\n';
        }
      `,
      explanation:
        'O pré-processador avalia `!UE_BUILD_SHIPPING` antes de o compilador rodar. Com a macro valendo 1, a condição é falsa e a linha de diagnóstico é removida da translation unit: o executável não contém nem o texto `[debug]` nem a chamada. É diferente de um `if` comum, que manteria o código no programa e apenas deixaria de executá-lo. Na Unreal você não define `UE_BUILD_SHIPPING`: o UBT o faz conforme a configuração escolhida.',
      notes: [
        { line: 11, text: 'Diretivas do pré-processador ocupam a linha inteira e, por convenção, ficam sem indentação.' },
        { line: 13, text: 'Tudo entre `#if` e `#endif` some quando a condição é falsa.' },
      ],
    },
  },
  {
    id: 'e-editor-only',
    title: 'Compila no editor, quebra no jogo',
    kind: 'debug',
    target: 'cpp',
    concepts: ['ue-build-chain', 'ue-modules'],
    prompt:
      'Este arquivo reproduz, em miniatura, um defeito clássico: o código funcionou durante semanas porque todo o time só compilava o target do editor. No dia em que alguém compilou o jogo (`WITH_EDITOR` valendo 0), o build quebrou. Compile de verdade, leia o erro e corrija **sem** mudar o valor da macro e **sem** tirar a função de dentro do `#if`: `selectedActorCount` só faz sentido dentro do editor.',
    requirements: [
      '`#define WITH_EDITOR 0` permanece como está.',
      '`selectedActorCount` continua definida apenas quando `WITH_EDITOR` é diferente de zero.',
      'Com `WITH_EDITOR` valendo 0, a saída é `10`; valendo 1, é `13` (teste trocando o valor).',
      'O programa compila sem warnings nas duas situações.',
    ],
    starter: code`
      #include <iostream>

      #define WITH_EDITOR 0

      #if WITH_EDITOR
      int selectedActorCount() {
          return 3;
      }
      #endif

      int spawnBudget() {
          // Esta função é compilada nos dois builds. Tudo o que ela menciona também
          // existe nos dois? Separe o valor que vale sempre da parte que depende do
          // editor.
          return 10 + selectedActorCount();
      }

      int main() {
          std::cout << spawnBudget() << '\n';
      }
    `,
    expectedStdout: '10\n',
    hints: [
      'Leia o erro: é de compilação ou de linking? O que o compilador diz não conhecer?',
      'Monte na cabeça a translation unit com `WITH_EDITOR` valendo 0. A definição de `selectedActorCount` está nela? E a chamada?',
      'A chamada precisa da mesma condição que a definição. Separe a soma em duas instruções e coloque só a parte que usa `selectedActorCount` entre `#if WITH_EDITOR` e `#endif`.',
    ],
    solution: {
      code: code`
        #include <iostream>

        // Simula o build do jogo, sem editor.
        #define WITH_EDITOR 0

        // A definição só existe em builds com editor.
        #if WITH_EDITOR
        int selectedActorCount() {
            return 3;
        }
        #endif

        int spawnBudget() {
            // Parte comum a todos os targets.
            int budget = 10;
        #if WITH_EDITOR
            // O uso fica sob a mesma condição da definição; assim o build sem editor não
            // encontra um nome que nunca foi declarado.
            budget = budget + selectedActorCount();
        #endif
            // Um único retorno, válido nas duas configurações.
            return budget;
        }

        int main() {
            std::cout << spawnBudget() << '\n';
        }
      `,
      explanation:
        'Com `WITH_EDITOR` valendo 0, o pré-processador remove a definição de `selectedActorCount`, mas a chamada em `spawnBudget` continuava no texto: o compilador encontrava um nome nunca declarado. A regra é de simetria — todo uso de algo que só existe sob uma condição precisa estar sob a mesma condição. Em um projeto real, o erro costuma aparecer longe de quem o causou: no servidor de build, que compila o target Game, dias depois do commit.',
      notes: [
        { line: 15, text: 'O valor que vale em qualquer target fica fora da condição.' },
        { line: 16, text: 'A parte que depende do editor fica sob a mesma condição da definição, na linha 7.' },
      ],
    },
  },
  {
    id: 'e-config-matrix',
    title: 'Ler um arquivo como o pré-processador',
    kind: 'read',
    target: 'cpp',
    concepts: ['ue-build-chain', 'preprocessor'],
    prompt:
      'Antes de compilar, escreva em um papel a saída deste programa. Depois compile e confira. Por fim, altere **apenas os valores das duas macros** para que o arquivo represente o jogo final entregue ao jogador: target Game, configuração Shipping. A diretiva `#else` é nova: ela separa o trecho mantido quando a condição do `#if` é verdadeira do trecho mantido quando é falsa.',
    requirements: [
      'Só os valores nas duas linhas `#define` mudam; o resto do arquivo fica intacto.',
      'A saída final é `game` em uma linha e `sem console` na seguinte.',
      'Você consegue dizer, sem compilar, a saída das outras duas combinações possíveis.',
    ],
    starter: code`
      #include <iostream>

      // Só depois de conferir sua previsão, escolha os valores destas duas macros:
      // qual delas descreve o target e qual descreve a configuração?
      #define WITH_EDITOR 1
      #define UE_BUILD_SHIPPING 0

      int main() {
      #if WITH_EDITOR
          std::cout << "editor\n";
      #else
          std::cout << "game\n";
      #endif

      #if UE_BUILD_SHIPPING
          std::cout << "sem console\n";
      #else
          std::cout << "com console\n";
      #endif
      }
    `,
    expectedStdout: 'game\nsem console\n',
    hints: [
      'Para cada `#if`, exatamente um dos dois trechos sobrevive. Risque no papel o que o pré-processador removeria.',
      'O jogo final não é o editor: quanto vale `WITH_EDITOR` nele? E `UE_BUILD_SHIPPING` em uma configuração Shipping?',
    ],
    solution: {
      code: code`
        #include <iostream>

        #define WITH_EDITOR 0
        #define UE_BUILD_SHIPPING 1

        // O pré-processador decide, antes de compilar, qual lado de cada condição
        // permanece no arquivo.
        int main() {
        #if WITH_EDITOR
            // Removida do programa quando WITH_EDITOR vale 0.
            std::cout << "editor\n";
        #else
            // Lado do #else: é o texto que sobra para o target Game.
            std::cout << "game\n";
        #endif

        #if UE_BUILD_SHIPPING
            // Mantida porque UE_BUILD_SHIPPING vale 1.
            std::cout << "sem console\n";
        #else
            // Descartada nesta configuração: não há teste desta condição em execução.
            std::cout << "com console\n";
        #endif
        }
      `,
      explanation:
        'O arquivo original imprimia `editor` e `com console`: era o equivalente a Development Editor. Trocar dois valores produz outro programa a partir do mesmo código-fonte — é o que acontece quando você muda a caixa Solution Configurations, e é por isso que cada combinação tem os seus próprios object files. Das quatro combinações que as duas macros permitem, uma não existe na Unreal: editor com Shipping.',
      notes: [
        { line: 3, text: 'Target Game: o código de editor não é compilado.' },
        { line: 4, text: 'Configuração Shipping.' },
      ],
    },
  },
  {
    id: 'e-build-cs',
    title: 'Pública ou privada?',
    kind: 'design',
    target: 'unreal',
    concepts: ['ue-modules'],
    prompt:
      'O módulo `MyGame` passou a usar três outros módulos. (1) `Public/EnemyController.h` inclui `AIController.h`, do módulo `AIModule`. (2) `Private/Enemy.cpp` inclui `InventoryComponent.h`, do módulo `MyInventory`. (3) `Private/HealthBar.cpp` inclui `Blueprint/UserWidget.h`, do módulo `UMG`; o header `Public/HealthBar.h` apenas menciona o tipo por meio de uma forward declaration. Complete o `.Build.cs`. Este arquivo é C#: a plataforma não o compila — confira no seu projeto.',
    requirements: [
      'Cada um dos três módulos aparece em exatamente uma das duas listas.',
      'Nenhum módulo está na lista pública sem que um header de `Public/` precise dos headers dele.',
      'Um módulo que dependa de `MyGame` e inclua `EnemyController.h` compila sem declarar `AIModule` por conta própria.',
    ],
    starter: code`
      using UnrealBuildTool;

      public class MyGame : ModuleRules
      {
          public MyGame(ReadOnlyTargetRules Target) : base(Target)
          {
              // Para cada módulo novo, descubra qual arquivo o inclui. Esta lista é para o
              // que a interface de MyGame expõe a quem depende dele.
              PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine" });

              // Aqui ficam as dependências que são apenas detalhe de implementação. Atenção:
              // mencionar um tipo e incluir o header dele não são a mesma coisa.
              PrivateDependencyModuleNames.AddRange(new string[] { });
          }
      }
    `,
    hints: [
      'Para cada módulo, pergunte: o `#include` dos headers dele está em um arquivo de `Public/` ou de `Private/`?',
      'No caso 3, o header público não inclui nada de `UMG`: a forward declaration foi usada exatamente para isso.',
      'Só um dos três precisa ser público.',
    ],
    solution: {
      code: code`
        using UnrealBuildTool;

        public class MyGame : ModuleRules
        {
            public MyGame(ReadOnlyTargetRules Target) : base(Target)
            {
                // AIModule é público porque um header de Public/ inclui AIController.h: quem
                // incluir esse header precisa enxergar o módulo, sem declará-lo de novo.
                PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine", "AIModule" });

                // MyInventory e UMG só são incluídos em arquivos de Private/. A forward
                // declaration em HealthBar.h não exige o header de UMG. Dependência privada não
                // se propaga, o que reduz recompilações em módulos dependentes.
                PrivateDependencyModuleNames.AddRange(new string[] { "MyInventory", "UMG" });
            }
        }
      `,
      explanation:
        '`AIModule` é pública porque `AIController.h` é incluído por um header de `Public/`: qualquer módulo que inclua `EnemyController.h` precisa encontrar esse arquivo, e a dependência pública propaga o caminho. `MyInventory` e `UMG` são usados só em arquivos `.cpp`, então ficam privados e invisíveis para quem depende de `MyGame`. O caso de `UMG` mostra o ganho da forward declaration: sem ela, `HealthBar.h` teria de incluir `Blueprint/UserWidget.h` e a dependência seria pública.',
      notes: [
        { line: 9, text: 'Pública: aparece em um header da interface do módulo.' },
        { line: 14, text: 'Privadas: detalhe de implementação. Mudanças nesses módulos não recompilam quem depende de MyGame.' },
      ],
    },
  },
];

export const unrealTasks: UnrealTask[] = [
  {
    id: 't-map-project',
    env: 'unreal',
    title: 'Mapear o seu projeto',
    goal: 'Confrontar o modelo da aula com um projeto real e registrar onde a sua versão da engine difere do que foi descrito.',
    steps: [
      'Use o projeto C++ da aula anterior (ou crie um: qualquer template, com **C++** selecionado) e deixe-o compilar e abrir uma vez. Feche o editor.',
      'Antes de abrir a pasta do projeto, escreva de memória duas colunas: o que você espera encontrar como **fonte** e como **derivado ou local**.',
      'Abra a pasta no Explorador de Arquivos e compare com a sua lista. Anote o tamanho em disco de `Binaries`, `Intermediate`, `DerivedDataCache` (se existir) e `Saved`.',
      'Abra o `.uproject` em um editor de texto. Localize a lista `Modules` e o `Type` do seu módulo. Que outros campos o arquivo tem além dos mostrados na aula?',
      'Em `Source/`, abra os arquivos `.Target.cs` e o `.Build.cs`. Anote o `Type` de cada target e os módulos que o template já colocou nas listas de dependências.',
      'Observe a disposição do módulo: o template criou `Public/` e `Private/`, ou colocou os arquivos na raiz do módulo?',
      'Abra o arquivo mais recente de `Saved/Logs/` e leia as primeiras vinte linhas: é o editor registrando como foi iniciado.',
    ],
    evidence: [
      'Tenho os tamanhos das pastas derivadas e sei dizer qual é a maior.',
      'Sei quais módulos da engine o template declarou como dependência, e em qual lista.',
      'Anotei pelo menos uma diferença entre o meu projeto e o descrito na aula (campos do `.uproject`, disposição do módulo ou linhas dos `.Target.cs`).',
    ],
  },
  {
    id: 't-clean-rebuild',
    env: 'unreal',
    title: 'Apagar os derivados e reconstruir',
    goal: 'Provar para si mesmo que os derivados são reconstruíveis, ver a cadeia de build inteira rodar e medir quanto custa.',
    steps: [
      'Feche o editor e o Visual Studio.',
      'Na pasta do projeto, apague `Binaries/`, `Intermediate/`, `.vs/` e o arquivo `.sln`. Não toque em mais nada.',
      'Gere os arquivos de projeto: no Explorador de Arquivos, clique com o botão direito no `.uproject` e escolha **Generate Visual Studio project files**. (O item é instalado junto com a engine; se não aparecer na sua instalação, consulte a página de configuração do Visual Studio nas referências.)',
      'Abra a solução gerada, confirme que a caixa Solution Configurations está em `Development Editor` e inicie o build com um cronômetro ao lado.',
      'Acompanhe a janela **Output**: identifique o momento em que o UnrealHeaderTool roda, as linhas de compilação dos `.cpp` e a linha de linking da DLL.',
      'Abra o projeto pelo `.uproject`.',
      'Feche o editor e, sem alterar nenhum arquivo, mande compilar de novo. Cronometre.',
    ],
    evidence: [
      'A solução reapareceu depois de gerar os arquivos de projeto, e `Intermediate/ProjectFiles` existe de novo.',
      'Na saída do build, vi UHT, compilação e linking nessa ordem.',
      'O editor abriu sem perguntar sobre módulos ausentes.',
      'Tenho dois tempos anotados: o do build completo e o do build sem mudanças — e sei explicar a diferença.',
    ],
  },
  {
    id: 't-missing-dependency',
    env: 'unreal',
    title: 'Provocar e consertar uma dependência ausente',
    goal: 'Ver o `.Build.cs` controlar o que o compilador enxerga, e praticar a decisão entre dependência pública e privada.',
    steps: [
      'Abra o `.Build.cs` do seu módulo e escolha, entre `UMG`, `AIModule` e `Niagara`, um módulo que **não** esteja em nenhuma das listas. Os headers correspondentes são `Blueprint/UserWidget.h`, `AIController.h` e `NiagaraComponent.h`.',
      'Em `Enemy.cpp` (a classe da aula anterior), acrescente o `#include` do header escolhido, abaixo dos que já existem.',
      'Antes de compilar, anote a sua previsão: erro de compilação, erro de linking ou nenhum erro? Por quê?',
      'Com o editor fechado, compile `Development Editor`. Na janela Output, leia o **primeiro** erro e classifique-o pelo prefixo.',
      'Acrescente o módulo a `PrivateDependencyModuleNames` e compile de novo.',
      'Gere os arquivos de projeto outra vez e observe se o sublinhado vermelho do include, caso existisse, sumiu na IDE.',
    ],
    evidence: [
      'Registrei a previsão e o que de fato aconteceu, com o código do erro.',
      'Sei explicar por que o erro apareceu nessa etapa do build, e não na outra.',
      'Depois de declarar a dependência, o build passou.',
      'Sei justificar por que a dependência é privada neste caso — e o que teria de ser verdade para ela precisar ser pública.',
    ],
  },
  {
    id: 't-live-coding',
    env: 'unreal',
    title: 'Um ciclo de Live Coding, do código ao log',
    goal: 'Percorrer o ciclo de iteração mais curto do C++ na Unreal e localizar a saída do jogo em três lugares.',
    steps: [
      'Na aula anterior você criou `AEnemy::Explode()` e a chamou em `BeginPlay`. Com o editor fechado, escreva o corpo abaixo, compile `Development Editor` pela IDE e abra o projeto.',
      'No Content Browser, localize a classe `Enemy` na pasta **C++ Classes** e arraste-a para o nível. Abra **Window → Output Log**.',
      'Pressione **Play**. No Output Log, encontre a linha com `Explode v1`. Pare o jogo.',
      '**Sem fechar o editor**, troque o texto para `Explode v2` na IDE, salve e pressione `Ctrl+Alt+F11`. Observe o console do Live Coding: quantos arquivos foram compilados?',
      'Pressione **Play** de novo e confirme a linha com `Explode v2`.',
      'Feche o editor. Abra o arquivo de log mais recente em `Saved/Logs/` e encontre as duas linhas.',
    ],
    code: [
      {
        context: 'unreal',
        title: 'Enemy.cpp (trecho)',
        code: code`
          void AEnemy::Explode()
          {
              UE_LOG(LogTemp, Warning, TEXT("Explode v1"));
          }
        `,
        notes: [
          {
            line: 3,
            text: '`UE_LOG` é a macro de log da engine. Argumentos: a categoria (`LogTemp` é a genérica, para testes), a severidade (`Warning` aparece em amarelo) e a mensagem. `TEXT("…")` é outra macro: marca o literal para ser armazenado na codificação de caracteres que a engine usa internamente. Toda string literal passada à engine leva `TEXT`.',
          },
        ],
      },
    ],
    evidence: [
      'Vi `Explode v1` e depois `Explode v2` sem fechar o editor entre um e outro.',
      'O console do Live Coding mostrou a compilação de um arquivo e uma etapa de linking.',
      'Encontrei as duas mensagens no arquivo de `Saved/Logs/`.',
    ],
  },
];

export const challenges: Challenge[] = [
  {
    id: 'ch-find-definitions',
    title: 'Onde nascem as macros',
    text: 'A aula afirmou que o UBT define `MYGAME_API` e as macros de configuração (`WITH_EDITOR`, `UE_BUILD_DEVELOPMENT`…), mas não mostrou onde. Encontre. Use a busca por conteúdo da sua IDE ou do sistema dentro de `Intermediate/Build` do seu projeto, procurando pelo nome da macro de API do seu módulo. Em que arquivo ela é definida, e com que valor? Depois compile o target Game em `Development` e procure de novo, na pasta de intermediários que esse build criou: o que mudou em `WITH_EDITOR` e na macro de API? Registre os caminhos dos arquivos — eles revelam como o UBT organiza os intermediários por plataforma, target e configuração.',
  },
  {
    id: 'ch-measure-build',
    title: 'Quanto custa cada tipo de mudança',
    text: 'Meça, no seu projeto, o tempo de build em `Development Editor` de quatro situações: (1) nenhuma mudança; (2) uma linha alterada no corpo de uma função em um `.cpp`; (3) um comentário acrescentado a um header incluído por um único `.cpp`; (4) um comentário acrescentado ao header mais incluído do seu módulo. Em cada caso, conte na janela Output quantos arquivos foram compilados. Um comentário não muda o comportamento de nada — por que ainda assim recompila? O que isso diz sobre o que o sistema de build usa para decidir que um derivado ficou desatualizado?',
  },
  {
    id: 'ch-module-split',
    open: true,
    title: 'Problema aberto: divida um RPG em módulos',
    text: 'Um RPG em terceira pessoa terá estes sistemas: personagem e movimento; combate; inventário e itens; diálogo e quests; save game; interface (HUD e menus); inteligência artificial dos inimigos; uma ferramenta de editor para designers validarem quests; e um importador de planilhas de itens, também de editor. Projete a divisão em módulos. Para cada módulo, diga: nome, tipo (`Runtime` ou `Editor`), de quais outros depende e se cada dependência é pública ou privada. Desenhe o grafo e verifique que **não há ciclos**. Depois defenda por escrito, sem ajuda de IA: (a) por que não é um módulo só; (b) por que não é um módulo por classe; (c) qual módulo será o mais incluído, e o que você fará para que os headers públicos dele mudem raramente; (d) o que acontece com o seu grafo quando o combate precisar ler o inventário **e** o inventário precisar reagir ao combate. Não existe resposta única: existe resposta que você consegue defender diante de um colega que discorda.',
  },
];

export const mastery: Question[] = [
  {
    id: 'm-review-build-cs',
    kind: 'lines',
    skill: 'review',
    concepts: ['ue-modules'],
    prompt:
      'Revise este `.Build.cs`. `MyGame` é um módulo `Runtime`. Os headers de `MyInventory` são incluídos apenas em arquivos `.cpp` de `MyGame`. Marque as linhas que você pediria para mudar.',
    code: {
      lang: 'csharp',
      context: 'build',
      title: 'Source/MyGame/MyGame.Build.cs',
      code: code`
        using UnrealBuildTool;

        public class MyGame : ModuleRules
        {
            public MyGame(ReadOnlyTargetRules Target) : base(Target)
            {
                PublicDependencyModuleNames.AddRange(new string[] {
                    "Core", "CoreUObject", "Engine",
                    "UnrealEd",
                    "MyInventory"
                });

                PrivateIncludePaths.Add("MyInventory/Private");
            }
        }
      `,
    },
    correctLines: [9, 10, 13],
    explanation:
      'Linha 9: `UnrealEd` é um módulo do editor; um módulo `Runtime` que dependa dele compila no target Editor e quebra no target Game. Linha 10: `MyInventory` só é usado em `.cpp`, então a dependência deve ser privada. Linha 13: acrescentar a pasta `Private/` de outro módulo aos caminhos de include fura a fronteira que a pasta existe para criar — se `MyGame` precisa de um header de lá, ele deveria estar em `Public/`.',
  },
  {
    id: 'm-order-clean-build',
    kind: 'order',
    skill: 'explain',
    concepts: ['ue-build-chain', 'ue-project-layout'],
    prompt:
      'Você apagou `Binaries/` e `Intermediate/` e mandou compilar `Development Editor`. Ordene o que acontece até o editor conseguir usar a classe `AEnemy`.',
    items: [
      'O UBT lê `MyGameEditor.Target.cs` e os `.Build.cs` e determina quais módulos compilar.',
      'O UHT lê os headers com macros de reflexão e escreve `Enemy.generated.h` em `Intermediate/`.',
      'O compilador transforma cada translation unit em um object file, em `Intermediate/`.',
      'O linker une os object files do módulo e escreve a DLL do módulo em `Binaries/` (no target Editor, um arquivo como `UnrealEditor-MyGame.dll`; confira o nome na sua pasta).',
      'O editor carrega a DLL e registra as classes do módulo.',
    ],
    explanation:
      'É o pipeline da aula anterior com duas etapas na frente (UBT e UHT) e uma depois (o carregamento do módulo). Cada etapa lê o que a anterior escreveu: o compilador precisa do `.generated.h`, o linker dos object files, o editor da DLL.',
  },
  {
    id: 'm-visible-headers',
    kind: 'predict',
    skill: 'trace',
    concepts: ['ue-modules'],
    prompt:
      'O módulo `MyInventory` tem quatro arquivos: `Public/InventoryComponent.h`, `Public/ItemTypes.h`, `Private/ItemDatabase.h` e `Private/InventoryComponent.cpp`. `MyGame` declara `MyInventory` como dependência **privada**. Quantos desses arquivos um `.cpp` de `MyGame` consegue incluir? Responda com um número.',
    accept: ['2', 'dois', 'Dois'],
    placeholder: 'número',
    explanation:
      'Dois: os que estão em `Public/`. Dependência privada não significa acesso à pasta `Private/` do outro módulo — significa que a dependência não se propaga para quem depende de `MyGame`. São dois eixos diferentes: a pasta decide o que o módulo **oferece**; a lista decide para quem a sua dependência **vaza**.',
  },
  {
    id: 'm-invalidated',
    kind: 'multi',
    skill: 'investigate',
    concepts: ['ue-build-chain', 'ue-iteration-loop'],
    prompt:
      'Você acrescentou a `Enemy.h` uma função nova, marcada com uma macro de reflexão, e compilou. `Enemy.h` é incluído por `Enemy.cpp` e por `Spawner.cpp`. Quais destes arquivos foram **reescritos** pelo build?',
    options: [
      { text: '`Enemy.generated.h`', correct: true, why: 'O UHT regenera o código de reflexão do header alterado.' },
      { text: 'O object file de `Enemy.cpp`', correct: true, why: 'A translation unit inclui o header alterado.' },
      { text: 'O object file de `Spawner.cpp`', correct: true, why: 'Também inclui `Enemy.h`: o texto da translation unit mudou.' },
      { text: '`UnrealEditor-MyGame.dll`', correct: true, why: 'Object files novos exigem um novo linking do módulo. O nome segue o padrão dos binários do target Editor; confira em `Binaries/` no seu projeto.' },
      { text: '`MyGame.Build.cs`', why: 'É fonte: nenhuma ferramenta de build o escreve.' },
      { text: '`Content/Blueprints/BP_Enemy.uasset`', why: 'Assets não passam pelo build de C++. O editor pode recompilar o Blueprint ao carregar, mas o arquivo só muda quando alguém o salva.' },
    ],
    explanation:
      'Siga a mudança pela cadeia: header → código gerado → toda translation unit que o inclui → biblioteca do módulo. Fonte e assets ficam intocados. É o mesmo raciocínio de “o que recompila?” da aula anterior, com o UHT na frente.',
  },
  {
    id: 'm-wrong-target',
    kind: 'choice',
    skill: 'debug',
    concepts: ['ue-build-chain'],
    prompt:
      'Um colega corrigiu um bug em `Enemy.cpp`, compilou no Visual Studio (“Build succeeded”), abriu o editor — e o bug continua lá. A caixa Solution Configurations dele mostra `Development`. Qual é o diagnóstico?',
    options: [
      { text: 'O Live Coding está desabilitado no editor.', why: 'Ele compilou pela IDE com o editor fechado; o Live Coding não participa.' },
      { text: 'Ele compilou o target Game. O editor carrega os binários do target Editor, que não foram refeitos.', correct: true, why: '`Development` sem segunda palavra é o jogo independente.' },
      { text: 'Faltou gerar os arquivos de projeto depois da mudança.', why: 'Mudar o corpo de uma função não altera regras de build nem a lista de arquivos.' },
      { text: 'O cache de dados derivados está desatualizado.', why: 'O DDC guarda assets processados, não código compilado.' },
    ],
    explanation:
      'O build teve sucesso — de outro programa. Cada combinação de target e configuração tem binários próprios, e o editor só olha para os de `… Editor`.',
  },
  {
    id: 'm-commit-binaries',
    kind: 'open',
    skill: 'design',
    concepts: ['ue-project-layout', 'ue-iteration-loop'],
    prompt:
      'Os artistas do time não têm Visual Studio. A cada pull com mudanças de C++, o projeto deixa de abrir na máquina deles. Um colega propõe: “vamos tirar `Binaries/` do `.gitignore` e commitar as DLLs”. Avalie a proposta: o que ela resolve, o que ela custa, e o que você proporia.',
    rubric: [
      'Reconhece o problema real: quem não compila precisa receber binários correspondentes à fonte atual.',
      'Aponta que binários são derivados e mudam a cada build, gerando conflitos sem resolução possível e histórico pesado.',
      'Aponta o risco de inconsistência: binário commitado que não corresponde à fonte do mesmo commit, ou gerado em configuração/máquina diferente.',
      'Propõe que os binários sejam produzidos por um processo único e confiável (servidor de build) e distribuídos por um canal próprio, separado do histórico de código.',
      'Distingue a decisão de política (quem recebe binários prontos) do mecanismo (repositório de código não é o lugar).',
    ],
    modelAnswer:
      'A proposta ataca um problema legítimo: artistas precisam de DLLs que correspondam ao código atual e não devem precisar de um compilador. Mas commitar `Binaries/` junto com a fonte mistura fonte e derivado: cada programador gera DLLs diferentes a cada build, todo commit de C++ passa a carregar dezenas de megabytes de binários, conflitos nesses arquivos não têm merge possível, e nada garante que a DLL de um commit foi gerada a partir da fonte desse mesmo commit. Eu manteria `Binaries/` ignorada e faria o servidor de build compilar o target Editor a cada mudança de C++ e publicar os binários em um local de onde os artistas os obtêm — um pacote por revisão. Assim existe uma única origem para os binários, sempre correspondente a uma revisão conhecida da fonte.',
    explanation:
      'Não há uma única resposta aceita na indústria — há estúdios que versionam binários do editor em uma área separada do repositório. O que a resposta precisa mostrar é o critério: derivados têm de vir de um processo reprodutível e corresponder a uma revisão conhecida da fonte.',
  },
  {
    id: 'm-live-coding-ctor',
    kind: 'choice',
    skill: 'explain',
    concepts: ['ue-iteration-loop'],
    prompt:
      'Há três inimigos no nível. Com o editor aberto, você muda, no código de inicialização da classe em `Enemy.cpp`, a vida inicial de 100 para 150 e aplica com Live Coding. O console do Live Coding informa que o patch foi aplicado, mas os três inimigos já colocados continuam com 100. Por quê?',
    options: [
      { text: 'O Live Coding falhou em silêncio; é preciso reiniciar o editor para confirmar.', why: 'O console informou sucesso, e o comportamento é o documentado — não uma falha.' },
      { text: 'O patch substitui o código, mas não executa de novo a inicialização dos objetos que já existem.', correct: true, why: 'Os três inimigos foram inicializados antes do patch, pelo código antigo.' },
      { text: 'Valores iniciais ficam em arquivos `.ini`, que só são relidos ao reiniciar.', why: 'O valor está no código C++, não em configuração.' },
      { text: 'Os inimigos antigos pertencem a outra DLL, que não foi recompilada.', why: 'Todos são da mesma classe, no mesmo módulo.' },
    ],
    explanation:
      'É um comportamento descrito na documentação do Live Coding. Trocar o código de uma função muda o que ela fará **nas próximas chamadas**; o que chamadas passadas já escreveram na memória dos objetos continua lá. Para ter certeza de ver o valor novo, reinicie o editor. A pergunta útil diante de qualquer ferramenta de recarga é: que estado já existente o código novo não vai tocar?',
  },
  {
    id: 'm-target-class-name',
    kind: 'predict',
    skill: 'trace',
    concepts: ['ue-build-chain'],
    prompt:
      'O time vai acrescentar um servidor dedicado e cria o arquivo `Source/MyGameServer.Target.cs`. Pela regra de nomes dos arquivos de target, qual deve ser o nome da classe declarada dentro dele?',
    accept: ['MyGameServerTarget'],
    placeholder: 'NomeDaClasse',
    explanation:
      'O nome do arquivo, sem a extensão `.Target.cs`, seguido de `Target`: `MyGameServerTarget`. Dentro dela, `Type = TargetType.Server;`. A existência do arquivo é o que faz o target Server aparecer entre as opções de build.',
  },
  {
    id: 'm-intellisense',
    kind: 'multi',
    skill: 'debug',
    concepts: ['ue-project-layout', 'ue-iteration-loop'],
    prompt:
      'Você acrescentou `"UMG"` ao `.Build.cs` e o include de `Blueprint/UserWidget.h` a um `.cpp`. O build passa. Mesmo assim, o Visual Studio sublinha o include de vermelho e a janela Error List mostra “cannot open source file”. Quais afirmações estão corretas?',
    options: [
      { text: 'O resultado do build é a referência: o UBT não usa os arquivos de projeto da IDE.', correct: true, why: 'O build lê os `.Build.cs` diretamente.' },
      { text: 'Gerar de novo os arquivos de projeto deve fazer o sublinhado sumir.', correct: true, why: 'O IntelliSense usa os caminhos de include gravados nos arquivos de projeto, gerados antes da mudança.' },
      { text: 'É preciso apagar `Binaries/` para o editor de código reler as dependências.', why: '`Binaries/` contém a saída do linker; a IDE não a consulta para resolver includes.' },
      { text: 'A Error List é o lugar mais confiável para ver os erros de um build da Unreal.', why: 'A documentação recomenda a janela Output; a Error List inclui diagnósticos do IntelliSense que não são erros de build.' },
      { text: 'O erro vai aparecer para os colegas quando eles compilarem.', why: 'Não há erro de build: a fonte está correta. O que está desatualizado é um derivado local da sua máquina.' },
    ],
    explanation:
      'Os arquivos de projeto são um derivado dos `.Build.cs`. Você mudou a fonte e não regenerou o derivado: a IDE continua trabalhando com a fotografia antiga. Saber qual derivado está desatualizado é o diagnóstico inteiro.',
  },
];
