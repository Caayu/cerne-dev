import type { Flashcard, GlossaryTerm, Inline, Reference } from '../../schema';
import { epicDoc, epicDocs } from '../../baseline';

export const summary: Inline[] = [
  'Um **Actor** é um contêiner com identidade e ciclo de vida. O que ele mostra, onde está e o que sabe fazer vêm dos **componentes** que possui. Capacidades compartilhadas por classes sem parentesco são componentes, não classes base.',
  'Tudo que começa com `U` ou `A` é um **UObject**: nasce por `CreateDefaultSubobject` (em construtores), `NewObject` (em runtime) ou `SpawnActor` (Actors), nunca por `new`, e tem a memória gerenciada pela engine.',
  'O Actor não guarda posição: seu transform é o do **RootComponent**. Componentes de cena formam uma árvore de attachment; componentes de lógica pertencem ao Actor sem entrar nela.',
  'Há três degraus: `UActorComponent` (ciclo de vida), `USceneComponent` (+ transform), `UPrimitiveComponent` (+ geometria). Escolha o mais baixo que resolve.',
  'Cada componente de cena guarda um transform **relativo**; o de **mundo** é calculado aplicando escala, rotação e translação de cada pai. Mover um pai move a subárvore inteira.',
  'O construtor roda para o **CDO**, sem mundo, e antes dos valores por instância. Nele só cabem estrutura e defaults. Gameplay começa em `BeginPlay` e termina em `EndPlay`, o único ponto comum a todas as formas de saída.',
  '`Destroy()` tira o Actor do jogo na hora; a memória é liberada depois, pelo garbage collector. Entre um momento e outro, use `IsValid`.',
  'Ponteiros para UObjects guardados como membros levam `UPROPERTY` e `TObjectPtr`: é o que os torna visíveis para a engine. Overrides de ciclo de vida chamam `Super`.',
  'Tick é pago por objeto e por frame, mesmo vazio. Desligue-o por padrão, ligue-o só enquanto houver atualização contínua e meça com `stat unit`, `stat game` e `dumpticks`.',
];

