import { Undo2 } from 'lucide-react';
import { LabNarration, LabPanel, labColor } from '@/labs/shared/parts';
import { Button } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { Controls, Slider } from '../../shared/controls';
import type { ViewProps } from '../../types';
import type { State } from './experiment';
import { blockOpen, PROLOGUE, replay, status, toCode, type Name, type Op } from './model';

const NAMES: Name[] = ['hp', 'shield', 'copy', 'temp'];

export default function View({ state, set }: ViewProps<State>) {
  const v = state.value;
  const w = replay(state.ops);
  const open = blockOpen(state.ops);
  const add = (op: Op) => set({ ops: [...state.ops, op] });
  const groups: { title: string; ops: Op[] }[] = [
    { title: 'Copiar valor', ops: [{ t: 'copy-hp' }, { t: 'set', name: 'hp', v }, { t: 'set', name: 'shield', v }, { t: 'read', p: 'p' }, { t: 'read', p: 'q' }] },
    { title: 'Apontar', ops: [{ t: 'point', p: 'p', to: 'hp' }, { t: 'point', p: 'p', to: 'shield' }, { t: 'point', p: 'p', to: 'temp' }, { t: 'point', p: 'q', to: 'hp' }, { t: 'alias' }, { t: 'null', p: 'p' }, { t: 'null', p: 'q' }] },
    { title: 'Escrever por indireção ou referência', ops: [{ t: 'write', p: 'p', v }, { t: 'write', p: 'q', v }, { t: 'ref-write', v }, ...(v === 1 ? [] : [{ t: 'ref-write', v: 1 } as const]), { t: 'ref-assign' }] },
    { title: 'Escopo', ops: [open ? { t: 'close' } : { t: 'open' }] },
  ];
  const last = w.log.at(-1);
  const changed = last?.changed ?? [];
  const y = (n: Name) => 24 + NAMES.indexOf(n) * 46;
  return (
    <div className="space-y-3">
      <Controls label="Instruções disponíveis">
        <Slider label="Valor usado nas instruções" value={v} min={1} max={99} onChange={(value) => set({ value })} />
        <div className="w-full space-y-2">
          {groups.map((g) => (
            <div key={g.title} className="flex flex-wrap items-center gap-1.5">
              <span className="label w-full sm:w-52">{g.title}</span>
              {g.ops.map((op) => (
                <button key={toCode(op)} type="button" disabled={w.error !== null || state.ops.length >= 40} onClick={() => add(op)} className="rounded-xs border border-line-strong bg-canvas px-2 py-0.5 font-mono text-[0.78rem] text-fg hover:border-accent/60 hover:bg-hover disabled:text-faint">
                  {toCode(op)}
                </button>
              ))}
            </div>
          ))}
        </div>
      </Controls>
      <LabNarration tone={w.error ? 'danger' : 'info'}>
        <RichText plain>{w.error ? w.error.text : (last?.text ?? 'O programa tem `hp`, `shield`, `copy`, a referência `ref` (ligada a `hp`) e dois ponteiros nulos. Escolha a próxima instrução.')}</RichText>
      </LabNarration>
      <div className="grid gap-3 md:grid-cols-2">
        <LabPanel
          title="Programa"
          aside={
            <Button size="sm" variant="ghost" disabled={!state.ops.length} onClick={() => set({ ops: state.ops.slice(0, -1) })}>
              <Undo2 size={13} aria-hidden /> Desfazer
            </Button>
          }
        >
          <ol className="max-h-72 overflow-y-auto font-mono text-[0.8rem] leading-6">
            {PROLOGUE.map((l) => (
              <li key={l} className="text-faint">
                {l}
              </li>
            ))}
            {state.ops.map((op, i) => (
              <li key={i} className={w.error && i > w.error.at ? 'text-faint line-through' : w.error?.at === i ? 'text-danger' : i === w.log.length - 1 ? 'text-accent' : 'text-fg'}>
                {toCode(op)}
              </li>
            ))}
          </ol>
        </LabPanel>
        <LabPanel title="Objetos e endereços (conceituais)">
          <svg viewBox="0 0 420 240" role="img" aria-label={`hp ${w.objects.hp.value}, shield ${w.objects.shield.value}, copy ${w.objects.copy.value}, temp ${w.objects.temp.alive ? w.objects.temp.value : 'não existe'}; p ${status(w, w.p)} ${w.p.target ?? ''}; q ${status(w, w.q)} ${w.q.target ?? ''}`} className="block h-auto w-full" fontFamily="var(--font-mono)" fontSize="13">
            {NAMES.map((n) => {
              const o = w.objects[n];
              return (
                <g key={n} opacity={o.alive ? 1 : 0.4}>
                  <rect x="230" y={y(n) - 4} width="110" height="34" rx="4" fill={changed.includes(n) ? 'var(--color-accent-soft)' : 'var(--color-raised)'} stroke={changed.includes(n) ? labColor.focus : labColor.stack} strokeDasharray={o.alive ? '' : '4 3'} />
                  <text x="242" y={y(n) + 18} fill={labColor.fg}>
                    {n === 'hp' ? 'hp, ref' : n}
                  </text>
                  <text x="330" y={y(n) + 18} textAnchor="end" fill={labColor.focus}>
                    {o.alive ? o.value : '—'}
                  </text>
                  <text x="350" y={y(n) + 17} fontSize="10.5" fill={labColor.faint}>
                    posição {o.position}
                  </text>
                </g>
              );
            })}
            {(['p', 'q'] as const).map((name, i) => {
              const st = status(w, w[name]);
              const cy = 60 + i * 80;
              const color = st === 'valid' ? labColor.ok : st === 'null' ? labColor.faint : labColor.danger;
              return (
                <g key={name}>
                  <rect x="20" y={cy - 18} width="86" height="36" rx="4" fill="var(--color-raised)" stroke={color} />
                  <text x="32" y={cy + 5} fill={labColor.fg}>
                    {name}
                  </text>
                  <text x="98" y={cy + 5} textAnchor="end" fill={color} fontSize="11.5">
                    {w[name].target ? w.objects[w[name].target].position : 'nulo'}
                  </text>
                  {w[name].target ? (
                    <>
                      <line x1="106" y1={cy} x2="222" y2={y(w[name].target) + 13} stroke={color} strokeWidth="1.5" strokeDasharray={st === 'dangling' ? '5 4' : ''} />
                      <circle cx="225" cy={y(w[name].target) + 13} r="3.5" fill={color} />
                    </>
                  ) : null}
                  <text x="20" y={cy + 34} fontSize="10.5" fill={color}>
                    {{ valid: 'válido', null: 'não aponta', dangling: 'dangling' }[st]}
                  </text>
                </g>
              );
            })}
          </svg>
        </LabPanel>
      </div>
    </div>
  );
}
