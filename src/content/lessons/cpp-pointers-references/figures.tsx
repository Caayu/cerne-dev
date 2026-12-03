import { Arrow, Box, Caps, Diagram, Label } from '@/ui/diagram';
import { BlueprintGraph } from '@/ui/BlueprintGraph';

/** Cópia, ponteiro e referência: as três relações possíveis com um objeto. */
export function ThreeRelationsFigure() {
  return (
    <Diagram
      width={760}
      height={250}
      label="Três painéis. Cópia: a e b são dois objetos separados, ambos valendo 10, em endereços diferentes. Ponteiro: p é um terceiro objeto, de 8 bytes, cujo valor é 0x1000, o endereço de a; uma seta liga p a a. Referência: existe um único objeto, de valor 10, com dois nomes, a e r."
    >
      {/* cópia */}
      <Caps x={12} y={18}>cópia</Caps>
      <Label x={12} y={38} mono size={12} tone="fg">
        int b = a;
      </Label>
      <Label x={14} y={66} mono size={11.5} tone="fg" weight={600}>
        a
      </Label>
      <Label x={108} y={66} mono size={10} tone="faint" anchor="end">
        0x1000
      </Label>
      <Box x={12} y={72} w={98} h={44} title="10" mono tone="info" />
      <Label x={128} y={132} mono size={11.5} tone="fg" weight={600}>
        b
      </Label>
      <Label x={222} y={132} mono size={10} tone="faint" anchor="end">
        0x1004
      </Label>
      <Box x={126} y={138} w={98} h={44} title="10" mono tone="info" />
      <Arrow from={[84, 118]} to={[150, 136]} dashed label="valor copiado" labelOffset={20} curve={-10} />
      <Label x={12} y={212} size={10.5}>
        Dois objetos. Depois da cópia,
      </Label>
      <Label x={12} y={227} size={10.5}>
        mudar um não afeta o outro.
      </Label>

      <path d="M250 8 V242" stroke="var(--color-line)" strokeWidth={1} />

      {/* ponteiro */}
      <Caps x={268} y={18}>ponteiro</Caps>
      <Label x={268} y={38} mono size={12} tone="fg">
        int* p = &amp;a;
      </Label>
      <Label x={270} y={66} mono size={11.5} tone="fg" weight={600}>
        a
      </Label>
      <Label x={364} y={66} mono size={10} tone="faint" anchor="end">
        0x1000
      </Label>
      <Box x={268} y={72} w={98} h={44} title="10" mono tone="info" />
      <Label x={384} y={132} mono size={11.5} tone="fg" weight={600}>
        p
      </Label>
      <Label x={478} y={132} mono size={10} tone="faint" anchor="end">
        0x1008
      </Label>
      <Box x={382} y={138} w={98} h={44} title="0x1000" mono />
      <Arrow from={[382, 160]} to={[330, 119]} tone="info" curve={-16} label="*p" labelOffset={16} />
      <Label x={268} y={212} size={10.5}>
        Dois objetos: um int e um endereço.
      </Label>
      <Label x={268} y={227} size={10.5}>
        p pode guardar outro endereço — ou nenhum.
      </Label>

      <path d="M506 8 V242" stroke="var(--color-line)" strokeWidth={1} />

      {/* referência */}
      <Caps x={524} y={18}>referência</Caps>
      <Label x={524} y={38} mono size={12} tone="fg">
        int&amp; r = a;
      </Label>
      <Label x={526} y={66} mono size={11.5} tone="fg" weight={600}>
        a
      </Label>
      <Label x={546} y={66} mono size={11.5} tone="accent" weight={600}>
        r
      </Label>
      <Label x={620} y={66} mono size={10} tone="faint" anchor="end">
        0x1000
      </Label>
      <Box x={524} y={72} w={98} h={44} title="10" mono tone="info" />
      <Label x={524} y={160} size={10.5} tone="faint">
        nenhum objeto novo:
      </Label>
      <Label x={524} y={175} size={10.5} tone="faint">
        r não tem endereço próprio
      </Label>
      <Label x={524} y={212} size={10.5}>
        Um objeto, dois nomes. O vínculo
      </Label>
      <Label x={524} y={227} size={10.5}>
        é feito na declaração e nunca muda.
      </Label>
    </Diagram>
  );
}

