/**
 * Ciclo de vida de um Actor: lógica pura (sem React).
 *
 * Cada cenário é uma lista ordenada de passos. Cada passo declara quais fatos
 * sobre o Actor passam a valer (`set`); o estado em um passo qualquer é o
 * resultado de aplicar, em ordem, os `set` de todos os passos até ele. Por isso
 * retroceder é exato: não existe estado guardado, só derivado.
 *
 * A ordem das chamadas segue a página "Actor Lifecycle" da documentação da
 * Unreal Engine 5.8. O que o laboratório omite está descrito em meta.ts.
 */

export interface Flags {
  /** O Class Default Object da classe existe. */
  cdo: boolean;
  /** A instância foi alocada e o construtor rodou: os default subobjects existem. */
  constructed: boolean;
  /** Valores por instância aplicados (salvos no nível, variáveis de Blueprint, transform do spawn). */
  instanceValues: boolean;
  /** Todos os componentes do Actor estão inicializados. */
  componentsReady: boolean;
  /** Entre BeginPlay e EndPlay. */
  inPlay: boolean;
  /** Recebendo Tick a cada frame. */
  ticking: boolean;
  /** Marcado para destruição: IsValid() responde false. */
  pendingDestroy: boolean;
  /** A memória da instância foi liberada pelo garbage collector. */
  freed: boolean;
}

export const FLAG_ORDER: (keyof Flags)[] = [
  'cdo',
  'constructed',
  'instanceValues',
  'componentsReady',
  'inPlay',
  'ticking',
  'pendingDestroy',
  'freed',
];

export const FLAG_LABEL: Record<keyof Flags, string> = {
  cdo: 'CDO da classe existe',
  constructed: 'Instância construída (default subobjects existem)',
  instanceValues: 'Valores por instância aplicados',
  componentsReady: 'Componentes inicializados',
  inPlay: 'Em jogo (entre BeginPlay e EndPlay)',
  ticking: 'Recebendo Tick',
  pendingDestroy: 'Marcado para destruição (IsValid == false)',
  freed: 'Memória liberada',
};

export const EMPTY: Flags = {
  cdo: false,
  constructed: false,
  instanceValues: false,
  componentsReady: false,
  inPlay: false,
  ticking: false,
  pendingDestroy: false,
  freed: false,
};

const PLAYING: Flags = { ...EMPTY, cdo: true, constructed: true, instanceValues: true, componentsReady: true, inPlay: true, ticking: true };

/** Sobre qual objeto o passo age. */
export type Subject = 'cdo' | 'instance' | 'world';
export type Phase = 'template' | 'construct' | 'init' | 'play' | 'end' | 'gc';
/** `yours`: você escreve/sobrescreve com frequência; `rare`: existe, raramente sobrescrito; `engine`: feito pela engine. */
export type Role = 'yours' | 'rare' | 'engine';

export interface Step {
  id: string;
  /** Função ou evento, como aparece no código. */
  event: string;
  /** Quem chama e quando. */
  caller: string;
  subject: Subject;
  phase: Phase;
  role: Role;
  /** O que acontece neste passo (marcação em linha). */
  what: string;
  set?: Partial<Flags>;
  /** O que é seguro fazer aqui. */
  safe: string[];
  /** Erro típico neste ponto. */
  mistake: { action: string; why: string };
}

export interface Scenario {
  id: ScenarioId;
  label: string;
  describe: string;
  /** Estado antes do primeiro passo. */
  initial: Flags;
  steps: Step[];
  /** Ressalva específica do cenário. */
  note: string;
}

export type ScenarioId = 'placed' | 'spawned' | 'destroyed' | 'teardown';

/* ------------------------------ passos compartilhados ------------------------------ */

const CTOR_SAFE = [
  'Atribuir valores padrão a membros',
  'Criar componentes com `CreateDefaultSubobject` e montar a hierarquia com `SetupAttachment`',
  'Configurar `PrimaryActorTick` (se o Actor pode ou não receber Tick)',
];

