import { Arrow, Box, Caps, Diagram, Label, toneFill, toneStroke, type DiagramTone } from '@/ui/diagram';

/** Uma célula de memória: nome à esquerda, valor à direita. */
function Cell({ x, y, w, name, value, tone = 'info', ghost = false }: { x: number; y: number; w: number; name: string; value: string; tone?: DiagramTone; ghost?: boolean }) {
  return (
    <g opacity={ghost ? 0.6 : 1}>
      <rect x={x} y={y} width={w} height={22} fill={ghost ? 'transparent' : toneFill[tone]} stroke={toneStroke[ghost ? 'neutral' : tone]} strokeWidth={1} strokeDasharray={ghost ? '4 3' : undefined} />
      <text x={x + 8} y={y + 15} fill={ghost ? 'var(--color-faint)' : 'var(--color-fg)'} fontSize={11} fontFamily="var(--font-mono)">
        {name}
      </text>
      <text x={x + w - 8} y={y + 15} textAnchor="end" fill={ghost ? 'var(--color-faint)' : 'var(--color-muted)'} fontSize={11} fontFamily="var(--font-mono)">
        {value}
      </text>
    </g>
  );
}

/** As regiões de memória de um processo e a storage duration que cada uma atende. */
export function MemoryRegionsFigure() {
  return (
    <Diagram
      width={760}
      height={292}
      label="Regiões de memória de um processo típico, dos endereços altos para os baixos: a stack, que cresce para baixo e guarda objetos de storage automático; um espaço livre; o heap, que cresce para cima e guarda objetos de storage dinâmico; a região de dados estáticos; e o código do programa."
    >
      <Caps x={10} y={16}>endereços altos</Caps>
      <Caps x={10} y={286}>endereços baixos</Caps>

      <Box x={10} y={26} w={190} h={50} title="stack" sub="frames das chamadas" tone="info" />
      <Box x={10} y={76} w={190} h={52} title="" tone="ghost" dashed />
      <Box x={10} y={128} w={190} h={50} title="heap" sub="blocos pedidos ao allocator" tone="violet" />
      <Box x={10} y={178} w={190} h={44} title="dados estáticos" sub="globais e locais static" tone="teal" />
      <Box x={10} y={222} w={190} h={44} title="código" sub="instruções, somente leitura" />

      <Arrow from={[80, 80]} to={[80, 100]} tone="info" />
      <Arrow from={[130, 124]} to={[130, 104]} tone="violet" />
      <Label x={105} y={106} anchor="middle" tone="faint" size={10}>
        livre
      </Label>

      <Label x={224} y={44} tone="fg" size={12} weight={600}>
        Storage automático
      </Label>
      <Label x={224} y={60} size={10.5}>
        Locais e parâmetros. Nasce na declaração, morre no fim do bloco.
      </Label>
      <Label x={224} y={74} size={10.5}>
        Custo: mover o stack pointer. Tamanho total fixo por thread.
      </Label>

      <Label x={224} y={146} tone="fg" size={12} weight={600}>
        Storage dinâmico
      </Label>
      <Label x={224} y={162} size={10.5}>
        Criado por new, destruído por delete, e só por ele.
      </Label>
      <Label x={224} y={176} size={10.5}>
        Custo: o allocator procura um bloco livre. Tamanho decidido em execução.
      </Label>

      <Label x={224} y={196} tone="fg" size={12} weight={600}>
        Storage estático
      </Label>
      <Label x={224} y={212} size={10.5}>
        Existe do carregamento do programa até depois de main retornar.
      </Label>

      <Label x={224} y={248} size={10.5} tone="faint">
        O código compilado também ocupa memória, mas não contém objetos do programa.
      </Label>
    </Diagram>
  );
}