const STATES: {
  title: string;
  value: string;
  target: 'alive' | 'none' | 'unknown' | 'dead';
  test: string;
  use: string;
}[] = [
  { title: 'válido', value: '0x1000', target: 'alive', test: 'true', use: 'ok' },
  { title: 'nulo', value: 'nullptr', target: 'none', test: 'false', use: 'UB — em geral, crash imediato' },
  { title: 'não inicializado', value: '0x????', target: 'unknown', test: 'ler p já é UB', use: 'UB — endereço qualquer' },
  { title: 'dangling', value: '0x1010', target: 'dead', test: 'true', use: 'UB — pode “funcionar”' },
];

/** Os quatro estados de um ponteiro e o que o código consegue distinguir. */
export function PointerStatesFigure() {
  return (
    <Diagram
      width={760}
      height={236}
      label="Quatro estados de um ponteiro. Válido: guarda 0x1000 e há um objeto vivo nesse endereço; o teste if (p) dá true e usar *p é correto. Nulo: guarda nullptr e não aponta para objeto algum; if (p) dá false; usar *p é comportamento indefinido, em geral um crash imediato. Não inicializado: guarda bytes quaisquer; até ler p é comportamento indefinido. Dangling: guarda 0x1010, onde havia um objeto que já foi destruído; if (p) dá true, exatamente como no ponteiro válido, e usar *p é comportamento indefinido que pode aparentar funcionar."
    >
      {STATES.map((s, i) => {
        const x = 10 + i * 188;
        const bad = s.target !== 'alive';
        return (
          <g key={s.title}>
            <Caps x={x} y={18}>{s.title}</Caps>
            <Box x={x} y={30} w={168} h={40} title={s.value} sub="p" mono tone={s.target === 'alive' ? 'neutral' : s.target === 'none' ? 'ghost' : 'danger'} />
            {s.target === 'none' ? (
              <Label x={x + 84} y={112} anchor="middle" size={10.5} tone="faint">
                não aponta para nenhum objeto
              </Label>
            ) : (
              <>
                <Arrow from={[x + 84, 70]} to={[x + 84, 96]} tone={bad ? 'danger' : 'info'} dashed={bad} />
                <Box
                  x={x}
                  y={98}
                  w={168}
                  h={40}
                  title={s.target === 'alive' ? 'objeto vivo' : s.target === 'dead' ? 'objeto destruído' : 'memória qualquer'}
                  sub={s.target === 'alive' ? 'int · 10' : s.target === 'dead' ? 'o endereço pode ter novo dono' : 'ou endereço não mapeado'}
                  tone={s.target === 'alive' ? 'info' : 'danger'}
                  dashed={bad}
                />
              </>
            )}
            <Label x={x} y={168} size={10} tone="faint" mono>
              if (p)
            </Label>
            <Label x={x} y={184} size={11} tone={s.target === 'dead' ? 'danger' : 'fg'} weight={s.target === 'dead' ? 600 : undefined}>
              {s.test}
            </Label>
            <Label x={x} y={208} size={10} tone="faint" mono>
              *p
            </Label>
            <Label x={x} y={224} size={11} tone={bad ? 'danger' : 'ok'}>
              {s.use}
            </Label>
          </g>
        );
      })}
    </Diagram>
  );
}

const MEMBERS = ['health', 'stamina', 'mana', 'level'];

