import { Undo2 } from 'lucide-react';
import { LabNarration, LabPanel, Legend, labColor } from '@/labs/shared/parts';
import { Button } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { Controls } from '../../shared/controls';
import type { ViewProps } from '../../types';
import type { State } from './experiment';
import { get, leaked, replay, toCode, type Op, type SName } from './model';

const S: SName[] = ['s1', 's2', 's3'];
const GROUPS: { title: string; ops: Op[] }[] = [
  { title: 'Ponteiro cru', ops: [{ t: 'raw-new' }, { t: 'raw-delete' }, { t: 'raw-null' }] },
  { title: 'unique_ptr', ops: [{ t: 'u-make', to: 'u1' }, { t: 'u-move', from: 'u1', to: 'u2' }, { t: 'u-move', from: 'u2', to: 'u1' }, { t: 'u-copy' }, { t: 'u-reset', on: 'u1' }, { t: 'u-reset', on: 'u2' }] },
  { title: 'shared_ptr', ops: [...(['s1', 's2'] as const).map((to): Op => ({ t: 's-make', to })), { t: 's-copy', from: 's1', to: 's2' }, { t: 's-copy', from: 's1', to: 's3' }, { t: 's-copy', from: 's3', to: 's1' }, { t: 's-move', from: 's2', to: 's3' }, ...S.map((on): Op => ({ t: 's-reset', on }))] },
  { title: 'weak_ptr', ops: [{ t: 'w-from', from: 's1' }, { t: 'w-lock', to: 's2' }, { t: 'w-lock', to: 's3' }, { t: 'w-reset' }] },
  { title: 'Membros do Npc', ops: [{ t: 'link', from: 's1', to: 's2', strong: true }, { t: 'link', from: 's2', to: 's1', strong: true }, { t: 'link', from: 's2', to: 's1', strong: false }] },
  { title: 'Escopo', ops: [{ t: 'scope-end' }] },
];
const HANDLES = ['raw', 'u1', 'u2', 's1', 's2', 's3', 'w'] as const;

