import { useId, useMemo, useState } from 'react';
import { RotateCcw, Undo2 } from 'lucide-react';
import { Badge, Segmented, Toggle } from '@/ui/primitives';
import { CodeBlock } from '@/ui/code/CodeBlock';
import { LabNarration, LabPanel, Legend, labColor } from '../shared/parts';
import { StepControls, useStepper } from '../shared/StepControls';
import {
  CHARACTER_SIZE,
  HERO_ADDR,
  INT_SIZE,
  PARAM_ADDR,
  POINTER_SIZE,
  addressReused,
  callCode,
  callOutcome,
  callTrace,
  hex,
  listing,
  opCode,
  pointerStatus,
  replay,
  unavailable,
  type BenchEvent,
  type BenchState,
  type CallConfig,
  type CallStep,
  type Op,
  type PassMode,
  type Touched,
  type VarName,
} from './sim';

/* ------------------------------------------------------------------ */
/* Bancada: memória                                                    */
/* ------------------------------------------------------------------ */

const CELL_Y = 64;
const CELL_H = 72;
const CELLS: Record<VarName | 'p', { x: number; w: number }> = {
  a: { x: 24, w: 150 },
  b: { x: 198, w: 150 },
  temp: { x: 372, w: 150 },
  p: { x: 566, w: 170 },
};

function describeState(state: BenchState): string {
  const status = pointerStatus(state);
  const temp = state.cells.temp;
  const tempText = temp.status === 'alive' ? `temp vale ${temp.value}` : temp.status === 'dead' ? 'temp foi destruída' : 'temp ainda não existe';
  const pText =
    status === 'null' ? 'p é nullptr' : status === 'valid' ? `p aponta para ${state.p.target}` : `p está dangling: guarda o endereço de ${state.p.target}, que já morreu`;
  return `Memória: a vale ${state.cells.a.value} e também é acessível pela referência r; b vale ${state.cells.b.value}; ${tempText}; ${pText}.`;
}

