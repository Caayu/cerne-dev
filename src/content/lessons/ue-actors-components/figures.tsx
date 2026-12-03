import { Arrow, Box, Caps, Diagram, Label } from '@/ui/diagram';
import { BlueprintGraph, type BpNode, type BpWire } from '@/ui/BlueprintGraph';
import { CodeBlock } from '@/ui/code/CodeBlock';

/** Herança multiplica classes por combinação; composição soma peças. */
export function InheritanceVsCompositionFigure() {
  return (
    <Diagram
      width={760}
      height={318}
      label="À esquerda, herança: a classe AProp tem três filhas, ALitProp, ADestructibleProp e AInteractiveProp; cada combinação de capacidades exige mais uma classe, como ALitDestructibleProp, ALitInteractiveProp e ADestructibleInteractiveProp, e ainda falta a que tem as três. À direita, composição: três componentes — luz, vida e interação — existem uma vez cada, e os Actors ATorch, AChest e ABarrel apenas escolhem quais usar."
    >
      <Caps x={10} y={18}>herança: uma classe por combinação</Caps>
      <Box x={130} y={32} w={110} h={34} title="AProp" mono />
      <Box x={10} y={104} w={104} h={34} title="ALitProp" mono tone="info" />
      <Box x={124} y={104} w={122} h={34} title="ADestructibleProp" mono tone="info" />
      <Box x={256} y={104} w={114} h={34} title="AInteractiveProp" mono tone="info" />
      <Arrow from={[62, 104]} to={[160, 67]} />
      <Arrow from={[185, 104]} to={[185, 67]} />
      <Arrow from={[313, 104]} to={[212, 67]} />

      <Box x={10} y={182} w={150} h={34} title="ALitDestructibleProp" mono tone="danger" dashed />
      <Box x={170} y={182} w={144} h={34} title="ALitInteractiveProp" mono tone="danger" dashed />
      <Box x={60} y={232} w={204} h={34} title="ADestructibleInteractiveProp" mono tone="danger" dashed />
      <Arrow from={[70, 182]} to={[62, 139]} tone="danger" dashed />
      <Arrow from={[230, 182]} to={[80, 139]} tone="danger" dashed />
      <Arrow from={[120, 232]} to={[170, 139]} tone="danger" dashed curve={-26} />
      <Label x={10} y={288} tone="muted" size={10.5}>
        3 capacidades → até 7 classes. 4 → até 15. E o código de
      </Label>
      <Label x={10} y={302} tone="muted" size={10.5}>
        “destrutível” precisa existir em mais de um ramo.
      </Label>

      <line x1={392} y1={10} x2={392} y2={308} stroke="var(--color-line)" strokeWidth={1} />

      <Caps x={410} y={18}>composição: uma classe por capacidade</Caps>
      <Box x={410} y={32} w={104} h={40} title="Light" sub="componente" tone="accent" />
      <Box x={524} y={32} w={104} h={40} title="Health" sub="componente" tone="accent" />
      <Box x={638} y={32} w={112} h={40} title="Interactable" sub="componente" tone="accent" />

      <Box x={410} y={130} w={104} h={44} title="ATorch" sub="Actor" mono tone="info" />
      <Box x={524} y={130} w={104} h={44} title="AChest" sub="Actor" mono tone="info" />
      <Box x={638} y={130} w={112} h={44} title="ABarrel" sub="Actor" mono tone="info" />

      <Arrow from={[462, 130]} to={[462, 73]} tone="accent" />
      <Arrow from={[566, 130]} to={[572, 73]} tone="accent" />
      <Arrow from={[600, 130]} to={[680, 73]} tone="accent" />
      <Arrow from={[680, 130]} to={[590, 73]} tone="accent" />
      <Arrow from={[660, 130]} to={[490, 73]} tone="accent" />

      <Label x={410} y={204} tone="fg" size={11} weight={600}>
        ATorch = luz
      </Label>
      <Label x={410} y={222} tone="fg" size={11} weight={600}>
        AChest = vida + interação
      </Label>
      <Label x={410} y={240} tone="fg" size={11} weight={600}>
        ABarrel = vida + luz
      </Label>
      <Label x={410} y={288} tone="muted" size={10.5}>
        3 capacidades → 3 componentes. Um Actor novo é uma nova
      </Label>
      <Label x={410} y={302} tone="muted" size={10.5}>
        combinação, não um novo ramo da árvore.
      </Label>
    </Diagram>
  );
}