export default function View({ state, set }: ViewProps<State>) {
  const w = replay(state.ops);
  const lost = new Set(leaked(w).map((o) => o.id));
  const stopped = w.error !== null || w.ended;
  const last = w.log.at(-1);
  const shown = w.objects.slice(-6);
  const oy = (id: number) => 22 + shown.findIndex((o) => o.id === id) * 56;
  const height = Math.max(HANDLES.length * 34 + 16, shown.length * 56 + 16);
  return (
    <div className="space-y-3">
      <Controls label="Operações disponíveis">
        <div className="w-full space-y-2">
          {GROUPS.map((g) => (
            <div key={g.title} className="flex flex-wrap items-center gap-1.5">
              <span className="label w-full sm:w-32">{g.title}</span>
              {g.ops.map((op) => (
                <button key={toCode(op)} type="button" disabled={stopped || state.ops.length >= 30} onClick={() => set({ ops: [...state.ops, op] })} className="rounded-xs border border-line-strong bg-canvas px-2 py-0.5 font-mono text-[0.76rem] text-fg hover:border-accent/60 hover:bg-hover disabled:text-faint">
                  {toCode(op)}
                </button>
              ))}
            </div>
          ))}
        </div>
      </Controls>
      <LabNarration tone={w.error ? 'danger' : w.ended && lost.size ? 'warn' : w.ended ? 'ok' : 'info'}>
        <RichText plain>{w.error?.text ?? last?.text ?? 'As variáveis `raw`, `u1`, `u2`, `s1`, `s2`, `s3` e `w` já existem, vazias. Escolha a primeira operação.'}</RichText>
      </LabNarration>
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <LabPanel
          title="Programa"
          aside={
            <Button size="sm" variant="ghost" disabled={!state.ops.length} onClick={() => set({ ops: state.ops.slice(0, -1) })}>
              <Undo2 size={13} aria-hidden /> Desfazer
            </Button>
          }
        >
          <ol className="max-h-72 overflow-y-auto font-mono text-[0.78rem] leading-6">
            {state.ops.map((op, i) => (
              <li key={i} className={i >= w.log.length ? 'text-danger' : i === w.log.length - 1 ? 'text-accent' : 'text-fg'}>
                {toCode(op)}
              </li>
            ))}
            {!state.ops.length ? <li className="text-faint">vazio</li> : null}
          </ol>
        </LabPanel>
        <LabPanel title="Variáveis e objetos" aside={w.objects.length > shown.length ? <span className="text-2xs text-faint">últimos {shown.length} objetos</span> : null}>
          <svg viewBox={`0 0 480 ${height}`} role="img" aria-label={w.objects.map((o) => `objeto ${o.id} ${o.type} ${o.alive ? 'vivo' : 'destruído'}, strong ${o.strong}, weak ${o.weak}${lost.has(o.id) ? ', vazado' : ''}`).join('; ') || 'nenhum objeto'} className="block h-auto w-full" fontFamily="var(--font-mono)" fontSize="12">
            {HANDLES.map((h, i) => {
              const y = 22 + i * 34;
              const target = get(w, w[h]);
              const color = h === 'w' ? labColor.faint : h === 'raw' ? labColor.danger : h.startsWith('u') ? labColor.static : labColor.heap;
              const visible = target && shown.some((o) => o.id === target.id);
              return (
                <g key={h} opacity={w.ended ? 0.3 : 1}>
                  <rect x="10" y={y - 13} width="64" height="26" rx="4" fill="var(--color-raised)" stroke={color} />
                  <text x="22" y={y + 4} fill={labColor.fg}>
                    {h}
                  </text>
                  {visible ? <line x1="74" y1={y} x2="226" y2={oy(target.id) + 4} stroke={target.alive ? color : labColor.danger} strokeWidth="1.5" strokeDasharray={h === 'w' || h === 'raw' ? '5 4' : ''} /> : null}
                </g>
              );
            })}
            {shown.map((o) => (
              <g key={o.id}>
                <rect x="230" y={oy(o.id) - 16} width="170" height="42" rx="4" fill={o.alive ? 'var(--color-violet-soft)' : 'transparent'} stroke={lost.has(o.id) ? labColor.danger : o.alive ? labColor.heap : labColor.line} strokeDasharray={o.alive ? '' : '4 3'} strokeWidth={lost.has(o.id) ? 2 : 1} />
                <text x="240" y={oy(o.id)} fill={o.alive ? labColor.fg : labColor.faint}>
                  #{o.id} {o.type} {lost.has(o.id) ? '· vazado' : o.alive ? '' : '· destruído'}
                </text>
                <text x="240" y={oy(o.id) + 17} fontSize="10.5" fill={labColor.muted}>
                  {o.managed === 'shared' ? `strong ${o.strong} · weak ${o.weak}` : o.managed === 'unique' ? 'dono único' : 'sem dono no tipo'}
                  {!o.alive && !o.released ? ' · memória retida' : ''}
                </text>
                {([['partner', o.partner], ['rival', o.rival]] as const).map(([kind, id]) => {
                  if (id === null || !shown.some((x) => x.id === id)) return null;
                  const [a, b] = [oy(o.id) + (kind === 'partner' ? 4 : 10), oy(id) + (kind === 'partner' ? 4 : 10)];
                  const bend = kind === 'partner' ? 450 + (o.id < id ? 18 : 0) : 430;
                  return (
                    <g key={kind}>
                      <path d={`M400 ${a} C ${bend} ${a}, ${bend} ${b}, 404 ${b}`} fill="none" stroke={kind === 'partner' ? labColor.heap : labColor.faint} strokeDasharray={kind === 'partner' ? '' : '5 4'} strokeWidth="1.5" />
                      <circle cx="403" cy={b} r="3" fill={kind === 'partner' ? labColor.heap : labColor.faint} />
                    </g>
                  );
                })}
              </g>
            ))}
          </svg>
          <Legend
            items={[
              { color: labColor.heap, label: 'dono compartilhado' },
              { color: labColor.static, label: 'dono único' },
              { color: labColor.faint, label: 'observador (tracejado)' },
              { color: labColor.danger, label: 'cru, inválido ou vazado' },
            ]}
          />
        </LabPanel>
      </div>
    </div>
  );
}
