import type { Question } from '../../schema';
import { code } from '../../helpers';

export const comprehension: Question[] = [
  {
    id: 'c-create-component',
    kind: 'choice',
    skill: 'explain',
    concepts: ['uobject-basics'],
    prompt: 'Dentro do construtor de `AChest`, qual linha cria corretamente o componente de vida do baú?',
    options: [
      {
        text: '`Health = new UHealthComponent();`',
        why: 'Um UObject nunca é criado com `new`: a engine precisa registrá-lo, nomeá-lo e colocá-lo sob o garbage collector.',
      },
      {
        text: '`Health = NewObject<UHealthComponent>(this);`',
        why: '`NewObject` é a porta de entrada em runtime. No construtor, o componente não passaria a fazer parte dos defaults da classe.',
      },
      {
        text: '`Health = CreateDefaultSubobject<UHealthComponent>(TEXT("Health"));`',
        correct: true,
        why: 'É a única forma prevista para construtores: o componente vira parte da definição da classe e existe em toda instância.',
      },
      {
        text: 'Declarar `UHealthComponent Health;` como membro por valor no header',
        why: 'UObjects não existem por valor, nem como membro nem na stack. O que se guarda é um ponteiro para um objeto criado pela engine.',
      },
    ],
    explanation:
      'Três portas de entrada, cada uma com seu lugar: `CreateDefaultSubobject` em construtores, `NewObject` em runtime, `SpawnActor` para Actors. `new` não é nenhuma delas.',
  },
  {
    id: 'c-prefixes',
    kind: 'multi',
    skill: 'read',
    concepts: ['uobject-basics'],
    prompt: 'Só pelo nome, quais destes tipos têm a memória gerenciada pelo garbage collector da engine?',
    options: [
      { text: '`AEnemySpawner`', correct: true, why: 'Prefixo `A`: deriva de `AActor`, que deriva de `UObject`.' },
      { text: '`UInventoryComponent`', correct: true, why: 'Prefixo `U`: deriva de `UObject`.' },
      { text: '`FVector`', why: 'Prefixo `F`: struct comum de C++. Vive por valor, na stack ou dentro de outro objeto.' },
      { text: '`TArray<int32>`', why: 'Prefixo `T`: template. O array é um valor comum; ele mesmo não é um UObject.' },
      { text: '`EEndPlayReason`', why: 'Prefixo `E`: enumeração. Não há objeto para gerenciar.' },
    ],
    explanation:
      'A convenção de prefixos existe para isso: `U` e `A` são objetos da engine, criados e destruídos por ela. `F`, `T` e `E` seguem as regras normais de C++.',
  },
  {
    id: 'c-actor-transform',
    kind: 'choice',
    skill: 'explain',
    concepts: ['actor-model'],
    prompt: 'Você chama `SetActorLocation(NewLocation)` em um Actor com cinco componentes de cena. O que de fato é alterado?',
    options: [
      {
        text: 'Um campo de posição de `AActor`; os componentes são reposicionados um a um em seguida',
        why: '`AActor` não tem campo de posição, e nenhum componente filho tem seu dado alterado.',
      },
      {
        text: 'O transform do RootComponent; os outros quatro mantêm seus relativos e têm o transform de mundo recalculado',
        correct: true,
        why: 'A posição do Actor é a da raiz. Os filhos continuam com os mesmos valores relativos.',
      },
      {
        text: 'O transform relativo de cada um dos cinco componentes',
        why: 'Só o da raiz muda. É justamente por serem relativos que os filhos não precisam ser tocados.',
      },
    ],
    explanation: 'Mover um Actor é mover sua raiz. A hierarquia de attachment faz o resto: um dado alterado, cinco transforms de mundo recalculados.',
  },
  {
    id: 'c-component-base',
    kind: 'choice',
    skill: 'design',
    concepts: ['component-composition'],
    prompt:
      'Você vai escrever um componente de inventário: uma lista de itens e funções para adicionar e remover. Ele não tem representação visual nem posição própria. Qual classe base é a adequada?',
    options: [
      { text: '`UActorComponent`', correct: true, why: 'O degrau mais baixo que resolve: ciclo de vida e dono, sem transform.' },
      { text: '`USceneComponent`', why: 'Acrescentaria um transform à hierarquia de cada Actor com inventário, sem uso algum.' },
      { text: '`UPrimitiveComponent`', why: 'É a base de coisas com geometria. Um inventário não renderiza nem colide.' },
      { text: '`AActor`', why: 'Um inventário não existe sozinho no mundo: é uma capacidade de quem o carrega.' },
    ],
    explanation: 'Escolha a base mais baixa que atende à necessidade. Cada degrau acima acrescenta dados e trabalho por instância.',
  },
  {
    id: 'c-transform-predict',
    kind: 'predict',
    skill: 'trace',
    concepts: ['transform-hierarchy'],
    prompt:
      'A raiz de um Actor está em `(100, 0, 0)`, com yaw de 90° e escala 1. Um componente `Flame` tem localização relativa `(50, 0, 0)` e é filho direto da raiz. Qual é a localização de **mundo** de `Flame`? Responda como `X, Y, Z`.',
    accept: ['100, 50, 0', '100,50,0', '(100, 50, 0)', '(100,50,0)', '100 50 0', 'x=100, y=50, z=0'],
    placeholder: 'X, Y, Z',
    explanation:
      'Com yaw de 90°, o eixo X da raiz aponta para o +Y do mundo. O deslocamento relativo `(50, 0, 0)` vira `(0, 50, 0)` em mundo; somado à posição da raiz, `(100, 50, 0)`.',
  },
  {
    id: 'c-lifecycle-order',
    kind: 'order',
    skill: 'trace',
    concepts: ['actor-lifecycle'],
    prompt: 'Um Actor é criado com `SpawnActor` durante o jogo e, mais tarde, destruído. Ordene as chamadas que ele recebe.',
    items: ['Construtor da classe', '`OnConstruction`', '`PostInitializeComponents`', '`BeginPlay`', '`Tick`', '`EndPlay`'],
    explanation:
      'Primeiro o objeto é montado (construtor, construção), depois seus componentes são inicializados, e só então o jogo começa para ele. `EndPlay` fecha o trecho em que código de gameplay pode rodar.',
  },
  {
    id: 'c-ctor-lines',
    kind: 'lines',
    skill: 'review',
    concepts: ['actor-lifecycle', 'uobject-basics'],
    prompt: 'Marque as linhas deste construtor que dependem de existir um mundo em jogo — e que, por isso, não podem ficar em um construtor.',
    code: {
      context: 'unreal',
      title: 'EnemyCamp.cpp',
      code: code`
        AEnemyCamp::AEnemyCamp()
        {
            PrimaryActorTick.bCanEverTick = false;

            Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
            SetRootComponent(Root);

            Banner = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Banner"));
            Banner->SetupAttachment(Root);

            GetWorld()->SpawnActor<AEnemy>(GetActorLocation(), GetActorRotation());
            Player = UGameplayStatics::GetPlayerPawn(this, 0);
            EnemiesLeft = InitialEnemies;
        }
      `,
    },
    correctLines: [11, 12],
    explanation:
      'As linhas 11 e 12 são gameplay: spawnar e procurar outro Actor exigem um mundo em jogo, e o construtor também roda para o CDO, que não tem mundo. A linha 11 quebra na construção do CDO; a 12, na melhor das hipóteses, devolve nulo. A linha 13 não depende de mundo, mas tem outro defeito: se `InitialEnemies` for editável, o valor copiado será sempre o default da classe. As três pertencem ao `BeginPlay`.',
  },
  {
    id: 'c-why-uproperty',
    kind: 'choice',
    skill: 'explain',
    concepts: ['uobject-basics', 'component-composition'],
    prompt: 'Por que o membro que aponta para um componente é declarado com `UPROPERTY(VisibleAnywhere)`?',
    options: [
      {
        text: 'Porque sem a macro o ponteiro não pode ser desreferenciado',
        why: 'O ponteiro funciona como qualquer ponteiro de C++. O problema não é de sintaxe.',
      },
      {
        text: 'Porque é a macro que torna a referência visível para a engine: garbage collector, editor e serialização só enxergam membros marcados',
        correct: true,
        why: 'A reflexão é a única forma de a engine saber que aquele campo existe e aponta para um UObject.',
      },
      {
        text: 'Porque `VisibleAnywhere` permite ao designer substituir o componente por outro no editor',
        why: 'É o contrário: `VisibleAnywhere` impede a troca do ponteiro, e apenas expõe as propriedades do componente para edição.',
      },
    ],
    explanation:
      'A engine não lê o seu header: ela consulta os dados de reflexão gerados a partir das macros. Um ponteiro sem `UPROPERTY` é, para ela, bytes sem significado. A próxima aula mostra de onde vêm esses dados.',
  },
  {
    id: 'c-explain-composition',
    kind: 'open',
    skill: 'explain',
    concepts: ['component-composition', 'actor-model'],
    prompt:
      'Um colega propõe criar `ADestructibleActor` como classe base para tudo que tem vida: baús, barris, inimigos e o jogador. Explique, em poucas frases, por que você proporia um `UHealthComponent` no lugar — e em que situação a proposta dele seria razoável.',
    rubric: [
      'Aponta que as classes citadas já têm (ou terão) bases diferentes, e uma classe só pode ter uma base de objeto da engine.',
      'Diz que a capacidade é opcional e transversal, e que a próxima capacidade repetiria o problema (combinações).',
      'Menciona que vida não precisa de posição, logo é um `UActorComponent`.',
      'Reconhece um caso em que herança serve: uma família estável em que todo membro realmente “é um” destrutível e compartilha muito mais do que a vida.',
    ],
    modelAnswer:
      'Baús e barris são props; inimigos e o jogador são personagens, que na Unreal já derivam de outra base. Como uma classe só pode ter uma base de objeto da engine, `ADestructibleActor` não consegue ser pai de todos, e o código de vida acabaria duplicado em dois ramos. Além disso, a próxima capacidade opcional (interação, luz) pediria outra base e criaria combinações. Um `UHealthComponent` é escrito uma vez, não precisa de transform e pode ser adicionado a qualquer Actor. A proposta dele faria sentido para uma família fechada — por exemplo, só props de cenário — em que todos os membros são destrutíveis e compartilham bem mais do que a vida, como efeitos de quebra e fragmentos.',
    explanation:
      'A resposta forte não é “composição é melhor”. É identificar que a capacidade cruza hierarquias que já existem e dizer quando a herança ainda seria a ferramenta certa.',
  },
];