/** A stack durante main → strike → armor e logo depois do retorno de armor. */
export function StackFramesFigure() {
  const L = 96; // coluna esquerda
  const R = 476; // coluna direita
  const W = 190;
  return (
    <Diagram
      width={760}
      height={352}
      label="Duas fotografias da stack. À esquerda, durante a execução de armor: três frames empilhados, de main, strike e armor, cada um com endereço de retorno, parâmetros e locais; o stack pointer aponta para o fim do frame de armor. À direita, depois que armor retorna: o stack pointer voltou para o fim do frame de strike e os bytes de raw e reduced continuam abaixo dele, sem pertencer a nenhum objeto."
    >
      <Caps x={L} y={16}>durante armor()</Caps>
      <Caps x={R} y={16}>depois que armor() retorna</Caps>

      <Arrow from={[22, 40]} to={[22, 300]} />
      <text x={12} y={170} fill="var(--color-faint)" fontSize={10} transform="rotate(-90 12 170)" textAnchor="middle">
        endereços decrescem
      </text>

      {/* esquerda */}
      <Label x={L - 10} y={55} anchor="end" tone="info" mono size={11}>
        main
      </Label>
      <Cell x={L} y={28} w={W} name="a" value="?" />
      <Cell x={L} y={50} w={W} name="b" value="?" />

      <Label x={L - 10} y={128} anchor="end" tone="info" mono size={11}>
        strike
      </Label>
      <Cell x={L} y={80} w={W} name="retorno" value="→ main" tone="neutral" />
      <Cell x={L} y={102} w={W} name="base" value="10" />
      <Cell x={L} y={124} w={W} name="doubled" value="20" />
      <Cell x={L} y={146} w={W} name="result" value="?" />

      <Label x={L - 10} y={214} anchor="end" tone="info" mono size={11}>
        armor
      </Label>
      <Cell x={L} y={176} w={W} name="retorno" value="→ strike" tone="neutral" />
      <Cell x={L} y={198} w={W} name="raw" value="20" tone="accent" />
      <Cell x={L} y={220} w={W} name="reduced" value="15" tone="accent" />

      <Arrow from={[L + W + 62, 242]} to={[L + W + 4, 242]} tone="info" />
      <Label x={L + W + 66} y={246} tone="info" mono size={11}>
        sp
      </Label>
      <Label x={L} y={266} tone="faint" size={10.5}>
        espaço livre da stack
      </Label>

      {/* direita */}
      <Label x={R - 10} y={55} anchor="end" tone="info" mono size={11}>
        main
      </Label>
      <Cell x={R} y={28} w={W} name="a" value="?" />
      <Cell x={R} y={50} w={W} name="b" value="?" />

      <Label x={R - 10} y={128} anchor="end" tone="info" mono size={11}>
        strike
      </Label>
      <Cell x={R} y={80} w={W} name="retorno" value="→ main" tone="neutral" />
      <Cell x={R} y={102} w={W} name="base" value="10" />
      <Cell x={R} y={124} w={W} name="doubled" value="20" />
      <Cell x={R} y={146} w={W} name="result" value="15" tone="accent" />

      <Arrow from={[R + W + 62, 168]} to={[R + W + 4, 168]} tone="info" />
      <Label x={R + W + 66} y={172} tone="info" mono size={11}>
        sp
      </Label>

      <Cell x={R} y={198} w={W} name="(era raw)" value="20" ghost />
      <Cell x={R} y={220} w={W} name="(era reduced)" value="15" ghost />
      <Label x={R} y={262} tone="danger" size={10.5}>
        os bytes continuam aqui, sem dono:
      </Label>
      <Label x={R} y={276} tone="danger" size={10.5}>
        a próxima chamada escreve por cima
      </Label>

      <Label x={L} y={316} size={10.5}>
        Chamar: guardar o endereço de retorno e subtrair do sp o tamanho do frame.
      </Label>
      <Label x={L} y={332} size={10.5}>
        Retornar: copiar o resultado (15) para um registrador e somar de volta ao sp. Nada é apagado.
      </Label>
    </Diagram>
  );
}

