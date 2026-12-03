import { LabNarration, LabPanel, Legend, labColor } from '@/labs/shared/parts';
import { StepControls } from '@/labs/shared/StepControls';
import { Segmented } from '@/ui/primitives';
import { Controls, Pick, Seed, Slider, useStateStepper } from '../../shared/controls';
import type { ViewProps } from '../../types';
import { load, resultOf, type State } from './experiment';
import { PRESETS, type Job, type Queue } from './model';

/** Coluna de cada job: distância máxima até uma raiz (0 nos que estão em ciclo). */
function columns(jobs: Job[]): number[] {
  const memo = new Map<number, number>();
  const of = (i: number, seen: Set<number>): number => {
    if (memo.has(i)) return memo.get(i)!;
    if (seen.has(i)) return 0;
    const v = Math.max(-1, ...jobs[i].deps.map((d) => of(d, new Set([...seen, i])))) + 1;
    memo.set(i, v);
    return v;
  };
  return jobs.map((_, i) => of(i, new Set()));
}

export default function View({ state, set }: ViewProps<State>) {
  const r = resultOf(state);
  const { jobs } = state;
  const stepper = useStateStepper(r.makespan + 1, state.step, (step) => set({ step }), 350);
  const now = stepper.index;
  const critical = new Set(r.path ?? []);
  const inCycle = new Set(r.cycle ?? []);
  const col = columns(jobs);
  const rows = col.map((c, i) => col.slice(0, i).filter((x) => x === c).length);
  const width = (Math.max(0, ...col) + 1) * 116;
  const height = (Math.max(0, ...rows) + 1) * 46 + 8;
  const at = (i: number) => ({ x: col[i] * 116 + 4, y: rows[i] * 46 + 8 });
  const edit = (i: number, patch: Partial<Job>) => set({ jobs: jobs.map((j, k) => (k === i ? { ...j, ...patch } : j)) });
  const scale = Math.max(1, r.makespan);
  const running = r.spans.filter((s) => now > 0 && s.start < now && s.end >= now);
  return (
    <div className="space-y-3">
      <Controls>
        <Pick label="Grafo" value={state.preset} options={[...PRESETS.map((p) => ({ value: p.id, label: p.title })), { value: 'sorteado', label: 'Sorteado pela seed' }]} onChange={(id) => set(load(id, state.seed))} />
        {state.preset === 'sorteado' ? <Seed value={state.seed} onChange={(seed) => set(load('sorteado', seed))} /> : null}
        <Slider label="Workers" value={state.workers} min={1} max={8} onChange={(workers) => set({ workers })} />
        <Segmented<Queue>
          label="Fila"
          value={state.queue}
          options={[
            { value: 'fifo', label: 'FIFO' },
            { value: 'lifo', label: 'LIFO' },
            { value: 'critical', label: 'Maior caminho restante' },
          ]}
          onChange={(queue) => set({ queue })}
        />
      </Controls>
      <LabPanel title="Workers no tempo" aside={<span className="font-mono text-2xs text-muted">{r.cycle ? 'incompleto: há um ciclo' : `${r.makespan} unidades`}</span>}>
        <div className="space-y-1">
          {Array.from({ length: state.workers }, (_, w) => (
            <div key={w} className="flex items-center gap-2">
              <span className="w-16 shrink-0 text-[0.78rem] text-muted">Worker {w}</span>
              <div className="relative h-7 flex-1 rounded-[2px] bg-raised/50">
                {r.spans.filter((s) => s.worker === w).map((s) => (
                  <span
                    key={s.job}
                    className="absolute inset-y-0 flex items-center overflow-hidden rounded-[2px] border border-canvas px-1 text-2xs"
                    style={{ left: `${(s.start / scale) * 100}%`, width: `${((s.end - s.start) / scale) * 100}%`, background: critical.has(s.job) ? 'color-mix(in oklab, var(--color-accent) 40%, var(--color-canvas))' : 'color-mix(in oklab, var(--color-info) 30%, var(--color-canvas))', opacity: now === 0 || s.start < now ? 1 : 0.25 }}
                    title={`${jobs[s.job].name}: ${s.start} a ${s.end}`}
                  >
                    <span className="truncate text-fg">{jobs[s.job].name}</span>
                  </span>
                ))}
                {now > 0 ? <span className="absolute inset-y-0 w-px bg-fg" style={{ left: `${(now / scale) * 100}%` }} /> : null}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2">
          <Legend items={[{ color: labColor.focus, label: 'no caminho crítico' }, { color: labColor.stack, label: 'fora dele' }]} />
        </div>
      </LabPanel>
      <StepControls fromZero stepper={stepper} label="Instante" />
      <LabNarration tone={r.cycle ? 'danger' : 'neutral'}>
        {r.cycle
          ? `Ciclo de dependências: ${[...r.cycle, r.cycle[0]].map((i) => jobs[i].name).join(' espera ')}. ${r.blocked.length} job(s) nunca ficam prontos.`
          : now
            ? `Entre ${now - 1} e ${now}: ${running.length ? running.map((s) => jobs[s.job].name).join(', ') : 'nada'} em execução.`
            : `Caminho crítico: ${(r.path ?? []).map((i) => jobs[i].name).join(' → ')}.`}
      </LabNarration>
      <LabPanel title="Grafo de dependências">
        <div className="overflow-x-auto">
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={jobs.map((j) => `${j.name} (${j.duration})${j.deps.length ? ` depende de ${j.deps.map((d) => jobs[d].name).join(', ')}` : ''}`).join('; ')}>
            <defs>
              <marker id="job-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
                <path d="M0 0 L8 4 L0 8 z" fill="var(--color-muted)" />
              </marker>
            </defs>
            {jobs.flatMap((j, i) =>
              j.deps.map((d) => {
                const a = at(d);
                const b = at(i);
                const hot = critical.has(i) && critical.has(d) && (r.path ?? []).indexOf(i) === (r.path ?? []).indexOf(d) + 1;
                return <path key={`${d}-${i}`} d={`M${a.x + 92} ${a.y + 15} C ${a.x + 106} ${a.y + 15}, ${b.x - 14} ${b.y + 15}, ${b.x - 1} ${b.y + 15}`} fill="none" stroke={inCycle.has(i) && inCycle.has(d) ? labColor.danger : hot ? labColor.focus : 'var(--color-line-strong)'} strokeWidth={hot ? 2 : 1.3} markerEnd="url(#job-arrow)" />;
              }),
            )}
            {jobs.map((j, i) => {
              const { x, y } = at(i);
              return (
                <g key={i}>
                  <rect x={x} y={y} width="92" height="30" rx="3" fill="var(--color-raised)" stroke={inCycle.has(i) ? labColor.danger : critical.has(i) ? labColor.focus : 'var(--color-line-strong)'} />
                  <text x={x + 7} y={y + 19} fontSize="11.5" fill="var(--color-fg)">{j.name}</text>
                  <text x={x + 86} y={y + 19} fontSize="11.5" textAnchor="end" fill="var(--color-muted)">{j.duration}</text>
                </g>
              );
            })}
          </svg>
        </div>
      </LabPanel>
      <details className="rounded-sm border border-line px-3 py-2">
        <summary className="cursor-pointer text-[0.84rem] text-muted hover:text-fg">Editar durações e dependências</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="text-[0.8rem]">
            <thead className="text-left text-faint">
              <tr>
                <th scope="col" className="pr-4 font-normal">Job</th>
                <th scope="col" className="pr-4 font-normal">Duração</th>
                <th scope="col" className="font-normal">Depende de</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((j, i) => (
                <tr key={i} className="border-t border-line">
                  <th scope="row" className="pr-4 text-left font-normal text-fg">{j.name}</th>
                  <td className="pr-4">
                    <input type="number" aria-label={`Duração de ${j.name}`} min={1} max={20} value={j.duration} onChange={(e) => edit(i, { duration: Math.max(1, Math.min(20, Math.trunc(Number(e.target.value) || 1))) })} className="h-6 w-14 rounded-xs border border-line-strong bg-canvas px-1 font-mono text-fg" />
                  </td>
                  <td className="py-1">
                    <span className="flex flex-wrap gap-1">
                      {jobs.map((other, k) =>
                        k === i ? null : (
                          <button
                            key={k}
                            type="button"
                            aria-pressed={j.deps.includes(k)}
                            aria-label={`${j.name} depende de ${other.name}`}
                            onClick={() => edit(i, { deps: j.deps.includes(k) ? j.deps.filter((d) => d !== k) : [...j.deps, k].sort((a, b) => a - b) })}
                            className={`rounded-xs border px-1.5 text-2xs ${j.deps.includes(k) ? 'border-accent bg-accent-soft text-fg' : 'border-line text-faint hover:text-fg'}`}
                          >
                            {other.name}
                          </button>
                        ),
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
