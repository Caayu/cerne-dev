import { Arrow, Box, Caps, Diagram, Label } from '@/ui/diagram';

/** O projeto dividido por procedência: o que pessoas escrevem, o que ferramentas produzem. */
export function SourceVsDerivedFigure() {
  return (
    <Diagram
      width={760}
      height={312}
      label="Procedência dos arquivos de um projeto Unreal. À esquerda, a fonte, escrita por pessoas: MyGame.uproject, Source, Plugins, Config e Content. No centro, as ferramentas: a cadeia de build (UBT, UHT, compilador e linker) lê o .uproject, Source e Plugins; o Unreal Editor lê Config e Content. À direita, o que as ferramentas produzem: a cadeia de build escreve Intermediate, o arquivo MyGame.sln e Binaries, de onde o editor carrega as DLLs dos módulos; o editor escreve DerivedDataCache e Saved. Tudo o que está à direita pode ser apagado e reconstruído."
    >
      <Caps x={10} y={18}>fonte · escrita por pessoas</Caps>
      <Caps x={385} y={18} anchor="middle">ferramentas</Caps>
      <Caps x={750} y={18} anchor="end">derivado · reconstruível</Caps>

      {/* código */}
      <Box x={10} y={36} w={150} h={30} title="MyGame.uproject" mono />
      <Box x={10} y={74} w={150} h={30} title="Source/" mono />
      <Box x={10} y={112} w={150} h={30} title="Plugins/" mono />

      <Arrow from={[160, 51]} to={[298, 72]} />
      <Arrow from={[160, 89]} to={[298, 89]} />
      <Arrow from={[160, 127]} to={[298, 106]} />

      <Box x={300} y={54} w={170} h={70} title="Cadeia de build" sub="UBT · UHT · compilador · linker" />

      <Arrow from={[470, 72]} to={[598, 51]} tone="teal" />
      <Arrow from={[470, 89]} to={[598, 89]} tone="teal" dashed />
      <Arrow from={[470, 106]} to={[598, 127]} tone="teal" />

      <Box x={600} y={36} w={150} h={30} title="Intermediate/" mono tone="teal" dashed />
      <Box x={600} y={74} w={150} h={30} title="MyGame.sln" mono tone="teal" dashed />
      <Box x={600} y={112} w={150} h={30} title="Binaries/" mono tone="teal" dashed />

      {/* dados */}
      <Box x={10} y={182} w={150} h={30} title="Config/" mono />
      <Box x={10} y={220} w={150} h={30} title="Content/" mono />

      <Arrow from={[160, 197]} to={[298, 208]} />
      <Arrow from={[160, 235]} to={[298, 224]} />

      <Box x={300} y={184} w={170} h={64} title="Unreal Editor" sub="carrega, processa, salva" />

      <Arrow from={[470, 208]} to={[598, 197]} tone="teal" />
      <Arrow from={[470, 224]} to={[598, 235]} />

      <Box x={600} y={182} w={150} h={30} title="DerivedDataCache/" mono tone="teal" dashed />
      <Box x={600} y={220} w={150} h={30} title="Saved/" mono tone="ghost" dashed />

      <Arrow from={[640, 142]} to={[440, 183]} tone="teal" dashed label="o editor carrega as DLLs" labelOffset={-8} />

      <Label x={10} y={282} size={10.5}>
        Apague esta coluna e o projeto acabou:
      </Label>
      <Label x={10} y={297} size={10.5}>
        só o controle de versão a traz de volta.
      </Label>
      <Label x={750} y={282} size={10.5} anchor="end">
        Apague esta coluna e nada se perde:
      </Label>
      <Label x={750} y={297} size={10.5} anchor="end">
        as ferramentas a refazem — cobrando tempo.
      </Label>
    </Diagram>
  );
}

/** O que cada tipo de dependência deixa passar pela fronteira de um módulo. */
export function ModuleDependencyFigure() {
  return (
    <Diagram
      width={760}
      height={330}
      label="Fronteiras do módulo MyGame. O módulo tem duas pastas: Public, com Enemy.h, e Private, com Enemy.cpp. Outro módulo, MyGameEditor, depende de MyGame: pode incluir o que está em Public e não enxerga o que está em Private. Enemy.h inclui headers do módulo Engine, que por isso é dependência pública de MyGame; Enemy.cpp inclui headers de MyInventory, que por isso é dependência privada. A dependência pública se propaga: MyGameEditor recebe também os caminhos de include de Engine. A privada não se propaga: MyGameEditor não recebe nada de MyInventory."
    >
      <Arrow from={[85, 150]} to={[665, 108]} tone="info" dashed curve={-112} label="pública se propaga: quem inclui Enemy.h precisa dos headers de Engine" labelOffset={-8} />

      <Box x={10} y={152} w={150} h={62} title="MyGameEditor" sub="depende de MyGame" />

      <rect x={250} y={78} width={220} height={236} rx={6} fill="none" stroke="var(--color-line-strong)" strokeWidth={1.2} />
      <Caps x={262} y={96}>módulo MyGame</Caps>
      <Box x={265} y={108} w={190} h={74} title="Public/" sub="Enemy.h · a interface" mono tone="info" />
      <Box x={265} y={212} w={190} h={84} title="Private/" sub="Enemy.cpp · a implementação" mono dashed />

      <Arrow from={[160, 172]} to={[263, 146]} tone="ok" label="pode incluir" labelOffset={-9} />
      <Arrow from={[160, 198]} to={[263, 250]} tone="danger" dashed label="não enxerga" labelOffset={18} />

      <Box x={580} y={110} w={170} h={62} title="Engine" sub="dependência pública" tone="info" />
      <Box x={580} y={224} w={170} h={62} title="MyInventory" sub="dependência privada" />

      <Arrow from={[455, 141]} to={[578, 141]} tone="info" label="Enemy.h inclui" />
      <Arrow from={[455, 255]} to={[578, 255]} label="só Enemy.cpp inclui" />

      <Label x={665} y={304} size={10.5} anchor="middle" tone="faint">
        não chega a MyGameEditor
      </Label>
    </Diagram>
  );
}
