import { useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Button, Segmented } from '@/ui/primitives';
import { LabNarration, LabPanel } from '../shared/parts';
import {
  TYPES,
  asSigned,
  asUnsigned,
  bitWeight,
  bitsToFloat,
  bytesInMemory,
  exactDecimal,
  floatFields,
  fromValue,
  hex,
  hexByte,
  maxOf,
  minOf,
  parseNumber,
  retarget,
  step,
  toggleBit,
  typeInfo,
  ulp,
  valueOf,
  type Outcome,
  type TypeId,
  type TypeInfo,
} from './sim';

/* ------------------------------ formatação ------------------------------ */

/** Agrupa os dígitos de um inteiro de três em três com espaço fino. */
function group(n: number): string {
  if (!Number.isFinite(n) || !Number.isInteger(n)) return String(n);
  const s = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return n < 0 ? `−${s}` : s;
}

function fmtFloat(n: number): string {
  if (Number.isNaN(n)) return 'NaN';
  if (!Number.isFinite(n)) return n < 0 ? '−inf' : 'inf';
  if (Object.is(n, -0)) return '−0';
  const s = Number.isInteger(n) && Math.abs(n) < 1e15 ? group(n) : String(Number(n.toPrecision(9)));
  return s.replace(/^-/, '−');
}

function fmtSmall(n: number): string {
  if (Number.isNaN(n)) return '—';
  if (n === 0) return '0';
  const abs = Math.abs(n);
  const s = abs >= 0.001 && abs < 1e7 ? String(Number(n.toPrecision(6))) : n.toExponential(3).replace('e', ' × 10^').replace('^+', '^');
  return s.replace(/^-/, '−');
}

function fmtValue(t: TypeInfo, bits: number): string {
  return t.float ? fmtFloat(bitsToFloat(bits)) : group(valueOf(t.id, bits));
}

/* ------------------------------ narração ------------------------------ */

function Narration({ t, event }: { t: TypeInfo; event: Outcome['event'] }) {
  if (!event) {
    return (
      <LabNarration title="Um padrão de bits, várias leituras">
        Alterne bits, digite um valor ou use os botões de passo. Os painéis abaixo não guardam valores próprios: todos são leituras dos mesmos bits.
      </LabNarration>
    );
  }
  switch (event.kind) {
    case 'unsigned-wrap':
      return (
        <LabNarration tone="warn" title="Deu a volta">
          {group(event.from)} {event.to < event.from ? '+ 1' : '− 1'} em <code className="inline-code">{t.unreal}</code> resulta em {group(event.to)}. Aritmética
          sem sinal é feita módulo 2<sup>{t.bits}</sup>: o comportamento é definido pelo padrão — e é exatamente assim que um contador “zera sozinho”.
        </LabNarration>
      );
    case 'signed-overflow':
      return (
        <LabNarration tone="danger" title="Overflow de inteiro com sinal — undefined behavior em C++">
          O laboratório mostra o que a CPU faz com os bits: dá a volta para {group(event.to)}. A linguagem <strong className="text-fg">não</strong> garante isso.
          Em C++, somar além do limite de um <code className="inline-code">int</code> é undefined behavior: o padrão não impõe resultado algum, e o otimizador
          gera código supondo que nunca acontece.
        </LabNarration>
      );
    case 'narrow-wrap':
      return (
        <LabNarration tone="warn" title="Não é overflow: é uma conversão de volta">
          Em C++, contas com tipos menores que <code className="inline-code">int</code> são feitas em <code className="inline-code">int</code>. {group(event.from)}{' '}
          {event.computed > event.from ? '+ 1' : '− 1'} = {group(event.computed)} cabe com folga. O que dá a volta é guardar o resultado de novo em{' '}
          <code className="inline-code">{t.unreal}</code>: {group(event.to)}. Definido (módulo 2<sup>{t.bits}</sup> desde C++20), mas raramente é o que se queria.
        </LabNarration>
      );
    case 'conversion':
      return (
        <LabNarration tone="warn" title="O valor não cabe no tipo">
          {group(event.typed)} está fora de {group(minOf(t))} … {group(maxOf(t))}. A conversão guarda o valor módulo 2<sup>{t.bits}</sup>: {group(event.to)}. Com
          chaves — <code className="inline-code">{`${t.cpp} x{${event.typed}};`}</code> — o compilador recusaria o programa.
        </LabNarration>
      );
    case 'truncated':
      return (
        <LabNarration tone="warn" title="Parte fracionária descartada">
          Um tipo inteiro não tem onde guardar a fração: {String(event.typed)} foi truncado em direção a zero e virou {group(event.to)}. Não
          há arredondamento.
        </LabNarration>
      );
    case 'rounded':
      return (
        <LabNarration tone="warn" title="Esse número não existe em float">
          {String(event.typed)} não é representável com 24 bits de
          precisão. Foi guardado o vizinho mais próximo; o erro é de {fmtSmall(event.error)}. Veja o valor exato no painel de float.
        </LabNarration>
      );
    case 'float-step':
      return (
        <LabNarration tone="info" title="Vizinho representável">
          De {fmtFloat(event.from)} para {fmtFloat(event.to)}. Entre esses dois valores não existe nenhum outro <code className="inline-code">float</code>: um
          resultado que caia no meio será arredondado para um deles.
        </LabNarration>
      );
  }
}

