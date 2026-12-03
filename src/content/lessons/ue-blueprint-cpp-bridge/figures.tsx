import { Arrow, Box, Caps, Diagram, Label } from '@/ui/diagram';
import { BlueprintGraph, type BpNode, type BpWire } from '@/ui/BlueprintGraph';
import { CodeBlock } from '@/ui/code/CodeBlock';

/** Do header anotado até a tabela que a engine consulta em runtime. */
export function ReflectionPipelineFigure() {
  const consumers: { title: string; sub: string; tone: 'neutral' | 'violet' }[] = [
    { title: 'Painel Details', sub: 'o que mostrar e editar', tone: 'neutral' },
    { title: 'Serialização', sub: 'o que salvar no asset', tone: 'neutral' },
    { title: 'Garbage collector', sub: 'quais referências seguir', tone: 'neutral' },
    { title: 'Replicação', sub: 'o que enviar pela rede', tone: 'neutral' },
    { title: 'Blueprint', sub: 'quais nós existem', tone: 'violet' },
  ];
  return (
    <Diagram
      width={760}
      height={352}
      label="Fluxo da reflexão: o Unreal Header Tool lê as macros de Door.h e gera Door.generated.h e Door.gen.cpp. Esses arquivos são compilados junto com o seu código na DLL do módulo. Quando o módulo é carregado, o código gerado registra a classe: uma tabela com cada propriedade e função marcada, seu tipo, sua posição e seus specifiers. Painel Details, serialização, garbage collector, replicação e Blueprint consultam essa tabela."
    >
      <Caps x={10} y={18}>build</Caps>
      <Box x={10} y={32} w={150} h={52} title="Door.h" sub="UCLASS · UPROPERTY · UFUNCTION" mono tone="info" />
      <Arrow from={[160, 58]} to={[188, 58]} />
      <Box x={190} y={32} w={96} h={52} title="UHT" sub="lê as macros" tone="teal" />
      <Arrow from={[286, 58]} to={[314, 58]} />
      <Box x={316} y={24} w={160} h={68} title="Door.generated.h" sub="Door.gen.cpp" mono tone="teal" dashed />
      <Arrow from={[476, 58]} to={[504, 58]} />
      <Box x={506} y={32} w={112} h={52} title="compilador" sub="e linker" />
      <Arrow from={[618, 58]} to={[640, 58]} />
      <Box x={642} y={32} w={108} h={52} title="DLL do módulo" sub="seu código + gerado" tone="ok" />

      <Arrow from={[696, 84]} to={[622, 150]} tone="teal" curve={-18} />
      <Label x={636} y={112} size={10.5}>
        ao carregar o módulo,
      </Label>
      <Label x={636} y={126} size={10.5}>
        o código gerado
      </Label>
      <Label x={636} y={140} size={10.5}>
        registra a classe
      </Label>

      <Caps x={10} y={124}>runtime</Caps>
      <Box x={140} y={132} w={480} h={112} tone="teal" />
      <Label x={154} y={152} size={12} tone="fg" weight={600}>
        UClass de ADoor
      </Label>
      <Label x={606} y={152} size={10.5} anchor="end">
        uma tabela que o programa pode percorrer
      </Label>
      <Label x={154} y={176} size={10.5} mono tone="fg">
        OpenAngle
      </Label>
      <Label x={250} y={176} size={10.5} mono>
        float · posição no objeto · EditDefaultsOnly, BlueprintReadOnly
      </Label>
      <Label x={154} y={196} size={10.5} mono tone="fg">
        Open
      </Label>
      <Label x={250} y={196} size={10.5} mono>
        função · parâmetros · ponteiro para o thunk · BlueprintCallable
      </Label>
      <Label x={154} y={216} size={10.5} mono tone="fg">
        OnOpened
      </Label>
      <Label x={250} y={216} size={10.5} mono>
        função · BlueprintImplementableEvent
      </Label>
      <Label x={154} y={235} size={10} tone="faint">
        membros sem macro não têm linha aqui: para a engine, não existem
      </Label>

      {consumers.map((c, i) => {
        const x = 6 + i * 154;
        return (
          <g key={c.title}>
            <Arrow from={[x + 66, 288]} to={[Math.min(Math.max(x + 66, 170), 590), 246]} dashed tone={c.tone === 'violet' ? 'violet' : 'neutral'} />
            <Box x={x} y={290} w={132} h={50} title={c.title} sub={c.sub} tone={c.tone} />
          </g>
        );
      })}
      <Label x={380} y={272} size={10.5} anchor="middle" tone="faint">
        consultam
      </Label>
    </Diagram>
  );
}