/** Por que um acesso por ponteiro nulo falha em um endereço pequeno, e não em zero. */
export function NullOffsetFigure() {
  const cellW = 118;
  const x0 = 150;
  return (
    <Diagram
      width={760}
      height={232}
      label="Um struct Character com quatro membros int: health no offset 0, stamina no offset 4, mana no offset 8 e level no offset 12. Com target apontando para um objeto em 0x2000, target->stamina lê o endereço 0x2004. Com target nulo, a mesma conta dá 0 mais 4: o programa tenta ler o endereço 0x4, que nunca é mapeado, e o sistema operacional encerra o processo."
    >
      <Caps x={10} y={18}>layout de Character</Caps>
      {MEMBERS.map((m, i) => (
        <g key={m}>
          <Label x={x0 + i * cellW + cellW / 2} y={18} anchor="middle" size={10} tone="faint" mono>
            offset {i * 4}
          </Label>
        </g>
      ))}

      <Label x={10} y={50} size={11} tone="fg" mono>
        target = 0x2000
      </Label>
      <Label x={10} y={66} size={10.5}>
        objeto vivo
      </Label>
      {MEMBERS.map((m, i) => (
        <Box key={m} x={x0 + i * cellW} y={30} w={cellW - 6} h={44} title={m} sub={`0x200${(i * 4).toString(16).toUpperCase()}`} mono tone={i === 1 ? 'accent' : 'info'} />
      ))}

      <Label x={10} y={128} size={11} tone="danger" mono>
        target = nullptr
      </Label>
      <Label x={10} y={144} size={10.5}>
        nenhum objeto
      </Label>
      {MEMBERS.map((m, i) => (
        <Box key={m} x={x0 + i * cellW} y={108} w={cellW - 6} h={44} title={m} sub={`0x${(i * 4).toString(16).toUpperCase()}`} mono tone={i === 1 ? 'danger' : 'ghost'} dashed />
      ))}

      <Arrow from={[x0 + cellW + 56, 76]} to={[x0 + cellW + 56, 106]} tone="accent" dashed />
      <Label x={x0 + cellW + 66} y={95} size={10} tone="faint">
        mesma conta: endereço em target + 4
      </Label>

      <Label x={10} y={186} size={11} tone="fg" mono>
        target-&gt;stamina
      </Label>
      <Label x={x0} y={186} size={11}>
        lê 4 bytes em (endereço guardado em target) + (offset de stamina) = 0 + 4
      </Label>
      <Label x={x0} y={208} size={11} tone="danger" mono>
        EXCEPTION_ACCESS_VIOLATION reading address 0x0000000000000004
      </Label>
    </Diagram>
  );
}

/** O equivalente em Blueprint a `if (IsValid(Target)) { Target->Destroy(); }`. */
export function BlueprintIsValidFigure() {
  return (
    <BlueprintGraph
      width={760}
      height={216}
      label="Grafo de Blueprint. Event BeginPlay liga sua execução ao nó Is Valid. A variável Target, uma referência de objeto para Actor, alimenta o pino Input Object de Is Valid e o pino Target de Destroy Actor. A saída de execução Is Valid segue para Destroy Actor; a saída Is Not Valid segue para Print String com o texto sem alvo."
      highlight={['valid']}
      nodes={[
        { id: 'begin', title: 'Event BeginPlay', kind: 'event', x: 16, y: 24, width: 150, outputs: [{ id: 'exec', type: 'exec' }] },
        { id: 'target', title: 'Target', kind: 'variable', x: 36, y: 138, width: 130, outputs: [{ id: 'value', type: 'object' }] },
        {
          id: 'valid',
          title: 'Is Valid',
          kind: 'flow',
          x: 232,
          y: 24,
          width: 170,
          inputs: [
            { id: 'exec', type: 'exec' },
            { id: 'object', label: 'Input Object', type: 'object' },
          ],
          outputs: [
            { id: 'yes', label: 'Is Valid', type: 'exec' },
            { id: 'no', label: 'Is Not Valid', type: 'exec' },
          ],
        },
        {
          id: 'destroy',
          title: 'Destroy Actor',
          subtitle: 'Target is Actor',
          kind: 'function',
          x: 480,
          y: 12,
          width: 180,
          inputs: [
            { id: 'exec', type: 'exec' },
            { id: 'target', label: 'Target', type: 'object' },
          ],
          outputs: [{ id: 'then', type: 'exec' }],
        },
        {
          id: 'print',
          title: 'Print String',
          kind: 'function',
          x: 480,
          y: 124,
          width: 180,
          inputs: [
            { id: 'exec', type: 'exec' },
            { id: 'text', label: 'In String', type: 'string', value: 'sem alvo' },
          ],
          outputs: [{ id: 'then', type: 'exec' }],
        },
      ]}
      wires={[
        { from: ['begin', 'exec'], to: ['valid', 'exec'] },
        { from: ['target', 'value'], to: ['valid', 'object'] },
        { from: ['target', 'value'], to: ['destroy', 'target'] },
        { from: ['valid', 'yes'], to: ['destroy', 'exec'] },
        { from: ['valid', 'no'], to: ['print', 'exec'] },
      ]}
    />
  );
}