/* ------------------------------ bits ------------------------------ */

interface BitGroup {
  label: string;
  /** Índices dos bits (31 = mais significativo), em ordem de exibição. */
  indices: number[];
  tone: 'sign' | 'exponent' | 'mantissa' | 'plain';
}

function groupsFor(t: TypeInfo): BitGroup[] {
  const range = (hi: number, lo: number) => Array.from({ length: hi - lo + 1 }, (_, i) => hi - i);
  if (t.float) {
    return [
      { label: 'sinal', indices: [31], tone: 'sign' },
      { label: 'expoente (8 bits)', indices: range(30, 23), tone: 'exponent' },
      { label: 'mantissa (23 bits)', indices: range(22, 0), tone: 'mantissa' },
    ];
  }
  const out: BitGroup[] = [];
  for (let hi = t.bits - 1; hi >= 0; hi -= 8) out.push({ label: `byte ${Math.floor(hi / 8)}`, indices: range(hi, hi - 7), tone: 'plain' });
  return out;
}

const GROUP_TONE: Record<BitGroup['tone'], { on: string; off: string; label: string }> = {
  sign: { on: 'bg-accent text-accent-ink border-accent', off: 'border-accent/50 text-accent', label: 'text-accent' },
  exponent: { on: 'bg-fg text-canvas border-fg', off: 'border-muted/60 text-muted', label: 'text-fg' },
  mantissa: { on: 'bg-muted text-canvas border-muted', off: 'border-line-strong text-faint', label: 'text-muted' },
  plain: { on: 'bg-fg text-canvas border-fg', off: 'border-line-strong text-faint', label: 'text-faint' },
};