/** Os dois sentidos em que uma chamada atravessa a fronteira. */
export function CallPathsFigure() {
  return (
    <Diagram
      width={760}
      height={286}
      label="Dois caminhos de chamada. Primeiro, Blueprint chama C++: o nó Open do grafo, compilado em bytecode, é executado pela VM do Blueprint, que monta um frame com os argumentos e invoca o thunk gerado pelo UHT; o thunk desempacota os argumentos e chama ADoor::Open. Segundo, C++ chama Blueprint: o código C++ chama OnOpened; o corpo dessa função foi gerado pelo UHT e procura a função pelo nome na classe do objeto; se um Blueprint a implementa, a VM executa o grafo; se não, e a função for um BlueprintNativeEvent, executa a função _Implementation escrita em C++."
    >
      <Caps x={10} y={18}>blueprint chama c++ · BlueprintCallable, BlueprintPure</Caps>
      <Box x={10} y={30} w={150} h={52} title="nó Open" sub="bytecode do grafo" tone="violet" />
      <Arrow from={[160, 56]} to={[204, 56]} tone="violet" />
      <Box x={206} y={30} w={150} h={52} title="VM do Blueprint" sub="monta o frame com os argumentos" tone="violet" />
      <Arrow from={[356, 56]} to={[400, 56]} tone="teal" />
      <Box x={402} y={30} w={150} h={52} title="thunk" sub="gerado: frame → argumentos C++" tone="teal" />
      <Arrow from={[552, 56]} to={[596, 56]} tone="info" />
      <Box x={598} y={30} w={152} h={52} title="ADoor::Open()" sub="o C++ que você escreveu" mono tone="info" />

      <Caps x={10} y={130}>c++ chama blueprint · BlueprintImplementableEvent, BlueprintNativeEvent</Caps>
      <Box x={10} y={142} w={150} h={52} title="OnOpened();" sub="uma chamada C++ comum" mono tone="info" />
      <Arrow from={[160, 168]} to={[204, 168]} tone="teal" />
      <Box x={206} y={142} w={150} h={52} title="corpo gerado" sub="procura a função pelo nome" tone="teal" />
      <Arrow from={[356, 168]} to={[400, 168]} tone="violet" label="há override" />
      <Box x={402} y={142} w={150} h={52} title="VM do Blueprint" sub="executa o bytecode" tone="violet" />
      <Arrow from={[552, 168]} to={[596, 168]} tone="violet" />
      <Box x={598} y={142} w={152} h={52} title="Event On Opened" sub="grafo do Blueprint derivado" tone="violet" />

      <Arrow from={[281, 194]} to={[281, 226]} tone="info" dashed />
      <Box x={206} y={228} w={220} h={46} title="CanOpen_Implementation()" sub="sem override · só em NativeEvent" mono tone="info" dashed />
      <Label x={440} y={248} size={10.5}>
        Em um ImplementableEvent sem implementação,
      </Label>
      <Label x={440} y={262} size={10.5}>
        a chamada simplesmente não faz nada.
      </Label>
    </Diagram>
  );
}

