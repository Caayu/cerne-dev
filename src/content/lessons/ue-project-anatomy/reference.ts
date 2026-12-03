import type { Flashcard, GlossaryTerm, Mistake, Reference } from '../../schema';
import { code } from '../../helpers';
import { epicDoc, epicDocs } from '../../baseline';

export const mistakes: Mistake[] = [
  {
    title: 'Versionar pastas derivadas',
    symptom: 'O primeiro commit tem milhares de arquivos e gigabytes; a cada pull, conflitos em arquivos que ninguém editou.',
    cause: 'O repositório foi criado sem lista de arquivos ignorados, e `Intermediate/`, `Binaries/`, `Saved/` e `DerivedDataCache/` entraram junto com a fonte.',
    fix: 'Ignore tudo o que uma ferramenta reconstrói ou que é estado da sua máquina. Se já foi commitado, remova do índice (`git rm -r --cached`) além de acrescentar ao `.gitignore`.',
    code: {
      lang: 'text',
      context: 'config',
      title: '.gitignore (o mínimo para um projeto Unreal)',
      code: code`
        Binaries/
        Intermediate/
        DerivedDataCache/
        Saved/
        .vs/
        *.sln
      `,
    },
  },
  {
    title: 'Compilar o target errado',
    symptom: 'O build termina com sucesso e o editor continua com o comportamento antigo.',
    cause: 'A caixa Solution Configurations estava em `Development` (target Game). O editor carrega os binários de `Development Editor`.',
    fix: 'Leia as duas palavras da configuração antes de compilar. Para o dia a dia: `Development Editor`, ou `DebugGame Editor` quando for depurar o seu código.',
  },
  {
    title: 'Colocar toda dependência na lista pública',
    symptom: 'Nada quebra. Os builds do time ficam mais lentos a cada mês, e mudar um header de um módulo recompila módulos sem relação com ele.',
    cause: '`PublicDependencyModuleNames` foi usada por padrão, propagando os headers de cada dependência para todos os módulos acima.',
    fix: 'Comece pela lista privada. Promova a pública apenas quando um header de `Public/` precisar incluir headers do outro módulo — e verifique antes se uma forward declaration não resolve.',
  },
  {
    title: 'Tratar a solução do Visual Studio como fonte',
    symptom: 'Um arquivo acrescentado “pelo Visual Studio” some, ou uma opção de compilação alterada nas propriedades do projeto não tem efeito nenhum no build.',
    cause: 'A solução e os `.vcxproj` são gerados pelo UBT e sobrescritos a cada geração. O build não lê as propriedades de projeto da IDE.',
    fix: 'Arquivos novos vão para as pastas do módulo no disco; opções de build vão para o `.Build.cs` ou o `.Target.cs`. Depois, gere os arquivos de projeto de novo.',
  },
  {
    title: 'Código de editor em módulo Runtime',
    symptom: 'Tudo funciona por semanas; o build do jogo (target Game ou Shipping) falha com nomes não declarados ou módulos inexistentes.',
    cause: 'O módulo de jogo depende de um módulo do editor, ou usa fora de `#if WITH_EDITOR` algo que só existe no editor. O target Editor, o único que o time compila no dia a dia, aceita.',
    fix: 'Código de ferramenta vai para um módulo de tipo `Editor`. O pouco que precisar ficar no módulo de jogo fica sob `#if WITH_EDITOR` — definição **e** usos. Compile o target Game antes de enviar mudanças assim.',
    code: {
      context: 'cpp-standard',
      title: 'O defeito, em miniatura',
      code: code`
        #if WITH_EDITOR
        int selectedActorCount() { return 3; }
        #endif

        int spawnBudget() {
            return 10 + selectedActorCount();
        }
      `,
      highlight: [6],
    },
  },
  {
    title: 'Diagnosticar pela Error List',
    symptom: 'Dezenas de erros listados, muitos em arquivos que você não tocou; corrigir os do topo da lista não muda nada.',
    cause: 'A Error List reordena as mensagens e mistura a saída do build com diagnósticos do IntelliSense, que trabalha com arquivos de projeto possivelmente desatualizados.',
    fix: 'Use a janela Output, como recomenda a documentação de configuração do Visual Studio, e trate o **primeiro** erro. Os seguintes costumam ser consequência dele.',
  },
  {
    title: 'Alcançar a pasta Private de outro módulo',
    symptom: 'Um `#include` com caminho relativo cheio de `../`, ou uma entrada em `PrivateIncludePaths` apontando para dentro de outro módulo.',
    cause: 'O header necessário está em `Private/` do outro módulo, e contornar a fronteira pareceu mais rápido do que discutir a interface.',
    fix: 'Se outro módulo precisa do header, ele faz parte da interface: mova-o para `Public/` (e exporte com a macro de API o que for chamado). Se não deveria fazer parte, o desenho está pedindo outra coisa — uma função pública que encapsule o uso.',
  },
];