/** Fragmentação: memória livre suficiente no total, mas não contígua. */
export function FragmentationFigure() {
  const blocks: { w: number; live: boolean; label: string }[] = [
    { w: 16, live: true, label: '16 B' },
    { w: 16, live: false, label: 'livre 16' },
    { w: 32, live: true, label: '32 B' },
    { w: 16, live: false, label: 'livre 16' },
    { w: 16, live: true, label: '16 B' },
    { w: 16, live: false, label: 'livre 16' },
    { w: 16, live: true, label: '16 B' },
  ];
  const unit = 5.5;
  let x = 10;
  return (
    <Diagram
      width={760}
      height={150}
      label="Um trecho do heap com blocos em uso intercalados com três blocos livres de 16 bytes cada. Um pedido de 32 bytes não cabe em nenhum dos blocos livres, embora a soma deles seja 48 bytes."
    >
      <Caps x={10} y={16}>um trecho do heap</Caps>
      {blocks.map((b, i) => {
        const w = b.w * unit;
        const node = <Box key={i} x={x} y={28} w={w} h={44} title={b.label} mono tone={b.live ? 'violet' : 'ghost'} dashed={!b.live} />;
        x += w;
        return node;
      })}
      <Box x={540} y={96} w={32 * unit} h={40} title="new: 32 B" mono tone="danger" />
      <Label x={10} y={104} size={11} tone="fg">
        Livres no total: 48 bytes. Maior trecho contíguo: 16 bytes.
      </Label>
      <Label x={10} y={122} size={10.5}>
        O pedido de 32 bytes não cabe em nenhum buraco: o allocator precisa crescer o heap.
      </Label>
    </Diagram>
  );
}

/** As três relações entre o lifetime de um objeto e o do ponteiro que guarda seu endereço. */
export function LifetimeMismatchFigure() {
  const row = (y: number, title: string, verdict: string, verdictTone: 'ok' | 'danger', object: [number, number], pointer: [number, number], gap: [number, number] | null, gapText: string) => (
    <g>
      <Label x={10} y={y + 14} tone="fg" size={12} weight={600}>
        {title}
      </Label>
      <Label x={10} y={y + 30} tone={verdictTone} size={10.5}>
        {verdict}
      </Label>
      <Label x={250} y={y + 13} anchor="end" size={10} mono>
        objeto
      </Label>
      <Label x={250} y={y + 37} anchor="end" size={10} mono>
        ponteiro
      </Label>
      <rect x={object[0]} y={y} width={object[1] - object[0]} height={18} rx={3} fill={toneFill.violet} stroke={toneStroke.violet} strokeWidth={1.2} />
      <rect x={pointer[0]} y={y + 24} width={pointer[1] - pointer[0]} height={18} rx={3} fill={toneFill.info} stroke={toneStroke.info} strokeWidth={1.2} />
      {gap ? (
        <>
          <rect x={gap[0]} y={y - 4} width={gap[1] - gap[0]} height={50} rx={3} fill="none" stroke={toneStroke.danger} strokeWidth={1.2} strokeDasharray="4 3" />
          <Label x={(gap[0] + gap[1]) / 2} y={y + 62} anchor="middle" tone="danger" size={10.5}>
            {gapText}
          </Label>
        </>
      ) : null}
    </g>
  );
  return (
    <Diagram
      width={760}
      height={300}
      label="Três linhas do tempo comparando o lifetime de um objeto no heap com o do ponteiro que guarda seu endereço. Correto: o ponteiro deixa de ser usado antes de o objeto ser destruído. Leak: o ponteiro morre e o objeto continua vivo para sempre, inalcançável. Dangling: o objeto é destruído e o ponteiro continua existindo, apontando para memória sem objeto."
    >
      <Arrow from={[258, 18]} to={[750, 18]} />
      <Caps x={258} y={12}>tempo de execução →</Caps>

      {row(40, 'Correto', 'o objeto sobrevive ao ponteiro', 'ok', [260, 620], [276, 580], null, '')}
      <Label x={626} y={54} size={10} mono tone="violet">
        delete
      </Label>

      {row(118, 'Leak', 'o ponteiro morreu primeiro', 'danger', [260, 748], [276, 450], [454, 748], 'vivo, mas inalcançável: impossível liberar')}

      {row(212, 'Dangling', 'o objeto morreu primeiro', 'danger', [260, 450], [276, 710], [454, 710], 'o ponteiro guarda um endereço sem objeto: usar é UB')}
      <Label x={456} y={204} size={10} mono tone="violet">
        delete
      </Label>
    </Diagram>
  );
}