const cdoCtor: Step = {
  id: 'cdo-ctor',
  event: 'ATorch::ATorch()',
  caller: 'Engine, ao carregar o módulo do jogo — antes de existir qualquer mundo',
  subject: 'cdo',
  phase: 'template',
  role: 'yours',
  what: 'A engine constrói um objeto-modelo da classe: o **Class Default Object** (CDO). O construtor que você escreveu roda aqui, uma vez por classe. Os valores que ele define viram os defaults de todas as instâncias.',
  set: { cdo: true },
  safe: CTOR_SAFE,
  mistake: {
    action: 'Chamar `GetWorld()->SpawnActor(...)` ou procurar outro Actor',
    why: 'No CDO, `GetWorld()` retorna `nullptr`: não há mundo. O crash acontece ao abrir o editor, antes de qualquer Play — e o call stack não passa por nenhum código de gameplay.',
  },
};

const preInit: Step = {
  id: 'pre-init',
  event: 'PreInitializeComponents()',
  caller: 'Engine, ao iniciar o Actor para o jogo',
  subject: 'instance',
  phase: 'init',
  role: 'rare',
  what: 'Começa a inicialização para o jogo. É chamado antes de `InitializeComponent` rodar em qualquer componente do Actor.',
  safe: ['Preparar algo de que os componentes vão precisar quando forem inicializados'],
  mistake: {
    action: 'Depender do estado inicializado de um componente',
    why: 'Nenhum componente passou por `InitializeComponent` ainda.',
  },
};

const initComponent: Step = {
  id: 'init-component',
  event: 'UActorComponent::InitializeComponent()',
  caller: 'Engine, uma vez para cada componente que pediu',
  subject: 'instance',
  phase: 'init',
  role: 'rare',
  what: 'Cada componente tem a chance de se preparar. Só é chamado nos componentes que definiram `bWantsInitializeComponent = true` no próprio construtor.',
  safe: ['Dentro do componente: preparar estado próprio', 'Usar `GetOwner()` para alcançar o Actor dono'],
  mistake: {
    action: 'Um componente assumir que outro componente do mesmo Actor já foi inicializado',
    why: 'A ordem entre componentes não é algo em que você deva se apoiar. Dependências entre eles ficam mais seguras em `PostInitializeComponents` ou `BeginPlay`.',
  },
};

const postInit: Step = {
  id: 'post-init',
  event: 'PostInitializeComponents()',
  caller: 'Engine, depois que todos os componentes foram inicializados',
  subject: 'instance',
  phase: 'init',
  role: 'yours',
  what: 'Primeiro ponto em que o Actor está completo: todos os seus componentes estão inicializados. Os outros Actors do nível podem ainda não ter chegado aqui.',
  set: { componentsReady: true },
  safe: ['Ligar componentes entre si (por exemplo, assinar um delegate de um componente)', 'Ler qualquer componente do próprio Actor'],
  mistake: {
    action: 'Iniciar gameplay que depende de outros Actors',
    why: 'O jogo ainda não começou para este Actor, e os vizinhos podem nem ter sido inicializados.',
  },
};

const tick: Step = {
  id: 'tick',
  event: 'Tick(float DeltaTime)',
  caller: 'Engine, uma vez por frame, enquanto o tick estiver habilitado',
  subject: 'instance',
  phase: 'play',
  role: 'yours',
  what: 'Só é chamado se `PrimaryActorTick.bCanEverTick` for `true` e o tick estiver habilitado. `DeltaTime` é o tempo desde o frame anterior, em segundos.',
  set: { ticking: true },
  safe: ['Atualizações contínuas, sempre multiplicadas por `DeltaTime`', 'Desligar o próprio tick com `SetActorTickEnabled(false)` quando não houver mais o que atualizar'],
  mistake: {
    action: 'Fazer no Tick o que poderia reagir a um evento ou a um timer',
    why: 'O custo é pago em todo frame, por todo Actor com tick habilitado — inclusive quando nada mudou.',
  },
};

const playing: Step = {
  id: 'playing',
  event: tick.event,
  caller: 'Engine, a cada frame — o jogo está em andamento',
  subject: 'instance',
  phase: 'play',
  role: 'yours',
  what: 'Ponto de partida deste cenário: o Actor já passou por toda a inicialização, está em jogo e recebe Tick.',
  safe: tick.safe,
  mistake: tick.mistake,
};

