import type { Section } from '../../schema';
import { code } from '../../helpers';
import { epicDoc } from '../../baseline';
import { ModuleDependencyFigure, SourceVsDerivedFigure } from './figures';

export const sections: Section[] = [
  {
    id: 'problema',
    title: 'Três tropeços do primeiro mês',
    kind: 'problem',
    blocks: [
      {
        type: 'p',
        text: 'Primeiro dia no time. Você clona o repositório, dá dois cliques em `MyGame.uproject` e, em vez do editor, aparece uma pergunta:',
      },
      {
        type: 'code',
        context: 'output',
        lang: 'text',
        title: 'Diálogo do editor (o texto exato varia entre versões)',
        code: code`
          The following modules are missing or built with a different engine version:

            MyGame

          Would you like to rebuild them now?
        `,
      },
      {
        type: 'p',
        text: 'O repositório está quebrado? Faltou alguém subir um arquivo? Você responde que sim, o build roda por vários minutos e o editor abre. Uma semana depois, vem o segundo tropeço: você precisa usar uma classe do plugin de inventário do projeto. O arquivo existe no disco, a IDE completa o caminho enquanto você digita — e o build responde:',
      },
      {
        type: 'code',
        context: 'output',
        lang: 'text',
        title: 'Saída do build (MSVC)',
        code: code`
          Enemy.cpp(5): fatal error C1083: Cannot open include file: 'InventoryComponent.h': No such file or directory
        `,
      },
      {
        type: 'p',
        text: 'O terceiro acontece no seu primeiro commit. O reviewer devolve sem ler: o commit tem milhares de arquivos e alguns gigabytes, quase tudo dentro de duas pastas chamadas `Intermediate` e `Saved`, que você nem lembra de ter tocado.',
      },
      {
        type: 'p',
        text: 'Parecem três problemas sem relação. São o mesmo: você ainda não sabe **de onde vem cada arquivo** do projeto. Na aula anterior você aprendeu o que o pré-processador, o compilador e o [[linker]] fazem. Falta saber onde, em um projeto Unreal, estão as entradas e as saídas de cada um — e quem decide o que entra.',
      },
      {
        type: 'callout',
        tone: 'insight',
        title: 'A pergunta desta aula',
        text: 'Para cada arquivo de um projeto Unreal: **quem o escreve, quem o lê, e o que acontece se ele sumir?** Quem sabe responder isso não se perde em repositório nenhum.',
      },
    ],
  },

  {
    id: 'fonte-e-derivado',
    title: 'Fonte e derivado',
    kind: 'intuition',
    blocks: [
      {
        type: 'p',
        text: 'Todo arquivo de um projeto pertence a uma de três categorias, e a categoria decide como você deve tratá-lo:',
      },
      {
        type: 'list',
        items: [
          '**Fonte** — escrito por uma pessoa (às vezes por meio do editor). Nenhuma ferramenta consegue recriá-lo. É o projeto.',
          '**Derivado** — produzido por uma ferramenta **a partir da fonte**. Pode ser apagado: a ferramenta o refaz, cobrando tempo.',
          '**Estado local** — o que a sua máquina acumulou ao trabalhar: logs, autosaves, preferências. Não é derivado da fonte, mas também não faz parte do projeto.',
        ],
      },
      {
        type: 'figure',
        render: SourceVsDerivedFigure,
        wide: true,
        caption:
          'O projeto por procedência. A coluna da esquerda é o que vai para o controle de versão; a da direita, o que cada máquina reconstrói para si. `Saved/` aparece sem cor porque não é derivado da fonte: é estado local.',
        simplified:
          'Cada plugin repete essa mesma estrutura dentro da própria pasta. A cadeia de build também lê os arquivos da engine, que ficam fora do projeto, e o editor grava ainda outros caches. O arquivo `.sln` aparece na raiz do projeto, mas os arquivos de projeto que ele referencia ficam dentro de `Intermediate/`.',
      },
      {
        type: 'callout',
        tone: 'bridge',
        title: 'Ponte com o mundo web — e onde ela quebra',
        text: 'Você já vive essa divisão. `package.json` e `src/` são fonte; `node_modules/`, `dist/` e `.next/` são derivados e moram no `.gitignore`. Aqui, o [[uproject|.uproject]] faz o papel do `package.json`, `Source/` é o `src/`, e `Intermediate/` e `Binaries/` são o cache e o `dist/`. A ponte quebra em três lugares:',
        items: [
          '**O custo de reconstruir.** `npm ci` leva segundos ou minutos. Reconstruir os derivados de um projeto Unreal significa compilar C++ e reprocessar assets: de minutos a horas. Apagar “para garantir” tem preço.',
          '**A unidade de dependência.** No npm, depender de um pacote é uma linha no `package.json` e um `import`. Na Unreal, a unidade é o [[module|módulo]], e depender dele envolve o compilador **e** o linker — por isso uma dependência esquecida pode aparecer como erro de include ou como erro de linking.',
          '**A fonte nem sempre é texto.** Metade da fonte de um jogo são assets binários em `Content/`. Não existe diff legível nem merge: dois commits no mesmo asset significam que um dos dois se perde.',
        ],
      },
      {
        type: 'callout',
        tone: 'pitfall',
        title: 'A solução do Visual Studio não é o projeto',
        text: 'Quem vem de outros ecossistemas trata o `.sln` como o arquivo principal. Na Unreal ele é **derivado**: o [[ubt|UBT]] gera a solução e os arquivos de projeto para a IDE a partir das regras de build. O build em si não os consulta. A definição do projeto é o `.uproject` mais os arquivos `.Target.cs` e `.Build.cs` que você verá nesta aula.',
      },
    ],
  },

  {
    id: 'anatomia',
    title: 'Anatomia: pasta por pasta',
    kind: 'model',
    blocks: [
      {
        type: 'p',
        text: 'Este é um projeto C++ recém-criado, chamado `MyGame`, depois da primeira compilação. Para cada item, as três perguntas da aula:',
      },
      {
        type: 'table',
        head: ['Item', 'Quem escreve', 'Quem lê', 'Versionar?', 'Se você apagar'],
        rows: [
          ['`MyGame.uproject`', 'Você e o editor', 'Editor e UBT', 'Sim', 'O projeto deixa de existir para a engine.'],
          ['`Source/`', 'Você', 'UBT, [[uht|UHT]] e compilador', 'Sim', 'Perde todo o código C++.'],
          ['`Config/`', 'Você e o editor', 'A engine, ao iniciar', 'Sim', 'O projeto volta às configurações padrão da engine.'],
          ['`Content/`', 'O editor', 'Editor e jogo', 'Sim', 'Perde mapas, Blueprints e todos os assets.'],
          ['`Plugins/`', 'Você ou terceiros', 'UBT e editor', 'Sim (a fonte)', 'Perde os plugins do projeto.'],
          ['`Binaries/`', 'O linker', 'O editor, que carrega as DLLs', 'Não', 'Custa um build.'],
          ['`Intermediate/`', 'UBT, UHT e compilador', 'As mesmas ferramentas e a IDE', 'Não', 'Custa um build completo e gerar de novo os arquivos de projeto.'],
          ['`DerivedDataCache/`', 'O editor', 'O editor', 'Não', 'Custa tempo de carga: os assets são reprocessados.'],
          ['`Saved/`', 'O editor e o jogo', 'Você e o editor', 'Não', 'Perde logs, autosaves e preferências locais.'],
          ['`MyGame.sln`', 'UBT', 'Visual Studio', 'Não', 'Basta gerar de novo.'],
        ],
        caption: 'Um projeto por procedência. As cinco primeiras linhas são fonte; as demais, derivadas ou locais.',
      },
      {
        type: 'callout',
        tone: 'note',
        title: 'O que é documentado e o que é prática',
        text: 'A documentação da Epic descreve o papel de cada pasta e afirma explicitamente, sobre `Intermediate/` e `Saved/`, que podem ser apagadas e reconstruídas. Para `Binaries/` e `DerivedDataCache/`, a página não usa essas palavras: que são reconstruíveis decorre do que elas contêm (saída do build e cache de dados processados) e é prática universal. Sobre o cache, a documentação avisa do custo: sem ele, os tempos de carga aumentam drasticamente.',
      },
      { type: 'h', text: 'O descritor: .uproject' },
      {
        type: 'p',
        text: 'O `.uproject` é um arquivo JSON pequeno. É ele que o editor abre e é por ele que o UBT começa. O que importa agora são duas listas:',
      },
      {
        type: 'code',
        lang: 'json',
        context: 'config',
        title: 'MyGame.uproject',
        code: code`
          {
            "FileVersion": 3,
            "EngineAssociation": "5.8",
            "Modules": [
              {
                "Name": "MyGame",
                "Type": "Runtime",
                "LoadingPhase": "Default"
              }
            ],
            "Plugins": [
              {
                "Name": "MyInventory",
                "Enabled": true
              }
            ]
          }
        `,
        highlight: [[4, 10]],
        notes: [
          { line: 3, text: 'Com qual instalação da engine o projeto abre. É o que o diálogo do início quer dizer com “built with a different engine version”. Este campo e o anterior são o que o template grava; abra o seu arquivo e compare.' },
          { line: 4, text: 'Os módulos C++ **do projeto**. Cada entrada corresponde a um diretório em `Source/` com o mesmo nome. Um projeto só com Blueprints não tem esta lista — nem a pasta `Source/`.' },
          { line: 7, text: '`Runtime`: o módulo faz parte do jogo. A alternativa que você mais vai encontrar é `Editor`: código que só existe dentro do Unreal Editor.' },
          { line: 8, text: 'Em que momento da inicialização a engine carrega o módulo. `Default` serve para código de jogo.' },
          { line: 11, text: 'Plugins habilitados para este projeto. Habilitar um plugin o torna **disponível**; não faz de nenhum módulo seu um dependente dele. Guarde essa diferença.' },
        ],
      },
      { type: 'h', text: 'Config: dados, não código' },
      {
        type: 'p',
        text: 'Os arquivos `.ini` de `Config/` guardam as configurações do projeto — o que você altera na janela **Project Settings** do editor é gravado ali. Eles não são compilados: a engine os lê ao iniciar. Os valores do projeto sobrepõem os da engine: a documentação de arquivos de configuração descreve essa hierarquia (`BaseEngine.ini` da engine, depois o `DefaultEngine.ini` do projeto). Há ainda arquivos `.ini` gravados pela própria engine em `Saved/Config/`; a documentação lista a pasta, mas não detalha em que ordem esses arquivos entram — se um valor parecer ignorado, procure a mesma chave lá.',
      },
      {
        type: 'code',
        lang: 'ini',
        context: 'config',
        title: 'Config/DefaultEngine.ini (trecho)',
        code: code`
          [/Script/EngineSettings.GameMapsSettings]
          GameDefaultMap=/Game/Maps/Arena.Arena
          EditorStartupMap=/Game/Maps/Arena.Arena
        `,
        notes: [
          { line: 1, text: 'O cabeçalho de seção diz **quem** lê os valores. `/Script/EngineSettings` é um módulo C++ da engine e `GameMapsSettings`, uma classe dele: configuração é endereçada pelo nome do módulo. Escolha um mapa padrão em Project Settings e veja o que aparece no seu arquivo.' },
          { line: 2, text: '`/Game/` é como a engine chama a pasta `Content/` do projeto. O valor aponta para o asset `Content/Maps/Arena.umap`. Para conferir a convenção no seu projeto, clique com o botão direito em qualquer asset no Content Browser e copie a referência: o caminho começa por `/Game/`.' },
        ],
      },
      {
        type: 'callout',
        tone: 'unreal',
        title: 'Plugins são projetos em miniatura',
        text: 'Um [[plugin]] tem o seu próprio descritor (`.uplugin`) e as suas próprias pastas `Source/`, `Content/`, `Config/` — e, depois de compilado, `Binaries/` e `Intermediate/`. Tudo o que vale para o projeto vale para cada plugin, inclusive o que versionar.',
      },
      {
        type: 'check',
        question: {
          id: 'check-sln',
          kind: 'choice',
          skill: 'explain',
          concepts: ['ue-project-layout'],
          prompt: 'Um colega apagou `MyGame.sln` e a pasta `.vs` sem querer e está preocupado. O que foi perdido?',
          options: [
            { text: 'A definição do projeto: será preciso recriá-lo a partir de um template.', why: 'A definição do projeto é o `.uproject`, com os `.Target.cs` e `.Build.cs`. A solução é gerada a partir deles.' },
            { text: 'Nada que não possa ser gerado de novo a partir do `.uproject` e de `Source/`.', correct: true, why: 'A solução é derivada e `.vs` é cache local da IDE.' },
            { text: 'As configurações de build do projeto, que ficam gravadas na solução.', why: 'Targets e configurações são definidos nos `.Target.cs` e na própria engine, não na solução.' },
          ],
          explanation:
            'A solução é uma visão do projeto para a IDE. O build da Unreal é dirigido pelos arquivos de regras em `Source/`, e funciona mesmo sem solução nenhuma.',
        },
      },
    ],
  },

  {
    id: 'laboratorio',
    title: 'Laboratório: explore, classifique, preveja',
    kind: 'lab',
    blocks: [
      {
        type: 'p',
        text: 'O laboratório tem três modos. Em **Explorar**, percorra a árvore com as setas e leia a procedência de cada arquivo. Em **O que versionar?**, monte o `.gitignore` de cabeça. Em **E se…?**, cada cenário descreve uma mudança: marque quais etapas do build ela aciona e o que você veria — **antes** de conferir. Dois dos cenários usam ideias da próxima seção; se errar agora, volte a eles depois.',
      },
      { type: 'lab', labId: 'project-explorer' },
    ],
  },

  {
    id: 'modulos',
    title: 'Módulos: a unidade de compilação e de linking',
    kind: 'deep',
    blocks: [
      {
        type: 'p',
        text: 'Na aula anterior, a unidade era a [[translation-unit]]: um `.cpp` vira um [[object-file]]. Um projeto real tem milhares deles, e a engine, dezenas de milhares. A Unreal os agrupa em [[module|módulos]]: cada módulo é um conjunto de arquivos compilados juntos e linkados em **uma biblioteca**. A engine inteira é feita de módulos (`Core`, `Engine`, `UMG`, `AIModule`…), e o seu jogo é mais um, ou alguns.',
      },
      {
        type: 'p',
        text: 'Fisicamente, um módulo é um diretório dentro de `Source/` que contém um arquivo `NomeDoModulo.Build.cs`. A disposição recomendada pela documentação é esta:',
      },
      {
        type: 'code',
        lang: 'text',
        context: 'config',
        title: 'Source/',
        code: code`
          Source/
          ├── MyGame.Target.cs
          ├── MyGameEditor.Target.cs
          └── MyGame/
              ├── MyGame.Build.cs
              ├── Public/
              │   └── Enemy.h
              └── Private/
                  ├── Enemy.cpp
                  └── MyGameModule.cpp
        `,
        notes: [
          { line: 4, text: 'O nome do diretório é o nome do módulo — o mesmo que aparece no `.uproject` e no nome do `.Build.cs`.' },
          { line: 6, text: 'Headers que outros módulos podem incluir.' },
          { line: 8, text: 'Arquivos `.cpp` e headers de uso interno.' },
        ],
      },
      {
        type: 'callout',
        tone: 'simplification',
        title: 'O seu projeto pode estar arrumado de outro jeito',
        text: 'O template de projeto costuma criar os primeiros arquivos (`MyGame.h`, `MyGame.cpp`) diretamente na raiz do módulo, e o assistente de novas classes do editor pergunta onde colocar cada arquivo. O UBT aceita as duas formas. Esta formação usa `Public/` e `Private/` desde o início, porque é a disposição que dá significado à fronteira do módulo.',
      },
      { type: 'h', text: 'Lendo um .Build.cs' },
      {
        type: 'p',
        text: 'As regras de um módulo ficam em um arquivo [[build-cs|.Build.cs]]. Ele é escrito em **C#**, não em C++, porque o UBT é um programa C# que carrega esses arquivos como código. Você não precisa aprender C#: precisa reconhecer quatro construções, todas com equivalente direto em TypeScript.',
      },
      {
        type: 'code',
        lang: 'csharp',
        context: 'build',
        title: 'Source/MyGame/MyGame.Build.cs',
        code: code`
          using UnrealBuildTool;

          public class MyGame : ModuleRules
          {
              public MyGame(ReadOnlyTargetRules Target) : base(Target)
              {
                  PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;

                  PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine" });

                  PrivateDependencyModuleNames.AddRange(new string[] { "MyInventory" });
              }
          }
        `,
        highlight: [9, 11],
        notes: [
          { line: 1, text: '`using` traz os nomes de um namespace para o arquivo — o papel de um `import`. `ModuleRules` vem daqui.' },
          { line: 3, text: 'Uma classe com **o nome do módulo**, derivada de `ModuleRules`. Em C#, `: Base` é o `extends Base` do TypeScript.' },
          { line: 5, text: 'O construtor: em C#, tem o nome da classe. `: base(Target)` repassa o argumento à classe base, como `super(Target)`. `Target` descreve para qual target e plataforma o módulo está sendo compilado.' },
          { line: 7, text: 'Linha que o template gera; define como o módulo usa *precompiled headers*, uma otimização de tempo de build que fica para a aula de UBT e UHT a fundo. O valor exato pode diferir na sua versão.' },
          { line: 9, text: '`PublicDependencyModuleNames` é uma lista de strings. `AddRange(new string[] { … })` acrescenta vários itens de uma vez: o equivalente a `lista.push(...["Core", "CoreUObject", "Engine"])`.' },
          { line: 11, text: 'A outra lista. A diferença entre as duas é o assunto do resto desta seção.' },
        ],
      },
      {
        type: 'p',
        text: 'Citar um módulo em uma dessas listas faz o UBT tomar **duas** providências ao compilar `MyGame`, uma para cada metade do build que você já conhece:',
      },
      {
        type: 'table',
        head: ['Providência', 'Etapa que ela atende', 'Se faltar'],
        rows: [
          [
            'Acrescenta o diretório `Public/` do outro módulo aos caminhos em que o [[preprocessor|pré-processador]] procura headers.',
            'Compilação',
            '`C1083: Cannot open include file` — o arquivo existe, mas não em um lugar onde o compilador foi mandado procurar.',
          ],
          [
            'Entrega a biblioteca do outro módulo ao linker.',
            'Linking',
            '`LNK2019: unresolved external symbol` — a [[declaration|declaração]] foi vista, mas a [[definition|definição]] está em uma biblioteca que não foi entregue.',
          ],
        ],
        caption: 'Uma dependência de módulo é uma dependência de compilação e de linking ao mesmo tempo.',
      },
      {
        type: 'p',
        text: 'Isso resolve o segundo tropeço do início: o arquivo `InventoryComponent.h` existia, o plugin estava habilitado no `.uproject`, mas `MyGame.Build.cs` não citava `MyInventory`. E explica por que a mesma falha às vezes aparece como `LNK2019`: se o header chegar por outro caminho — porque um terceiro módulo, do qual você depende, o expõe —, a compilação passa e é o linker que reclama.',
      },
      { type: 'h', text: 'Public e Private: pastas, não palavras-chave' },
      {
        type: 'p',
        text: 'As [[public-private-folders|pastas Public e Private]] controlam o que **outros módulos** conseguem incluir. Um header em `Public/` faz parte da interface do módulo; um header em `Private/` só existe para os `.cpp` do próprio módulo. A documentação faz questão de avisar: essas pastas não têm relação com os especificadores de acesso `public` e `private` que você verá na aula de classes. Aquelas palavras controlam o acesso a membros de uma classe; estas pastas controlam a visibilidade de **arquivos** entre módulos.',
      },
      {
        type: 'p',
        text: 'A mesma ideia vale para as dependências. A pergunta que decide a lista é: **onde, no meu módulo, os headers do outro módulo são incluídos?**',
      },
      {
        type: 'table',
        head: ['', '`PublicDependencyModuleNames`', '`PrivateDependencyModuleNames`'],
        rows: [
          ['Quando usar', 'Um header **público** seu inclui headers do outro módulo.', 'Só os seus `.cpp` (ou headers privados) incluem headers do outro módulo.'],
          ['Quem depende de você…', '…recebe também os caminhos de include do outro módulo. Precisa: ao incluir o seu header, inclui o dele.', '…não recebe nada do outro módulo.'],
          ['Custo', 'A dependência se propaga pelo grafo de módulos.', 'Fica contida. É a opção que a documentação recomenda sempre que possível, por reduzir tempos de compilação.'],
        ],
      },
      {
        type: 'figure',
        render: ModuleDependencyFigure,
        wide: true,
        caption:
          'A fronteira de um módulo. `Public/` é o que os dependentes enxergam; uma dependência pública atravessa a fronteira junto com os seus headers, e uma privada fica do lado de dentro.',
        simplified:
          'A figura mostra apenas caminhos de include. Em um build do editor, cada módulo é também uma DLL, e os símbolos que atravessam a fronteira precisam ser exportados — o papel da macro `MYGAME_API`, na próxima seção.',
      },
      {
        type: 'callout',
        tone: 'insight',
        title: 'Forward declarations pagam aqui',
        text: 'Na aula anterior, uma [[forward-declaration]] evitava colar um header dentro de outro. Na escala de módulos o ganho é maior: se o seu header público apenas menciona um tipo de outro módulo, sem precisar da definição completa, o `#include` pode ir para o `.cpp` — e a dependência passa de pública para privada. A documentação de módulos recomenda exatamente isso.',
      },
      { type: 'h', text: 'O arquivo que registra o módulo' },
      {
        type: 'p',
        text: 'Uma biblioteca só é um módulo para a engine se contiver um registro. Ele é feito por uma macro, em um `.cpp` qualquer do módulo:',
      },
      {
        type: 'code',
        context: 'unreal',
        title: 'Plugins/MyInventory/Source/MyInventory/Private/MyInventoryModule.cpp',
        code: code`
          #include "Modules/ModuleManager.h"

          IMPLEMENT_MODULE(FDefaultModuleImpl, MyInventory);
        `,
        notes: [
          { line: 1, text: 'Header do módulo `Core` que declara a macro abaixo.' },
          { line: 3, text: 'Primeiro argumento: a classe que representa o módulo e pode reagir quando ele é carregado e descarregado. `FDefaultModuleImpl` é uma classe vazia da engine, suficiente quando não há nada a fazer. Segundo argumento: o nome do módulo, sem aspas. A documentação pede que a macro venha depois de todos os `#include`.' },
        ],
      },
      {
        type: 'p',
        text:
          'No módulo principal de um jogo, o template usa uma variante, `IMPLEMENT_PRIMARY_GAME_MODULE`, que também recebe o nome do jogo. A regra está na página [Gameplay Modules](' +
          epicDoc('gameplay-modules-in-unreal-engine') +
          '): ao menos um módulo do jogo é registrado com ela, e os demais com `IMPLEMENT_GAME_MODULE`. O exemplo da página é abreviado; abra o `.cpp` do seu projeto que tem o nome do módulo e confira a lista de argumentos que o template gerou.',
      },
      { type: 'h', text: 'Runtime e Editor' },
      {
        type: 'p',
        text: 'Nem todo código faz parte do jogo. Uma janela personalizada do editor, um validador de assets, um importador: isso só deve existir dentro do Unreal Editor. Esse código vai para um **módulo separado**, declarado no `.uproject` com `"Type": "Editor"`, que pode depender dos módulos de editor da engine. O módulo de jogo (`Runtime`) nunca depende dele — a seta aponta sempre do editor para o jogo.',
      },
      {
        type: 'callout',
        tone: 'warning',
        title: 'Dependências em uma só direção',
        text: 'Se `MyGame` depende de `MyInventory`, então `MyInventory` não inclui nada de `MyGame`. Quando dois módulos precisam um do outro, a fronteira está no lugar errado: ou são um módulo só, ou existe um terceiro, mais básico, do qual os dois dependem. O mesmo vale entre jogo e editor: um módulo `Runtime` que dependa de um módulo de editor compila enquanto você trabalha no editor e quebra no dia em que alguém gera o jogo.',
      },
      {
        type: 'check',
        question: {
          id: 'check-public-private',
          kind: 'choice',
          skill: 'trace',
          concepts: ['ue-modules'],
          prompt:
            '`MyGame/Public/EnemyController.h` tem `#include "AIController.h"`, um header do módulo `AIModule` da engine. O módulo `MyGameEditor` depende de `MyGame` e inclui `EnemyController.h`. Em qual lista de `MyGame.Build.cs` deve estar `"AIModule"`?',
          options: [
            { text: '`PublicDependencyModuleNames`', correct: true, why: 'O include está em um header público: todo módulo que incluir `EnemyController.h` vai precisar encontrar `AIController.h`.' },
            { text: '`PrivateDependencyModuleNames`', why: '`MyGame` compilaria, mas `MyGameEditor` falharia ao incluir `EnemyController.h`, sem saber onde está `AIController.h`.' },
            { text: 'Em nenhuma: `AIModule` é da engine e já está disponível.', why: 'Estar instalado não é estar entre as dependências. Cada módulo declara as suas, inclusive as da engine.' },
          ],
          explanation:
            'A lista é decidida pelo lugar do `#include`. Em header de `Public/`, a dependência é pública, porque vaza para quem depende de você.',
        },
      },
    ],
  },

  {
    id: 'modulo-em-cpp',
    title: 'O que isso é em C++ puro',
    kind: 'cpp',
    blocks: [
      {
        type: 'p',
        text: 'Nada do que você viu até aqui é sintaxe nova de C++. Módulos, targets e configurações são construídos com duas ferramentas da aula anterior: **bibliotecas** e **o pré-processador**. Vale ver as duas sem a Unreal em volta.',
      },
      { type: 'h', text: 'Fronteira de biblioteca: a macro de API' },
      {
        type: 'p',
        text: 'Em um build do editor, cada módulo é uma [[dynamic-library|DLL]]. No Windows, uma DLL só expõe os [[symbol|símbolos]] marcados para exportação, e quem os usa precisa marcá-los para importação. O mesmo header é lido dos dois lados, então a marcação tem de mudar conforme quem está compilando. A solução é uma macro que o UBT define de duas formas:',
      },
      {
        type: 'code',
        context: 'pseudo',
        title: 'O que MYGAME_API vale (forma simplificada, MSVC)',
        code: code`
          // Ao compilar os .cpp do próprio módulo MyGame:
          #define MYGAME_API __declspec(dllexport)

          // Ao compilar qualquer outro módulo que inclua um header de MyGame:
          #define MYGAME_API __declspec(dllimport)
        `,
        notes: [
          { line: 2, text: '`#define NOME texto` manda o pré-processador trocar cada ocorrência de `NOME` por `texto`. `__declspec(dllexport)` é uma extensão do MSVC: “publique este símbolo na tabela de exportação da DLL”.' },
          { line: 5, text: 'O mesmo nome, outro texto: “este símbolo será fornecido por outra DLL”. Você nunca escreve estas linhas — o UBT as produz para cada módulo. A página [Module API Specifiers](' + epicDoc('module-api-specifiers-in-unreal-engine') + ') descreve os dois valores. O desafio 1 pede que você as encontre.' },
        ],
      },
      {
        type: 'p',
        text: 'Daí a regra prática da [[module-api-macro|macro de API]]: tudo o que **outro módulo** precisa chamar leva `NOMEDOMODULO_API` na declaração. Sem ela, o header é visível, a compilação passa, e o linker do outro módulo não acha o símbolo — a terceira causa de `LNK2019` da aula anterior. Com ela em tudo, sem critério, a DLL exporta mais do que precisa e o linking fica mais lento. Em um jogo empacotado, o usual é linkar todos os módulos em um único executável; nesse caso a macro se expande para nada.',
      },
      { type: 'h', text: 'Um código-fonte, vários programas' },
      {
        type: 'p',
        text: 'O mesmo `Enemy.cpp` é compilado para o editor, para o jogo de desenvolvimento e para o jogo final — e em cada um deles deve conter coisas diferentes. O mecanismo é a **compilação condicional**: as diretivas `#if` e `#endif` mandam o pré-processador manter ou **remover do texto** tudo o que está entre elas, conforme o valor de uma macro. Este programa é C++ padrão; compile-o e depois troque os valores das duas primeiras macros.',
      },
      {
        type: 'code',
        context: 'cpp-standard',
        title: 'configuracoes.cpp',
        code: code`
          #include <iostream>

          #define WITH_EDITOR 0
          #define UE_BUILD_SHIPPING 1

          int main() {
          #if WITH_EDITOR
              std::cout << "ferramentas de editor\n";
          #endif

          #if !UE_BUILD_SHIPPING
              std::cout << "log de diagnostico\n";
          #endif

              std::cout << "jogo\n";
          }
        `,
        highlight: [7, 9, 11, 13],
        notes: [
          { line: 3, text: 'Aqui as macros são definidas à mão. Na Unreal, quem as define é o UBT, com valores que dependem do target e da configuração que você escolheu compilar.' },
          { line: 7, text: '`#if X` mantém o trecho se `X` for diferente de zero. Com `WITH_EDITOR` valendo 0, a linha 8 **não chega ao compilador**: não é um `if` que deixa de executar, é texto que deixa de existir.' },
          { line: 11, text: '`!` nega a condição: “se **não** for um build Shipping”. É assim que logs e ferramentas de diagnóstico desaparecem do jogo que vai para o jogador.' },
          { line: 15, text: 'Com os valores acima, a translation unit que o compilador recebe contém só esta linha dentro de `main`. A saída é `jogo`.' },
        ],
      },
      {
        type: 'callout',
        tone: 'pitfall',
        title: 'O código removido não é verificado',
        text: 'O compilador nunca vê o que o pré-processador removeu — nem para procurar erros. Um trecho dentro de `#if WITH_EDITOR` pode estar quebrado há semanas sem que ninguém perceba, se todo o time só compila o target do editor… ou o contrário: algo definido só para o editor e usado fora do `#if` compila todos os dias e falha no build do jogo. O segundo exercício desta aula é exatamente esse defeito.',
      },
      {
        type: 'callout',
        tone: 'bridge',
        title: 'Ponte: process.env.NODE_ENV — e onde ela quebra',
        text: 'Você já escreveu `if (process.env.NODE_ENV !== "production")` e deixou o bundler eliminar o bloco. A intenção é a mesma. A diferença: em JavaScript o bloco é código válido que uma otimização remove depois; em C++ a remoção acontece **antes** da compilação, sobre texto. O bloco removido pode nem ser C++ válido para aquela configuração.',
      },
    ],
  },

  {
    id: 'targets-e-configuracoes',
    title: 'Targets e configurações: o que o build produz',
    kind: 'unreal',
    blocks: [
      {
        type: 'p',
        text: 'Um módulo é uma biblioteca; ainda falta dizer que **programa** será montado com as bibliotecas. Essa é a função de um **target**, descrito por um arquivo [[target-cs|.Target.cs]] na raiz de `Source/`. Um projeto C++ novo vem com dois:',
      },
      {
        type: 'code',
        lang: 'csharp',
        context: 'build',
        title: 'Source/MyGameEditor.Target.cs',
        code: code`
          using UnrealBuildTool;
          using System.Collections.Generic;

          public class MyGameEditorTarget : TargetRules
          {
              public MyGameEditorTarget(TargetInfo Target) : base(Target)
              {
                  Type = TargetType.Editor;
                  ExtraModuleNames.Add("MyGame");
              }
          }
        `,
        highlight: [8, 9],
        notes: [
          { line: 4, text: 'A mesma forma do `.Build.cs`, com outra classe base. A regra do nome é documentada: o nome do arquivo (sem a extensão) seguido de `Target`. Para `MyGameEditor.Target.cs`, `MyGameEditorTarget`.' },
          { line: 8, text: 'O tipo do target. `Editor`: o seu código compilado como extensão do Unreal Editor. Em `MyGame.Target.cs`, esta linha diz `TargetType.Game`.' },
          { line: 9, text: 'Os módulos que entram no target. O UBT parte daqui e segue as dependências declaradas nos `.Build.cs`: só é compilado o que estiver nessa cadeia. O template também atribui duas propriedades de versão das regras de build, cujos valores mudam a cada versão da engine.' },
        ],
      },
      {
        type: 'table',
        head: ['Target', 'O que produz', 'Quando você usa'],
        rows: [
          ['**Editor**', 'O seu código como DLLs carregadas pelo Unreal Editor.', 'Todos os dias. É o [[editor-target|target do editor]] que faz o editor enxergar as suas mudanças.'],
          ['**Game**', 'O jogo como executável independente. Precisa de conteúdo *cooked* (assets convertidos para a plataforma final).', 'Para testar e entregar o jogo fora do editor.'],
          ['**Client** / **Server**', 'As duas metades de um jogo multiplayer com servidor dedicado.', 'Só existem se o projeto tiver os arquivos `.Target.cs` correspondentes.'],
        ],
      },
      {
        type: 'p',
        text: 'O target diz **o quê**. A [[build-configuration|configuração de build]] diz **como** compilar: com quanta otimização e com quais ferramentas de diagnóstico embutidas.',
      },
      {
        type: 'table',
        head: ['Configuração', 'Código da engine', 'Código do jogo', 'Para quê'],
        rows: [
          ['**Debug**', 'Sem otimização', 'Sem otimização', 'Depurar a própria engine. Lento.'],
          ['**DebugGame**', 'Otimizado', 'Sem otimização', 'Depurar o **seu** código passo a passo, com a engine rápida.'],
          ['**Development**', 'Otimizado, exceto as otimizações mais demoradas', 'Idem', 'O padrão do dia a dia, e o padrão do editor.'],
          ['**Test**', 'Otimizado', 'Otimizado', 'Shipping com parte dos comandos de console, estatísticas e profiling de volta. Para medir desempenho.'],
          ['**Shipping**', 'Otimizado', 'Otimizado', 'O que o jogador recebe: sem comandos de console, estatísticas nem ferramentas de profiling.'],
        ],
        caption: 'As cinco configurações, segundo a referência de Build Configurations. O target Editor só existe em Debug, DebugGame e Development.',
      },
      {
        type: 'p',
        text: 'No Visual Studio, a caixa **Solution Configurations** mostra as duas escolhas juntas: a primeira palavra é a configuração, a segunda é o target. `Development Editor` é a configuração Development do target Editor. Quando não há segunda palavra — `Development`, `Shipping` —, o target é o **Game**.',
      },
      {
        type: 'callout',
        tone: 'pitfall',
        title: '“Compilou, mas o editor não mudou”',
        text: 'É o erro mais comum de quem começa: a caixa está em `Development`, o build termina com sucesso e o editor continua com o comportamento antigo. Você compilou outro programa — o jogo independente —, com seus próprios object files e binários. O editor carrega os binários de `Development Editor`.',
      },
      {
        type: 'p',
        text: 'Cada combinação de target e configuração é um build separado, com object files e binários próprios: o código é compilado com outras opções e, como você viu na seção anterior, com **outras macros**. É por isso que trocar de `Development Editor` para `Shipping` recompila tudo mesmo sem nenhuma linha alterada. As macros de configuração da engine seguem o padrão do exemplo — `WITH_EDITOR`, `UE_BUILD_SHIPPING`, `UE_BUILD_DEVELOPMENT` e semelhantes. Esses nomes vêm do código-fonte e dos arquivos que o UBT gera: a página de configurações de build descreve as configurações, não as macros. O desafio 1 manda encontrá-las em `Intermediate/Build`.',
      },
      {
        type: 'check',
        question: {
          id: 'check-config-name',
          kind: 'choice',
          skill: 'read',
          concepts: ['ue-build-chain'],
          prompt: 'Você quer depurar passo a passo uma função sua, dentro do editor, sem que a engine fique lenta. Qual entrada da caixa Solution Configurations escolher?',
          options: [
            { text: '`Debug Editor`', why: 'Funciona, mas compila também a engine sem otimização — e, segundo a documentação, exige abrir o editor com a opção `-debug`.' },
            { text: '`DebugGame Editor`', correct: true, why: 'Só o código do jogo fica sem otimização; o target continua sendo o editor.' },
            { text: '`DebugGame`', why: 'Sem a segunda palavra, o target é o Game: você compilaria o jogo independente, não o que o editor carrega.' },
            { text: '`Shipping Editor`', why: 'Não existe: o target Editor só tem Debug, DebugGame e Development.' },
          ],
          explanation: 'Leia sempre as duas palavras: configuração (quanto otimizar e o que embutir) e target (qual programa montar).',
        },
      },
    ],
  },

  {
    id: 'ciclo-de-iteracao',
    title: 'O ciclo de iteração: o que cada mudança exige',
    kind: 'unreal',
    blocks: [
      {
        type: 'p',
        text: 'Com o mapa completo, dá para responder à pergunta que você fará dezenas de vezes por dia: **mudei isto — o que precisa rodar para a mudança valer?** A resposta sai do modelo, não da memória: descubra quais derivados a mudança invalida.',
      },
      {
        type: 'table',
        head: ['Você mudou…', 'O que fica inválido', 'O caminho mais curto'],
        rows: [
          ['O corpo de uma função, em um `.cpp`', 'Um object file e a DLL do módulo.', '[[live-coding|Live Coding]], com o editor aberto.'],
          ['Um header (novo membro, nova função, macro de reflexão)', 'O código gerado pelo UHT, o object file de **toda** translation unit que inclui o header, e a DLL.', 'Live Coding dá conta de boa parte; para mudanças estruturais, muitos times fecham o editor e compilam pela IDE.'],
          ['Um `.Build.cs`, um `.Target.cs` ou a lista de módulos e plugins', 'O plano de build inteiro e os arquivos de projeto da IDE.', 'Fechar o editor, gerar os [[project-files|arquivos de projeto]] e compilar pela IDE.'],
          ['Um `.ini` em `Config/`', 'Nada do build.', 'Reiniciar o editor (ou o jogo): a engine lê a configuração ao iniciar.'],
          ['Um asset em `Content/`', 'Nada do build de C++. O editor atualiza o cache de dados derivados quando precisa.', 'Salvar.'],
          ['A configuração ou o target', 'Nada — mas os derivados da outra combinação podem nem existir.', 'Um build completo, na primeira vez.'],
        ],
      },
      { type: 'h', text: 'Live Coding' },
      {
        type: 'p',
        text: 'O Live Coding recompila o código C++ alterado e aplica o resultado como um *patch* nos binários **com o editor em execução**. Vem habilitado por padrão e é acionado com `Ctrl+Alt+F11`, no editor ou na IDE. Continua sendo compilação e linking de verdade — a diferença é que o resultado é injetado no processo em vez de exigir que você o reinicie. A saída aparece em um console próprio, separado do log do editor, que só se mostra quando um build começa.',
      },
      {
        type: 'list',
        items: [
          '**O que funciona bem:** mudar o corpo de funções. É o caso para o qual a ferramenta existe.',
          '**Mudanças de estrutura** (novas variáveis e funções em uma classe): o Live Coding recria os objetos afetados, recurso que a documentação chama de *Object Reinstancing* e que vem habilitado por padrão. Sem ele, a documentação avisa que mudanças grandes se comportam de forma imprevisível.',
          '**Uma armadilha documentada:** valores iniciais atribuídos no *construtor* de uma classe (o código que inicializa cada objeto novo, assunto da aula de classes), em um `.cpp`, não são atualizados nos objetos que **já existem**. Faz sentido: o construtor deles já rodou. A mesma página observa que, quando o valor é alterado no header, a mudança aparece. Na dúvida, reinicie o editor.',
          '**Onde não existe:** consoles e plataformas móveis.',
        ],
      },
      {
        type: 'callout',
        tone: 'unreal',
        title: 'Hot Reload',
        text: 'Antes do Live Coding, o mecanismo era o [[hot-reload|Hot Reload]]. A documentação do Live Coding diz que ele ainda existe como alternativa — é o que o editor usa quando o Live Coding está desabilitado — e que o Live Coding é mais rápido e flexível. Você vai encontrá-lo em tutoriais antigos, muitas vezes acompanhado de relatos de assets com problemas depois de uma recarga; são relatos de comunidade, não documentação. Prefira o Live Coding e, na dúvida sobre o estado do editor depois de uma mudança grande, feche-o e compile pela IDE.',
      },
      {
        type: 'p',
        text: 'Com o editor aberto, as DLLs dos seus módulos estão em uso por ele. Por isso há dois caminhos, e eles não se misturam: **com o editor aberto**, Live Coding; **para um build completo pela IDE**, editor fechado.',
      },
      { type: 'h', text: 'Onde ler os erros' },
      {
        type: 'list',
        items: [
          '**No Visual Studio, a janela Output — não a Error List.** A própria documentação de configuração do Visual Studio recomenda isso: a Error List mistura erros reais com erros derivados e com falsos positivos do IntelliSense. A saída do build é o que o compilador e o linker realmente disseram, na ordem em que disseram.',
          '**O primeiro erro, não o último.** Um erro em um header aparece de novo em cada translation unit que o inclui. Corrija o primeiro e compile outra vez.',
          '**O prefixo.** `C…` com arquivo e linha: compilador. `LNK…` com `.obj` e símbolo: linker. Agora há um terceiro emissor: mensagens do próprio UBT e do UHT, antes de qualquer compilação, quando o erro está em um `.Build.cs` ou em uma macro de reflexão.',
          '**O log do editor**, em `Saved/Logs/`, quando o problema acontece ao carregar o projeto ou durante o jogo.',
        ],
      },
    ],
  },

  {
    id: 'blueprint',
    title: 'Onde ficam os Blueprints nesse mapa',
    kind: 'blueprint',
    blocks: [
      {
        type: 'p',
        text: 'Um Blueprint é um **asset**: um arquivo `.uasset` dentro da [[content-folder|pasta Content]]. Ele não passa pelo UBT, pelo compilador de C++ nem pelo linker. Quem o compila é o editor, e o resultado fica guardado no próprio arquivo. Isso o coloca em um lugar curioso do mapa: é **fonte** (alguém o escreveu, nada o recria), mas é **binário** e depende de um **derivado** para funcionar.',
      },
      {
        type: 'table',
        head: ['', 'Classe C++', 'Blueprint'],
        rows: [
          ['Onde mora', '`Source/<Módulo>/`, em arquivos de texto', '`Content/`, em um `.uasset` binário'],
          ['Quem compila', 'UBT → UHT → compilador → linker', 'O editor, ao salvar ou compilar o Blueprint'],
          ['Ciclo de iteração', 'Live Coding ou build pela IDE', 'Imediato, dentro do editor'],
          ['Diff e merge', 'Texto: funcionam', 'Não há merge: uma pessoa por vez em cada asset'],
          ['Depende de', 'Módulos declarados no `.Build.cs`', 'Classes C++ registradas pelos módulos carregados'],
        ],
      },
      {
        type: 'p',
        text: 'A última linha é a que liga os dois mundos. Um Blueprint derivado de uma classe C++ guarda uma **referência por nome** a ela, no mesmo formato que você viu no `.ini`: `/Script/NomeDoModulo.NomeDaClasse`. Três consequências práticas:',
      },
      {
        type: 'list',
        items: [
          'Se a DLL do módulo não carrega — o primeiro tropeço da aula —, os Blueprints que derivam das classes dele não têm de onde herdar. Por isso o editor insiste em recompilar antes de abrir.',
          'Renomear um módulo ou uma classe C++ quebra todos os assets que os referenciam. A engine tem um mecanismo de redirecionamento para isso (*Core Redirects*), que fica para uma aula posterior; por enquanto, saiba que renomear não é gratuito.',
          'Quem trabalha só com Blueprints — designers, artistas — precisa dos **binários** dos módulos C++, mas não precisa compilar. É a origem da prática de distribuir binários do editor prontos para parte do time.',
        ],
      },
      {
        type: 'callout',
        tone: 'unreal',
        title: 'Projeto “só Blueprint” é um projeto sem Source/',
        text: 'Um projeto criado sem C++ não tem `Source/`, nem `Modules` no `.uproject`, nem solução. No momento em que você acrescenta a primeira classe C++, o editor cria tudo isso — e o projeto passa a exigir um compilador de quem quiser abri-lo a partir da fonte.',
      },
    ],
  },

  {
    id: 'diagnostico',
    title: 'Diagnóstico: do sintoma à pasta',
    kind: 'debug',
    blocks: [
      {
        type: 'p',
        text: 'Os problemas desta camada raramente são de lógica. Quase sempre são um **derivado desatualizado** ou uma **regra de build que não diz o que você pensa**. A tabela cobre os que você vai encontrar primeiro.',
      },
      {
        type: 'table',
        head: ['Sintoma', 'Causa mais provável', 'Como confirmar'],
        rows: [
          [
            'Ao abrir o projeto: módulos ausentes ou compilados com outra versão.',
            '`Binaries/` não existe ou é antiga: clone novo, pull com mudanças de C++, troca de versão da engine.',
            'Compile `Development Editor` pela IDE. Se o rebuild oferecido pelo diálogo falhar, é na IDE que você verá o erro real.',
          ],
          [
            '`C1083` ao incluir header de outro módulo.',
            'Falta o módulo no `.Build.cs` — ou o header está em `Private/` do outro módulo.',
            'Localize o arquivo no disco: a qual módulo pertence, e em qual pasta está?',
          ],
          [
            '`LNK2019` para símbolo de outro módulo.',
            'Dependência não declarada (o header chegou por outra via), ou a declaração não tem a macro `_API`.',
            'O símbolo da mensagem pertence a qual módulo? Ele está no seu `.Build.cs`? A declaração tem `MODULO_API`?',
          ],
          [
            'O build passa e o editor não mostra a mudança.',
            'Foi compilado `Development` (target Game), não `Development Editor`.',
            'Leia a caixa Solution Configurations.',
          ],
          [
            'A IDE sublinha de vermelho o que compila.',
            'Arquivos de projeto desatualizados: o IntelliSense trabalha com uma cópia das regras feita quando eles foram gerados.',
            'O build passa na janela Output? Então gere os arquivos de projeto de novo.',
          ],
          [
            'Funciona no editor, falha ao compilar o jogo.',
            'Código de editor em módulo `Runtime`: algo usado fora de `#if WITH_EDITOR`, ou dependência de um módulo de editor.',
            'Compile o target Game (`Development`) localmente antes de enviar mudanças desse tipo.',
          ],
          [
            'Mudei um `.ini` em `Config/` e nada aconteceu.',
            'O editor não foi reiniciado, ou um valor local mais específico em `Saved/Config/` está por cima.',
            'Reinicie. Persistindo, procure a mesma chave em `Saved/Config/`.',
          ],
        ],
      },
      {
        type: 'callout',
        tone: 'warning',
        title: 'Apagar Intermediate não é diagnóstico',
        text: '“Apaga `Binaries` e `Intermediate` e compila de novo” resolve, de fato, uma classe de problemas: derivados inconsistentes depois de trocar de branch ou de versão da engine. Mas custa um build completo e **não ensina nada**. Use quando tiver motivo para suspeitar dos derivados — não como primeiro reflexo diante de um erro que tem arquivo, linha e mensagem.',
      },
    ],
  },

  {
    id: 'industria',
    title: 'Em um time: custo e convenções',
    kind: 'industry',
    blocks: [
      {
        type: 'p',
        text: 'Em um projeto solo, a organização em módulos parece burocracia. Em um time com dezenas de engenheiros, ela é o que mantém o tempo de build — e portanto o ritmo do time — sob controle. O que muda quando o projeto cresce:',
      },
      {
        type: 'callout',
        tone: 'cost',
        title: 'O custo de uma dependência pública',
        text: 'Uma dependência pública transforma os headers de outro módulo em parte da **sua** interface. Quando um deles muda, recompila-se não só o seu módulo, mas todos os que dependem de você. Multiplique pelo número de pessoas que compilam várias vezes por dia. Por isso a recomendação da documentação — dependências privadas sempre que possível, com forward declarations nos headers — é tratada como regra de revisão de código em muitos times.',
      },
      {
        type: 'list',
        items: [
          '**Fronteiras de módulo são decisões de arquitetura.** Um módulo por sistema com interface estável (inventário, diálogo, save game) permite que um time trabalhe nele sem recompilar o resto — e deixa explícito quem pode depender de quem.',
          '**Código de editor separado desde o primeiro dia.** Ferramentas internas crescem; extraí-las de um módulo `Runtime` depois custa muito mais do que criar o módulo `Editor` no começo.',
          '**Controle de versão pensado para binários.** Estúdios AAA usam majoritariamente Perforce, que permite travar um asset enquanto alguém o edita; projetos em Git usam Git LFS para os arquivos de `Content/`. Em ambos, a lista do que ignorar é a coluna da direita da primeira figura.',
          '**Cache de dados derivados compartilhado.** Em vez de cada máquina reprocessar todos os assets, o time aponta o [[derived-data-cache|DDC]] para um armazenamento comum. É configuração de infraestrutura, não algo que se resolve pelo repositório.',
          '**Builds automatizados de todos os targets.** O servidor de build compila também o target Game e a configuração Shipping a cada mudança, justamente porque ninguém faz isso na própria máquina no dia a dia.',
        ],
      },
      {
        type: 'callout',
        tone: 'english',
        title: 'Vocabulário de trabalho',
        text: 'Expressões que você vai ler e ouvir em um time que trabalha em inglês:',
        items: [
          '**clean build** / **full rebuild** — compilar tudo do zero, descartando os intermediários. Oposto de **incremental build**.',
          '**generate project files** — gerar de novo a solução da IDE a partir das regras de build.',
          '**“Did you build the editor target?”** — a primeira pergunta quando uma mudança “não aparece”.',
          '**module dependency**, **public/private dependency** — termos exatos para o conteúdo do `.Build.cs`.',
          '**editor-only code**, **stripped in Shipping** — código que existe só no editor; código removido do build final.',
          '**“You broke the build.”** — sua mudança não compila em algum target ou configuração. Costuma vir do servidor de build, com o log em anexo.',
          '**stale binaries**, **nuke Intermediate** — binários desatualizados; apagar os intermediários para forçar a reconstrução.',
        ],
      },
    ],
  },
];