/** Onde um Actor vive: World → Level → Actor → Components. */
export function WorldHierarchyFigure() {
  return (
    <Diagram
      width={760}
      height={330}
      label="Contenção de objetos em um jogo Unreal. Um UWorld contém um ou mais ULevel: o nível persistente e níveis de streaming. Cada ULevel contém Actors. O Actor ATorch possui quatro componentes: Root, um USceneComponent que é o RootComponent; Holder, um UStaticMeshComponent anexado a Root; Flame, um UPointLightComponent anexado a Holder; e Health, um UActorComponent que pertence ao Actor mas fica fora da hierarquia de attachment."
    >
      <rect x={6} y={8} width={748} height={314} rx={7} fill="none" stroke="var(--color-line-strong)" strokeWidth={1.2} />
      <Label x={18} y={28} tone="fg" size={12.5} weight={600} mono>
        UWorld
      </Label>
      <Label x={76} y={28} tone="muted" size={10.5}>
        o universo em execução: tempo, física, lista de níveis
      </Label>

      <rect x={18} y={40} width={540} height={270} rx={6} fill="var(--color-panel)" stroke="var(--color-teal)" strokeWidth={1.2} />
      <Label x={30} y={60} tone="fg" size={12.5} weight={600} mono>
        ULevel
      </Label>
      <Label x={82} y={60} tone="muted" size={10.5}>
        nível persistente: uma coleção de Actors (o arquivo .umap)
      </Label>

      <Box x={574} y={40} w={168} h={56} title="ULevel" sub="nível de streaming" mono tone="teal" dashed />
      <Box x={574} y={108} w={168} h={56} title="ULevel" sub="nível de streaming" mono tone="teal" dashed />
      <Label x={574} y={186} tone="faint" size={10.5}>
        carregados e descarregados
      </Label>
      <Label x={574} y={200} tone="faint" size={10.5}>
        durante o jogo
      </Label>

      <rect x={30} y={74} width={380} height={224} rx={6} fill="var(--color-info-soft)" stroke="var(--color-info)" strokeWidth={1.2} />
      <Label x={42} y={94} tone="fg" size={12.5} weight={600} mono>
        ATorch
      </Label>
      <Label x={94} y={94} tone="muted" size={10.5}>
        Actor: identidade, ciclo de vida, dono dos componentes
      </Label>

      <Caps x={42} y={118}>hierarquia de attachment</Caps>
      <Box x={42} y={126} w={170} h={40} title="Root" sub="USceneComponent · raiz" mono tone="accent" />
      <Box x={72} y={180} w={186} h={40} title="Holder" sub="UStaticMeshComponent" mono />
      <Box x={102} y={234} w={186} h={40} title="Flame" sub="UPointLightComponent" mono />
      <path d="M54 166 V200 H72" fill="none" stroke="var(--color-faint)" strokeWidth={1.3} />
      <path d="M84 220 V254 H102" fill="none" stroke="var(--color-faint)" strokeWidth={1.3} />

      <Caps x={300} y={118}>sem transform</Caps>
      <Box x={300} y={126} w={98} h={40} title="Health" sub="lógica" mono tone="violet" />

      <Box x={424} y={74} w={122} h={40} title="AChest" sub="Actor" mono tone="info" />
      <Box x={424} y={126} w={122} h={40} title="APlayerStart" sub="Actor" mono tone="info" />
      <Box x={424} y={178} w={122} h={40} title="…" sub="milhares de Actors" tone="ghost" dashed />
    </Diagram>
  );
}

