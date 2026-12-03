import { Pin, X } from 'lucide-react';
import { Button } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { formatValue } from '../investigation';
import type { Experiment, Observation } from '../types';
import { ProvenanceTag } from './ProvenanceTag';

/** Resultados do estado atual, com comparação opcional contra um estado fixado (A). */
export function ResultsPanel({ experiment, now, pinned, onPin }: { experiment: Experiment<any>; now: Observation; pinned: Observation | undefined; onPin: (o: Observation | null) => void }) {
  return (
    <section id="resultados" aria-label="Resultados do modelo" className="border-t border-line bg-panel">
      <header className="flex flex-wrap items-center gap-2 px-4 pt-2.5">
        <h2 className="label">Resultados</h2>
        <ProvenanceTag kind={experiment.kind} />
        <span className="ml-auto flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => onPin(now)} title="Guarda os resultados atuais para comparar com outra configuração">
            <Pin size={13} aria-hidden /> Fixar como A
          </Button>
          {pinned ? (
            <Button size="sm" variant="ghost" onClick={() => onPin(null)}>
              <X size={13} aria-hidden /> Soltar A
            </Button>
          ) : null}
        </span>
      </header>
      <dl className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-x-4 gap-y-2 px-4 pt-1.5 pb-3" aria-live="polite">
        {experiment.observables.map((o) => {
          const value = formatValue(now[o.key], o.unit);
          const before = pinned ? formatValue(pinned[o.key], o.unit) : null;
          return (
            <div key={o.key} data-observable={o.key} className="min-w-0">
              <dt className="truncate text-[0.76rem] text-muted" title={o.help ?? o.label}>
                <RichText plain>{o.label}</RichText>
              </dt>
              <dd className="font-mono text-[0.92rem] break-words text-fg tabular">
                {value}
                {before !== null && before !== value ? <span className="ml-1.5 text-[0.76rem] text-info">A: {before}</span> : null}
                {before !== null && before === value ? <span className="ml-1.5 text-[0.76rem] text-faint">= A</span> : null}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
