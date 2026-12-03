import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { LabPanel, Legend, labColor } from '@/labs/shared/parts';
import { Button } from '@/ui/primitives';
import { Controls, Pick, Slider } from '../../shared/controls';
import type { ViewProps } from '../../types';
import type { State } from './experiment';
import { ABIS, declaration, layout, MAX_FIELDS, move, PRESETS, sizeAlign, TYPES, type Field, type TypeId } from './model';

const HUES = ['var(--color-info)', 'var(--color-violet)', 'var(--color-teal)', 'var(--color-accent)', 'var(--color-ok)'];

export default function View({ state, set }: ViewProps<State>) {
  const { fields, abi } = state;
  const l = layout(fields, abi);
  const edit = (i: number, patch: Partial<Field>) => set({ fields: fields.map((f, k) => (k === i ? { ...f, ...patch } : f)) });
  const free = (base: string) => {
    for (let n = 1; ; n++) if (!fields.some((f) => f.name === `${base}${n}`)) return `${base}${n}`;
  };
  return (
    <div className="space-y-3">
      <Controls>
        <Pick label="Carregar" value="" options={[{ value: '', label: 'escolha um struct' }, ...PRESETS.map((p) => ({ value: p.id, label: p.label }))]} onChange={(id) => id && set({ fields: PRESETS.find((p) => p.id === id)!.fields })} />
        <Pick label="ABI do cálculo" value={abi} options={ABIS.map((a) => ({ value: a.id, label: a.label, title: a.detail }))} onChange={(v) => set({ abi: v })} />
        <Slider label="Elementos no array" value={state.count} min={1} max={10000} step={1} onChange={(count) => set({ count })} />
      </Controls>
      <p className="text-[0.84rem] text-muted">{ABIS.find((a) => a.id === abi)!.detail.replace(/`/g, '')}</p>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <LabPanel title="Declaração" aside={<span className="font-mono text-2xs text-muted">sizeof {l.size} · alignof {l.align}</span>}>
          <ol className="space-y-1">
            {fields.map((f, i) => {
              const t = sizeAlign(f.type, abi);
              return (
                <li key={i} className="flex flex-wrap items-center gap-1.5 font-mono text-[0.78rem]">
                  <span className="h-3 w-1.5 rounded-[2px]" style={{ background: HUES[i % HUES.length] }} aria-hidden />
                  <select aria-label={`Tipo do membro ${i + 1}`} value={f.type} onChange={(e) => edit(i, { type: e.target.value as TypeId })} className="h-6 rounded-xs border border-line bg-canvas px-1 text-fg">
                    {TYPES.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.cpp}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label={`Nome do membro ${i + 1}`}
                    value={f.name}
                    maxLength={20}
                    onChange={(e) => {
                      const name = e.target.value.replace(/[^A-Za-z0-9_]/g, '').replace(/^[0-9_]+/, '');
                      if (name && !fields.some((x, k) => k !== i && x.name === name)) edit(i, { name });
                    }}
                    className="h-6 w-20 rounded-xs border border-line bg-canvas px-1.5 text-fg"
                  />
                  <span className="text-faint tabular">
                    +{l.offsets[i]} · {t.size} B / alinha {t.align}
                  </span>
                  <span className="ml-auto flex">
                    <button type="button" aria-label={`Subir ${f.name}`} disabled={i === 0} onClick={() => set({ fields: move(fields, i, -1) })} className="rounded-xs p-1 text-muted hover:bg-hover hover:text-fg disabled:text-faint/40">
                      <ArrowUp size={13} />
                    </button>
                    <button type="button" aria-label={`Descer ${f.name}`} disabled={i === fields.length - 1} onClick={() => set({ fields: move(fields, i, 1) })} className="rounded-xs p-1 text-muted hover:bg-hover hover:text-fg disabled:text-faint/40">
                      <ArrowDown size={13} />
                    </button>
                    <button type="button" aria-label={`Remover ${f.name}`} disabled={fields.length === 1} onClick={() => set({ fields: fields.filter((_, k) => k !== i) })} className="rounded-xs p-1 text-muted hover:bg-hover hover:text-danger disabled:text-faint/40">
                      <X size={13} />
                    </button>
                  </span>
                </li>
              );
            })}
          </ol>
          <Button size="sm" className="mt-2" disabled={fields.length >= MAX_FIELDS} onClick={() => set({ fields: [...fields, { name: free('campo'), type: 'bool' }] })}>
            Acrescentar membro
          </Button>
        </LabPanel>
        <LabPanel title="Mapa de bytes" aside={<span className="text-2xs text-faint">8 bytes por linha</span>}>
          <div className="space-y-0.5 font-mono text-2xs" role="img" aria-label={l.segments.map((s) => `${s.kind === 'member' ? declaration(fields[s.member!]) : 'padding'} nos bytes ${s.offset} a ${s.offset + s.size - 1}`).join('; ')}>
            {Array.from({ length: Math.ceil(l.size / 8) }, (_, row) => (
              <div key={row} className="flex items-center gap-1.5">
                <span className="w-6 text-right text-faint tabular">{row * 8}</span>
                <div className="grid flex-1 grid-cols-8 gap-0.5">
                  {l.segments
                    .filter((s) => s.offset < (row + 1) * 8 && s.offset + s.size > row * 8)
                    .map((s) => {
                      const from = Math.max(s.offset, row * 8);
                      const to = Math.min(s.offset + s.size, (row + 1) * 8);
                      const member = s.kind === 'member';
                      return (
                        <span
                          key={from}
                          title={`${member ? fields[s.member!].name : 'padding'}: bytes ${s.offset} a ${s.offset + s.size - 1}`}
                          className={`flex h-7 items-center overflow-hidden rounded-[2px] px-1 ${member ? 'text-fg' : 'text-faint'}`}
                          style={{ gridColumn: `span ${to - from}`, ...(member ? { background: `color-mix(in oklab, ${HUES[s.member! % HUES.length]} 30%, var(--color-canvas))` } : { backgroundImage: 'repeating-linear-gradient(45deg, var(--color-raised) 0 4px, var(--color-line-strong) 4px 5px)' }) }}
                        >
                          <span className="truncate">{member ? fields[s.member!].name : to - from > 1 ? 'padding' : ''}</span>
                        </span>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2">
            <Legend items={[{ color: labColor.stack, label: 'membro (uma cor por membro)' }, { color: labColor.line, label: 'padding (hachurado)' }]} />
          </div>
        </LabPanel>
      </div>
    </div>
  );
}