export const summary: string[] = [
  'Todo arquivo do projeto é **fonte** (escrito por pessoas), **derivado** (produzido por ferramenta a partir da fonte) ou **estado local**. Versiona-se a fonte; o resto, cada máquina reconstrói.',
  'Fonte: `.uproject`, `Source/`, `Config/`, `Content/`, `Plugins/`. Derivado ou local: `Binaries/`, `Intermediate/`, `DerivedDataCache/`, `Saved/`, a solução `.sln`.',
  'O **módulo** é a unidade de compilação e de linking da Unreal: um diretório com um `.Build.cs`, que vira uma biblioteca.',
  'Citar um módulo no `.Build.cs` faz duas coisas: abre a pasta `Public/` dele para os seus includes e entrega a biblioteca dele ao linker. Faltando, o sintoma é `C1083` ou `LNK2019`.',
  '`Public/` e `Private/` decidem o que o módulo oferece; dependência pública ou privada decide para quem a sua dependência se propaga. Prefira a privada.',
  'O **target** (`.Target.cs`) diz qual programa montar — Editor, Game, Client, Server; a **configuração** diz como compilar — Debug, DebugGame, Development, Test, Shipping. `Development Editor` é o par do dia a dia.',
  'Cada par target/configuração é um build separado, com macros diferentes (`WITH_EDITOR`, `UE_BUILD_SHIPPING`): o mesmo código-fonte vira programas diferentes por compilação condicional.',
  'Para saber o que uma mudança exige, pergunte quais derivados ela invalida: corpo de `.cpp` → um object file e a DLL; header → UHT e todas as TUs que o incluem; `.Build.cs` → o plano de build e os arquivos de projeto; `.ini` → nada, só reiniciar.',
  'Live Coding compila e linka de verdade, e aplica o resultado no editor em execução. Leia erros na janela Output, começando pelo primeiro.',
];