const beginDestroy: Step = {
  id: 'begin-destroy',
  event: 'BeginDestroy()',
  caller: 'Garbage collector, em um ciclo posterior',
  subject: 'instance',
  phase: 'gc',
  role: 'rare',
  what: 'O garbage collector concluiu que nada mais alcança o objeto. `BeginDestroy` é a chance de o objeto começar a liberar recursos, inclusive os que dependem de outras threads (como os de renderização).',
  safe: ['Liberar recursos que não são UObjects e pertencem só a este objeto'],
  mistake: {
    action: 'Acessar outros UObjects (o dono, um componente, o World)',
    why: 'Eles podem estar sendo destruídos no mesmo ciclo. Tudo o que envolve outros objetos deveria ter sido resolvido em `EndPlay`.',
  },
};

const finishDestroy: Step = {
  id: 'finish-destroy',
  event: 'IsReadyForFinishDestroy() → FinishDestroy()',
  caller: 'Garbage collector',
  subject: 'instance',
  phase: 'gc',
  role: 'engine',
  what: 'A engine pergunta ao objeto se a limpeza assíncrona terminou. Quando a resposta é sim, `FinishDestroy` é a última chamada antes de a memória ser liberada.',
  set: { constructed: false, instanceValues: false, freed: true },
  safe: ['Nada de gameplay: o objeto está deixando de existir'],
  mistake: {
    action: 'Colocar aqui a lógica de "morte" do Actor (soltar loot, avisar a quest)',
    why: 'Este momento não é controlado por você e pode ocorrer muito depois da destruição. A documentação é direta: funcionalidade de gameplay ligada à destruição pertence ao `EndPlay`.',
  },
};

/* ------------------------------ cenários ------------------------------ */

const placed: Scenario = {
  id: 'placed',
  label: 'Colocado no nível',
  describe: 'Você arrastou a tocha para o nível no editor, salvou e iniciou o jogo.',
  initial: EMPTY,
  note: 'Este é o caminho de **carregar do disco**. No Play in Editor, os Actors do nível aberto são duplicados para um mundo novo e recebem `PostDuplicate` no lugar de `PostLoad`; o restante da sequência é o mesmo. Para Actors colocados no nível, o Construction Script roda no editor, e o resultado é salvo com o nível.',
  steps: [
    cdoCtor,
    {
      id: 'instance-ctor',
      event: 'ATorch::ATorch()',
      caller: 'Engine, ao carregar o nível',
      subject: 'instance',
      phase: 'construct',
      role: 'yours',
      what: 'O mesmo construtor roda de novo, agora para a instância que está no nível. Os default subobjects são criados outra vez — desta vez pertencendo a esta instância. As propriedades salvas no nível ainda **não** foram aplicadas.',
      set: { constructed: true },
      safe: CTOR_SAFE,
      mistake: {
        action: 'Ler uma propriedade que você ajustou no painel Details desta instância',
        why: 'Os dados salvos no nível são aplicados depois do construtor. Aqui o valor ainda é o default da classe.',
      },
    },
    {
      id: 'post-load',
      event: 'PostLoad()',
      caller: 'Engine, depois de ler o objeto do disco',
      subject: 'instance',
      phase: 'construct',
      role: 'rare',
      what: 'As propriedades gravadas no nível foram lidas e substituíram os defaults. `PostLoad` é o gancho para corrigir ou migrar dados carregados. Um Actor recebe `PostLoad` **ou** `PostActorCreated`, nunca os dois.',
      set: { instanceValues: true },
      safe: ['Ler propriedades por instância', 'Corrigir dados gravados por uma versão antiga da classe'],
      mistake: {
        action: 'Assumir que o jogo começou',
        why: '`PostLoad` também roda quando você apenas abre o nível no editor. Lógica de gameplay aqui executaria enquanto você edita.',
      },
    },
    preInit,
    initComponent,
    postInit,
    {
      id: 'begin-play',
      event: 'BeginPlay()',
      caller: 'Engine, quando o nível começa a jogar',
      subject: 'instance',
      phase: 'play',
      role: 'yours',
      what: 'O jogo começou para este Actor. `Super::BeginPlay()` repassa o evento aos componentes e dispara o Event BeginPlay do Blueprint.',
      set: { inPlay: true },
      safe: ['Lógica de gameplay: timers, spawns, procurar outros Actors', 'Ler o valor final de qualquer propriedade'],
      mistake: {
        action: 'Assumir que outro Actor do nível já executou o `BeginPlay` dele',
        why: 'Todos os Actors do nível recebem `BeginPlay` quando o jogo começa, mas a ordem entre eles não é garantida.',
      },
    },
    tick,
  ],
};

