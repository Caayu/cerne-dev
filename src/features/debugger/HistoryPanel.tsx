import { useMemo, useState, type ReactNode } from 'react';
import type { Location, Snapshot } from '@/debug/contract';
import { diffSnapshots, HISTORY_LIMIT } from '@/debug/diff';
import { LEFT_UNKNOWN_TEXT, stopText } from '@/debug/explain';
import { Hint } from './parts';

const where = (l: Location) => `${l.func}${l.file ? ` · ${l.file}:${l.line}` : ''}`;
const SHOWN = 24;

export function HistoryPanel({ history }: { history: Snapshot[] }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const at = chosen === null ? history.length - 1 : history.findIndex((s) => s.stop.n === chosen);
  const current = history[at >= 0 ? at : history.length - 1];
  const previous = current ? history[history.indexOf(current) - 1] : undefined;
  const diff = useMemo(() => (current && previous ? diffSnapshots(previous, current) : null), [current, previous]);
  if (!current) return <Hint>Nenhuma parada observada ainda.</Hint>;
  const labels = new Map(current.view.variables.variables.map((v) => [v.key, v]));
  return (
    <div className="flex h-full min-h-0 flex-col">
      <p className="border-b border-line px-3 py-1 text-2xs text-faint">Fotografias das paradas desta sessão (até {HISTORY_LIMIT}). Ver uma anterior não faz o processo voltar: ele continua onde parou por último.</p>
      <div className="flex min-h-0 flex-1">
        <ol className="w-52 shrink-0 overflow-auto border-r border-line font-mono text-[0.74rem]" aria-label="Paradas, da mais recente para a mais antiga">
          {[...history].reverse().map((s) => (
            <li key={s.stop.n}>
              <button type="button" onClick={() => setChosen(s.stop.n)} aria-current={s === current ? 'true' : undefined} className={`flex w-full gap-2 px-2 py-0.5 text-left focus-visible:outline-offset-[-2px] ${s === current ? 'bg-hover text-fg' : 'text-muted hover:bg-hover/50'}`}>
                <span className="shrink-0 text-faint tabular">#{s.stop.n}</span>
                <span className="min-w-0 flex-1 truncate" title={stopText(s.stop)}>{where(s.stop.location)}</span>
                {s.stop.run > 1 ? <span className="text-faint" title={`Início ${s.stop.run} do programa`}>r{s.stop.run}</span> : null}
              </button>
            </li>
          ))}
        </ol>
        <div className="min-w-0 flex-1 overflow-auto px-3 py-2 text-[0.78rem]">
          <p className="text-fg">
            Parada #{current.stop.n} — {stopText(current.stop)}
          </p>
          {!diff ? (
            <p className="mt-1 text-faint">É a mais antiga guardada: não há com o que comparar.</p>
          ) : !diff.comparable ? (
            <p className="mt-1 text-faint">A parada #{previous!.stop.n} é de outro início do programa: endereços e valores não são comparáveis.</p>
          ) : (
            <dl className="mt-1.5 space-y-1.5">
              <Row label="Execução">
                <span className="font-mono text-[0.74rem]">
                  {where(diff.from)} → {where(diff.to)}
                </span>
              </Row>
              <Row label="Frames">
                {!diff.created.length && !diff.removed.length ? <span className="text-faint">nenhum criado nem removido</span> : null}
                {diff.created.map((f) => (
                  <span key={`c${f.level}`} className="mr-2 font-mono text-[0.74rem] text-accent">+ {f.func}</span>
                ))}
                {diff.removed.map((f) => (
                  <span key={`r${f.level}`} className="mr-2 font-mono text-[0.74rem] text-faint">− {f.func}</span>
                ))}
              </Row>
              <Row label="Variáveis">
                {!diff.variables ? (
                  <span className="text-faint">o frame do topo é outro: as variáveis não são as mesmas</span>
                ) : (
                  <>
                    {diff.variables.leftUnknown ? <p className="text-faint">{LEFT_UNKNOWN_TEXT}</p> : null}
                    {!diff.variables.leftUnknown && !diff.variables.changed.size && !diff.variables.initialized.size && !diff.variables.left.length ? <span className="text-faint">nenhuma mudou</span> : null}
                    <ul className="font-mono text-[0.74rem]">
                      {[...diff.variables.changed].slice(0, SHOWN).map(([key, { before }]) => (
                        <li key={key} className="truncate">
                          {labels.get(key)?.name ?? `…${key.slice(key.indexOf('/'))}`}: <span className="text-faint">{before ?? '(sem valor)'}</span> → <span className="text-accent-strong">{labels.get(key)?.value ?? 'mudou'}</span>
                        </li>
                      ))}
                      {[...diff.variables.initialized].map((key) => (
                        <li key={key} className="truncate">
                          {labels.get(key)?.name ?? key}: <span className="text-faint">não declarada</span> → <span className="text-accent-strong">{labels.get(key)?.value ?? '…'}</span>
                        </li>
                      ))}
                      {diff.variables.left.map((v) => (
                        <li key={v.key} className="text-faint">
                          {v.name}: saiu de escopo
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </Row>
              <Row label="Registradores">
                {diff.registers.size ? (
                  <span className="font-mono text-[0.74rem]">
                    {[...diff.registers].slice(0, SHOWN).map(([name, before]) => (
                      <span key={name} className="mr-2" title={`antes: ${before}`}>
                        {name}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="text-faint">nenhum mudou</span>
                )}
              </Row>
              <Row label="Memória">
                {!current.memory || !previous!.memory || current.memory.address !== previous!.memory.address ? (
                  <span className="text-faint">nenhuma região acompanhada nas duas paradas</span>
                ) : diff.memory.size ? (
                  <ul className="font-mono text-[0.74rem]">
                    {[...diff.memory].slice(0, SHOWN).map(([i, before]) => (
                      <li key={i}>
                        {`0x${(BigInt(current.memory!.address) + BigInt(i)).toString(16)}`}: <span className="text-faint">{before.toString(16).padStart(2, '0')}</span> → <span className="text-accent-strong">{current.memory!.bytes[i]!.toString(16).padStart(2, '0')}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-faint">nenhum byte da região acompanhada mudou</span>
                )}
              </Row>
            </dl>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-2">
      <dt className="label pt-0.5">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}