export const flashcards: Flashcard[] = [
  {
    id: 'f-source-derived',
    front: 'Qual pergunta decide se um arquivo de um projeto Unreal vai para o controle de versão?',
    back: 'Quem o produz. Se foi uma pessoa (mesmo por meio do editor), é fonte e é versionado. Se uma ferramenta o reconstrói a partir da fonte, ou se é estado da máquina, fica de fora.',
    concepts: ['ue-project-layout'],
  },
  {
    id: 'f-derived-folders',
    front: 'Quais pastas de um projeto Unreal podem ser apagadas, e quanto custa cada uma?',
    back: '`Binaries/`: um build. `Intermediate/`: um build completo e gerar de novo os arquivos de projeto. `DerivedDataCache/`: tempo de carga, com os assets reprocessados. `Saved/`: logs, autosaves e preferências locais.',
    concepts: ['ue-project-layout'],
  },
  {
    id: 'f-sln',
    front: 'O que é o arquivo `.sln` em um projeto Unreal?',
    back: 'Um derivado: a visão do projeto para a IDE, gerada pelo UBT a partir dos `.Target.cs` e `.Build.cs`. O build não o consulta.',
    concepts: ['ue-project-layout', 'ue-build-chain'],
  },
  {
    id: 'f-module',
    front: 'O que é um módulo na Unreal?',
    back: 'Um diretório em `Source/` com um arquivo `Nome.Build.cs`. Seus arquivos são compilados juntos e linkados em uma biblioteca — uma DLL por módulo, em builds do editor.',
    concepts: ['ue-modules'],
  },
  {
    id: 'f-build-cs-effects',
    front: 'Quais são os dois efeitos de citar um módulo no `.Build.cs`?',
    back: '(1) A pasta `Public/` dele entra nos caminhos de include do seu módulo. (2) A biblioteca dele é entregue ao linker. Sem o primeiro: `C1083`. Sem o segundo: `LNK2019`.',
    concepts: ['ue-modules', 'linking'],
  },
  {
    id: 'f-public-private-dep',
    front: 'Dependência pública × privada: como decidir?',
    back: 'Pelo lugar do `#include`. Se um header de `Public/` inclui headers do outro módulo, é pública (e se propaga a quem depende de você). Se só arquivos `.cpp` incluem, é privada — a preferida.',
    concepts: ['ue-modules'],
  },
  {
    id: 'f-public-private-folders',
    front: 'As pastas `Public/` e `Private/` de um módulo têm relação com `public:` e `private:` de uma classe?',
    back: 'Nenhuma. As pastas controlam quais **arquivos** outros módulos podem incluir. As palavras-chave controlam o acesso a membros de uma classe.',
    concepts: ['ue-modules'],
  },
  {
    id: 'f-config-name',
    front: 'Como ler `DebugGame Editor` na caixa Solution Configurations?',
    back: 'Primeira palavra: configuração (DebugGame — o seu código sem otimização, a engine otimizada). Segunda: target (Editor). Sem segunda palavra, o target é o Game.',
    concepts: ['ue-build-chain'],
  },
  {
    id: 'f-targets',
    front: 'Target Editor × target Game: o que cada um produz?',
    back: 'Editor: o seu código como DLLs carregadas pelo Unreal Editor. Game: o jogo como executável independente, que precisa de conteúdo cooked. São builds separados, com binários próprios.',
    concepts: ['ue-build-chain'],
  },
  {
    id: 'f-conditional',
    front: 'O que `#if WITH_EDITOR … #endif` faz com o código entre as duas diretivas?',
    back: 'Quando a macro vale 0, o pré-processador **remove o texto** antes da compilação. O compilador nunca o vê — nem para apontar erros.',
    concepts: ['ue-build-chain', 'preprocessor'],
  },
  {
    id: 'f-what-rebuilds',
    front: 'Mudar um header × mudar o corpo de uma função em um `.cpp`: o que cada um invalida?',
    back: 'Corpo em `.cpp`: um object file e a DLL do módulo. Header: o código gerado pelo UHT, o object file de toda translation unit que o inclui, e a DLL.',
    concepts: ['ue-iteration-loop', 'ue-build-chain'],
  },
  {
    id: 'f-live-coding',
    front: 'O que o Live Coding faz, e qual é a armadilha documentada?',
    back: 'Recompila o código alterado e aplica um patch aos binários com o editor rodando (`Ctrl+Alt+F11`). Valores iniciais definidos no construtor, em um `.cpp`, não são atualizados nos objetos que já existem.',
    concepts: ['ue-iteration-loop'],
  },
];