function BenchMemory({ state, changed }: { state: BenchState; changed: Touched[] }) {
  const markerId = useId();
  const status = pointerStatus(state);
  const target = state.p.target;
  const hot = (name: Touched) => changed.includes(name);
  const arrowColor = status === 'dangling' ? labColor.danger : labColor.stack;

  const pCx = CELLS.p.x + CELLS.p.w / 2;
  const bottom = CELL_Y + CELL_H;
  const targetCx = target ? CELLS[target].x + CELLS[target].w / 2 : 0;

  return (
    <svg viewBox="0 0 760 232" role="img" aria-label={describeState(state)} className="block h-auto w-full" style={{ maxWidth: 760 }}>
      <defs>
        <marker id={`${markerId}-head`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M1 1.5 L8.5 5 L1 8.5" fill="none" stroke={arrowColor} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </marker>
      </defs>

      <text x={24} y={20} fill={labColor.faint} fontSize={9.5} fontFamily="var(--font-mono)" letterSpacing="0.08em">
        VARIÁVEIS AUTOMÁTICAS DE MAIN
      </text>

      {(['a', 'b', 'temp'] as VarName[]).map((name) => {
        const cell = state.cells[name];
        const { x, w } = CELLS[name];
        const alive = cell.status === 'alive';
        const dead = cell.status === 'dead';
        const stroke = hot(name) ? labColor.focus : dead ? labColor.danger : alive ? labColor.stack : labColor.line;
        return (
          <g key={name}>
            <text x={x + 2} y={CELL_Y - 10} fill={alive ? labColor.fg : labColor.faint} fontSize={13} fontWeight={600} fontFamily="var(--font-mono)">
              {name}
              {name === 'a' ? (
                <tspan fill={labColor.focus} dx={10}>
                  r
                </tspan>
              ) : null}
            </text>
            <text x={x + w - 2} y={CELL_Y - 10} textAnchor="end" fill={labColor.faint} fontSize={10.5} fontFamily="var(--font-mono)">
              {hex(cell.addr)}
            </text>
            <rect
              x={x}
              y={CELL_Y}
              width={w}
              height={CELL_H}
              rx={5}
              fill={alive ? 'var(--color-info-soft)' : 'transparent'}
              stroke={stroke}
              strokeWidth={hot(name) ? 2 : 1.2}
              strokeDasharray={alive ? undefined : '5 4'}
            />
            <text
              x={x + w / 2}
              y={CELL_Y + 38}
              textAnchor="middle"
              fill={alive ? labColor.fg : labColor.faint}
              fontSize={22}
              fontWeight={500}
              fontFamily="var(--font-mono)"
              textDecoration={dead ? 'line-through' : undefined}
            >
              {cell.status === 'unborn' ? '—' : cell.value}
            </text>
            <text x={x + w / 2} y={CELL_Y + 59} textAnchor="middle" fill={dead ? labColor.danger : labColor.faint} fontSize={10}>
              {alive ? `int · ${INT_SIZE} bytes` : dead ? 'destruída — lifetime encerrado' : 'fora de escopo'}
            </text>
          </g>
        );
      })}

      {/* o ponteiro */}
      <g>
        <text x={CELLS.p.x + 2} y={CELL_Y - 10} fill={labColor.fg} fontSize={13} fontWeight={600} fontFamily="var(--font-mono)">
          p
        </text>
        <text x={CELLS.p.x + CELLS.p.w - 2} y={CELL_Y - 10} textAnchor="end" fill={labColor.faint} fontSize={10.5} fontFamily="var(--font-mono)">
          {hex(state.p.addr)}
        </text>
        <rect
          x={CELLS.p.x}
          y={CELL_Y}
          width={CELLS.p.w}
          height={CELL_H}
          rx={5}
          fill="var(--color-raised)"
          stroke={hot('p') ? labColor.focus : status === 'dangling' ? labColor.danger : labColor.stack}
          strokeWidth={hot('p') ? 2 : 1.2}
        />
        <text
          x={pCx}
          y={CELL_Y + 38}
          textAnchor="middle"
          fill={status === 'dangling' ? labColor.danger : status === 'null' ? labColor.muted : labColor.fg}
          fontSize={target ? 20 : 17}
          fontWeight={500}
          fontFamily="var(--font-mono)"
        >
          {target ? hex(state.cells[target].addr) : 'nullptr'}
        </text>
        <text x={pCx} y={CELL_Y + 59} textAnchor="middle" fill={labColor.faint} fontSize={10}>
          int* · {POINTER_SIZE} bytes
        </text>
      </g>

      {target ? (
        <g>
          <path
            d={`M${pCx} ${bottom + 2} C${pCx} ${bottom + 62}, ${targetCx} ${bottom + 62}, ${targetCx} ${bottom + 6}`}
            fill="none"
            stroke={arrowColor}
            strokeWidth={1.6}
            strokeDasharray={status === 'dangling' ? '5 4' : undefined}
            markerEnd={`url(#${markerId}-head)`}
          />
          <text x={(pCx + targetCx) / 2} y={bottom + 66} textAnchor="middle" fill={status === 'dangling' ? labColor.danger : labColor.muted} fontSize={11}>
            {status === 'dangling'
              ? addressReused(state)
                ? 'dangling: o endereço agora pertence a outro objeto'
                : 'dangling: o objeto apontado não existe mais'
              : `*p é ${target}`}
          </text>
        </g>
      ) : (
        <text x={pCx} y={bottom + 22} textAnchor="middle" fill={labColor.faint} fontSize={11}>
          não aponta para nenhum objeto
        </text>
      )}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Bancada: operações                                                  */
/* ------------------------------------------------------------------ */

const OP_GROUPS: { label: string; hint: string; ops: Op[] }[] = [
  {
    label: 'Reapontar p',
    hint: 'muda o ponteiro',
    ops: [{ t: 'point', to: 'a' }, { t: 'point', to: 'b' }, { t: 'point', to: 'temp' }, { t: 'point', to: 'r' }, { t: 'null' }],
  },
  { label: 'Através de p', hint: 'muda (ou lê) o objeto apontado', ops: [{ t: 'write-through' }, { t: 'read-through' }] },
  { label: 'Através de r', hint: 'r é sempre a', ops: [{ t: 'ref-assign' }, { t: 'ref-write' }] },
  { label: 'Direto na variável', hint: 'sem indireção', ops: [{ t: 'inc', name: 'a' }, { t: 'inc', name: 'b' }] },
  { label: 'Escopo de temp', hint: 'início e fim do lifetime', ops: [{ t: 'open' }, { t: 'close' }] },
];

function opButtonLabel(op: Op): string {
  return op.t === 'read-through' ? 'ler *p' : opCode(op);
}

function OpButton({ op, state, onApply }: { op: Op; state: BenchState; onApply: (op: Op) => void }) {
  const reason = unavailable(state, op);
  return (
    <button
      type="button"
      disabled={reason !== null}
      title={reason ?? `Acrescentar ao programa: ${opCode(op)}`}
      onClick={() => onApply(op)}
      className="inline-flex h-7 items-center rounded-sm border border-line-strong bg-raised px-2 font-mono text-[12px] text-fg transition-colors hover:border-faint/60 hover:bg-hover disabled:cursor-not-allowed disabled:border-line disabled:text-faint/60 disabled:hover:bg-raised"
    >
      {opButtonLabel(op)}
    </button>
  );
}

const STATUS_BADGE = {
  null: { tone: 'neutral', text: 'p: nulo' },
  valid: { tone: 'ok', text: 'p: válido' },
  dangling: { tone: 'danger', text: 'p: dangling' },
} as const;

function Bench({ ops, setOps }: { ops: Op[]; setOps: (ops: Op[]) => void }) {
  const run = useMemo(() => replay(ops), [ops]);
  const last: BenchEvent | undefined = run.events[run.events.length - 1];
  const program = useMemo(() => listing(run.events), [run.events]);
  const status = pointerStatus(run.state);
  const badge = STATUS_BADGE[status];

  return (
    <div className="space-y-3">
      <LabPanel
        title="Memória"
        aside={
          <span className="flex items-center gap-1.5">
            <Badge tone={badge.tone}>{badge.text}</Badge>
            <Badge tone="accent">r: outro nome de a</Badge>
          </span>
        }
      >
        <BenchMemory state={run.state} changed={last?.changed ?? []} />
        <div className="mt-1">
          <Legend
            items={[
              { color: labColor.stack, label: 'objeto vivo na stack' },
              { color: labColor.focus, label: 'mudou neste passo · nome da referência' },
              { color: labColor.danger, label: 'inválido: destruído ou dangling' },
            ]}
          />
        </div>
      </LabPanel>

      <div className="grid gap-3 lg:grid-cols-[1.1fr_1fr]">
        <LabPanel
          title="Acrescente uma linha ao programa"
          aside={
            <span className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setOps(ops.slice(0, -1))}
                disabled={ops.length === 0}
                className="inline-flex h-6 items-center gap-1 rounded-sm px-1.5 text-2xs text-muted hover:bg-hover hover:text-fg disabled:text-faint/50 disabled:hover:bg-transparent"
              >
                <Undo2 size={12} aria-hidden /> desfazer
              </button>
              <button
                type="button"
                onClick={() => setOps([])}
                disabled={ops.length === 0}
                className="inline-flex h-6 items-center gap-1 rounded-sm px-1.5 text-2xs text-muted hover:bg-hover hover:text-fg disabled:text-faint/50 disabled:hover:bg-transparent"
              >
                <RotateCcw size={12} aria-hidden /> limpar
              </button>
            </span>
          }
        >
          <div className="space-y-2.5">
            {OP_GROUPS.map((group) => (
              <div key={group.label} role="group" aria-label={group.label}>
                <p className="mb-1 text-[0.78rem] text-muted">
                  {group.label} <span className="text-faint">— {group.hint}</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {group.ops.map((op) => (
                    <OpButton key={opCode(op)} op={op} state={run.state} onApply={(o) => setOps([...ops, o])} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </LabPanel>

        <div className="flex min-w-0 flex-col gap-3">
          <LabNarration tone={last?.tone ?? 'neutral'} title={last?.title ?? 'O programa ainda só tem as declarações'}>
            {last?.text ??
              'a e b são dois int; p é um ponteiro que não aponta para nada; r foi ligada a a na declaração e nunca mais poderá nomear outra variável. Antes de cada clique, preveja: a linha muda o ponteiro, ou muda um int?'}
          </LabNarration>
          <CodeBlock
            dense
            code={program.code}
            title="o programa até aqui"
            context="cpp-standard"
            highlight={program.lastLine ? [program.lastLine] : []}
            className="!my-0"
          />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Chamada de função                                                   */
/* ------------------------------------------------------------------ */

const MODE_OPTIONS: { value: PassMode; label: string; title: string }[] = [
  { value: 'value', label: 'Character c', title: 'por valor' },
  { value: 'reference', label: 'Character& c', title: 'por referência' },
  { value: 'const-reference', label: 'const Character& c', title: 'por referência para const' },
  { value: 'pointer', label: 'Character* c', title: 'por ponteiro' },
];

function describeCall(step: CallStep): string {
  const frame = step.frame;
  const frameText = !frame
    ? 'O frame de applyPoison não existe neste passo.'
    : frame.kind === 'copy'
      ? `No frame de applyPoison, c é uma cópia com health ${frame.health}.`
      : frame.kind === 'alias'
        ? 'No frame de applyPoison, c é outro nome para hero.'
        : frame.target
          ? 'No frame de applyPoison, c é um ponteiro que guarda o endereço de hero.'
          : 'No frame de applyPoison, c é um ponteiro nulo.';
  return `Frame de main: hero.health vale ${step.hero}. ${frameText}`;
}

function CallDiagram({ step }: { step: CallStep }) {
  const markerId = useId();
  const frame = step.frame;
  const linkColor = frame?.kind === 'alias' ? labColor.focus : labColor.stack;
  const linked = frame && (frame.kind === 'alias' || (frame.kind === 'pointer' && frame.target));

  return (
    <svg viewBox="0 0 440 270" role="img" aria-label={describeCall(step)} className="block h-auto w-full" style={{ maxWidth: 440 }}>
      <defs>
        <marker id={`${markerId}-head`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M1 1.5 L8.5 5 L1 8.5" fill="none" stroke={linkColor} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </marker>
      </defs>

      {/* frame de main */}
      <rect x={8} y={8} width={424} height={104} rx={6} fill="none" stroke={labColor.line} strokeWidth={1} />
      <text x={20} y={27} fill={labColor.faint} fontSize={9.5} fontFamily="var(--font-mono)" letterSpacing="0.08em">
        FRAME DE MAIN
      </text>
      <rect x={24} y={40} width={236} height={56} rx={5} fill="var(--color-info-soft)" stroke={labColor.stack} strokeWidth={1.2} />
      <text x={36} y={62} fill={labColor.muted} fontSize={11} fontFamily="var(--font-mono)">
        hero.health
      </text>
      <text x={248} y={66} textAnchor="end" fill={labColor.fg} fontSize={20} fontWeight={500} fontFamily="var(--font-mono)">
        {step.hero}
      </text>
      <text x={36} y={84} fill={labColor.faint} fontSize={10}>
        + stamina, mana, level
      </text>
      <text x={274} y={62} fill={labColor.faint} fontSize={10.5} fontFamily="var(--font-mono)">
        {hex(HERO_ADDR)}
      </text>
      <text x={274} y={80} fill={labColor.faint} fontSize={10.5}>
        Character · {CHARACTER_SIZE} bytes
      </text>

      {/* frame de applyPoison */}
      <rect x={8} y={152} width={424} height={110} rx={6} fill="none" stroke={frame ? labColor.line : 'var(--color-line)'} strokeWidth={1} strokeDasharray={frame ? undefined : '5 4'} />
      <text x={20} y={171} fill={labColor.faint} fontSize={9.5} fontFamily="var(--font-mono)" letterSpacing="0.08em">
        FRAME DE APPLYPOISON
      </text>
      {!frame ? (
        <text x={220} y={214} textAnchor="middle" fill={labColor.faint} fontSize={11.5}>
          {step.error?.kind === 'compile' ? 'o programa não compila: nenhum frame existe' : 'não existe neste passo'}
        </text>
      ) : (
        <g>
          <rect
            x={24}
            y={186}
            width={236}
            height={56}
            rx={5}
            fill={frame.kind === 'copy' ? 'var(--color-info-soft)' : frame.kind === 'alias' ? 'transparent' : 'var(--color-raised)'}
            stroke={frame.kind === 'alias' ? labColor.focus : frame.kind === 'pointer' && !frame.target ? labColor.danger : labColor.stack}
            strokeWidth={1.2}
            strokeDasharray={frame.kind === 'alias' ? '5 4' : undefined}
          />
          <text x={36} y={208} fill={labColor.muted} fontSize={11} fontFamily="var(--font-mono)">
            {frame.kind === 'copy' ? 'c.health' : 'c'}
          </text>
          <text
            x={248}
            y={frame.kind === 'copy' ? 212 : 211}
            textAnchor="end"
            fill={frame.kind === 'pointer' && !frame.target ? labColor.danger : labColor.fg}
            fontSize={frame.kind === 'copy' ? 20 : 15}
            fontWeight={500}
            fontFamily="var(--font-mono)"
          >
            {frame.kind === 'copy' ? frame.health : frame.kind === 'alias' ? 'é hero' : frame.target ? hex(HERO_ADDR) : 'nullptr'}
          </text>
          <text x={36} y={230} fill={labColor.faint} fontSize={10}>
            {frame.kind === 'copy'
              ? 'um segundo Character, independente'
              : frame.kind === 'alias'
                ? 'outro nome para o objeto de main'
                : frame.target
                  ? 'guarda o endereço de hero'
                  : 'não aponta para nenhum objeto'}
          </text>
          <text x={274} y={208} fill={labColor.faint} fontSize={10.5} fontFamily="var(--font-mono)">
            {frame.kind === 'alias' ? '(sem endereço próprio)' : hex(PARAM_ADDR)}
          </text>
          <text x={274} y={226} fill={labColor.fg} fontSize={10.5}>
            copiado na chamada:
          </text>
          <text x={274} y={242} fill={labColor.focus} fontSize={11.5} fontWeight={600} fontFamily="var(--font-mono)">
            {frame.bytes} bytes {frame.kind === 'copy' ? '(o objeto)' : '(um endereço)'}
          </text>
          {linked ? (
            <path
              d="M142 184 L142 102"
              fill="none"
              stroke={linkColor}
              strokeWidth={1.6}
              strokeDasharray={frame.kind === 'alias' ? '5 4' : undefined}
              markerEnd={`url(#${markerId}-head)`}
            />
          ) : null}
        </g>
      )}
    </svg>
  );
}

function CallRun({ cfg }: { cfg: CallConfig }) {
  const steps = useMemo(() => callTrace(cfg), [cfg]);
  const source = useMemo(() => callCode(cfg), [cfg]);
  const outcome = useMemo(() => callOutcome(cfg), [cfg]);
  const stepper = useStepper(steps.length, 2200);
  const step = steps[stepper.index];
  const atEnd = stepper.atEnd;

  return (
    <div className="space-y-3">
      <StepControls stepper={stepper} />
      <div className="grid gap-3 lg:grid-cols-[1.15fr_1fr]">
        <div className="min-w-0 space-y-3">
          <CodeBlock dense code={source} title="poison.cpp" context="cpp-standard" highlight={[step.line]} className="!my-0" />
          <LabNarration tone={step.tone} title={step.title}>
            {step.text}
            {step.error ? (
              <p className="mt-2 rounded-xs border border-danger/40 bg-danger-soft px-2 py-1.5 font-mono text-[11.5px] leading-snug break-words text-danger">
                <span className="text-faint">{step.error.kind === 'compile' ? 'compilador: ' : 'execução: '}</span>
                {step.error.message}
              </p>
            ) : null}
          </LabNarration>
        </div>
        <div className="min-w-0 space-y-3">
          <LabPanel title="Memória">
            <CallDiagram step={step} />
          </LabPanel>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-line bg-line text-center">
            <div className="bg-canvas px-2 py-2.5">
              <dt className="label">copiado na chamada</dt>
              <dd className="mt-1 font-mono text-[1.05rem] text-fg tabular">{outcome.bytesCopied === null ? '—' : `${outcome.bytesCopied} bytes`}</dd>
            </div>
            <div className="bg-canvas px-2 py-2.5">
              <dt className="label">hero.health no fim</dt>
              <dd className="mt-1 font-mono text-[1.05rem] tabular">
                {!atEnd ? (
                  <span className="text-faint">preveja…</span>
                ) : outcome.ending === 'returns' ? (
                  <span className="text-fg">{outcome.heroAfter}</span>
                ) : outcome.ending === 'crash' ? (
                  <span className="text-danger">programa encerrado</span>
                ) : (
                  <span className="text-danger">não compila</span>
                )}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}

function CallMode({ cfg, setCfg }: { cfg: CallConfig; setCfg: (cfg: CallConfig) => void }) {
  return (
    <div className="space-y-3">
      <LabPanel title="Como applyPoison recebe o personagem">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
          <Segmented
            label="Forma de passagem do parâmetro"
            value={cfg.mode}
            onChange={(mode) => setCfg({ mode, passNull: mode === 'pointer' ? cfg.passNull : false })}
            options={MODE_OPTIONS.map((o) => ({ value: o.value, title: o.title, label: <span className="font-mono text-[0.74rem]">{o.label}</span> }))}
          />
          <Toggle checked={cfg.passNull} disabled={cfg.mode !== 'pointer'} onChange={(passNull) => setCfg({ ...cfg, passNull })}>
            chamar com <code className="font-mono text-[0.78rem]">nullptr</code>
          </Toggle>
        </div>
      </LabPanel>
      <CallRun key={`${cfg.mode}-${cfg.passNull}`} cfg={cfg} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Laboratório                                                         */
/* ------------------------------------------------------------------ */

type View = 'bench' | 'call';

export default function PointerBenchLab() {
  const [view, setView] = useState<View>('bench');
  const [ops, setOps] = useState<Op[]>([]);
  const [cfg, setCfg] = useState<CallConfig>({ mode: 'value', passNull: false });

  return (
    <div className="space-y-3">
      <Segmented
        label="Modo do laboratório"
        size="md"
        value={view}
        onChange={setView}
        options={[
          { value: 'bench', label: 'Bancada', title: 'Ponteiro e referência sobre variáveis locais' },
          { value: 'call', label: 'Chamada de função', title: 'O mesmo argumento passado de quatro formas' },
        ]}
      />
      {view === 'bench' ? <Bench ops={ops} setOps={setOps} /> : <CallMode cfg={cfg} setCfg={setCfg} />}
    </div>
  );
}
