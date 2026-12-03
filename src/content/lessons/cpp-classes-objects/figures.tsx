import { Arrow, Box, Caps, Diagram, Label } from '@/ui/diagram';
import { BlueprintGraph } from '@/ui/BlueprintGraph';

/** O que uma variável "contém" em TypeScript e em C++. */
export function ObjectModelFigure() {
  return (
    <Diagram
      width={760}
      height={236}
      label="Comparação de modelos de objeto. Em TypeScript, a variável hero guarda uma referência para um objeto no heap do runtime, que carrega metadados além dos campos; o coletor de lixo decide quando ele some. Em C++, a variável hero é o próprio objeto: oito bytes na stack, quatro para health e quatro para level, sem cabeçalho e sem ponteiro. As funções-membro ficam no código do programa, uma vez só, fora do objeto."
    >
      <Caps x={10} y={18}>TypeScript — const hero = new Character()</Caps>
      <Box x={10} y={58} w={112} h={46} title="hero" sub="uma referência" mono tone="info" />
      <Arrow from={[122, 81]} to={[176, 81]} />
      <Box x={178} y={36} w={172} h={30} title="metadados do runtime" tone="ghost" dashed />
      <Box x={178} y={66} w={172} h={30} title="health: 100" mono tone="violet" />
      <Box x={178} y={96} w={172} h={30} title="level: 1" mono tone="violet" />
      <Label x={10} y={152} size={10.5}>
        O objeto vive no heap do runtime. Copiar a variável copia a referência.
      </Label>
      <Label x={10} y={167} size={10.5}>
        Quem decide quando ele deixa de existir é o garbage collector.
      </Label>

      <Caps x={410} y={18}>C++ — Character hero;</Caps>
      <Box x={410} y={36} w={210} h={98} tone="ghost" dashed />
      <Label x={420} y={52} tone="faint" size={10}>
        stack frame de main
      </Label>
      <Box x={424} y={62} w={182} h={30} title="health = 100   (4 bytes)" mono tone="info" />
      <Box x={424} y={92} w={182} h={30} title="level = 1      (4 bytes)" mono tone="info" />
      <Label x={632} y={82} tone="fg" size={11} mono>
        hero
      </Label>
      <Label x={632} y={98} tone="faint" size={10}>
        sizeof == 8
      </Label>
      <Label x={410} y={152} size={10.5}>
        A variável É o objeto: os bytes ficam onde ela foi declarada.
      </Label>
      <Label x={410} y={167} size={10.5}>
        Copiar a variável copia os bytes. Ele morre na chave que fecha o escopo.
      </Label>

      <Box x={410} y={186} w={340} h={38} title="Character::levelUp(Character* this)" sub="código: existe uma vez, fora de qualquer objeto" mono tone="teal" />
      <Box x={10} y={186} w={340} h={38} title="Character.prototype.levelUp" sub="procurado pelo nome, em tempo de execução" mono tone="ghost" dashed />
    </Diagram>
  );
}

