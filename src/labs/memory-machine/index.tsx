import { useState, type ReactNode } from 'react';
import { Badge, Kbd, Segmented } from '@/ui/primitives';
import { CodeBlock } from '@/ui/code/CodeBlock';
import { RichText } from '@/ui/RichText';
import { StepControls, useStepper } from '../shared/StepControls';
import { LabNarration, LabPanel, Legend, labColor } from '../shared/parts';
import {
  formatVal,
  hex,
  pointerStatus,
  scenarioById,
  scenarios,
  STACK_TOP,
  type FaultKind,
  type HeapBlock,
  type Scenario,
  type ScenarioId,
  type Slot,
  type Snapshot,
  type Val,
} from './sim';

const FAULT_LABEL: Record<FaultKind, string> = {
  'dangling-read': 'leitura por dangling pointer',
  'dangling-write': 'escrita por dangling pointer',
  'use-after-free': 'use-after-free',
  corruption: 'corrupção de memória',
  'double-free': 'double free',
  'dangling-free': 'delete por dangling pointer',
  'invalid-free': 'delete inválido',
  'null-deref': 'desreferência de nullptr',
  leak: 'memory leak',
};

/** Endereço em destaque: o alvo do ponteiro sob o mouse/foco, ou o que foi fixado com um clique. */
interface Focus {
  addr: number | null;
  pinned: number | null;
  hover: (addr: number | null) => void;
  togglePin: (addr: number) => void;
}

/** Ponteiros vivos que guardam este endereço, e se cada um ainda é válido. */
function pointersAt(snap: Snapshot, addr: number): { name: string; dangling: boolean }[] {
  const out: { name: string; dangling: boolean }[] = [];
  for (const slot of [...snap.frames.flatMap((f) => f.slots), ...snap.statics]) {
    if (!slot.alive || slot.value.t !== 'ptr' || slot.value.addr !== addr) continue;
    out.push({ name: slot.name, dangling: pointerStatus(snap, slot.value)?.status === 'dangling' });
  }
  return out;
}

function PointedBy({ snap, addr }: { snap: Snapshot; addr: number }) {
  const pointers = pointersAt(snap, addr);
  if (!pointers.length) return null;
  return (
    <span className="block text-2xs leading-snug text-muted">
      {pointers.map((p, i) => (
        <span key={p.name}>
          {i > 0 ? ', ' : '← '}
          <span className={`font-mono ${p.dangling ? 'text-danger' : 'text-accent'}`}>{p.name}</span>
          {p.dangling ? ' (dangling)' : ''}
        </span>
      ))}
      {pointers.length > 1 ? ' guardam este endereço' : ' guarda este endereço'}
    </span>
  );
}

const REGION_CHIP = {
  stack: 'border-info/45 bg-info-soft text-info',
  heap: 'border-violet/45 bg-violet-soft text-violet',
  static: 'border-teal/45 bg-teal-soft text-teal',
} as const;

function describePointer(snap: Snapshot, val: Val): { word: string; detail: string; cls: string } | null {
  const status = pointerStatus(snap, val);
  if (!status) return null;
  if (status.status === 'null') return { word: 'nulo', detail: 'não aponta para nenhum objeto', cls: 'border-line-strong bg-raised text-muted' };
  if (status.status === 'dangling') return { word: 'dangling', detail: status.detail, cls: 'border-danger/55 bg-danger-soft text-danger' };
  return { word: 'válido', detail: `aponta para ${status.target}`, cls: REGION_CHIP[status.region] };
}