function BitRow({ t, bits, onToggle }: { t: TypeInfo; bits: number; onToggle: (index: number) => void }) {
  const groups = useMemo(() => groupsFor(t), [t]);
  const [focus, setFocus] = useState(t.bits - 1);
  const refs = useRef(new Map<number, HTMLButtonElement>());
  const current = Math.min(focus, t.bits - 1);

  const moveFocus = (to: number) => {
    const clamped = Math.max(0, Math.min(t.bits - 1, to));
    setFocus(clamped);
    refs.current.get(clamped)?.focus();
  };

  const onKey = (e: KeyboardEvent, index: number) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      moveFocus(index + 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      moveFocus(index - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      moveFocus(t.bits - 1);
    } else if (e.key === 'End') {
      e.preventDefault();
      moveFocus(0);
    }
  };

  return (
    <div role="group" aria-label="Bits, do mais significativo para o menos significativo. Use as setas para mover e Espaço para alternar." className="flex flex-wrap gap-x-3 gap-y-3">
      {groups.map((g) => {
        const tone = GROUP_TONE[g.tone];
        const byteValue = g.tone === 'plain' ? g.indices.reduce((acc, i) => acc * 2 + ((bits >>> i) & 1), 0) : null;
        return (
          <div key={g.label} className="flex flex-col gap-1">
            <div className="flex gap-[2px]">
              {g.indices.map((i) => {
                const on = ((bits >>> i) & 1) === 1;
                const weight = t.float ? null : bitWeight(i, t);
                return (
                  <button
                    key={i}
                    ref={(el) => {
                      if (el) refs.current.set(i, el);
                      else refs.current.delete(i);
                    }}
                    type="button"
                    aria-pressed={on}
                    aria-label={`Bit ${i}${weight !== null ? `, peso ${weight}` : ''}: ${on ? '1' : '0'}`}
                    title={weight !== null ? `bit ${i} · peso ${group(weight)}` : `bit ${i}`}
                    tabIndex={i === current ? 0 : -1}
                    onFocus={() => setFocus(i)}
                    onKeyDown={(e) => onKey(e, i)}
                    onClick={() => onToggle(i)}
                    className={`h-7 w-[17px] rounded-[3px] border font-mono text-[12px] leading-none transition-colors ${on ? tone.on : `bg-canvas hover:bg-hover ${tone.off}`}`}
                  >
                    {on ? '1' : '0'}
                  </button>
                );
              })}
            </div>
            <div className={`flex justify-between font-mono text-[10px] ${tone.label}`}>
              <span>{g.indices[0]}</span>
              <span>
                {g.label}
                {byteValue !== null ? ` · ${hexByte(byteValue)}` : ''}
              </span>
              <span>{g.indices.length > 1 ? g.indices[g.indices.length - 1] : ''}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------ painéis derivados ------------------------------ */

function Row({ label, children, active }: { label: ReactNode; children: ReactNode; active?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 border-l-2 py-1 pl-2 ${active ? 'border-accent' : 'border-transparent'}`}>
      <dt className="shrink-0 text-[0.8rem] text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-mono text-[12.5px] break-all text-fg">{children}</dd>
    </div>
  );
}

function WeightSum({ t, bits }: { t: TypeInfo; bits: number }) {
  const terms: number[] = [];
  for (let i = t.bits - 1; i >= 0; i--) if ((bits >>> i) & 1) terms.push(bitWeight(i, t));
  const value = valueOf(t.id, bits);
  if (terms.length === 0) return <p className="font-mono text-[12px] text-muted">nenhum bit ligado = 0</p>;
  const shown = terms.length > 9 ? [...terms.slice(0, 4), null, ...terms.slice(-3)] : terms;
  return (
    <p className="font-mono text-[12px] leading-relaxed break-words text-muted">
      {shown.map((w, i) => (
        <span key={i}>
          {i > 0 ? (w !== null && w < 0 ? ' − ' : ' + ') : w !== null && w < 0 ? '−' : ''}
          {w === null ? '…' : <span className={w < 0 ? 'text-accent' : ''}>{group(Math.abs(w))}</span>}
        </span>
      ))}
      <span className="text-fg"> = {group(value)}</span>
    </p>
  );
}

function FloatPanel({ bits, typed }: { bits: number; typed: number | null }) {
  const f = floatFields(bits);
  const u = ulp(bits);
  const exact = exactDecimal(bits);
  const fractionBits = f.mantissa.toString(2).padStart(23, '0').replace(/0+$/, '') || '0';
  const stored = f.value;
  const error = typed !== null && Number.isFinite(typed) && Number.isFinite(stored) ? stored - typed : null;

  let formula: ReactNode;
  if (f.class === 'normal') {
    formula = (
      <>
        (−1)<sup>{f.sign}</sup> × 1.{fractionBits}
        <sub>2</sub> × 2<sup>{f.exponent}</sup>
      </>
    );
  } else if (f.class === 'subnormal') {
    formula = (
      <>
        (−1)<sup>{f.sign}</sup> × 0.{fractionBits}
        <sub>2</sub> × 2<sup>−126</sup> <span className="text-faint">(subnormal: sem o 1 implícito)</span>
      </>
    );
  } else if (f.class === 'zero') {
    formula = <>expoente e mantissa zerados: {f.sign ? '−0' : '+0'}</>;
  } else if (f.class === 'infinity') {
    formula = <>expoente todo em 1, mantissa zero: {f.sign ? '−' : '+'}infinito</>;
  } else {
    formula = <>expoente todo em 1, mantissa ≠ 0: NaN (“não é um número”)</>;
  }

  return (
    <LabPanel title="Leitura como float (IEEE 754, 32 bits)">
      <dl>
        <Row label="sinal">{f.sign} <span className="text-faint">({f.sign ? 'negativo' : 'positivo'})</span></Row>
        <Row label="expoente armazenado">
          {f.exponentRaw} <span className="text-faint">→ {f.class === 'normal' ? `${f.exponentRaw} − 127 = ${f.exponent}` : f.class === 'subnormal' || f.class === 'zero' ? 'reservado: zero/subnormal' : 'reservado: inf/NaN'}</span>
        </Row>
        <Row label="fórmula">{formula}</Row>
        <Row label="valor exato armazenado" active>
          {exact}
        </Row>
        {error !== null && error !== 0 ? <Row label="erro em relação ao digitado">{fmtSmall(error)}</Row> : null}
        <Row label="distância ao próximo float">{fmtSmall(u)}</Row>
      </dl>
      {Number.isFinite(u) && u > 0 ? (
        <p className="mt-2 border-t border-line pt-2 text-[0.8rem] leading-relaxed text-muted">
          Nesta magnitude a régua do float anda de <span className="font-mono text-fg">{fmtSmall(u)}</span> em{' '}
          <span className="font-mono text-fg">{fmtSmall(u)}</span>
          {u >= 0.01 ? (
            <>
              . Se o valor fosse uma posição em centímetros, um movimento menor que <span className="font-mono text-fg">{fmtSmall(u / 2)}</span> cm simplesmente
              não aconteceria.
            </>
          ) : (
            <>. Uma soma cujo acréscimo seja menor que metade disso não altera o valor.</>
          )}
        </p>
      ) : null}
    </LabPanel>
  );
}

/* ------------------------------ laboratório ------------------------------ */

const INT_PRESETS = (t: TypeInfo) => [
  { label: 'mínimo', value: minOf(t) },
  ...(t.signed ? [{ label: '−1', value: -1 }] : []),
  { label: '0', value: 0 },
  { label: 'máximo', value: maxOf(t) },
];

const FLOAT_PRESETS = [
  { label: '0.1', value: 0.1 },
  { label: '1', value: 1 },
  { label: '1 000 000', value: 1_000_000 },
  { label: '10 000 000', value: 10_000_000 },
  { label: '16 777 216', value: 16_777_216 },
];

export default function BitInspectorLab() {
  const [type, setType] = useState<TypeId>('uint8');
  const [bits, setBits] = useState(250);
  const [event, setEvent] = useState<Outcome['event']>(null);
  const [text, setText] = useState('250');
  const [typed, setTyped] = useState<number | null>(250);
  const [inputError, setInputError] = useState<string | null>(null);
  const t = typeInfo(type);

  const apply = (out: Outcome, typedValue: number | null) => {
    setBits(out.bits);
    setEvent(out.event);
    setTyped(typedValue);
    setInputError(null);
    const tt = typeInfo(type);
    setText(tt.float ? String(bitsToFloat(out.bits)) : String(valueOf(type, out.bits)));
  };

  const changeType = (next: TypeId) => {
    const nb = retarget(bits, next);
    const nt = typeInfo(next);
    setType(next);
    setBits(nb);
    setEvent(null);
    setTyped(null);
    setInputError(null);
    setText(nt.float ? String(bitsToFloat(nb)) : String(valueOf(next, nb)));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = parseNumber(text);
    if (n === null) {
      setInputError('Digite um número: decimal, 0x… (hexadecimal) ou 0b… (binário).');
      return;
    }
    if (!t.float && !Number.isFinite(n)) {
      setInputError('Tipos inteiros não representam infinito nem NaN. (Em C++, converter um float fora do intervalo para inteiro é undefined behavior.)');
      return;
    }
    apply(fromValue(type, n), n);
  };

  const onToggle = (index: number) => {
    const nb = toggleBit(bits, index, t.bits);
    setBits(nb);
    setEvent(null);
    setTyped(null);
    setInputError(null);
    setText(t.float ? String(bitsToFloat(nb)) : String(valueOf(type, nb)));
  };

  const doStep = (dir: 1 | -1) => apply(step(type, bits, dir), null);
  const presets = t.float ? FLOAT_PRESETS : INT_PRESETS(t);
  const memory = bytesInMemory(bits, t.bits);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Segmented label="Tipo" value={type} onChange={changeType} options={TYPES.map((x) => ({ value: x.id, label: x.unreal, title: x.cpp }))} />
        <p className="font-mono text-[11.5px] text-faint">
          {t.cpp} · {t.bits} bits ·{' '}
          {t.float ? 'IEEE 754 binary32' : `${group(minOf(t))} … ${group(maxOf(t))}`}
        </p>
      </div>

      <form onSubmit={submit} className="flex flex-wrap items-end gap-x-3 gap-y-2">
        <label className="flex flex-col gap-1">
          <span className="label">Valor</span>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            autoComplete="off"
            aria-invalid={Boolean(inputError)}
            aria-describedby={inputError ? 'bit-inspector-error' : undefined}
            className="h-8 w-44 rounded-sm border border-line-strong bg-canvas px-2 font-mono text-[13px] text-fg outline-none focus:border-accent"
          />
        </label>
        <Button type="submit" size="sm" variant="primary" className="h-8!">
          Guardar no tipo
        </Button>
        <div className="flex items-center gap-1">
          <Button size="sm" className="h-8!" onClick={() => doStep(-1)} aria-label={t.float ? 'Ir para o float representável anterior' : 'Subtrair 1'}>
            {t.float ? '← vizinho' : '− 1'}
          </Button>
          <Button size="sm" className="h-8!" onClick={() => doStep(1)} aria-label={t.float ? 'Ir para o próximo float representável' : 'Somar 1'}>
            {t.float ? 'vizinho →' : '+ 1'}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Valores de exemplo">
          {presets.map((p) => (
            <Button key={p.label} size="sm" variant="ghost" className="h-8! font-mono text-[0.75rem]!" onClick={() => apply(fromValue(type, p.value), p.value)}>
              {p.label}
            </Button>
          ))}
        </div>
      </form>
      {inputError ? (
        <p id="bit-inspector-error" role="alert" className="text-[0.82rem] text-danger">
          {inputError}
        </p>
      ) : null}

      <LabPanel title="Padrão de bits" aside={<span className="font-mono text-[11.5px] text-muted">{hex(bits, t.bits)}</span>}>
        <BitRow key={type} t={t} bits={bits} onToggle={onToggle} />
        {!t.float ? (
          <div className="mt-3 border-t border-line pt-2">
            <p className="label mb-1">soma dos pesos dos bits ligados</p>
            <WeightSum t={t} bits={bits} />
            {t.signed ? (
              <p className="mt-1 text-[0.78rem] text-faint">
                Em complemento de dois, o bit mais alto pesa <span className="text-accent">−2<sup>{t.bits - 1}</sup></span>; todos os outros pesam o mesmo que em
                um tipo sem sinal.
              </p>
            ) : null}
          </div>
        ) : null}
      </LabPanel>

      <Narration t={t} event={event} />

      <div className="grid gap-3 md:grid-cols-2">
        <LabPanel title="Na memória (x86-64, little-endian)">
          <div className="flex flex-wrap gap-1.5">
            {memory.map((byte, i) => (
              <div key={i} className="flex flex-col items-center gap-1">
                <span className="flex h-9 w-11 items-center justify-center rounded-sm border border-line-strong bg-raised font-mono text-[13px] text-fg">{hexByte(byte)}</span>
                <span className="font-mono text-[10px] text-faint">+{i}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[0.8rem] leading-relaxed text-muted">
            {memory.length > 1 ? (
              <>
                O endereço mais baixo (+0) guarda o byte <em>menos</em> significativo. Lido como número, o valor é{' '}
                <span className="font-mono text-fg">{hex(bits, t.bits)}</span>; na memória os bytes aparecem na ordem inversa.
              </>
            ) : (
              <>Um único byte: não há ordem a decidir. A questão do endianness só existe a partir de 2 bytes.</>
            )}
          </p>
        </LabPanel>

        <LabPanel title="Os mesmos bits, lidos como…">
          <dl>
            <Row label={`uint${t.bits} (sem sinal)`} active={!t.float && !t.signed}>
              {group(asUnsigned(bits, t.bits))}
            </Row>
            <Row label={`int${t.bits} (complemento de dois)`} active={!t.float && t.signed}>
              {group(asSigned(bits, t.bits))}
            </Row>
            {t.bits === 32 ? (
              <Row label="float" active={t.float}>
                {fmtFloat(bitsToFloat(bits))}
              </Row>
            ) : null}
          </dl>
          <p className="mt-2 text-[0.8rem] leading-relaxed text-muted">
            Nada na memória diz qual leitura é a certa. Quem decide é o tipo que o código usa para ler — agora, <span className="font-mono text-fg">{t.unreal}</span>,
            com valor <span className="font-mono text-fg">{fmtValue(t, bits)}</span>.
          </p>
        </LabPanel>
      </div>

      {t.float ? <FloatPanel bits={bits} typed={typed} /> : null}
    </div>
  );
}