/** As três famílias de componentes e o que cada nível da herança acrescenta. */
export function ComponentFamilyFigure() {
  return (
    <Diagram
      width={760}
      height={306}
      label="Hierarquia de classes dos componentes. UObject é a base. UActorComponent acrescenta dono e ciclo de vida: BeginPlay, Tick, EndPlay; exemplos: UHealthComponent, do seu projeto, e UCharacterMovementComponent. USceneComponent deriva de UActorComponent e acrescenta transform e attachment; exemplos: USpringArmComponent e UPointLightComponent. UPrimitiveComponent deriva de USceneComponent e acrescenta geometria para renderizar e colidir; exemplos: UStaticMeshComponent, USkeletalMeshComponent e USphereComponent."
    >
      <Box x={10} y={14} w={150} h={40} title="UObject" sub="reflexão · GC · CDO" mono tone="ghost" />
      <Arrow from={[85, 76]} to={[85, 55]} />

      <Box x={10} y={76} w={150} h={46} title="UActorComponent" sub="dono + ciclo de vida" mono tone="violet" />
      <Arrow from={[85, 150]} to={[85, 123]} />
      <Box x={10} y={150} w={150} h={46} title="USceneComponent" sub="+ transform e attachment" mono tone="info" />
      <Arrow from={[85, 224]} to={[85, 197]} />
      <Box x={10} y={224} w={150} h={46} title="UPrimitiveComponent" sub="+ geometria" mono tone="accent" />

      <Caps x={190} y={70}>não ocupa lugar no mundo</Caps>
      <Box x={190} y={78} w={160} h={42} title="UHealthComponent" sub="seu código" mono tone="violet" dashed />
      <Box x={360} y={78} w={214} h={42} title="UCharacterMovementComponent" sub="engine" mono tone="violet" dashed />
      <Label x={588} y={96} tone="muted" size={10.5}>
        dados e comportamento;
      </Label>
      <Label x={588} y={110} tone="muted" size={10.5}>
        nenhum custo de transform
      </Label>

      <Caps x={190} y={144}>tem posição, rotação e escala — mas nada para desenhar</Caps>
      <Box x={190} y={152} w={160} h={42} title="USpringArmComponent" sub="braço de câmera" mono tone="info" dashed />
      <Box x={360} y={152} w={170} h={42} title="UPointLightComponent" sub="luz" mono tone="info" dashed />
      <Label x={544} y={170} tone="muted" size={10.5}>
        pode ser pai ou filho de outro
      </Label>
      <Label x={544} y={184} tone="muted" size={10.5}>
        componente de cena
      </Label>

      <Caps x={190} y={218}>tem geometria: renderiza e/ou colide</Caps>
      <Box x={190} y={226} w={160} h={42} title="UStaticMeshComponent" sub="mesh rígida" mono tone="accent" dashed />
      <Box x={360} y={226} w={170} h={42} title="USkeletalMeshComponent" sub="mesh animada" mono tone="accent" dashed />
      <Box x={540} y={226} w={130} h={42} title="USphereComponent" sub="só colisão" mono tone="accent" dashed />

      <Label x={10} y={294} tone="faint" size={10.5}>
        Caixas tracejadas: exemplos. Entre elas e a base de cada linha existem classes intermediárias, omitidas aqui.
      </Label>
    </Diagram>
  );
}

