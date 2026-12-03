import { Arrow, Box, Caps, Diagram, Label } from '@/ui/diagram';

/** O caminho de três arquivos-fonte até um executável. */
export function PipelineFigure() {
  return (
    <Diagram
      width={760}
      height={300}
      label="Pipeline de build: main.cpp e player.cpp são pré-processados separadamente, cada um com uma cópia de player.h, formando duas translation units. Cada uma é compilada em um object file. O linker une main.o, player.o e bibliotecas em game.exe."
    >
      <Caps x={10} y={18}>arquivos-fonte</Caps>
      <Caps x={205} y={18}>pré-processador →</Caps>
      <Caps x={410} y={18}>compilador →</Caps>
      <Caps x={610} y={18}>linker →</Caps>

      <Box x={10} y={40} w={120} h={42} title="main.cpp" mono tone="info" />
      <Box x={10} y={112} w={120} h={42} title="player.h" sub="só declarações" mono tone="teal" dashed />
      <Box x={10} y={184} w={120} h={42} title="player.cpp" mono tone="info" />

      <Arrow from={[130, 61]} to={[203, 61]} />
      <Arrow from={[130, 205]} to={[203, 205]} />
      <Arrow from={[130, 126]} to={[203, 76]} tone="teal" dashed label="#include" labelOffset={-8} />
      <Arrow from={[130, 140]} to={[203, 190]} tone="teal" dashed label="#include" labelOffset={16} />

      <Box x={205} y={36} w={150} h={50} title="TU de main.cpp" sub="texto já expandido" />
      <Box x={205} y={180} w={150} h={50} title="TU de player.cpp" sub="texto já expandido" />

      <Arrow from={[355, 61]} to={[408, 61]} />
      <Arrow from={[355, 205]} to={[408, 205]} />

      <Box x={410} y={36} w={150} h={50} title="main.o" sub="usa takeDamage (U)" mono tone="accent" />
      <Box x={410} y={180} w={150} h={50} title="player.o" sub="define takeDamage (T)" mono tone="accent" />
      <Box x={410} y={250} w={150} h={38} title="bibliotecas" sub=".lib · .a" tone="ghost" dashed />

      <Arrow from={[560, 61]} to={[612, 118]} />
      <Arrow from={[560, 205]} to={[612, 148]} />
      <Arrow from={[560, 269]} to={[640, 165]} dashed />

      <Box x={612} y={105} w={136} h={58} title="game.exe" sub="símbolos resolvidos" mono tone="ok" />

      <Label x={282} y={136} anchor="middle" tone="faint" size={10.5}>
        compiladas isoladamente:
      </Label>
      <Label x={282} y={150} anchor="middle" tone="faint" size={10.5}>
        uma não enxerga a outra
      </Label>
    </Diagram>
  );
}

/** As duas ferramentas que a Unreal coloca antes do compilador. */
export function UnrealBuildChainFigure() {
  return (
    <Diagram
      width={760}
      height={236}
      label="Cadeia de build da Unreal: o Unreal Build Tool lê os arquivos .Target.cs e .Build.cs e orquestra tudo. Primeiro chama o Unreal Header Tool, que lê os headers com macros como UCLASS e gera os arquivos .generated.h e .gen.cpp. Depois chama o compilador, que produz arquivos .obj, e o linker, que produz a DLL do módulo."
    >
      <Box x={10} y={14} w={740} h={44} title="Unreal Build Tool (UBT)" sub="lê .Target.cs e .Build.cs · decide o que compilar, com quais flags, e o que linkar" tone="violet" />

      <Arrow from={[110, 58]} to={[110, 98]} tone="violet" dashed />
      <Arrow from={[330, 58]} to={[330, 98]} tone="violet" dashed />
      <Arrow from={[520, 58]} to={[520, 98]} tone="violet" dashed />
      <Arrow from={[680, 58]} to={[680, 98]} tone="violet" dashed />

      <Box x={10} y={100} w={130} h={52} title="Enemy.h" sub="UCLASS(), GENERATED_BODY()" mono tone="info" />
      <Arrow from={[140, 126]} to={[186, 126]} />
      <Box x={188} y={100} w={104} h={52} title="UHT" sub="gera código" tone="teal" />
      <Arrow from={[292, 126]} to={[318, 126]} />
      <Box x={320} y={92} w={150} h={68} title="Enemy.generated.h" sub="Enemy.gen.cpp" mono tone="teal" dashed />
      <Arrow from={[470, 126]} to={[488, 126]} />
      <Box x={490} y={100} w={92} h={52} title="compilador" sub="→ .obj" />
      <Arrow from={[582, 126]} to={[608, 126]} />
      <Box x={610} y={100} w={140} h={52} title="linker" sub="→ UnrealEditor-MyGame.dll" tone="ok" />

      <Caps x={10} y={186}>etapas próprias da Unreal</Caps>
      <Label x={10} y={204} size={10.5}>
        UBT e UHT rodam ANTES do pré-processador.
      </Label>
      <Label x={10} y={219} size={10.5}>
        O compilador nunca vê UCLASS como “sintaxe nova”: vê macros comuns.
      </Label>
      <Caps x={490} y={186}>as três etapas de sempre</Caps>
      <Label x={490} y={204} size={10.5}>
        Pré-processamento, compilação e linking
      </Label>
      <Label x={490} y={219} size={10.5}>
        funcionam exatamente como em C++ padrão.
      </Label>
    </Diagram>
  );
}
