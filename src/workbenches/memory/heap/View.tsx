import { useState } from 'react';
import { LabNarration, LabPanel, Legend, labColor } from '@/labs/shared/parts';
import { StepControls } from '@/labs/shared/StepControls';
import { Button, Segmented, Toggle } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { Controls, Pick, Seed, Slider, useStateStepper } from '../../shared/controls';
import type { ViewProps } from '../../types';
import { configOf, heapOf, opsOf, shownOps, type State } from './experiment';
import { HEADER, need, type Policy } from './model';

const POLICIES: { value: Policy; label: string }[] = [
  { value: 'first', label: 'First-fit: o primeiro que serve' },
  { value: 'best', label: 'Best-fit: o menor que serve' },
  { value: 'worst', label: 'Worst-fit: o maior' },
];

export default function View({ state, set }: ViewProps<State>) {
  const [size, setSize] = useState(24);
  const heap = heapOf(state);
  const total = opsOf(state).length;
  const stepper = useStateStepper(total + 1, state.step, (step) => set({ step }), 300);
  const live = heap.blocks.filter((b) => b.id !== null);
  const freed = [...new Set(state.ops.flatMap((o) => (o.t === 'free' ? [o.id] : [])))];
  const cfg = configOf(state);
  return (
    <div className="space-y-3">
      <Controls>
        <Segmented
          label="Modo"
          value={state.auto ? 'auto' : 'manual'}
          options={[
            { value: 'manual', label: 'Operações minhas' },
            { value: 'auto', label: 'Carga com seed' },
          ]}
          onChange={(m) => set({ auto: m === 'auto', step: 0 })}
        />
        <Pick label="Política" value={state.policy} options={POLICIES} onChange={(policy) => set({ policy })} />
        <Slider label="Tamanho do heap" value={state.size} min={256} max={2048} step={64} unit="B" onChange={(n) => set({ size: n })} />
        <Toggle checked={state.coalesce} onChange={(coalesce) => set({ coalesce })}>
          Fundir vizinhos livres
        </Toggle>
        {state.auto ? (
          <>
            <Seed value={state.seed} onChange={(seed) => set({ seed })} />
            <Slider label="Operações da carga" value={state.count} min={10} max={120} onChange={(count) => set({ count, step: count })} />
          </>
        ) : (
          <>
            <Slider label="Bytes a pedir" value={size} min={1} max={240} onChange={setSize} />
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" variant="primary" disabled={heap.fault !== null} onClick={() => set({ ops: [...state.ops, { t: 'alloc', size }] })}>
                Alocar {size} B <span className="opacity-70">(ocupa {need(size)})</span>
              </Button>
              {[24, 112, 200].map((n) => (
                <Button key={n} size="sm" disabled={heap.fault !== null} onClick={() => set({ ops: [...state.ops, { t: 'alloc', size: n }] })}>
                  {n} B
                </Button>
              ))}
              <Button size="sm" variant="ghost" disabled={!state.ops.length} onClick={() => set({ ops: state.ops.slice(0, -1) })}>
                Desfazer
              </Button>
              <Button size="sm" variant="ghost" disabled={!state.ops.length} onClick={() => set({ ops: [] })}>
                Esvaziar
              </Button>
            </div>
          </>
        )}
      </Controls>
      {state.auto ? <StepControls fromZero stepper={stepper} label="Operação" /> : null}
      <LabNarration tone={heap.fault ? 'danger' : heap.last.block === null ? 'warn' : 'info'}>
        <RichText plain>{heap.fault ?? heap.last.text}</RichText>
      </LabNarration>
      <LabPanel title="Heap do modelo" aside={<span className="font-mono text-2xs text-muted">{cfg.size} B · cabeçalho de {HEADER} B por bloco</span>}>
        <div className="flex h-16 w-full overflow-hidden rounded-xs border border-line" role="img" aria-label={heap.blocks.map((b) => `${b.id === null ? 'livre' : `#${b.id}`} ${b.size} bytes`).join(', ')}>
          {heap.blocks.map((b, i) => (
            <div
              key={`${b.at}-${b.id}`}
              title={`${b.id === null ? 'livre' : `#${b.id}: ${b.requested} B pedidos`} · posição ${b.at} · ${b.size} B`}
              className="relative flex min-w-0 items-center justify-center border-r border-canvas font-mono text-2xs"
              style={{ width: `${(b.size / cfg.size) * 100}%`, background: b.id === null ? 'var(--color-raised)' : 'var(--color-violet-soft)', boxShadow: heap.last.block === i ? 'inset 0 0 0 2px var(--color-accent)' : undefined }}
            >
              <span className="absolute inset-y-0 left-0" style={{ width: `${Math.min(100, (HEADER / b.size) * 100)}%`, background: b.id === null ? 'var(--color-line)' : 'color-mix(in oklab, var(--color-violet) 45%, transparent)' }} />
              <span className={`relative truncate px-0.5 ${b.id === null ? 'text-faint' : 'text-fg'}`}>{b.id === null ? b.size : `#${b.id}`}</span>
            </div>
          ))}
        </div>
        <div className="mt-2">
          <Legend
            items={[
              { color: labColor.heap, label: 'ocupado (faixa cheia: cabeçalho)' },
              { color: labColor.line, label: 'livre, com o tamanho em bytes' },
              { color: labColor.focus, label: 'última operação' },
            ]}
          />
        </div>
      </LabPanel>
      {!state.auto ? (
        <LabPanel title="Liberar">
          <div className="flex flex-wrap gap-1.5">
            {live.map((b) => (
              <button key={b.id} type="button" disabled={heap.fault !== null} onClick={() => set({ ops: [...state.ops, { t: 'free', id: b.id! }] })} className="rounded-xs border border-violet/40 px-2 py-0.5 font-mono text-[0.78rem] text-fg hover:bg-violet-soft disabled:text-faint">
                free #{b.id} <span className="text-faint">{b.requested} B</span>
              </button>
            ))}
            {freed.length ? (
              <button type="button" disabled={heap.fault !== null || live.some((b) => b.id === freed.at(-1))} onClick={() => set({ ops: [...state.ops, { t: 'free', id: freed.at(-1)! }] })} className="rounded-xs border border-danger/40 px-2 py-0.5 font-mono text-[0.78rem] text-danger hover:bg-danger-soft disabled:opacity-50">
                free #{freed.at(-1)} de novo
              </button>
            ) : null}
            {!live.length ? <span className="text-[0.84rem] text-faint">Nada alocado.</span> : null}
          </div>
        </LabPanel>
      ) : (
        <p className="font-mono text-2xs text-faint">{shownOps(state).slice(-14).map((o) => (o.t === 'alloc' ? `+${o.size}` : `−#${o.id}`)).join('  ')}</p>
      )}
    </div>
  );
}