const spawned: Scenario = {
  id: 'spawned',
  label: 'SpawnActor em runtime',
  describe: 'O jogo já está rodando e seu código cria uma tocha nova com SpawnActor.',
  initial: EMPTY,
  note: 'Com `SpawnActorDeferred`, a engine para logo depois de `PostActorCreated` e devolve o Actor para você configurá-lo; a sequência continua, a partir de `OnConstruction`, quando você chama `FinishSpawning`.',
  steps: [
    { ...cdoCtor, caller: 'Engine, muito antes: quando o módulo do jogo foi carregado' },
    {
      id: 'spawn-call',
      event: 'GetWorld()->SpawnActor<ATorch>(Location, Rotation)',
      caller: 'Seu código de gameplay, com o jogo em andamento',
      subject: 'world',
      phase: 'construct',
      role: 'yours',
      what: 'Você pede ao World uma nova instância, informando classe, posição e rotação. Todos os passos seguintes, até o `BeginPlay`, acontecem **dentro** desta chamada.',
      safe: ['Chamar a partir de `BeginPlay`, `Tick` ou de um evento — quando existe um mundo em jogo'],
      mistake: {
        action: 'Fazer esta chamada no construtor de outro Actor',
        why: 'É o erro do primeiro passo: o construtor também roda para o CDO, que não tem World.',
      },
    },
    {
      id: 'instance-ctor',
      event: 'ATorch::ATorch()',
      caller: 'UWorld::SpawnActor, ao criar o objeto',
      subject: 'instance',
      phase: 'construct',
      role: 'yours',
      what: 'A instância é alocada, inicializada a partir do CDO e o construtor roda. A posição pedida ao `SpawnActor` ainda **não** foi aplicada.',
      set: { constructed: true },
      safe: CTOR_SAFE,
      mistake: {
        action: 'Usar `GetActorLocation()` para decidir alguma coisa',
        why: 'O transform do spawn é aplicado depois do construtor. Aqui a posição ainda é a default.',
      },
    },
    {
      id: 'post-actor-created',
      event: 'PostActorCreated()',
      caller: 'AActor::PostSpawnInitialize, logo após a criação',
      subject: 'instance',
      phase: 'construct',
      role: 'rare',
      what: 'A engine aplicou o transform do spawn. `PostActorCreated` é o equivalente, para Actors nascidos em runtime, do `PostLoad` dos Actors carregados do disco: cada Actor recebe um ou outro.',
      safe: ['Lógica de pós-criação que só faz sentido para Actors spawnados'],
      mistake: {
        action: 'Colocar aqui algo que também precisa valer para Actors colocados no nível',
        why: 'Actors carregados do disco não passam por `PostActorCreated`.',
      },
    },
    {
      id: 'on-construction',
      event: 'OnConstruction(const FTransform& Transform)',
      caller: 'AActor::ExecuteConstruction',
      subject: 'instance',
      phase: 'construct',
      role: 'yours',
      what: 'É aqui que um Actor Blueprint tem os componentes de Blueprint criados e as variáveis inicializadas — o **Construction Script** roda neste ponto. `OnConstruction` é o gancho correspondente em C++.',
      set: { instanceValues: true },
      safe: ['Montar aparência que depende de propriedades: escolher mesh, cor, quantidade de peças'],
      mistake: {
        action: 'Colocar lógica de gameplay ou trabalho caro',
        why: 'Para Actors colocados no nível, a construção roda no editor e se repete a cada alteração — inclusive enquanto você arrasta o Actor.',
      },
    },
    preInit,
    initComponent,
    postInit,
    {
      id: 'on-actor-spawned',
      event: 'UWorld::OnActorSpawned',
      caller: 'World, por broadcast de um delegate',
      subject: 'world',
      phase: 'init',
      role: 'engine',
      what: 'O World avisa a quem se inscreveu que um Actor acabou de nascer. Sistemas que precisam conhecer todos os Actors usam este aviso.',
      safe: ['Em outros sistemas: registrar o novo Actor'],
      mistake: {
        action: 'Um ouvinte assumir que o Actor já está em jogo',
        why: 'O `BeginPlay` do Actor ainda não rodou: ele vem no passo seguinte.',
      },
    },
    {
      id: 'begin-play',
      event: 'BeginPlay()',
      caller: 'Engine, ainda dentro de SpawnActor',
      subject: 'instance',
      phase: 'play',
      role: 'yours',
      what: 'O jogo começa para o novo Actor. Como o mundo já está em jogo, isso acontece antes de `SpawnActor` retornar para o seu código.',
      set: { inPlay: true },
      safe: ['Lógica de gameplay: timers, spawns, procurar outros Actors', 'Ler o valor final de qualquer propriedade'],
      mistake: {
        action: 'Configurar o Actor depois que `SpawnActor` retorna e esperar que `BeginPlay` veja esses valores',
        why: '`BeginPlay` já aconteceu. Para configurar antes dele, use `SpawnActorDeferred` e `FinishSpawning`.',
      },
    },
    tick,
  ],
};