export const mastery: Question[] = [
  {
    id: 'm-ctor-count',
    kind: 'predict',
    skill: 'trace',
    concepts: ['actor-lifecycle', 'uobject-basics'],
    prompt:
      'Um jogo empacotado inicia e carrega um nível que contém 3 instâncias de `ATorch`. Nenhuma outra tocha é criada. Quantas vezes `ATorch::ATorch()` executa, do início do processo até o primeiro `Tick`?',
    accept: ['4', 'quatro'],
    placeholder: 'número',
    explanation:
      'Quatro: uma para o CDO, quando o módulo é carregado, e uma para cada instância do nível. É a execução para o CDO que não tem mundo — e é ela que quebra quando há gameplay no construtor.',
  },
  {
    id: 'm-transform-chain',
    kind: 'predict',
    skill: 'trace',
    concepts: ['transform-hierarchy'],
    prompt:
      '`Root` está na origem do mundo, sem rotação, com escala **2**. `Arm` é filho de `Root`, com localização relativa `(50, 0, 0)` e yaw relativo de 90°. `Tip` é filho de `Arm`, com localização relativa `(10, 0, 0)`. Qual é a localização de mundo de `Tip`? Responda como `X, Y, Z`.',
    accept: ['100, 20, 0', '100,20,0', '(100, 20, 0)', '(100,20,0)', '100 20 0', 'x=100, y=20, z=0'],
    placeholder: 'X, Y, Z',
    explanation:
      '`Arm` em mundo: o deslocamento `(50, 0, 0)` é multiplicado pela escala 2 da raiz → `(100, 0, 0)`; yaw de mundo 90°; escala de mundo 2. `Tip`: o deslocamento `(10, 0, 0)` é multiplicado pela escala de mundo de `Arm` (2) → `(20, 0, 0)`; girado 90° → `(0, 20, 0)`; somado a `(100, 0, 0)` → `(100, 20, 0)`. A escala da raiz chegou até o neto.',
  },
  {
    id: 'm-review-pickup',
    kind: 'lines',
    skill: 'review',
    concepts: ['uobject-basics', 'component-composition', 'actor-lifecycle'],
    prompt:
      'Você recebeu este código para revisão. Ele compila. Marque as linhas que contêm um defeito real — algo que vai causar crash, erro fatal ou um objeto invisível para a engine.',
    code: {
      context: 'unreal',
      title: 'Pickup.h (trecho)  +  Pickup.cpp',
      code: code`
        // ---------- Pickup.h (membros) ----------
        UPROPERTY(VisibleAnywhere)
        TObjectPtr<USphereComponent> Trigger;

        UStaticMeshComponent* Mesh;

        // ---------- Pickup.cpp ----------
        APickup::APickup()
        {
            Trigger = CreateDefaultSubobject<USphereComponent>(TEXT("Trigger"));
            SetRootComponent(Trigger);

            Mesh = new UStaticMeshComponent();
            Mesh->SetupAttachment(Trigger);
        }

        void APickup::BeginPlay()
        {
            Super::BeginPlay();
            Glow = CreateDefaultSubobject<UPointLightComponent>(TEXT("Glow"));
        }
      `,
    },
    correctLines: [5, 13, 20],
    explanation:
      'Linha 5: ponteiro para UObject sem `UPROPERTY` — a engine não sabe que o membro existe. Linha 13: `new` em um UObject; o correto é `CreateDefaultSubobject`. Linha 20: `CreateDefaultSubobject` é reservado a construtores (a documentação de objetos diz: `NewObject` em runtime, `CreateDefaultSubobject` em construtores); fora deles a engine interrompe a execução. Em runtime o caminho é `NewObject` seguido de `RegisterComponent`. As linhas 10, 11 e 19 estão corretas — e a 14 só está errada por consequência da 13.',
  },
  {
    id: 'm-destroy-order',
    kind: 'order',
    skill: 'trace',
    concepts: ['actor-lifecycle'],
    prompt: 'Durante o jogo, um inimigo chama `Destroy()` em si mesmo. Ordene o que acontece a partir daí.',
    items: [
      'O Actor recebe `EndPlay` com o motivo `Destroyed`',
      'O Actor é marcado para destruição: `IsValid` passa a responder `false`',
      'Um ciclo do garbage collector chama `BeginDestroy`',
      '`FinishDestroy` é chamado e a memória é liberada',
    ],
    explanation:
      'Sair do jogo e liberar memória são momentos diferentes. Entre o segundo e o terceiro item pode passar um tempo arbitrário, durante o qual ponteiros antigos ainda apontam para um objeto que existe e não deve ser usado.',
  },
  {
    id: 'm-design-door',
    kind: 'open',
    skill: 'design',
    concepts: ['component-composition', 'actor-model', 'transform-hierarchy'],
    prompt:
      'Projete a composição de uma **porta de masmorra**: ela gira em torno de uma dobradiça lateral, abre quando o jogador interage estando perto, pode estar trancada e pode ser destruída a golpes. Liste os componentes, diga qual é a raiz e por quê, desenhe a hierarquia de attachment e diga quais partes precisam de Tick e quando.',
    rubric: [
      'A raiz é um componente que **não gira** (um `USceneComponent` ou o batente), para que a posição do Actor e a zona de interação não se movam quando a porta abre.',
      'Existe um pivô na posição da dobradiça, e a folha da porta é filha dele: gira-se o pivô, não a mesh.',
      'A zona de interação é um componente de colisão anexado à raiz, não à folha.',
      'Vida e tranca são tratadas como lógica sem transform (`UActorComponent` ou estado do Actor), com justificativa.',
      'Tick habilitado apenas durante a animação de abrir e fechar; destruição e interação tratadas por evento.',
    ],
    modelAnswer:
      'Raiz: um `USceneComponent` fixo no batente — ele define onde a porta está e nunca gira. Filhos da raiz: `Frame` (mesh do batente), `InteractZone` (uma `UBoxComponent` ou `USphereComponent` de overlap, fixa) e `Hinge` (um `USceneComponent` posicionado na borda lateral). Filho de `Hinge`: `Leaf`, a mesh da folha, deslocada para que sua borda coincida com o pivô. Abrir é alterar o yaw relativo de `Hinge`. Fora da hierarquia: `UHealthComponent` para a destruição e um componente de tranca (ou um booleano no Actor, se nada mais no jogo tiver tranca). Tick: desligado por padrão; ligado quando a abertura começa e desligado quando o ângulo alvo é atingido. Interação, dano e morte chegam por eventos. Se `InteractZone` fosse filha da folha, ela giraria junto e o jogador perderia o alcance no meio da animação.',
    explanation:
      'O ponto de design é separar o que define o lugar do Actor do que se move dentro dele. Quase todo objeto articulado segue o mesmo desenho: raiz fixa, pivô, peça móvel.',
  },
  {
    id: 'm-needs-tick',
    kind: 'multi',
    skill: 'review',
    concepts: ['actor-lifecycle'],
    prompt: 'Em uma revisão de código, cinco classes habilitam Tick. Para quais delas o Tick é uma escolha justificável?',
    options: [
      {
        text: 'Uma tocha cuja luz oscila continuamente enquanto está acesa',
        correct: true,
        why: 'Variação contínua no tempo é o caso de uso do Tick (ainda que, em grande escala, um efeito no material ou um intervalo de tick maior fosse mais barato).',
      },
      {
        text: 'Uma porta, que usa o Tick apenas enquanto gira e o desliga ao terminar',
        correct: true,
        why: 'Movimento suave por alguns frames, com o tick desligado no resto do tempo.',
      },
      {
        text: 'Um componente que regenera 5 de vida a cada 10 segundos',
        why: 'É um evento periódico: um timer faz isso sem custo por frame.',
      },
      {
        text: 'Um baú que verifica, todo frame, se o jogador entrou na sua zona de interação',
        why: 'A engine já avisa por evento de overlap quando algo entra em um componente de colisão.',
      },
      {
        text: 'Um gerenciador que confere, todo frame, se a vida do jogador chegou a zero',
        why: 'Quem altera a vida sabe o momento em que ela chega a zero e pode avisar. Consultar todo frame é polling.',
      },
    ],
    explanation:
      'Tick serve para o que muda continuamente com o tempo. O que acontece em um instante (entrou, morreu, passaram 10 segundos) é evento ou timer.',
  },
  {
    id: 'm-debug-startup',
    kind: 'choice',
    skill: 'debug',
    concepts: ['actor-lifecycle', 'uobject-basics'],
    prompt:
      'Depois de um commit, o editor passou a fechar durante o carregamento, antes de mostrar qualquer janela. O call stack tem, de baixo para cima: carregamento do módulo `MyGame`, criação de objetos padrão das classes, `AEnemySpawner::AEnemySpawner()`, `UWorld::SpawnActor`. Qual é a causa mais provável?',
    options: [
      {
        text: 'O nível padrão do projeto está corrompido',
        why: 'Nenhum nível foi carregado ainda: o call stack está no carregamento do módulo.',
      },
      {
        text: 'O construtor de `AEnemySpawner` usa `GetWorld()`, que é nulo durante a construção do CDO',
        correct: true,
        why: 'Módulo carregando → objetos padrão → construtor → função de mundo: é a assinatura de gameplay no construtor.',
      },
      {
        text: 'Faltou `Super::BeginPlay()` em `AEnemySpawner`',
        why: '`BeginPlay` não aparece no call stack e não roda no carregamento do módulo.',
      },
      {
        text: 'O garbage collector destruiu o spawner cedo demais',
        why: 'O objeto está sendo construído, não destruído, e nenhum jogo começou.',
      },
    ],
    explanation:
      'Ler o call stack de baixo para cima conta a história: ninguém pediu um spawner; a engine estava criando o objeto-modelo da classe. A correção é mover o spawn para `BeginPlay`.',
  },
  {
    id: 'm-investigate-light',
    kind: 'open',
    skill: 'investigate',
    concepts: ['transform-hierarchy', 'actor-model'],
    prompt:
      'Um colega relata: “coloquei três tochas no nível, mas a luz das três aparece no mesmo ponto, na origem do mapa; as meshes estão nos lugares certos”. Sem ver o código, liste as hipóteses que você levantaria e o que verificaria, no editor e no código, para confirmar ou descartar cada uma.',
    rubric: [
      'Levanta a hipótese de o componente de luz não estar anexado (falta `SetupAttachment`), e por isso seu relativo ser interpretado como posição de mundo.',
      'Indica uma verificação no editor: selecionar uma tocha e olhar a árvore no painel Details/Components para ver de quem a luz é filha.',
      'Levanta uma segunda hipótese plausível: luz anexada a um componente errado, `SetWorldLocation` chamado com valor fixo, ou Actor sem RootComponent definido.',
      'Indica uma verificação no código: ordem e alvo das chamadas no construtor, ou busca por chamadas que escrevem transform de mundo.',
    ],
    modelAnswer:
      'Hipótese 1: `Flame` nunca foi anexado. Sem pai, o transform relativo `(0, 0, 60)` é tratado como de mundo, e todas as luzes caem perto da origem. Verificação: no editor, selecionar uma tocha e conferir, na árvore de componentes, se `Flame` aparece sob `Holder`/`Root`; no código, procurar `Flame->SetupAttachment(…)` no construtor. Hipótese 2: alguma função chama `Flame->SetWorldLocation(…)` com um valor constante quando a intenção era `SetRelativeLocation`. Verificação: buscar chamadas de `SetWorld…` na classe. Hipótese 3: `SetRootComponent` não foi chamado, ou foi chamado com outro componente, e a luz está anexada a algo que não acompanha o Actor. Verificação: conferir qual componente aparece como raiz no editor. O fato de as meshes estarem certas descarta um problema na posição dos Actors e aponta para a cadeia de attachment da luz.',
    explanation:
      'O dado decisivo do relato é que só um dos componentes está errado. Isso desloca a suspeita do Actor para a cadeia de pais daquele componente — e a árvore de componentes no editor mostra a resposta em segundos.',
  },
  {
    id: 'm-scene-vs-actor-component',
    kind: 'choice',
    skill: 'explain',
    concepts: ['component-composition', 'transform-hierarchy'],
    prompt:
      'Em um jogo com 5.000 inimigos que se movem todo frame, alguém fez `UFactionComponent` (um identificador de facção e duas funções de consulta) derivar de `USceneComponent`. Qual é o argumento técnico para trocar a base?',
    options: [
      {
        text: 'Componentes de cena não podem conter dados de gameplay',
        why: 'Podem. A restrição não existe; o problema é de custo e de clareza.',
      },
      {
        text: 'Cada instância carrega um transform e entra na hierarquia de attachment: são 5.000 transforms de mundo a mais recalculados a cada movimento, para um dado que não tem posição',
        correct: true,
        why: 'É trabalho por frame e memória por instância sem nenhum uso, além de poluir a árvore de componentes.',
      },
      {
        text: '`USceneComponent` não recebe `BeginPlay`',
        why: 'Recebe: ele herda o ciclo de vida de `UActorComponent`.',
      },
    ],
    explanation: 'A base define o que cada instância paga. `UActorComponent` dá ciclo de vida e dono; se nada além disso é usado, é a base correta.',
  },
  {
    id: 'm-isvalid',
    kind: 'choice',
    skill: 'trace',
    concepts: ['uobject-basics', 'actor-lifecycle'],
    prompt:
      'Uma torre guarda `Target` em um membro `UPROPERTY`. Em um frame, outro sistema chama `Target->Destroy()`. No `Tick` da torre, **ainda no mesmo frame**, o que as expressões `Target != nullptr` e `IsValid(Target)` devolvem?',
    options: [
      {
        text: '`false` e `false`: o ponteiro é zerado assim que `Destroy()` retorna',
        why: 'O objeto ainda está na memória e o membro ainda aponta para ele.',
      },
      {
        text: '`true` e `false`: o ponteiro ainda aponta para o objeto, mas ele já está marcado para destruição',
        correct: true,
        why: '`Destroy()` tira o Actor do jogo e o marca; a liberação fica para o garbage collector.',
      },
      {
        text: '`true` e `true`: nada muda até o garbage collector rodar',
        why: 'O Actor já recebeu `EndPlay` e foi marcado; `IsValid` reflete isso imediatamente.',
      },
    ],
    explanation:
      'É a razão de `IsValid` existir. Código que guarda referência a um Actor entre frames precisa tratar o intervalo em que o objeto existe na memória e já não faz parte do jogo.',
  },
];