export const flashcards: Flashcard[] = [
  {
    id: 'f-actor-vs-component',
    front: 'Qual é a diferença de papel entre um Actor e um Component?',
    back: 'O Actor é o que existe no nível: identidade, ciclo de vida e posse. O Component é uma capacidade que um Actor carrega (mesh, luz, vida, movimento). Um componente não existe sem um Actor dono.',
    concepts: ['actor-model', 'component-composition'],
  },
  {
    id: 'f-three-doors',
    front: 'Quais são as três formas de criar um UObject, e onde cada uma se usa?',
    back: '`CreateDefaultSubobject<T>` só em construtores; `NewObject<T>` em runtime, para o que não é Actor; `SpawnActor<T>` em runtime, para Actors. Nunca `new`.',
    concepts: ['uobject-basics'],
  },
  {
    id: 'f-prefixes',
    front: 'O que os prefixos `U`, `A`, `F`, `T` e `E` dizem sobre um tipo da Unreal?',
    back: '`U`: deriva de UObject. `A`: deriva de AActor. `F`: struct ou classe comum de C++. `T`: template. `E`: enum. Só `U` e `A` são gerenciados pelo garbage collector.',
    concepts: ['uobject-basics'],
  },
  {
    id: 'f-actor-location',
    front: 'Onde fica armazenada a posição de um Actor?',
    back: 'No RootComponent. `AActor` não guarda transform; `GetActorLocation()` consulta a raiz e devolve o vetor zero se não houver uma.',
    concepts: ['actor-model'],
  },
  {
    id: 'f-three-families',
    front: 'Quais são as três famílias de componentes e o que cada uma acrescenta?',
    back: '`UActorComponent`: dono e ciclo de vida, sem transform. `USceneComponent`: acrescenta transform e attachment. `UPrimitiveComponent`: acrescenta geometria para renderizar e colidir.',
    concepts: ['component-composition'],
  },
  {
    id: 'f-compose-order',
    front: 'Em que ordem o transform do pai é aplicado ao deslocamento relativo de um filho?',
    back: 'Escala do pai, depois rotação do pai, depois translação do pai — sempre usando os valores de **mundo** do pai. Rotações se somam e escalas se multiplicam ao longo da cadeia.',
    concepts: ['transform-hierarchy'],
  },
  {
    id: 'f-attach-rules',
    front: 'Ao reanexar um componente, qual é a diferença entre manter o transform relativo e manter o de mundo?',
    back: 'Manter o relativo: os números ficam e passam a valer no espaço do novo pai — o componente pode pular. Manter o de mundo: o componente fica onde está e o relativo é recalculado.',
    concepts: ['transform-hierarchy'],
  },
  {
    id: 'f-cdo',
    front: 'O que é o CDO e por que ele importa para o construtor?',
    back: 'O Class Default Object é o objeto-modelo de cada classe, criado quando o módulo carrega, pelo mesmo construtor das instâncias. Ele não está em nenhum mundo: `GetWorld()` devolve `nullptr`. Por isso gameplay no construtor quebra antes do Play.',
    concepts: ['actor-lifecycle', 'uobject-basics'],
  },
  {
    id: 'f-ctor-allowed',
    front: 'O que pode ser feito no construtor de um Actor?',
    back: 'Criar default subobjects, montar a hierarquia com `SetRootComponent` e `SetupAttachment`, definir valores padrão e configurar o tick. Nada que dependa de mundo, de outros Actors ou de valores editados por instância.',
    concepts: ['actor-lifecycle'],
  },
  {
    id: 'f-lifecycle-order',
    front: 'Qual é a ordem dos ganchos principais de um Actor spawnado?',
    back: 'Construtor → `OnConstruction` → `PostInitializeComponents` → `BeginPlay` → `Tick` (por frame) → `EndPlay`. Depois, em outro momento, o garbage collector libera a memória.',
    concepts: ['actor-lifecycle'],
  },
  {
    id: 'f-endplay',
    front: 'Por que a limpeza de gameplay fica em `EndPlay` e não no destrutor?',
    back: '`EndPlay` é chamado em todas as formas de saída do jogo (destruição, fim do Play, troca de mapa, descarregamento, encerramento) e em um momento conhecido. O destrutor roda quando o garbage collector decidir, com outros objetos possivelmente já destruídos.',
    concepts: ['actor-lifecycle'],
  },
  {
    id: 'f-isvalid',
    front: 'Qual é a diferença entre `if (Ptr)` e `if (IsValid(Ptr))` para um Actor?',
    back: '`if (Ptr)` só detecta ponteiro nulo. `IsValid(Ptr)` também responde `false` para um objeto marcado para destruição — que ainda está na memória depois de `Destroy()`.',
    concepts: ['uobject-basics', 'actor-lifecycle'],
  },
  {
    id: 'f-uproperty-pointer',
    front: 'Por que um membro que aponta para um componente precisa de `UPROPERTY`?',
    back: 'Porque a engine só enxerga o que a reflexão descreve. Sem a macro, o garbage collector não segue a referência, o editor não mostra o componente e o ponteiro não é atualizado quando o objeto é substituído.',
    concepts: ['uobject-basics', 'component-composition'],
  },
  {
    id: 'f-tick-cost',
    front: 'Um `Tick` com corpo vazio custa alguma coisa?',
    back: 'Sim. O Actor está registrado na lista de tick e é chamado a cada frame. Em um objeto é irrelevante; em milhares, vira tempo de game thread. `bCanEverTick = false` tira o objeto da lista.',
    concepts: ['actor-lifecycle'],
  },
  {
    id: 'f-super',
    front: 'O que deixa de acontecer se um override de `BeginPlay` não chamar `Super::BeginPlay()`?',
    back: 'O repasse feito pela classe base: os componentes não recebem `BeginPlay` e o Event BeginPlay do Blueprint derivado não dispara.',
    concepts: ['actor-lifecycle'],
  },
];

