import { LabNarration, LabPanel } from '@/labs/shared/parts';
import { Button } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { Controls, Pick } from '../../shared/controls';
import type { ViewProps } from '../../types';
import { resultOf, type State } from './experiment';
import { cpp, litmus, matches, MODES, QUESTION, TESTS, type Execution, type Mode, type TestId } from './model';

const show = (v: Record<string, number | null>) => Object.entries(v).map(([k, x]) => `${k} = ${x ?? '(não leu)'}`).join('  ');

function Witness({ e }: { e: Execution }) {
  const name = (id: number) => {
    const ev = e.events[id];
    return ev.thread < 0 ? `valor inicial ${ev.loc} = 0` : `thread ${ev.thread + 1}: ${ev.kind === 'w' ? `grava ${ev.loc} = ${ev.value}` : `lê ${ev.loc} = ${ev.value}`}`;
  };
  return (
    <dl className="grid gap-x-4 gap-y-1 text-[0.82rem] sm:grid-cols-[9rem_1fr]">
      <dt className="text-faint">Cada leitura leu de</dt>
      <dd>
        <ul>
          {[...e.rf].map(([r, w]) => (
            <li key={r}>
              <span className="text-fg">{name(r)}</span> <span className="text-muted">← {name(w)}</span>
            </li>
          ))}
        </ul>
      </dd>
      <dt className="text-faint">Sincroniza</dt>
      <dd className="text-muted">{e.sw.length ? e.sw.map(([a, b]) => `${name(a)} → ${name(b)}`).join('; ') : 'nenhuma leitura acquire leu de uma escrita release'}</dd>
      <dt className="text-faint">Ordem das escritas</dt>
      <dd className="text-muted">{Object.entries(e.mo).map(([loc, ids]) => `${loc}: ${ids.map((i) => e.events[i].value).join(' → ')}`).join('; ')}</dd>
    </dl>
  );
}

export default function View({ state, set }: ViewProps<State>) {
  const r = resultOf(state);
  const test = TESTS.find((t) => t.id === state.test)!;
  const want = QUESTION[state.test];
  const program = litmus(state.test, state.mode, state.data);
  const hit = r.outcomes.findIndex((o) => matches(o.values, want));
  const open = Math.min(state.shown, Math.max(0, r.outcomes.length - 1));
  return (
    <div className="space-y-3">
      <Controls>
        <Pick<TestId> label="Teste" value={state.test} options={TESTS.map((t) => ({ value: t.id, label: t.title }))} onChange={(id) => set({ test: id, shown: 0 })} />
        <Pick<Mode> label="Ordem" value={state.mode} options={MODES} onChange={(mode) => set({ mode, shown: 0 })} />
        {state.test === 'mp' ? (
          <Pick
            label="Dado publicado"
            value={state.data}
            options={[
              { value: 'plain' as 'plain' | 'relaxed', label: 'int comum' },
              { value: 'relaxed' as 'plain' | 'relaxed', label: 'atomic relaxed' },
            ]}
            onChange={(data) => set({ data, shown: 0 })}
          />
        ) : null}
      </Controls>
      <p className="text-[0.84rem] text-muted">{test.about} Todas as posições começam em 0.</p>
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(14rem, 1fr))' }}>
        {program.threads.map((t, i) => (
          <LabPanel key={i} title={`Thread ${i + 1}`}>
            <pre className="overflow-x-auto font-mono text-[0.78rem] leading-6 text-fg">{t.map(cpp).join('\n')}</pre>
          </LabPanel>
        ))}
      </div>
      <LabNarration tone={r.ub ? 'danger' : hit >= 0 ? 'warn' : 'ok'} title={`É possível terminar com ${Object.entries(want).map(([k, v]) => `${k} = ${v}`).join(', ')}?`}>
        <RichText plain>
          {r.ub
            ? 'A pergunta não tem resposta: existe uma execução com **data race**, e o comportamento do programa é indefinido.'
            : hit >= 0
              ? '**Permitido.** Há ao menos uma execução que respeita todas as regras. A justificativa está na tabela.'
              : `**Proibido.** Das ${r.candidates} candidatas, nenhuma com esse resultado respeita as regras.`}
        </RichText>
      </LabNarration>
      <LabPanel title={r.ub ? 'A corrida' : 'Resultados permitidos'}>
        {r.ub ? (
          <Witness e={r.race!} />
        ) : (
          <div className="space-y-2">
            <ul className="flex flex-wrap gap-1.5">
              {r.outcomes.map((o, i) => (
                <li key={i}>
                  <Button size="sm" variant={i === open ? 'primary' : 'secondary'} aria-pressed={i === open} onClick={() => set({ shown: i })} className="font-mono">
                    {show(o.values)}
                  </Button>
                </li>
              ))}
            </ul>
            {r.outcomes[open] ? (
              <div className="border-t border-line pt-2">
                <Witness e={r.outcomes[open].example} />
              </div>
            ) : null}
          </div>
        )}
      </LabPanel>
    </div>
  );
}