/** Um transform relativo interpretado no espaço do pai. */
export function TransformChainFigure() {
  // 1 unidade da Unreal = 1.6 px; origem do mundo em (60, 44).
  const px = (x: number, y: number): [number, number] => [60 + x * 1.6, 44 + y * 1.6];
  const [rx, ry] = px(100, 50);
  const [gx, gy] = px(140, 50);
  const [cx, cy] = px(100, 90);
  return (
    <Diagram
      width={760}
      height={270}
      label="Vista de cima. A raiz Root está na posição de mundo 100, 50 com yaw de 90 graus, então seu eixo X local aponta para o +Y do mundo. O filho Arm tem localização relativa 40, 0. Sem a rotação do pai ele estaria em 140, 50; com a rotação, o deslocamento gira 90 graus e o filho fica em 100, 90."
    >
      <Caps x={10} y={18}>vista de cima · X para a frente, Y para a direita</Caps>
      <line x1={60} y1={44} x2={380} y2={44} stroke="var(--color-line-strong)" strokeWidth={1} />
      <line x1={60} y1={44} x2={60} y2={250} stroke="var(--color-line-strong)" strokeWidth={1} />
      <Label x={384} y={48} tone="faint" size={10.5} mono>
        +X
      </Label>
      <Label x={52} y={264} tone="faint" size={10.5} mono>
        +Y
      </Label>
      <Label x={46} y={38} tone="faint" size={10} mono>
        (0, 0)
      </Label>

      <Arrow from={[rx, ry]} to={[gx - 6, gy]} tone="ghost" dashed />
      <circle cx={gx} cy={gy} r={5} fill="none" stroke="var(--color-faint)" strokeDasharray="3 2" strokeWidth={1.3} />
      <Label x={gx + 10} y={gy - 6} tone="faint" size={10.5}>
        onde Arm estaria se o pai
      </Label>
      <Label x={gx + 10} y={gy + 8} tone="faint" size={10.5}>
        não estivesse girado: (140, 50)
      </Label>

      <Arrow from={[rx, ry]} to={[cx, cy - 7]} tone="info" />
      <path d={`M${rx + 30} ${ry} A30 30 0 0 1 ${rx} ${ry + 30}`} fill="none" stroke="var(--color-info)" strokeWidth={1.2} strokeDasharray="2 2" />
      <Label x={rx + 22} y={ry + 30} tone="info" size={10.5}>
        yaw 90°
      </Label>

      <circle cx={rx} cy={ry} r={5.5} fill="var(--color-info)" />
      <Label x={rx - 8} y={ry - 10} tone="fg" size={11} weight={600} anchor="end" mono>
        Root
      </Label>
      <Label x={rx - 8} y={ry + 4} tone="muted" size={10.5} anchor="end">
        mundo (100, 50)
      </Label>

      <circle cx={cx} cy={cy} r={5.5} fill="var(--color-accent)" />
      <Label x={cx - 8} y={cy + 4} tone="fg" size={11} weight={600} anchor="end" mono>
        Arm
      </Label>
      <Label x={cx - 8} y={cy + 18} tone="muted" size={10.5} anchor="end">
        relativo (40, 0)
      </Label>
      <Label x={cx + 10} y={cy + 4} tone="accent" size={10.5}>
        mundo (100, 90)
      </Label>

      <Caps x={440} y={78}>mundo(filho) = mundo(pai) ∘ relativo(filho)</Caps>
      <Label x={440} y={104} tone="muted" size={11}>
        1. escala do pai
      </Label>
      <Label x={580} y={104} tone="fg" size={11} mono>
        (40, 0) × 1 = (40, 0)
      </Label>
      <Label x={440} y={128} tone="muted" size={11}>
        2. rotação do pai
      </Label>
      <Label x={580} y={128} tone="fg" size={11} mono>
        girar 90° → (0, 40)
      </Label>
      <Label x={440} y={152} tone="muted" size={11}>
        3. translação do pai
      </Label>
      <Label x={580} y={152} tone="fg" size={11} mono>
        (100, 50) + (0, 40)
      </Label>
      <line x1={440} y1={164} x2={750} y2={164} stroke="var(--color-line)" strokeWidth={1} />
      <Label x={440} y={184} tone="muted" size={11}>
        posição de mundo
      </Label>
      <Label x={580} y={184} tone="accent" size={11} mono weight={600}>
        (100, 90)
      </Label>
      <Label x={440} y={208} tone="muted" size={11}>
        yaw de mundo
      </Label>
      <Label x={580} y={208} tone="fg" size={11} mono>
        90° + 0° = 90°
      </Label>
      <Label x={440} y={232} tone="muted" size={11}>
        escala de mundo
      </Label>
      <Label x={580} y={232} tone="fg" size={11} mono>
        1 × 1 = 1
      </Label>
    </Diagram>
  );
}