export const glossary: GlossaryTerm[] = [
  {
    id: 'uproject',
    term: '.uproject',
    pt: 'descritor de projeto',
    definition: 'Arquivo JSON na raiz do projeto que o identifica para a engine: versão associada, módulos C++ do projeto e plugins habilitados. É o que o editor abre e o ponto de partida do UBT.',
    usage: 'Double-click the .uproject file to open the project in the editor.',
    see: ['module', 'plugin'],
  },
  {
    id: 'module',
    term: 'Module',
    pt: 'módulo',
    definition: 'A unidade de organização, compilação e linking do código na Unreal: um diretório com um arquivo `.Build.cs`, compilado em uma biblioteca. A engine e os jogos são conjuntos de módulos.',
    usage: 'That class lives in the AIModule module, so you need to add it to your dependencies.',
    see: ['build-cs', 'public-private-folders', 'module-api-macro'],
  },
  {
    id: 'build-cs',
    term: '.Build.cs',
    pt: 'regras do módulo',
    definition: 'Arquivo C# com as regras de build de um módulo: uma classe derivada de `ModuleRules` que declara, principalmente, de quais outros módulos ele depende, de forma pública ou privada.',
    usage: 'You forgot to add UMG to PrivateDependencyModuleNames in your Build.cs.',
    aliases: ['Build.cs', 'module rules'],
    see: ['module', 'target-cs', 'ubt'],
  },
  {
    id: 'target-cs',
    term: '.Target.cs',
    pt: 'regras do target',
    definition: 'Arquivo C# que descreve um target — um programa a ser montado: seu tipo (Game, Editor, Client, Server, Program) e os módulos de partida. Fica na raiz de `Source/`.',
    usage: 'We need a Server target, so add a MyGameServer.Target.cs.',
    aliases: ['Target.cs', 'target rules'],
    see: ['editor-target', 'build-configuration'],
  },
  {
    id: 'build-configuration',
    term: 'Build configuration',
    pt: 'configuração de build',
    definition: 'O modo como o código é compilado: nível de otimização e ferramentas de diagnóstico embutidas. As cinco da Unreal são Debug, DebugGame, Development, Test e Shipping.',
    usage: 'The crash only reproduces in a Shipping build.',
    see: ['target-cs', 'editor-target'],
  },
  {
    id: 'editor-target',
    term: 'Editor target',
    pt: 'target do editor',
    definition: 'O target que compila o código do projeto como bibliotecas carregadas pelo Unreal Editor. É o que precisa ser compilado para o editor refletir mudanças de C++; existe apenas nas configurações Debug, DebugGame e Development.',
    usage: 'Make sure you built Development Editor, not just Development.',
    see: ['target-cs', 'build-configuration'],
  },
  {
    id: 'live-coding',
    term: 'Live Coding',
    definition: 'Sistema que recompila o código C++ alterado e aplica um patch aos binários enquanto o editor está em execução, sem reiniciá-lo. Habilitado por padrão; atalho `Ctrl+Alt+F11`.',
    usage: 'Just hit Ctrl+Alt+F11 — Live Coding will patch it in.',
    see: ['hot-reload'],
  },
  {
    id: 'hot-reload',
    term: 'Hot Reload',
    definition: 'Mecanismo anterior ao Live Coding para recarregar código C++ com o editor aberto. Ainda existe como alternativa, mas o Live Coding é o caminho padrão.',
    usage: 'Don’t trust Hot Reload after changing a header; restart the editor.',
    see: ['live-coding'],
  },
  {
    id: 'intermediate-folder',
    term: 'Intermediate',
    pt: 'pasta de intermediários',
    definition: 'Pasta com os arquivos temporários do build: código gerado pelo UHT, object files e arquivos de projeto da IDE. Pode ser apagada e reconstruída, ao custo de um build completo.',
    usage: 'Try deleting Intermediate and Binaries and regenerating project files.',
    see: ['project-files', 'object-file', 'uht'],
  },
  {
    id: 'derived-data-cache',
    term: 'Derived Data Cache',
    pt: 'cache de dados derivados',
    definition: 'Cache das versões já processadas dos assets para a plataforma em uso (shaders compilados, texturas comprimidas). Sem ele, o editor reprocessa os assets ao carregá-los, o que aumenta muito os tempos de carga.',
    usage: 'The first launch is slow because the DDC is cold.',
    aliases: ['DDC'],
    see: ['content-folder'],
  },
  {
    id: 'plugin',
    term: 'Plugin',
    definition: 'Pacote de código e conteúdo com descritor próprio (`.uplugin`) e a mesma estrutura de pastas de um projeto. Pode conter um ou mais módulos e é habilitado por projeto no `.uproject`.',
    usage: 'The inventory system ships as a plugin so other projects can reuse it.',
    see: ['module', 'uproject'],
  },
  {
    id: 'project-files',
    term: 'Project files',
    pt: 'arquivos de projeto',
    definition: 'A solução e os arquivos de projeto da IDE (`.sln`, `.vcxproj`), gerados pelo UBT a partir dos `.Target.cs` e `.Build.cs`. Servem à navegação e ao IntelliSense; o build não depende deles.',
    usage: 'I added a module — regenerate your project files.',
    see: ['ubt', 'intermediate-folder'],
  },
  {
    id: 'config-ini',
    term: 'Config (.ini)',
    pt: 'arquivos de configuração',
    definition: 'Arquivos de texto em `Config/` com as configurações do projeto, lidos pela engine ao iniciar. Os valores do projeto sobrepõem os da engine. Não passam por nenhuma etapa de compilação.',
    usage: 'That default is set in DefaultEngine.ini, not in code.',
  },
  {
    id: 'public-private-folders',
    term: 'Public / Private folders',
    pt: 'pastas Public e Private',
    definition: 'Subpastas de um módulo que controlam a visibilidade dos arquivos: headers em `Public/` podem ser incluídos por outros módulos; o que está em `Private/` é interno. Não têm relação com os especificadores de acesso de classes.',
    usage: 'Move that header to Public if other modules need to include it.',
    see: ['module', 'header-file'],
  },
  {
    id: 'module-api-macro',
    term: 'Module API macro',
    pt: 'macro de API do módulo',
    definition: 'Macro de nome `NOMEDOMODULO_API`, definida pelo UBT, que marca uma declaração para exportação quando o próprio módulo é compilado e para importação quando outro módulo a usa. Necessária para símbolos que atravessam a fronteira de uma DLL.',
    usage: 'The linker can’t find it because the class is missing MYGAME_API.',
    aliases: ['MYGAME_API', '_API'],
    see: ['dynamic-library', 'symbol', 'module'],
  },
  {
    id: 'content-folder',
    term: 'Content',
    pt: 'pasta de conteúdo',
    definition: 'Pasta com os assets do projeto (mapas, Blueprints, materiais, meshes), em arquivos binários `.uasset` e `.umap` gravados pelo editor. A engine se refere a ela pelo caminho `/Game/`.',
    usage: 'Blueprints live under Content, so they don’t go through the C++ build.',
    see: ['derived-data-cache'],
  },
];

