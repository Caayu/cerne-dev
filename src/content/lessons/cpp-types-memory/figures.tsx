import { useId } from 'react';
import { Arrow, Box, Caps, Diagram, Label } from '@/ui/diagram';
import { BlueprintGraph } from '@/ui/BlueprintGraph';
import { PRESETS, computeLayout, type Layout } from '@/labs/struct-layout/sim';

/** Quatro bytes, três leituras: o tipo decide o significado. */
export function SameBytesFigure() {
  const bytes = ['00', '00', '80', 'BF'];
  const x0 = 270;
  const cell = 55;
  return (
    <Diagram
      width={760}
      height={258}
      label="Quatro bytes consecutivos na memória, com os valores hexadecimais 00, 00, 80 e BF. Lidos como uint32 valem 3.212.836.864. Lidos como int32 valem menos 1.082.130.432. Lidos como float valem menos 1,0. Os bytes são os mesmos; o que muda é o tipo usado para lê-los."
    >
      <Caps x={x0} y={18}>memória — endereços crescem para a direita</Caps>
      {bytes.map((b, i) => (
        <g key={i}>
          <Box x={x0 + i * cell} y={28} w={cell - 5} h={44} title={b} mono tone="accent" />
          <Label x={x0 + i * cell + (cell - 5) / 2} y={88} anchor="middle" tone="faint" size={10} mono>
            +{i}
          </Label>
        </g>
      ))}

      <Arrow from={[x0 + 20, 96]} to={[125, 158]} label="lidos como uint32" labelOffset={-10} />
      <Arrow from={[x0 + 107, 96]} to={[x0 + 107, 158]} />
      <Arrow from={[x0 + 195, 96]} to={[635, 158]} label="lidos como float" labelOffset={-10} />
      <Label x={x0 + 115} y={132} tone="muted" size={10.5}>
        lidos como int32
      </Label>

      <Box x={20} y={160} w={210} h={58} title="3 212 836 864" sub="inteiro sem sinal" mono />
      <Box x={272} y={160} w={210} h={58} title="−1 082 130 432" sub="inteiro em complemento de dois" mono />
      <Box x={530} y={160} w={210} h={58} title="−1.0" sub="IEEE 754: sinal, expoente, mantissa" mono />

      <Label x={380} y={246} anchor="middle" tone="faint" size={10.5}>
        Nada nos bytes indica qual leitura é a correta. Essa informação existe só no código: é o tipo.
      </Label>
    </Diagram>
  );
}

/** A régua do ponto flutuante: mesma quantidade de marcas a cada vez que a magnitude dobra. */
export function FloatSpacingFigure() {
  const x0 = 30;
  const unit = 43.5;
  const axisY = 78;
  const ticks: number[] = [];
  for (let e = 0; e < 4; e++) for (let m = 0; m < 4; m++) ticks.push(2 ** e * (1 + m / 4));
  ticks.push(16);
  const binades = [
    { from: 1, to: 2, step: '0,25' },
    { from: 2, to: 4, step: '0,5' },
    { from: 4, to: 8, step: '1' },
    { from: 8, to: 16, step: '2' },
  ];
  const real = [
    { at: '1', step: '≈ 0,00000012' },
    { at: '100', step: '≈ 0,0000076' },
    { at: '1 000 000', step: '0,0625' },
    { at: '16 777 216', step: '2' },
  ];
  return (
    <Diagram
      width={760}
      height={250}
      label="Reta numérica de 1 a 16 com as marcas dos valores representáveis de um ponto flutuante de brinquedo com 3 bits de precisão. Entre 1 e 2 há quatro marcas, espaçadas de 0,25. Entre 2 e 4, quatro marcas espaçadas de 0,5. Entre 4 e 8, espaçadas de 1. Entre 8 e 16, espaçadas de 2. Abaixo, o espaçamento real de um float de 32 bits: cerca de 0,00000012 perto de 1; cerca de 0,0000076 perto de 100; 0,0625 perto de um milhão; 2 a partir de 16.777.216."
    >
      <Caps x={x0} y={18}>ponto flutuante de brinquedo: 3 bits de precisão</Caps>
      <line x1={x0 + unit} y1={axisY} x2={x0 + 16 * unit} y2={axisY} stroke="var(--color-line-strong)" strokeWidth={1.2} />
      {ticks.map((t) => {
        const power = Number.isInteger(Math.log2(t));
        return (
          <g key={t}>
            <line
              x1={x0 + t * unit}
              y1={axisY - (power ? 14 : 8)}
              x2={x0 + t * unit}
              y2={axisY + (power ? 14 : 8)}
              stroke={power ? 'var(--color-fg)' : 'var(--color-accent)'}
              strokeWidth={power ? 1.4 : 1.2}
            />
            {power ? (
              <Label x={x0 + t * unit} y={axisY - 22} anchor="middle" tone="fg" size={11} mono>
                {t}
              </Label>
            ) : null}
          </g>
        );
      })}
      {binades.map((b) => (
        <g key={b.from}>
          <Label x={x0 + ((b.from + b.to) / 2) * unit} y={axisY + 34} anchor="middle" tone="muted" size={10.5}>
            passo {b.step}
          </Label>
        </g>
      ))}
      <Label x={x0} y={axisY + 58} tone="faint" size={10.5}>
        Cada faixa entre potências de 2 tem a mesma quantidade de valores. Quando a magnitude dobra, o passo dobra.
      </Label>

      <Caps x={x0} y={170}>float real (24 bits de precisão): distância entre vizinhos</Caps>
      {real.map((r, i) => (
        <g key={r.at}>
          <Box x={x0 + i * 178} y={182} w={166} h={50} title={r.step} sub={`perto de ${r.at}`} mono tone={i === real.length - 1 ? 'accent' : 'neutral'} />
        </g>
      ))}
    </Diagram>
  );
}