const destroyed: Scenario = {
  id: 'destroyed',
  label: 'Destroy() em jogo',
  describe: 'A tocha está em jogo e alguém chama Destroy() nela.',
  initial: PLAYING,
  note: 'O intervalo entre `EndPlay` e `FinishDestroy` não é fixo: depende de quando o garbage collector roda. Durante esse intervalo o objeto existe na memória, mas está fora do jogo.',
  steps: [
    playing,
    {
      id: 'destroy-call',
      event: 'Destroy()',
      caller: 'Seu código — ou a engine, quando o tempo de vida do Actor expira',
      subject: 'instance',
      phase: 'end',
      role: 'yours',
      what: 'Pedido de destruição. O Actor não desaparece da memória aqui: primeiro a engine encerra a participação dele no jogo.',
      safe: ['Chamar em qualquer ponto do jogo, inclusive de dentro do próprio Actor'],
      mistake: {
        action: 'Usar `delete` no Actor',
        why: 'A memória de um UObject pertence ao garbage collector. Você pede a destruição; quem libera é a engine.',
      },
    },
    {
      id: 'end-play',
      event: 'EndPlay(EEndPlayReason::Destroyed)',
      caller: 'Engine, como consequência de Destroy()',
      subject: 'instance',
      phase: 'end',
      role: 'yours',
      what: 'Último ponto garantido para lógica de gameplay. `Super::EndPlay` repassa o evento aos componentes. O parâmetro informa por que o Actor está saindo do jogo.',
      set: { inPlay: false, ticking: false },
      safe: ['Cancelar timers, remover inscrições em delegates, avisar outros sistemas', 'Ler o próprio estado: o Actor ainda está inteiro'],
      mistake: {
        action: 'Deixar a limpeza para o destrutor da classe',
        why: 'O destrutor só roda quando o garbage collector libera a memória — em um momento que você não controla, e quando outros objetos podem já não existir.',
      },
    },
    {
      id: 'pending',
      event: 'IsValid(Torch) == false',
      caller: 'Engine, ao concluir Destroy()',
      subject: 'instance',
      phase: 'end',
      role: 'engine',
      what: 'O Actor foi retirado da lista de Actors do Level e marcado para destruição. A memória continua alocada até o próximo ciclo do garbage collector. Um ponteiro guardado em outro objeto ainda aponta para ele.',
      set: { pendingDestroy: true, componentsReady: false },
      safe: ['Em outros objetos: testar `IsValid(Ptr)` antes de usar um ponteiro guardado', 'Guardar como `TWeakObjectPtr` as referências que não devem manter o Actor vivo'],
      mistake: {
        action: 'Testar só `if (Target)` e usar o Actor',
        why: 'O ponteiro não é nulo: o objeto existe na memória, mas está fora do jogo e condenado.',
      },
    },
    beginDestroy,
    finishDestroy,
  ],
};