export const glossary: GlossaryTerm[] = [
  {
    id: 'uobject',
    term: 'UObject',
    definition:
      'Classe base do sistema de objetos da Unreal. Derivar dela dá ao objeto reflexão, serialização, presença no editor e memória gerenciada pelo garbage collector — e entrega à engine o controle de como ele é criado e destruído.',
    usage: 'Anything derived from UObject must be created with NewObject, never with new.',
    see: ['class-default-object', 'outer', 'tobjectptr'],
  },
  {
    id: 'actor',
    term: 'Actor',
    definition:
      'Objeto que pode ser colocado ou spawnado em um nível (classe `AActor`). Tem identidade e ciclo de vida, e possui componentes; seu transform é o do RootComponent.',
    usage: 'Every interactable in the dungeon is an Actor with a handful of components.',
    see: ['actor-component', 'root-component', 'spawn-actor'],
  },
  {
    id: 'actor-component',
    term: 'Actor Component',
    pt: 'componente',
    definition:
      'Objeto reutilizável que um Actor possui e que lhe dá uma capacidade (classe `UActorComponent`). Na forma básica não tem transform: serve para lógica e dados, como vida ou inventário.',
    usage: 'Health is an actor component, so any actor can opt into taking damage.',
    aliases: ['Component', 'UActorComponent'],
    see: ['scene-component', 'actor'],
  },
  {
    id: 'scene-component',
    term: 'Scene Component',
    definition:
      'Componente que tem transform e pode ser anexado a outro componente de cena (classe `USceneComponent`). É a base de tudo que ocupa um lugar no mundo; os que têm geometria derivam de `UPrimitiveComponent`.',
    usage: 'Use a plain scene component as a pivot for the door hinge.',
    aliases: ['USceneComponent'],
    see: ['attachment', 'relative-transform', 'root-component'],
  },
  {
    id: 'root-component',
    term: 'Root Component',
    pt: 'componente raiz',
    definition:
      'O componente de cena que define o transform do Actor. Todos os outros componentes de cena do Actor são, direta ou indiretamente, anexados a ele. Mover o Actor é mover a raiz.',
    usage: 'The capsule is the root component, so the mesh follows it.',
    see: ['scene-component', 'transform'],
  },
  {
    id: 'class-default-object',
    term: 'Class Default Object',
    pt: 'objeto padrão da classe',
    definition:
      'Instância-modelo que a engine cria para cada classe quando o módulo é carregado, executando o construtor da classe. Guarda os valores padrão a partir dos quais novas instâncias são inicializadas. Não pertence a nenhum mundo.',
    usage: 'That constructor code also runs on the CDO, where there is no world.',
    aliases: ['CDO'],
    see: ['uobject', 'create-default-subobject'],
  },
  {
    id: 'world',
    term: 'World',
    pt: 'mundo',
    definition:
      'O universo em execução (classe `UWorld`): contém os níveis carregados, os Actors, o tempo e a simulação de física. É a ele que se pede para spawnar Actors, e é ele que `GetWorld()` devolve.',
    usage: 'GetWorld() returns null on the CDO because it does not belong to any world.',
    see: ['level', 'spawn-actor'],
  },
  {
    id: 'level',
    term: 'Level',
    pt: 'nível',
    definition:
      'Uma coleção de Actors salva em um arquivo de mapa (classe `ULevel`). Um mundo tem um nível persistente e pode carregar e descarregar outros durante o jogo.',
    usage: 'Streaming that level out will call EndPlay on every actor in it.',
    see: ['world', 'actor'],
  },
  {
    id: 'transform',
    term: 'Transform',
    definition:
      'O conjunto de translação, rotação e escala que posiciona algo no espaço. Na Unreal é o tipo `FTransform`, com a rotação guardada como quaternion.',
    usage: 'Cache the socket transform instead of recomputing it every frame.',
    see: ['relative-transform', 'root-component'],
  },
  {
    id: 'relative-transform',
    term: 'Relative transform',
    pt: 'transform relativo',
    definition:
      'O transform de um componente de cena medido em relação ao componente pai. É o dado que o componente guarda; o transform de mundo é calculado compondo os relativos da raiz até ele.',
    usage: 'Set the relative location, not the world location, so it stays put when the actor moves.',
    aliases: ['local transform'],
    see: ['transform', 'attachment'],
  },
  {
    id: 'attachment',
    term: 'Attachment',
    pt: 'anexação',
    definition:
      'A relação de pai e filho entre componentes de cena. Um componente anexado tem seu transform interpretado no espaço do pai e acompanha todos os movimentos dele.',
    usage: 'Attach the sword to the hand socket and keep the relative transform.',
    see: ['scene-component', 'relative-transform'],
  },
  {
    id: 'create-default-subobject',
    term: 'CreateDefaultSubobject',
    definition:
      'Função usada em construtores para criar um subobjeto — quase sempre um componente — que passa a fazer parte da definição da classe: existe no CDO e em toda instância. Não pode ser chamada fora de um construtor.',
    usage: 'Create the mesh with CreateDefaultSubobject in the constructor and expose it as VisibleAnywhere.',
    aliases: ['default subobject'],
    see: ['class-default-object', 'actor-component'],
  },
  {
    id: 'begin-play',
    term: 'BeginPlay',
    definition:
      'Evento chamado uma vez quando o jogo começa para um Actor ou componente: ao iniciar o nível, ou logo após o spawn se o mundo já está em jogo. É onde a lógica de gameplay começa.',
    usage: 'Bind the delegate in BeginPlay and unbind it in EndPlay.',
    see: ['end-play', 'tick'],
  },
  {
    id: 'tick',
    term: 'Tick',
    definition:
      'Função chamada a cada frame em Actors e componentes com tick habilitado, recebendo o tempo decorrido desde o frame anterior (`DeltaTime`). Tem custo por objeto e por frame, mesmo quando o corpo é vazio.',
    usage: 'This actor does not need to tick; drive it from the overlap event instead.',
    see: ['begin-play'],
  },
  {
    id: 'end-play',
    term: 'EndPlay',
    definition:
      'Evento chamado uma vez quando um Actor ou componente sai do jogo, por qualquer motivo: destruição, fim do Play, troca de mapa, descarregamento de nível ou encerramento. Recebe o motivo como parâmetro e é o lugar da limpeza de gameplay.',
    usage: 'Do the cleanup in EndPlay; the destructor runs whenever the GC gets to it.',
    see: ['begin-play'],
  },
  {
    id: 'spawn-actor',
    term: 'SpawnActor',
    pt: 'spawnar',
    definition:
      'Função de `UWorld` que cria um Actor em runtime e o insere em um nível. Se o mundo já está em jogo, o `BeginPlay` do novo Actor roda antes de a função retornar.',
    usage: 'Spawn the projectile at the muzzle socket, not at the actor origin.',
    aliases: ['spawn'],
    see: ['world', 'actor', 'begin-play'],
  },
  {
    id: 'tobjectptr',
    term: 'TObjectPtr',
    definition:
      'Tipo de ponteiro que a Epic recomenda para membros `UPROPERTY` que apontam para UObjects. Usa-se como um ponteiro comum; em builds de editor permite à engine acompanhar o acesso ao objeto. Variáveis locais e parâmetros continuam usando ponteiros crus.',
    usage: 'Member pointers to UObjects should be TObjectPtr and marked as UPROPERTY.',
    see: ['uobject'],
  },
  {
    id: 'construction-script',
    term: 'Construction Script',
    definition:
      'Grafo de um Blueprint de Actor executado quando uma instância é criada — no editor, costuma rodar de novo a cada alteração do Actor colocado no nível. Corresponde ao gancho `OnConstruction` em C++ e serve para montar aparência dependente de propriedades.',
    usage: 'The fence pieces are laid out in the construction script, based on the Length property.',
    see: ['begin-play', 'actor'],
  },
  {
    id: 'outer',
    term: 'Outer',
    definition:
      'O objeto que contém um UObject na hierarquia de posse da engine. O Outer de um componente é o Actor; o de um Actor é o Level. É por essa cadeia que um objeto encontra o mundo a que pertence.',
    usage: 'Pass the actor as the outer when you call NewObject for a runtime component.',
    see: ['uobject', 'world', 'level'],
  },
];