/* ------------------------------ struct ------------------------------ */

const BYTE = 17;

function Strip({ x, y, layout, names, patternId }: { x: number; y: number; layout: Layout; names: string[]; patternId: string }) {
  const singles = layout.segments.filter((s) => s.kind === 'member' && s.size === 1).map((s) => ({ offset: s.offset, name: names[s.member!] }));
  return (
    <g>
      {layout.segments.map((s) => {
        const sx = x + s.offset * BYTE;
        const w = s.size * BYTE;
        if (s.kind === 'padding') {
          return (
            <g key={`p${s.offset}`}>
              <rect x={sx + 1} y={y} width={w - 2} height={30} rx={3} fill={`url(#${patternId})`} stroke="var(--color-line-strong)" strokeWidth={1} strokeDasharray="3 3" />
            </g>
          );
        }
        const name = names[s.member!];
        return (
          <g key={`m${s.offset}`}>
            <rect x={sx + 1} y={y} width={w - 2} height={30} rx={3} fill="var(--color-raised)" stroke="var(--color-fg)" strokeWidth={1.1} />
            {s.size > 1 ? (
              <text x={sx + w / 2} y={y + 19} textAnchor="middle" fill="var(--color-fg)" fontSize={10.5} fontFamily="var(--font-mono)">
                {name}
              </text>
            ) : null}
          </g>
        );
      })}
      {groupSingles(singles).map((g) => (
        <text key={g.offset} x={x + g.offset * BYTE + 2} y={y - 6} fill="var(--color-muted)" fontSize={10} fontFamily="var(--font-mono)">
          {g.names.join(' · ')}
        </text>
      ))}
      {Array.from({ length: Math.floor(layout.size / 8) + 1 }, (_, i) => i * 8).map((o) => (
        <g key={o}>
          <line x1={x + o * BYTE} y1={y + 32} x2={x + o * BYTE} y2={y + 38} stroke="var(--color-faint)" strokeWidth={1} />
          <text x={x + o * BYTE} y={y + 49} textAnchor="middle" fill="var(--color-faint)" fontSize={9.5} fontFamily="var(--font-mono)">
            {o}
          </text>
        </g>
      ))}
    </g>
  );
}

/** Junta membros de 1 byte vizinhos em um rótulo só, para não sobrepor texto. */
function groupSingles(singles: { offset: number; name: string }[]): { offset: number; names: string[] }[] {
  const out: { offset: number; names: string[]; last: number }[] = [];
  for (const s of singles) {
    const prev = out[out.length - 1];
    if (prev && s.offset === prev.last + 1) {
      prev.names.push(s.name);
      prev.last = s.offset;
    } else {
      out.push({ offset: s.offset, names: [s.name], last: s.offset });
    }
  }
  return out;
}