const teardown: Scenario = {
  id: 'teardown',
  label: 'Fim do jogo',
  describe: 'Ninguém chamou Destroy(): o Play terminou ou o mapa foi trocado.',
  initial: PLAYING,
  note: 'A documentação registra uma exceção: quando um nível de streaming é descarregado e recarregado em seguida, os Actors dele podem ser reaproveitados em vez de destruídos. `EndPlay` não é garantia de que a memória será liberada.',
  steps: [
    playing,
    {
      id: 'end-play',
      event: 'EndPlay(EEndPlayReason::EndPlayInEditor)',
      caller: 'Engine, ao encerrar o mundo',
      subject: 'instance',
      phase: 'end',
      role: 'yours',
      what: 'Mesmo sem `Destroy()`, o Actor recebe `EndPlay`. Só o motivo muda: `EndPlayInEditor` (parar o Play in Editor), `LevelTransition` (troca de mapa), `RemovedFromWorld` (nível de streaming descarregado) ou `Quit` (aplicação encerrando).',
      set: { inPlay: false, ticking: false },
      safe: ['Fazer toda a limpeza de gameplay aqui, uma única vez', 'Consultar o motivo para distinguir "morreu" de "o nível acabou"'],
      mistake: {
        action: 'Fazer a limpeza só em uma função própria de morte (`Die()`, por exemplo)',
        why: '`EndPlay` é o único ponto pelo qual todos os caminhos de saída passam. Uma função própria cobre apenas o caminho que você lembrou.',
      },
    },
    {
      id: 'world-gone',
      event: 'World descartado',
      caller: 'Engine',
      subject: 'world',
      phase: 'end',
      role: 'engine',
      what: 'O World deixa de ser referenciado. Todos os Actors e componentes que pertenciam a ele ficam inalcançáveis para o garbage collector.',
      set: { pendingDestroy: true, componentsReady: false },
      safe: ['Nada: nenhum código do Actor é chamado neste passo'],
      mistake: {
        action: 'Guardar um ponteiro para um Actor em um objeto que sobrevive à troca de mapa (um subsystem, por exemplo) e usá-lo depois',
        why: 'O Actor pertencia ao mundo antigo. Referências entre mundos são uma fonte clássica de crash e de vazamento do mundo inteiro.',
      },
    },
    { ...beginDestroy, caller: 'Garbage collector, depois que o mundo foi descartado' },
    finishDestroy,
    {
      id: 'cdo-stays',
      event: 'Default__Torch permanece',
      caller: 'Nenhuma chamada: é o estado que sobra',
      subject: 'cdo',
      phase: 'template',
      role: 'engine',
      what: 'A classe e o CDO pertencem ao módulo, não ao mundo. No próximo Play, o construtor não roda de novo para o CDO — roda apenas para as novas instâncias.',
      safe: ['Contar com os defaults da classe intactos entre uma sessão de jogo e outra'],
      mistake: {
        action: 'Alterar o CDO em runtime para "configurar" a classe',
        why: 'A mudança vale para todas as instâncias futuras e sobrevive ao fim do Play no editor. Defaults se mudam no construtor ou no Blueprint.',
      },
    },
  ],
};

export const SCENARIOS: Record<ScenarioId, Scenario> = { placed, spawned, destroyed, teardown };
export const SCENARIO_ORDER: ScenarioId[] = ['placed', 'spawned', 'destroyed', 'teardown'];

/* ------------------------------ estado derivado ------------------------------ */

/** Estado do Actor depois do passo `index` (ou o estado inicial, para índices negativos). */
export function stateAt(scenario: Scenario, index: number): Flags {
  const last = Math.min(index, scenario.steps.length - 1);
  let state = scenario.initial;
  for (let i = 0; i <= last; i += 1) {
    const patch = scenario.steps[i].set;
    if (patch) state = { ...state, ...patch };
  }
  return state;
}

/** Fatos que mudaram exatamente no passo `index`. */
export function changedAt(scenario: Scenario, index: number): (keyof Flags)[] {
  const before = stateAt(scenario, index - 1);
  const after = stateAt(scenario, index);
  return FLAG_ORDER.filter((key) => before[key] !== after[key]);
}

export function indexOfStep(scenario: Scenario, id: string): number {
  return scenario.steps.findIndex((s) => s.id === id);
}