export const references: Reference[] = [
  { title: 'Unreal Engine Directory Structure', url: epicDocs.directoryStructure, source: 'Epic', note: 'O papel de cada pasta da engine e do projeto; a origem das afirmações sobre `Intermediate` e `Saved`.' },
  { title: 'Unreal Engine Modules', url: epicDocs.modules, source: 'Epic', note: 'Estrutura de um módulo, pastas Public/Private, dependências e o registro com `IMPLEMENT_MODULE`.' },
  { title: 'Module Properties', url: epicDocs.moduleProperties, source: 'Epic', note: 'Todas as propriedades que um `.Build.cs` pode definir.' },
  { title: 'Gameplay Modules', url: epicDoc('gameplay-modules-in-unreal-engine'), source: 'Epic', note: 'Módulos de jogo como DLLs e o registro com `IMPLEMENT_PRIMARY_GAME_MODULE`.' },
  { title: 'Module API Specifiers', url: epicDoc('module-api-specifiers-in-unreal-engine'), source: 'Epic', note: 'O que a macro `MODULO_API` vale em cada situação de compilação.' },
  { title: 'Configuration Files', url: epicDoc('configuration-files-in-unreal-engine'), source: 'Epic', note: 'A sintaxe `[/Script/Modulo.Classe]`, a hierarquia de arquivos `.ini` e o exemplo de `GameMapsSettings`.' },
  { title: 'Core Redirects', url: epicDoc('core-redirects-in-unreal-engine'), source: 'Epic', note: 'O mecanismo para renomear classes, propriedades e funções sem quebrar assets.' },
  { title: 'FProjectDescriptor', url: epicDoc('API/Runtime/Projects/FProjectDescriptor'), source: 'Epic', note: 'Referência da API: os campos de um `.uproject` (`FileVersion`, `EngineAssociation`, `Modules`, `Plugins`).' },
  { title: 'Unreal Build Tool Target Reference', url: epicDocs.targets, source: 'Epic', note: 'Tipos de target e propriedades de um `.Target.cs`.' },
  { title: 'Build Configurations Reference', url: epicDocs.buildConfigurations, source: 'Epic', note: 'As cinco configurações, os targets e a tabela de combinações válidas.' },
  { title: 'Unreal Build Tool', url: epicDocs.unrealBuildTool, source: 'Epic' },
  { title: 'Unreal Header Tool', url: epicDocs.unrealHeaderTool, source: 'Epic', note: 'As duas fases da compilação: geração de código e compilação.' },
  { title: 'Using Live Coding', url: epicDocs.liveCoding, source: 'Epic', note: 'O que o Live Coding atualiza, o que não atualiza, e a relação com o Hot Reload.' },
  { title: 'Setting Up Visual Studio', url: epicDocs.setupVisualStudio, source: 'Epic', note: 'Inclui a recomendação de ler erros na janela Output.' },
  { title: 'Conditional inclusion', url: 'https://en.cppreference.com/w/cpp/preprocessor/conditional', source: 'cppreference', note: 'A definição formal de `#if`, `#else` e `#endif`.' },
  { title: 'Fatal Error C1083', url: 'https://learn.microsoft.com/en-us/cpp/error-messages/compiler-errors-1/fatal-error-c1083', source: 'Compilador', note: 'As causas catalogadas pela Microsoft para “cannot open include file”.' },
];