/** O mesmo struct em duas ordens de declaração: 40 bytes contra 24. */
export function StructPaddingFigure() {
  const patternId = useId();
  const bad = PRESETS[0].members;
  const good = PRESETS[1].members;
  const badLayout = computeLayout(bad);
  const goodLayout = computeLayout(good);
  const x = 40;
  return (
    <Diagram
      width={760}
      height={262}
      label={`O struct EnemyState em duas ordens de declaração. Na ordem original — isAlive, health, team, level, isStunned, speed, flags — ocupa ${badLayout.size} bytes, dos quais ${badLayout.padding} são padding: 7 bytes depois de isAlive, 3 depois de team, 3 depois de isStunned e 6 no fim. Reordenado do maior alinhamento para o menor — health, level, speed, flags, isAlive, team, isStunned — ocupa ${goodLayout.size} bytes, com ${goodLayout.padding} bytes de padding no fim.`}
    >
      <defs>
        <pattern id={patternId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="var(--color-line-strong)" strokeWidth="2" />
        </pattern>
      </defs>

      <Caps x={x} y={16}>como foi escrito</Caps>
      <Label x={x + 40 * BYTE} y={16} anchor="end" tone="fg" size={11} mono>
        sizeof = {badLayout.size} · {badLayout.padding} bytes de padding
      </Label>
      <Strip x={x} y={44} layout={badLayout} names={bad.map((m) => m.name)} patternId={patternId} />

      <Caps x={x} y={134}>mesmos membros, do maior alinhamento para o menor</Caps>
      <Label x={x + 40 * BYTE} y={134} anchor="end" tone="fg" size={11} mono>
        sizeof = {goodLayout.size} · {goodLayout.padding} bytes de padding
      </Label>
      <Strip x={x} y={162} layout={goodLayout} names={good.map((m) => m.name)} patternId={patternId} />

      <rect x={x} y={238} width={22} height={12} rx={2} fill="var(--color-raised)" stroke="var(--color-fg)" strokeWidth={1} />
      <Label x={x + 30} y={248} size={10.5}>
        dados de um membro
      </Label>
      <rect x={x + 170} y={238} width={22} height={12} rx={2} fill={`url(#${patternId})`} stroke="var(--color-line-strong)" strokeWidth={1} strokeDasharray="3 3" />
      <Label x={x + 200} y={248} size={10.5}>
        padding: bytes reservados que não guardam nada
      </Label>
      <Label x={x + 40 * BYTE} y={248} anchor="end" tone="faint" size={10.5}>
        números: offset em bytes
      </Label>
    </Diagram>
  );
}

/** Em Blueprint, as conversões entre Integer e Float são nós visíveis no grafo. */
export function BlueprintConversionFigure() {
  return (
    <BlueprintGraph
      width={760}
      height={132}
      label="Grafo de Blueprint com quatro nós puros ligados da esquerda para a direita. A variável Level, do tipo Integer, entra em um nó de conversão To Float. O resultado, um Float, é multiplicado por 1,5. O produto passa por um nó Truncate, que descarta a parte fracionária e devolve um Integer."
      highlight={['toFloat', 'truncate']}
      nodes={[
        { id: 'level', title: 'Level', kind: 'variable', x: 16, y: 44, width: 110, outputs: [{ id: 'v', label: 'Level', type: 'int' }] },
        {
          id: 'toFloat',
          title: 'To Float (Integer)',
          subtitle: 'conversão inserida pelo editor',
          kind: 'pure',
          x: 164,
          y: 22,
          width: 190,
          inputs: [{ id: 'in', type: 'int' }],
          outputs: [{ id: 'out', type: 'float' }],
        },
        {
          id: 'mul',
          title: 'Multiply',
          kind: 'pure',
          x: 392,
          y: 22,
          width: 150,
          inputs: [
            { id: 'a', type: 'float' },
            { id: 'b', type: 'float', value: '1.5' },
          ],
          outputs: [{ id: 'out', type: 'float' }],
        },
        {
          id: 'truncate',
          title: 'Truncate',
          subtitle: 'descarta a fração',
          kind: 'pure',
          x: 580,
          y: 22,
          width: 164,
          inputs: [{ id: 'in', type: 'float' }],
          outputs: [{ id: 'out', label: 'Return Value', type: 'int' }],
        },
      ]}
      wires={[
        { from: ['level', 'v'], to: ['toFloat', 'in'] },
        { from: ['toFloat', 'out'], to: ['mul', 'a'] },
        { from: ['mul', 'out'], to: ['truncate', 'in'] },
      ]}
    />
  );
}