function Value({ snap, name, val, focus }: { snap: Snapshot; name: string; val: Val; focus: Focus }) {
  if (val.t === 'uninit') {
    return (
      <span className="font-mono text-[12px] text-faint" title="Valor indeterminado. Entre parênteses, os bytes que já estavam neste endereço.">
        ?{val.stale === undefined ? '' : ` (${val.stale})`}
        <span className="sr-only">{val.stale === undefined ? ' valor indeterminado' : ' valor indeterminado; os bytes antigos formam esse número'}</span>
      </span>
    );
  }
  if (val.t === 'code') return <span className="font-mono text-[10.5px] text-faint">→ {val.label}</span>;
  if (val.t === 'int') return <span className="font-mono text-[12.5px] text-fg tabular">{val.v}</span>;

  const info = describePointer(snap, val);
  if (!info) return null;
  const addr = val.addr;
  if (addr === null) {
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-xs border px-1.5 py-px font-mono text-[11.5px] ${info.cls}`}>
        nullptr
      </span>
    );
  }
  const pinned = focus.pinned === addr;
  return (
    <button
      type="button"
      aria-pressed={pinned}
      aria-label={`${name}: ponteiro ${info.word} com o endereço ${hex(addr)}; ${info.detail}. ${pinned ? 'Destaque fixado.' : 'Ative para fixar o destaque no endereço apontado.'}`}
      title={`${info.detail} — clique para ${pinned ? 'soltar' : 'fixar'} o destaque`}
      onMouseEnter={() => focus.hover(addr)}
      onMouseLeave={() => focus.hover(null)}
      onFocus={() => focus.hover(addr)}
      onBlur={() => focus.hover(null)}
      onClick={() => focus.togglePin(addr)}
      className={`inline-flex items-center gap-1.5 rounded-xs border px-1.5 py-px font-mono text-[11.5px] transition-colors hover:brightness-125 ${info.cls} ${
        pinned ? 'shadow-[0_0_0_1px_var(--color-accent)]' : ''
      }`}
    >
      {formatVal(val)}
      <span className="font-sans text-[9.5px] font-medium tracking-wide uppercase">{info.word}</span>
    </button>
  );
}

function Row({
  addr,
  changed,
  dim,
  dashed,
  focus,
  main,
  value,
}: {
  addr: number;
  changed?: boolean;
  dim?: boolean;
  dashed?: boolean;
  focus: Focus;
  main: ReactNode;
  value: ReactNode;
}) {
  const target = focus.addr === addr;
  return (
    <li
      className={`grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-baseline gap-x-2 border-l-2 px-2 py-1 ${
        changed ? 'border-accent bg-accent-soft/70' : 'border-transparent'
      } ${target ? 'shadow-[inset_0_0_0_1px_var(--color-accent)]' : ''} ${dashed ? 'border-t border-dashed border-t-line' : ''}`}
    >
      <span className={`font-mono text-[10.5px] tabular ${target ? 'text-accent' : 'text-faint'}`}>{hex(addr)}</span>
      <span className={`min-w-0 break-words ${dim ? 'opacity-60' : ''}`}>{main}</span>
      <span className={`justify-self-end text-right ${dim ? 'opacity-70' : ''}`}>{value}</span>
    </li>
  );
}

function SlotRow({ snap, slot, focus }: { snap: Snapshot; slot: Slot; focus: Focus }) {
  const pointer = slot.alive ? describePointer(snap, slot.value) : null;
  const isReturn = slot.role === 'return';
  return (
    <Row
      addr={slot.addr}
      changed={slot.changed}
      dim={!slot.alive || isReturn}
      focus={focus}
      main={
        <>
          <span className="font-mono text-[12px] text-fg">{isReturn ? 'endereço de retorno' : slot.name}</span>
          {isReturn ? null : (
            <span className="ml-1.5 font-mono text-[10.5px] text-faint">
              {slot.type}
              {slot.role === 'param' ? ' · parâmetro' : ''}
            </span>
          )}
          {slot.scopeNote ? <span className="block text-2xs leading-snug text-faint">{slot.scopeNote}</span> : null}
          {!slot.alive ? <span className="block text-2xs leading-snug text-faint">storage reservado; o lifetime ainda não começou</span> : null}
          {pointer && pointer.word !== 'nulo' ? (
            <span className={`block text-2xs leading-snug ${pointer.word === 'dangling' ? 'text-danger' : 'text-muted'}`}>{pointer.detail}</span>
          ) : null}
          <PointedBy snap={snap} addr={slot.addr} />
        </>
      }
      value={<Value snap={snap} name={slot.name} val={slot.value} focus={focus} />}
    />
  );
}

function StackPanel({ snap, focus }: { snap: Snapshot; focus: Focus }) {
  const residue = [...snap.residue].sort((a, b) => b.addr - a.addr);
  return (
    <LabPanel
      title="Stack"
      aside={
        <span className="font-mono text-2xs text-faint tabular">
          sp = {hex(snap.sp)} · {snap.stats.stackBytes} B em uso
        </span>
      }
    >
      <p className="mb-1.5 font-mono text-2xs text-faint">{hex(STACK_TOP)} · início da região (endereços mais altos)</p>
      {snap.frames.length === 0 ? (
        <p className="px-2 py-1.5 text-[0.8rem] text-faint">{snap.ended ? 'Nenhum frame: main já retornou.' : 'Nenhum frame ainda: main não começou.'}</p>
      ) : (
        <ol className="space-y-1.5" aria-label="Frames, do mais antigo ao mais recente">
          {snap.frames.map((frame, i) => {
            const top = i === snap.frames.length - 1;
            return (
              <li key={frame.id} className={`rounded-sm border ${top ? 'border-info/55' : 'border-line'}`} style={{ borderLeftColor: labColor.stack, borderLeftWidth: 2 }}>
                <div className="flex items-center justify-between gap-2 border-b border-line px-2 py-1">
                  <span className="font-mono text-[12px] text-info">{frame.fn}()</span>
                  <span className="text-2xs text-faint">{top ? 'frame em execução' : 'aguardando a chamada retornar'}</span>
                </div>
                <ul>
                  {frame.slots.map((slot) => (
                    <SlotRow key={slot.id} snap={snap} slot={slot} focus={focus} />
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      )}

      <div className="mt-2 flex items-center gap-2" aria-label={`Stack pointer em ${hex(snap.sp)}`}>
        <span className="font-mono text-2xs text-info">sp → {hex(snap.sp)}</span>
        <span className="h-px flex-1 border-t border-dashed border-info/60" aria-hidden />
        <span className="text-2xs text-faint">a stack cresce para baixo</span>
      </div>

      {residue.length ? (
        <div className="mt-1.5">
          <p className="px-2 text-2xs leading-snug text-faint">Abaixo do stack pointer: bytes deixados por frames que já retornaram. Não pertencem a nenhum objeto.</p>
          <ul className="mt-1">
            {residue.map((r) => (
              <Row
                key={r.addr}
                addr={r.addr}
                dim
                focus={focus}
                main={
                  <>
                    <span className="text-[0.75rem] text-faint">
                      era <span className="font-mono">{r.from}</span>
                    </span>
                    <PointedBy snap={snap} addr={r.addr} />
                  </>
                }
                value={<span className="font-mono text-[12px] text-faint line-through decoration-faint/60">{formatVal(r.value)}</span>}
              />
            ))}
          </ul>
        </div>
      ) : null}
    </LabPanel>
  );
}

function blockBadge(block: HeapBlock) {
  if (block.state === 'freed') return <Badge>liberado</Badge>;
  if (!block.reachable) return <Badge tone="danger">vazado</Badge>;
  return <Badge tone="violet">vivo</Badge>;
}

function HeapPanel({ snap, focus }: { snap: Snapshot; focus: Focus }) {
  return (
    <LabPanel
      title="Heap"
      aside={
        <span className="font-mono text-2xs text-faint tabular">
          {snap.stats.allocations} new · {snap.stats.frees} delete · {snap.stats.heapLiveBytes} B vivos
        </span>
      }
    >
      {snap.heap.length === 0 ? (
        <p className="px-2 py-1.5 text-[0.8rem] text-faint">Nenhuma alocação até aqui.</p>
      ) : (
        <ul className="rounded-sm border border-line" style={{ borderLeftColor: labColor.heap, borderLeftWidth: 2 }}>
          {snap.heap.map((block) => {
            const freed = block.state === 'freed';
            return (
              <Row
                key={block.id}
                addr={block.addr}
                changed={block.changed}
                focus={focus}
                main={
                  <>
                    <span className={`font-mono text-[12px] ${freed ? 'text-faint' : 'text-fg'}`}>{block.type}</span>
                    <span className="ml-1.5 text-2xs text-faint">
                      {block.requested} B pedidos · bloco de {block.size} B
                    </span>
                    {freed ? <span className="block text-2xs leading-snug text-faint">de volta ao allocator; os bytes antigos continuam aqui</span> : null}
                    {!freed && !block.reachable ? <span className="block text-2xs leading-snug text-danger">nenhum ponteiro vivo guarda este endereço</span> : null}
                    <PointedBy snap={snap} addr={block.addr} />
                  </>
                }
                value={
                  <span className="inline-flex items-center gap-2">
                    <span className={`font-mono text-[12.5px] tabular ${freed ? 'text-faint line-through decoration-faint/60' : 'text-fg'}`}>{formatVal(block.value)}</span>
                    {blockBadge(block)}
                  </span>
                }
              />
            );
          })}
        </ul>
      )}
    </LabPanel>
  );
}

function StaticPanel({ snap, focus }: { snap: Snapshot; focus: Focus }) {
  return (
    <LabPanel title="Região estática" aside={<span className="text-2xs text-faint">existe do início ao fim do programa</span>}>
      {snap.statics.length === 0 ? (
        <p className="px-2 py-1.5 text-[0.8rem] text-faint">Este programa não tem globais nem locais static.</p>
      ) : (
        <ul className="rounded-sm border border-line" style={{ borderLeftColor: labColor.static, borderLeftWidth: 2 }}>
          {snap.statics.map((slot) => (
            <SlotRow key={slot.id} snap={snap} slot={slot} focus={focus} />
          ))}
        </ul>
      )}
    </LabPanel>
  );
}

function ScenarioView({ scenario }: { scenario: Scenario }) {
  const stepper = useStepper(scenario.snapshots.length, 1700);
  const [hovered, setHovered] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const snap = scenario.snapshots[stepper.index];
  const focus: Focus = {
    addr: hovered ?? pinned,
    pinned,
    hover: setHovered,
    togglePin: (addr) => setPinned((current) => (current === addr ? null : addr)),
  };

  return (
    <div className="space-y-3">
      <p className="rounded-sm border border-line bg-raised px-3 py-2 text-[0.85rem] leading-relaxed text-muted">
        <span className="label mr-2 text-accent">preveja antes de avançar</span>
        <RichText plain>{scenario.question}</RichText>
      </p>

      <div>
        <StepControls stepper={stepper} />
        <p className="mt-1 text-2xs text-faint">
          Com o foco nos controles: <Kbd>←</Kbd> <Kbd>→</Kbd> passo a passo, <Kbd>Home</Kbd> <Kbd>End</Kbd> início e fim. Retroceder restaura o estado exato.
        </p>
      </div>

      <div className="grid gap-3 @3xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        <div className="min-w-0 space-y-3">
          <CodeBlock dense code={scenario.code.join('\n')} title="programa" context="cpp-standard" highlight={[snap.line]} className="!my-0" />
          <LabNarration tone={snap.tone} title={snap.title}>
            <RichText plain>{snap.text}</RichText>
            {snap.faults.length ? (
              <ul className="mt-2 space-y-1.5">
                {snap.faults.map((fault, i) => (
                  <li key={i} className="rounded-sm border border-danger/40 bg-danger-soft px-2.5 py-1.5 text-[0.8rem] leading-relaxed text-fg">
                    <span className="label mr-2 text-danger">{FAULT_LABEL[fault.kind]}</span>
                    <RichText plain>{fault.text}</RichText>
                  </li>
                ))}
              </ul>
            ) : null}
          </LabNarration>
        </div>

        <div className="min-w-0 space-y-3">
          <StackPanel snap={snap} focus={focus} />
          <HeapPanel snap={snap} focus={focus} />
          <StaticPanel snap={snap} focus={focus} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <Legend
          items={[
            { color: labColor.stack, label: 'stack (automático)' },
            { color: labColor.heap, label: 'heap (dinâmico)' },
            { color: labColor.static, label: 'estático' },
            { color: labColor.focus, label: 'mudou neste passo · alvo em destaque' },
            { color: labColor.danger, label: 'dangling, vazado ou erro' },
          ]}
        />
        <p className="text-2xs text-faint">Passe o mouse ou o foco sobre um ponteiro para destacar o endereço que ele guarda; clique para fixar.</p>
      </div>
    </div>
  );
}

export default function MemoryMachineLab() {
  const [id, setId] = useState<ScenarioId>('frames');
  const scenario = scenarioById.get(id) ?? scenarios[0];
  return (
    <div className="@container space-y-3">
      <Segmented label="Programa" value={id} onChange={setId} options={scenarios.map((s) => ({ value: s.id, label: s.title }))} />
      {/* A chave reinicia o passo e o destaque ao trocar de programa. */}
      <ScenarioView key={scenario.id} scenario={scenario} />
    </div>
  );
}