/** Herança e composição lado a lado: nos dois casos, um objeto dentro do outro. */
export function DerivedLayoutFigure() {
  return (
    <Diagram
      width={760}
      height={250}
      label="Layout de memória em herança e em composição. À esquerda, um objeto Bow, que herda de Weapon: ele contém primeiro um subobjeto de base Weapon inteiro, com m_damage, seguido do membro próprio m_arrows. A construção vai de cima para baixo e a destruição de baixo para cima. À direita, um objeto Character, que tem um Health como membro: m_name seguido de m_health, que por sua vez contém m_current e m_max. Fisicamente os dois casos são um objeto embutido em outro; a diferença é que Bow pode ser usado onde se espera um Weapon, e Character não pode ser usado onde se espera um Health."
    >
      <Caps x={10} y={18}>herança — class Bow : public Weapon</Caps>
      <Box x={10} y={34} w={300} h={148} tone="ghost" />
      <Label x={22} y={52} tone="fg" size={11.5} mono>
        Bow
      </Label>
      <Box x={22} y={62} w={276} h={62} tone="info" dashed />
      <Label x={32} y={78} tone="muted" size={10}>
        subobjeto de base Weapon
      </Label>
      <Box x={32} y={86} w={256} h={28} title="int m_damage" mono tone="info" />
      <Box x={22} y={134} w={276} h={36} title="int m_arrows" sub="membro próprio de Bow" mono tone="info" />
      <Arrow from={[330, 66]} to={[330, 164]} tone="ok" />
      <Label x={340} y={108} tone="ok" size={10}>
        construção
      </Label>
      <Arrow from={[350, 164]} to={[350, 124]} tone="danger" dashed />
      <Label x={340} y={148} tone="danger" size={10}>
        destruição
      </Label>
      <Label x={10} y={204} size={10.5}>
        Um Bow* converte para Weapon*: existe um Weapon inteiro lá dentro.
      </Label>
      <Label x={10} y={219} size={10.5}>
        Todo o contrato público de Weapon passa a ser contrato de Bow.
      </Label>

      <Caps x={430} y={18}>composição — Health m_health;</Caps>
      <Box x={430} y={34} w={320} h={148} tone="ghost" />
      <Label x={442} y={52} tone="fg" size={11.5} mono>
        Character
      </Label>
      <Box x={442} y={62} w={296} h={30} title="const char* m_name" mono tone="info" />
      <Box x={442} y={100} w={296} h={72} tone="info" dashed />
      <Label x={452} y={116} tone="muted" size={10}>
        membro m_health, do tipo Health
      </Label>
      <Box x={452} y={124} w={134} h={36} title="int m_current" mono tone="info" />
      <Box x={594} y={124} w={134} h={36} title="int m_max" mono tone="info" />
      <Label x={430} y={204} size={10.5}>
        Character não converte para Health, e expõe só o que escolher expor.
      </Label>
      <Label x={430} y={219} size={10.5}>
        Trocar Health por outro tipo afeta apenas o código de Character.
      </Label>
    </Diagram>
  );
}

