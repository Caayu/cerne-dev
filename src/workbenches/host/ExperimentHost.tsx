import { useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import { Button } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { useWorkbench } from '../store';
import type { LoadedExperiment } from '../types';
import { InvestigationPanel } from './InvestigationPanel';
import { ModelPanel } from './ModelPanel';
import { ProvenanceTag } from './ProvenanceTag';
import { RealPanel } from './RealPanel';
import { ResultsPanel } from './ResultsPanel';

const SECTIONS = [
  ['experimento', 'Laboratório'],
  ['resultados', 'Resultados'],
  ['execucao-real', 'Código, execução real e debugger'],
  ['modelo', 'Modelo e limites'],
] as const;

/** Moldura de todo experimento: dona do estado; a View só o lê e pede outro. */
export function ExperimentHost({ loaded: { experiment, View } }: { loaded: LoadedExperiment }) {
  const saved = useWorkbench((s) => s.states[experiment.id]);
  const setState = useWorkbench((s) => s.setState);
  const pinned = useWorkbench((s) => s.pinned[experiment.id]);
  const pin = useWorkbench((s) => s.pin);
  const state = (saved ?? experiment.initial) as object;
  const observation = useMemo(() => experiment.observe(state), [experiment, state]);
  // Sempre sobre o estado mais recente: um passo automático e um clique podem cair no mesmo instante.
  const set = (patch: object) => setState(experiment.id, { ...experiment.initial, ...useWorkbench.getState().states[experiment.id], ...patch });

  return (
    <article className="overflow-clip rounded-lg border border-line-strong bg-panel" data-experiment={experiment.id}>
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 border-b border-line px-4 py-3">
        <div className="min-w-0 max-w-3xl">
          <h1 className="flex flex-wrap items-center gap-2.5 text-[1.2rem] font-semibold text-fg">
            {experiment.title} <ProvenanceTag kind={experiment.kind} />
          </h1>
          <p className="mt-1 text-[0.9rem] leading-relaxed text-muted">
            <RichText>{experiment.objective}</RichText>
          </p>
          <nav aria-label="Partes do experimento" className="mt-2 flex flex-wrap gap-x-1 gap-y-1 text-[0.8rem]">
            {SECTIONS.map(([id, label], i) => (
              <span key={id} className="text-faint">
                {i ? <span aria-hidden> → </span> : null}
                <a href={`#${id}`} className="text-muted hover:text-fg">
                  {label}
                </a>
              </span>
            ))}
          </nav>
        </div>
        <Button size="sm" variant="ghost" onClick={() => setState(experiment.id, experiment.initial)}>
          <RotateCcw size={13} aria-hidden /> Reiniciar experimento
        </Button>
      </header>
      <div className="grid xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0">
          <div id="experimento" className="p-4">
            <ErrorBoundary what="o experimento">
              <View state={state} set={set} />
            </ErrorBoundary>
          </div>
          <ResultsPanel experiment={experiment} now={observation} pinned={pinned} onPin={(o) => pin(experiment.id, o)} />
        </div>
        <div className="border-t border-line xl:border-t-0 xl:border-l">
          <InvestigationPanel experiment={experiment} state={state} observation={observation} onSetup={set} />
        </div>
      </div>
      <RealPanel experiment={experiment} state={state} />
      <ModelPanel experiment={experiment} />
    </article>
  );
}