/** As chamadas do ciclo de vida em uma linha, com o que existe em cada trecho. */
export function LifecycleStripFigure() {
  const cells: { x: number; w: number; title: string; sub: string; tone: 'teal' | 'violet' | 'info' | 'ok' | 'neutral' | 'danger' }[] = [
    { x: 10, w: 96, title: 'Construtor', sub: 'no CDO', tone: 'teal' },
    { x: 114, w: 96, title: 'Construtor', sub: 'na instância', tone: 'violet' },
    { x: 218, w: 112, title: 'OnConstruction', sub: 'ou PostLoad', tone: 'violet' },
    { x: 338, w: 108, title: 'PostInitialize', sub: 'Components', tone: 'info' },
    { x: 454, w: 80, title: 'BeginPlay', sub: 'uma vez', tone: 'ok' },
    { x: 542, w: 58, title: 'Tick', sub: 'por frame', tone: 'ok' },
    { x: 608, w: 70, title: 'EndPlay', sub: 'uma vez', tone: 'neutral' },
    { x: 686, w: 64, title: 'GC', sub: 'depois', tone: 'danger' },
  ];
  return (
    <Diagram
      width={760}
      height={196}
      label="Linha do tempo do ciclo de vida. Construtor no CDO, ao carregar o módulo, sem mundo. Construtor na instância. OnConstruction, para Actors spawnados, ou PostLoad, para carregados do disco: valores por instância aplicados. PostInitializeComponents: componentes prontos. BeginPlay, uma vez: o jogo começou. Tick, a cada frame. EndPlay, uma vez: saída do jogo. Garbage collector, em um momento posterior: memória liberada. Código de gameplay pertence ao trecho entre BeginPlay e EndPlay."
    >
      {cells.map((c, i) => (
        <g key={i}>
          <Box x={c.x} y={56} w={c.w} h={46} title={c.title} sub={c.sub} tone={c.tone} />
          {i < cells.length - 1 ? <Arrow from={[c.x + c.w, 79]} to={[cells[i + 1].x, 79]} /> : null}
        </g>
      ))}

      <path d="M10 44 V36 H106 V44" fill="none" stroke="var(--color-teal)" strokeWidth={1.2} />
      <Label x={58} y={28} anchor="middle" tone="muted" size={10.5}>
        uma vez por classe
      </Label>
      <Label x={58} y={14} anchor="middle" tone="faint" size={10}>
        sem World
      </Label>

      <path d="M114 44 V36 H750 V44" fill="none" stroke="var(--color-violet)" strokeWidth={1.2} />
      <Label x={432} y={28} anchor="middle" tone="muted" size={10.5}>
        uma vez por instância
      </Label>

      <path d="M454 114 V122 H678 V114" fill="none" stroke="var(--color-ok)" strokeWidth={1.2} />
      <Label x={566} y={138} anchor="middle" tone="fg" size={11} weight={600}>
        código de gameplay mora aqui
      </Label>

      <path d="M10 114 V122 H330 V114" fill="none" stroke="var(--color-faint)" strokeWidth={1.2} />
      <Label x={170} y={138} anchor="middle" tone="muted" size={10.5}>
        montar a estrutura e os valores padrão
      </Label>
      <Label x={170} y={152} anchor="middle" tone="faint" size={10.5}>
        também roda no editor, sem Play
      </Label>

      <Label x={10} y={184} tone="faint" size={10.5}>
        Simplificado: a página Actor Lifecycle lista mais chamadas e três caminhos de criação. O laboratório abaixo percorre cada um.
      </Label>
    </Diagram>
  );
}

const torchNodes: BpNode[] = [
  {
    id: 'ev',
    title: 'Event BeginPlay',
    subtitle: 'disparado por Super::BeginPlay()',
    kind: 'event',
    x: 16,
    y: 22,
    width: 218,
    outputs: [{ id: 'then', type: 'exec' }],
  },
  {
    id: 'set',
    title: 'Set Intensity',
    subtitle: 'Target is Light Component',
    kind: 'function',
    x: 420,
    y: 22,
    width: 212,
    inputs: [
      { id: 'in', type: 'exec' },
      { id: 'target', label: 'Target', type: 'object' },
      { id: 'value', label: 'New Intensity', type: 'float', value: '8000.0' },
    ],
    outputs: [{ id: 'out', type: 'exec' }],
  },
  { id: 'flame', title: 'Flame', kind: 'variable', x: 250, y: 108, width: 110, outputs: [{ id: 'v', type: 'object' }] },
];

const torchWires: BpWire[] = [
  { from: ['ev', 'then'], to: ['set', 'in'] },
  { from: ['flame', 'v'], to: ['set', 'target'] },
];

const torchCpp = `void ATorch::BeginPlay()
{
    Super::BeginPlay();          // dispara o Event BeginPlay do Blueprint
    Flame->SetIntensity(8000.0f);
}`;

/** O mesmo comportamento escrito no grafo de BP_Torch e em C++. */
export function TorchBlueprintFigure() {
  return (
    <div className="space-y-3">
      <BlueprintGraph
        nodes={torchNodes}
        wires={torchWires}
        width={760}
        height={164}
        highlight={['ev', 'flame']}
        label="Grafo de eventos de BP_Torch. O nó Event BeginPlay dispara, pela linha de execução, o nó Set Intensity. O alvo de Set Intensity é a variável Flame, o componente de luz herdado da classe C++ ATorch; o pino New Intensity tem o valor literal 8000."
      />
      <CodeBlock dense code={torchCpp} lang="cpp" context="unreal" title="Torch.cpp — o equivalente em C++" highlight={[3, 4]} className="!my-0" />
    </div>
  );
}
