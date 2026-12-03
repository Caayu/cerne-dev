import { LabNarration, LabPanel, labColor } from '@/labs/shared/parts';
import { Button, Segmented } from '@/ui/primitives';
import { Controls, Pick, Seed, Slider } from '../../shared/controls';
import type { ViewProps } from '../../types';
import { allDone, enabled, finished, runnable, stuck, waitCycle, waitingFor } from '../machine';
import { runOf, type State } from './experiment';
import { complete, exploration, programs, resources, STRATEGIES, type Scene, type Strategy } from './model';

export default function View({ state, set }: ViewProps<State>) {
  const p = programs(state);
  const { states, used } = runOf(state);
  const m = states.at(-1)!;
  const cycle = waitCycle(p, m) ?? [];
  const dead = stuck(p, m);
  const e = exploration(state);
  const change = (patch: Partial<State>) => set({ ...patch, schedule: [] });
  const who = state.scene === 'trade' ? 'Jogador' : 'Pessoa';
  const list = resources(state);
  // Threads em um círculo externo, mutexes em um interno.
  const n = p.length;
  const size = 300;
  const at = (i: number, count: number, r: number, offset = 0) => {
    const a = ((i + offset) / count) * Math.PI * 2 - Math.PI / 2;
    return { x: size / 2 + Math.cos(a) * r, y: size / 2 + Math.sin(a) * r };
  };
  const person = (i: number) => at(i, n, 122);
  const thing = (name: string) => (list.length === 1 ? { x: size / 2, y: size / 2 } : at(list.indexOf(name), list.length, 62, 0.5));
  return (
    <div className="space-y-3">
      <Controls>
        <Segmented<Scene>
          label="Cena"
          value={state.scene}
          options={[
            { value: 'trade', label: 'Troca entre dois' },
            { value: 'table', label: 'Mesa circular' },
          ]}
          onChange={(scene) => change({ scene })}
        />
        <Pick<Strategy> label="Estratégia" value={state.strategy} options={STRATEGIES} onChange={(strategy) => change({ strategy })} />
        {state.scene === 'table' ? <Slider label="Lugares" value={state.seats} min={3} max={5} onChange={(seats) => change({ seats })} /> : null}
        <Seed value={state.seed} onChange={(seed) => set({ seed })} />
      </Controls>
      <div className="flex flex-wrap gap-1.5">
        {p.map((_, t) => (
          <Button key={t} size="sm" variant="primary" disabled={!enabled(p, m, t)} onClick={() => set({ schedule: [...used, t] })}>
            Passo de {who.toLowerCase()} {t + 1}
          </Button>
        ))}
        <Button size="sm" disabled={!runnable(p, m).length} onClick={() => set({ schedule: complete(state, used, state.seed) })}>
          Completar com a seed
        </Button>
        <Button size="sm" variant="ghost" disabled={!used.length} onClick={() => set({ schedule: used.slice(0, -1) })}>
          Desfazer
        </Button>
        <Button size="sm" variant="ghost" disabled={!used.length} onClick={() => set({ schedule: [] })}>
          Recomeçar
        </Button>
        {e.deadlocks ? (
          <Button size="sm" variant="ghost" onClick={() => set({ schedule: e.deadlocks!.example })}>
            Carregar uma ordem que trava
          </Button>
        ) : null}
      </div>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="grid content-start gap-2 sm:grid-cols-2">
          {p.map((program, t) => {
            const waits = waitingFor(p, m, t);
            return (
              <LabPanel key={t} title={`${who} ${t + 1}`} aside={<span className={`font-mono text-2xs ${waits.length ? 'text-danger' : 'text-muted'}`}>{finished(p, m, t) ? 'terminou' : waits.length ? 'esperando' : 'pode andar'}</span>}>
                <ol className="font-mono text-2xs leading-5">
                  {program.map((s, i) => (
                    <li key={i} className={`rounded-[2px] px-1 whitespace-nowrap ${m.pc[t] === i ? (waits.length ? 'bg-danger-soft text-danger' : 'bg-accent-soft text-fg') : i < m.pc[t] ? 'text-faint' : 'text-muted'}`}>
                      {s.text}
                    </li>
                  ))}
                </ol>
              </LabPanel>
            );
          })}
        </div>
        <LabPanel title="Quem segura e quem espera">
          <svg viewBox={`0 0 ${size} ${size}`} className="block h-auto w-full" role="img" aria-label={p.map((_, t) => `${who} ${t + 1} segura ${list.filter((r) => m.owner[r] === t).join(', ') || 'nada'} e espera ${waitingFor(p, m, t).join(', ') || 'nada'}`).join('; ')}>
            <defs>
              <marker id="wait-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M0 0 L8 4 L0 8 z" fill="var(--color-danger)" />
              </marker>
            </defs>
            {p.map((_, t) => {
              const from = person(t);
              return (
                <g key={t}>
                  {list.filter((r) => m.owner[r] === t).map((r) => (
                    <line key={r} x1={from.x} y1={from.y} x2={thing(r).x} y2={thing(r).y} stroke={labColor.ok} strokeWidth="2.5" />
                  ))}
                  {waitingFor(p, m, t).map((r) => {
                    const to = thing(r);
                    const d = Math.hypot(to.x - from.x, to.y - from.y);
                    const k = (d - 22) / d;
                    return <line key={r} x1={from.x} y1={from.y} x2={from.x + (to.x - from.x) * k} y2={from.y + (to.y - from.y) * k} stroke={labColor.danger} strokeWidth="2" strokeDasharray="5 4" markerEnd="url(#wait-arrow)" />;
                  })}
                </g>
              );
            })}
            {list.map((r) => {
              const { x, y } = thing(r);
              return (
                <g key={r}>
                  <rect x={x - 33} y={y - 11} width="66" height="22" rx="3" fill="var(--color-raised)" stroke={m.owner[r] === undefined ? 'var(--color-line-strong)' : labColor.ok} />
                  <text x={x} y={y + 3.5} textAnchor="middle" fontSize="11" fill="var(--color-fg)">{r}</text>
                </g>
              );
            })}
            {p.map((_, t) => {
              const { x, y } = person(t);
              return (
                <g key={t}>
                  <circle cx={x} cy={y} r="16" fill="var(--color-panel)" stroke={cycle.includes(t) ? labColor.danger : labColor.stack} strokeWidth={cycle.includes(t) ? 3 : 1.5} />
                  <text x={x} y={y + 4} textAnchor="middle" fontSize="12" fill="var(--color-fg)">{t + 1}</text>
                </g>
              );
            })}
          </svg>
          <p className="mt-1 text-2xs text-muted">Linha cheia verde: segura. Tracejada vermelha: espera. Círculo vermelho: no ciclo.</p>
        </LabPanel>
      </div>
      <LabNarration tone={dead ? 'danger' : allDone(p, m) ? 'ok' : 'neutral'} title={dead ? 'Deadlock' : undefined}>
        {dead
          ? `Ninguém pode andar. Ciclo de espera: ${[...cycle, cycle[0]].map((t) => t + 1).join(' → ')}.`
          : allDone(p, m)
            ? 'Todas terminaram nesta ordem. Isso não prova que toda ordem termina: veja quantas travam nos resultados.'
            : used.length
              ? `Último passo: ${who.toLowerCase()} ${used.at(-1)! + 1}, ${p[used.at(-1)!][states.at(-2)!.pc[used.at(-1)!]].text}.`
              : 'Escolha quem dá o primeiro passo.'}
      </LabNarration>
    </div>
  );
}