/** O caminho de uma chamada virtual: objeto → vptr → vtable → função. */
export function VtableFigure() {
  return (
    <Diagram
      width={760}
      height={318}
      label="Mecanismo de chamada virtual usado por MSVC, GCC e Clang. Um ponteiro w, do tipo Weapon*, aponta para um objeto Bow. O objeto começa com um ponteiro escondido, o vptr, seguido dos campos m_damage e m_arrows. O vptr aponta para a vtable de Bow, uma tabela única por classe com um endereço de função por slot: slot zero para o destrutor, slot um para attack, que aponta para Bow::attack, e slot dois para name, que aponta para Weapon::name porque Bow não a sobrescreve. Um objeto Sword tem seu próprio vptr, que aponta para a vtable de Sword, onde o slot um aponta para Sword::attack. A chamada w->attack() lê o vptr, lê o slot um e faz uma chamada indireta."
    >
      <Caps x={10} y={18}>variável</Caps>
      <Caps x={166} y={18}>objetos — um vptr em cada</Caps>
      <Caps x={388} y={18}>vtables — uma por classe</Caps>
      <Caps x={626} y={18}>código</Caps>

      <Box x={10} y={36} w={104} h={44} title="Weapon* w" sub="tipo estático" mono tone="info" />
      <Arrow from={[114, 52]} to={[164, 52]} />

      <Label x={166} y={148} tone="faint" size={10}>
        objeto Bow
      </Label>
      <Box x={166} y={36} w={150} h={32} title="vptr" mono tone="teal" />
      <Box x={166} y={68} w={150} h={32} title="m_damage = 10" mono tone="violet" />
      <Box x={166} y={100} w={150} h={32} title="m_arrows = 5" mono tone="violet" />

      <Label x={166} y={292} tone="faint" size={10}>
        objeto Sword
      </Label>
      <Box x={166} y={200} w={150} h={32} title="vptr" mono tone="teal" />
      <Box x={166} y={232} w={150} h={32} title="m_damage = 25" mono tone="violet" />

      <Arrow from={[316, 52]} to={[386, 52]} tone="teal" label="1" labelOffset={-7} />
      <Box x={388} y={36} w={180} h={32} title="[0]  ~Weapon()" mono tone="teal" />
      <Box x={388} y={68} w={180} h={32} title="[1]  attack()" mono tone="accent" />
      <Box x={388} y={100} w={180} h={32} title="[2]  name()" mono tone="teal" />
      <Label x={388} y={148} tone="faint" size={10}>
        vtable de Bow
      </Label>

      <Arrow from={[316, 216]} to={[386, 216]} tone="teal" />
      <Box x={388} y={200} w={180} h={32} title="[0]  ~Weapon()" mono tone="teal" />
      <Box x={388} y={232} w={180} h={32} title="[1]  attack()" mono tone="teal" />
      <Box x={388} y={264} w={180} h={32} title="[2]  name()" mono tone="teal" />
      <Label x={388} y={312} tone="faint" size={10}>
        vtable de Sword
      </Label>

      <Box x={626} y={68} w={124} h={32} title="Bow::attack" mono tone="accent" />
      <Box x={626} y={142} w={124} h={32} title="Weapon::name" mono />
      <Box x={626} y={232} w={124} h={32} title="Sword::attack" mono />

      <Arrow from={[568, 84]} to={[624, 84]} tone="accent" label="2 → 3" labelOffset={-7} />
      <Arrow from={[568, 116]} to={[624, 150]} />
      <Arrow from={[568, 248]} to={[624, 248]} />
      <Arrow from={[568, 280]} to={[624, 168]} />

      <Label x={10} y={112} tone="muted" size={10.5}>
        w-&gt;attack():
      </Label>
      <Label x={10} y={128} tone="muted" size={10.5}>
        1 ler o vptr
      </Label>
      <Label x={10} y={143} tone="muted" size={10.5}>
        2 ler o slot [1]
      </Label>
      <Label x={10} y={158} tone="muted" size={10.5}>
        3 call indireto
      </Label>
    </Diagram>
  );
}

/** Sobrescrever BeginPlay em um Blueprint e chamar a implementação da classe pai. */
export function BlueprintParentCallFigure() {
  return (
    <BlueprintGraph
      width={760}
      height={132}
      label="Grafo de eventos de um Blueprint derivado de uma classe C++. O nó Event BeginPlay inicia a execução, que segue para o nó Parent: BeginPlay — a chamada à implementação da classe pai — e depois para um nó Print String com o texto Blueprint: BeginPlay."
      highlight={['parent']}
      nodes={[
        { id: 'event', title: 'Event BeginPlay', kind: 'event', x: 24, y: 30, width: 170, outputs: [{ id: 'then', type: 'exec' }] },
        {
          id: 'parent',
          title: 'Parent: BeginPlay',
          subtitle: 'implementação da classe pai',
          kind: 'function',
          x: 268,
          y: 30,
          width: 200,
          inputs: [{ id: 'exec', type: 'exec' }],
          outputs: [{ id: 'then', type: 'exec' }],
        },
        {
          id: 'print',
          title: 'Print String',
          kind: 'function',
          x: 506,
          y: 30,
          width: 230,
          inputs: [
            { id: 'exec', type: 'exec' },
            { id: 'text', label: 'In String', type: 'string', value: 'Blueprint: BeginPlay' },
          ],
          outputs: [{ id: 'then', type: 'exec' }],
        },
      ]}
      wires={[
        { from: ['event', 'then'], to: ['parent', 'exec'] },
        { from: ['parent', 'then'], to: ['print', 'exec'] },
      ]}
    />
  );
}
