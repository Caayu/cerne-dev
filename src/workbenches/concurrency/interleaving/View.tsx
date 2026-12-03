import { useMemo } from 'react';
import { LabNarration, LabPanel, labColor } from '@/labs/shared/parts';
import { Button, Segmented } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { Controls, Pick, Seed, Slider } from '../../shared/controls';
import type { ViewProps } from '../../types';
import { allDone, enabled, finished, waitingFor } from '../machine';
import { runOf, type State } from './experiment';
import { complete, correct, exploration, programs, PROTECTIONS, variables, type Protection, type Scenario } from './model';

const COLORS = [labColor.stack, labColor.heap, labColor.static];

export default function View({ state, set }: ViewProps<State>) {
  const p = programs(state);
  const { states, used } = runOf(state);
  const m = states.at(-1)!;
  const done = allDone(p, m);
  const e = useMemo(() => exploration(state), [state]);
  const order = (schedule: number[]) => set({ schedule, step: schedule.length });
  const change = (patch: Partial<State>) => set({ ...patch, schedule: [], step: 0 });
  const last = used.at(-1);
  const before = states.at(-2);
  return (
    <div className="space-y-3">
      <Controls>
        <Segmented<Scenario>
          label="Cenário"
          value={state.scenario}
          options={[
            { value: 'counter', label: 'Contador de abates' },
            { value: 'gold', label: 'Compra com ouro' },
          ]}
          onChange={(scenario) => change({ scenario, protection: 'none', threads: Math.min(state.threads, 3) })}
        />
        <Pick<Protection> label="Proteção" value={state.protection} options={PROTECTIONS[state.scenario]} onChange={(protection) => change({ protection })} />
        <Slider label="Threads" value={state.threads} min={2} max={3} onChange={(threads) => change({ threads })} />
        {state.scenario === 'counter' ? <Slider label="Incrementos por thread" value={state.times} min={1} max={2} onChange={(times) => change({ times })} /> : null}
        <Seed value={state.seed} onChange={(seed) => set({ seed })} />
      </Controls>
      <div className="flex flex-wrap items-center gap-1.5">
        {p.map((_, t) => (
          <Button key={t} size="sm" variant="primary" disabled={!enabled(p, m, t)} onClick={() => order([...used, t])}>
            Passo da thread {t + 1}
          </Button>
        ))}
        <Button size="sm" disabled={done || !p.some((_, t) => enabled(p, m, t))} onClick={() => order(complete(state, used, state.seed))}>
          Completar com a seed
        </Button>
        <Button size="sm" variant="ghost" disabled={!used.length} onClick={() => order(used.slice(0, -1))}>
          Desfazer
        </Button>
        <Button size="sm" variant="ghost" disabled={!used.length} onClick={() => order([])}>
          Recomeçar
        </Button>
      </div>
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(13rem, 1fr))` }}>
        {p.map((program, t) => {
          const waits = waitingFor(p, m, t);
          return (
            <LabPanel key={t} title={`Thread ${t + 1}`} aside={<span className="font-mono text-2xs text-muted">{finished(p, m, t) ? 'terminou' : waits.length ? `espera ${waits.join(', ')}` : m.regs[t].r !== undefined ? `r = ${m.regs[t].r}` : 'r vazio'}</span>}>
              <ol className="font-mono text-[0.78rem] leading-6">
                {program.map((s, i) => {
                  const now = m.pc[t] === i;
                  return (
                    <li key={i} className={`rounded-[2px] px-1.5 whitespace-nowrap ${now ? (waits.length ? 'bg-danger-soft text-danger' : 'bg-accent-soft text-fg') : i < m.pc[t] ? 'text-faint' : 'text-muted'}`} aria-current={now ? 'step' : undefined}>
                      <span className="inline-block w-4">{now ? '▸' : ''}</span>
                      {s.text}
                    </li>
                  );
                })}
              </ol>
            </LabPanel>
          );
        })}
        <LabPanel title="Memória compartilhada">
          <dl className="space-y-1 font-mono text-[0.84rem]">
            {Object.entries(m.vars).map(([k, v]) => (
              <div key={k} className={`flex justify-between rounded-[2px] px-1.5 ${before && before.vars[k] !== v ? 'bg-accent-soft' : ''}`}>
                <dt className="text-muted">{k}</dt>
                <dd className="text-fg tabular">{v}</dd>
              </div>
            ))}
            {state.protection === 'mutex' ? (
              <div className="flex justify-between px-1.5">
                <dt className="text-muted">mutex m</dt>
                <dd className="text-fg">{m.owner.m === undefined ? 'livre' : `thread ${m.owner.m + 1}`}</dd>
              </div>
            ) : null}
          </dl>
        </LabPanel>
      </div>
      <div>
        <p className="label mb-1">Ordem construída</p>
        <div className="flex min-h-6 flex-wrap gap-0.5 font-mono text-2xs" role="img" aria-label={used.map((t) => `thread ${t + 1}`).join(', ') || 'vazia'}>
          {used.map((t, i) => (
            <span key={i} className="flex h-6 w-6 items-center justify-center rounded-[2px] text-canvas" style={{ background: COLORS[t] }} title={`${i + 1}: thread ${t + 1}`}>
              {t + 1}
            </span>
          ))}
        </div>
      </div>
      <LabNarration tone={done ? (correct(state, m.vars) ? 'ok' : 'danger') : 'neutral'} title={done ? 'Todas terminaram' : last !== undefined ? `Thread ${last + 1} executou \`${p[last][before!.pc[last]].text}\``.replaceAll('`', '') : undefined}>
        <RichText plain>
          {done
            ? state.scenario === 'counter'
              ? `Terminou com ${m.vars.kills} de ${state.threads * state.times}. ${correct(state, m.vars) ? '' : 'Pelo menos uma atualização se perdeu.'}`
              : `Ouro ${m.vars.gold}, itens ${m.vars.items}. ${correct(state, m.vars) ? '' : m.vars.gold < 0 ? 'Gastaram mais do que havia.' : `Foram vendidos ${m.vars.items} itens, e o saldo só desconta parte deles.`}`
            : state.protection === 'none'
              ? 'Em C++ este programa tem data race. Aqui cada passo é tratado como indivisível, para tornar a ordem visível.'
              : 'Escolha qual thread dá o próximo passo.'}
        </RichText>
      </LabNarration>
      <details className="rounded-sm border border-line px-3 py-2">
        <summary className="cursor-pointer text-[0.84rem] text-muted hover:text-fg">Todas as {e.schedules.toLocaleString('pt-BR')} ordens, por resultado (depois de prever)</summary>
        <table className="mt-2 w-full text-[0.82rem]">
          <thead className="text-left text-faint">
            <tr>
              <th scope="col" className="font-normal">Resultado</th>
              <th scope="col" className="font-normal">Ordens</th>
              <th scope="col" className="font-normal">Correto</th>
              <th scope="col" className="font-normal">Ver uma</th>
            </tr>
          </thead>
          <tbody>
            {e.outcomes.map((o) => (
              <tr key={JSON.stringify(o.vars)} className="border-t border-line">
                <td className="py-1 font-mono">{Object.entries(o.vars).map(([k, v]) => `${k} = ${v}`).join(' · ')}</td>
                <td className="tabular">{o.schedules.toLocaleString('pt-BR')}</td>
                <td className={correct(state, o.vars) ? 'text-ok' : 'text-danger'}>{correct(state, o.vars) ? 'sim' : 'não'}</td>
                <td>
                  <Button size="sm" variant="ghost" onClick={() => order(o.example)}>
                    Carregar ordem
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1.5 text-2xs text-faint">Quantidade de ordens não é probabilidade de acontecer. Estado inicial: {Object.entries(variables(state)).map(([k, v]) => `${k} = ${v}`).join(', ')}.</p>
      </details>
    </div>
  );
}