const doorNodes: BpNode[] = [
  {
    id: 'ev',
    title: 'Event On Opened',
    subtitle: 'declarado em ADoor (C++)',
    kind: 'event',
    x: 16,
    y: 20,
    width: 200,
    outputs: [{ id: 'then', type: 'exec' }],
  },
  {
    id: 'snd',
    title: 'Play Sound at Location',
    kind: 'function',
    x: 262,
    y: 20,
    width: 210,
    inputs: [
      { id: 'in', type: 'exec' },
      { id: 'sound', label: 'Sound', type: 'object', value: 'SFX_DoorOpen' },
      { id: 'loc', label: 'Location', type: 'vector' },
    ],
    outputs: [{ id: 'out', type: 'exec' }],
  },
  {
    id: 'rot',
    title: 'Set Relative Rotation',
    subtitle: 'Target is Scene Component',
    kind: 'function',
    x: 530,
    y: 20,
    width: 214,
    inputs: [
      { id: 'in', type: 'exec' },
      { id: 'target', label: 'Target', type: 'object' },
      { id: 'rotation', label: 'New Rotation', type: 'struct' },
    ],
    outputs: [{ id: 'out', type: 'exec' }],
  },
  {
    id: 'where',
    title: 'Get Actor Location',
    kind: 'pure',
    x: 16,
    y: 124,
    width: 190,
    inputs: [{ id: 'self', label: 'Target', type: 'object', value: 'self' }],
    outputs: [{ id: 'ret', label: 'Return Value', type: 'vector' }],
  },
  { id: 'mesh', title: 'Door Mesh', kind: 'variable', x: 366, y: 134, width: 124, outputs: [{ id: 'v', type: 'object' }] },
  { id: 'angle', title: 'Open Angle', kind: 'variable', x: 150, y: 232, width: 130, outputs: [{ id: 'v', type: 'float' }] },
  {
    id: 'mk',
    title: 'Make Rotator',
    kind: 'pure',
    x: 318,
    y: 176,
    width: 172,
    inputs: [
      { id: 'roll', label: 'X (Roll)', type: 'float', value: '0.0' },
      { id: 'pitch', label: 'Y (Pitch)', type: 'float', value: '0.0' },
      { id: 'yaw', label: 'Z (Yaw)', type: 'float' },
    ],
    outputs: [{ id: 'ret', label: 'Return Value', type: 'struct' }],
  },
];

const doorWires: BpWire[] = [
  { from: ['ev', 'then'], to: ['snd', 'in'] },
  { from: ['snd', 'out'], to: ['rot', 'in'] },
  { from: ['where', 'ret'], to: ['snd', 'loc'] },
  { from: ['mesh', 'v'], to: ['rot', 'target'] },
  { from: ['angle', 'v'], to: ['mk', 'yaw'] },
  { from: ['mk', 'ret'], to: ['rot', 'rotation'] },
];

const doorApi = `// Door.h — o que ADoor oferece ao Blueprint
UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Door")
float OpenAngle = 90.0f;                 // dado: o grafo lê, não grava

UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Door")
TObjectPtr<UStaticMeshComponent> DoorMesh;   // peça montada em C++

UFUNCTION(BlueprintImplementableEvent, Category = "Door")
void OnOpened();                         // gancho: C++ avisa, o grafo reage`;

/** A API nativa de ADoor e o grafo do Blueprint derivado que a consome. */
export function DoorBoundaryFigure() {
  return (
    <div className="space-y-3">
      <CodeBlock code={doorApi} context="unreal" dense highlight={[3, 6, 9]} className="!my-0" />
      <BlueprintGraph
        nodes={doorNodes}
        wires={doorWires}
        width={760}
        height={292}
        highlight={['ev', 'angle', 'mesh']}
        label="Grafo de eventos de BP_Door. O nó de evento On Opened, declarado em C++, dispara pela linha de execução o nó Play Sound at Location e, em seguida, Set Relative Rotation. Pinos de dados: Get Actor Location, nó pure, fornece a posição do som; a variável Door Mesh é o alvo da rotação; a variável Open Angle alimenta o pino Yaw de Make Rotator, nó pure, cujo resultado é a nova rotação."
      />
    </div>
  );
}