export const references: Reference[] = [
  { title: 'Actors', url: epicDocs.actors, source: 'Epic', note: 'Definição de Actor e a afirmação de que o transform vem do RootComponent.' },
  { title: 'Components', url: epicDocs.components, source: 'Epic', note: 'As três famílias: Actor, Scene e Primitive Components.' },
  { title: 'Actor Lifecycle', url: epicDocs.actorLifecycle, source: 'Epic', note: 'A sequência completa de chamadas nos caminhos de carregar do disco, Play in Editor e spawn; fonte do laboratório de ciclo de vida.' },
  { title: 'Objects', url: epicDocs.objects, source: 'Epic', note: 'O que UObject oferece e como objetos são criados.' },
  { title: 'Unreal Object Handling', url: epicDocs.objectHandling, source: 'Epic', note: 'Inicialização a partir do CDO, garbage collection e destruição.' },
  { title: 'Object Pointers', url: epicDocs.objectPointers, source: 'Epic', note: 'Quando usar `TObjectPtr` e quando usar ponteiros crus.' },
  { title: 'Coordinate System and Spaces', url: epicDocs.coordinateSystem, source: 'Epic', note: 'Eixos, sentido das rotações e espaços de coordenadas.' },
  { title: 'Unreal Engine Terminology', url: epicDocs.terminology, source: 'Epic', note: 'O vocabulário oficial: Actor, Component, Level, World.' },
  { title: 'Gameplay Framework', url: epicDocs.gameplayFramework, source: 'Epic', note: 'Como Actors especializados (Pawn, Controller, GameMode) se organizam; contexto para as próximas áreas.' },
  { title: 'Epic C++ Coding Standard', url: epicDocs.codingStandard, source: 'Epic', note: 'A convenção de prefixos `U`, `A`, `F`, `T`, `E`, `I` e `b`.' },
  { title: 'Programming with C++', url: epicDocs.programmingWithCpp, source: 'Epic' },
  { title: 'Units of Measurement', url: epicDoc('units-of-measurement-in-unreal-engine'), source: 'Epic', note: 'A unidade padrão de distância é o centímetro.' },
  { title: 'Construction Script', url: epicDoc('construction-script-in-unreal-engine'), source: 'Epic', note: 'Quando o Construction Script de um Blueprint roda.' },
  { title: 'Stat Commands', url: epicDoc('stat-commands-in-unreal-engine'), source: 'Epic', note: 'Os comandos `stat unit` e `stat game`, e a entrada `Dumpticks`.' },
  { title: 'UWorld::SpawnActor', url: epicDoc('API/Runtime/Engine/UWorld/SpawnActor'), source: 'Epic', note: 'Referência da API: as sobrecargas de `SpawnActor`.' },
  {
    title: 'C.120: Use class hierarchies to represent concepts with inherent hierarchical structure (only)',
    url: 'https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines#rh-domain',
    source: 'Core Guidelines',
    note: 'A diretriz por trás de “herança só onde a relação é de fato hierárquica”.',
  },
  { title: 'Virtual destructor', url: 'https://en.cppreference.com/w/cpp/language/destructor', source: 'cppreference', note: 'Por que a classe base do mini-modelo precisa de um destrutor virtual.' },
];
