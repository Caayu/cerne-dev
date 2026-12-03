import { Suspense, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { FlaskConical, Maximize2, RotateCcw } from 'lucide-react';
import { labById } from '../registry';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import { RichText } from '@/ui/RichText';

/**
 * Moldura comum de todo laboratório: objetivo pedagógico, reinício,
 * experimentos guiados e a declaração explícita do que foi simplificado.
 */
export function LabHost({ labId, standalone = false }: { labId: string; standalone?: boolean }) {
  const lab = labById.get(labId);
  const [nonce, setNonce] = useState(0);
  const headingId = useId();

  if (!lab) {
    return (
      <div role="alert" className="my-6 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-[0.875rem] text-danger">
        Laboratório “{labId}” não está registrado em src/labs/registry.ts.
      </div>
    );
  }

  const { Component } = lab;

  return (
    <section aria-labelledby={headingId} className={`${standalone ? '' : 'my-8'} overflow-hidden rounded-lg border border-line-strong bg-panel`}>
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 border-b border-line px-4 py-3">
        <div className="min-w-0 max-w-3xl">
          <p className="label flex items-center gap-1.5 text-accent">
            <FlaskConical size={12} aria-hidden /> Laboratório
          </p>
          <h3 id={headingId} className="mt-1 text-[1.05rem] font-semibold text-fg">
            {lab.title}
          </h3>
          <p className="mt-1 text-[0.86rem] leading-relaxed text-muted">
            <span className="text-fg">Objetivo:</span> {lab.objective}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setNonce((n) => n + 1)}
            className="inline-flex h-7 items-center gap-1.5 rounded-sm px-2 text-[0.78rem] text-muted transition-colors hover:bg-hover hover:text-fg"
          >
            <RotateCcw size={13} aria-hidden /> Reiniciar
          </button>
          {!standalone ? (
            <Link
              to={`/laboratorios/${lab.id}`}
              className="inline-flex h-7 items-center gap-1.5 rounded-sm px-2 text-[0.78rem] text-muted transition-colors hover:bg-hover hover:text-fg"
            >
              <Maximize2 size={13} aria-hidden /> Abrir sozinho
            </Link>
          ) : null}
        </div>
      </header>

      <div className="p-4">
        <ErrorBoundary what="o laboratório">
          <Suspense fallback={<div className="flex h-56 items-center justify-center text-[0.85rem] text-faint">Carregando laboratório…</div>}>
            <Component key={nonce} />
          </Suspense>
        </ErrorBoundary>
      </div>

      <footer className="grid gap-px border-t border-line bg-line md:grid-cols-[1.4fr_1fr]">
        <div className="bg-panel px-4 py-3">
          <p className="label mb-2">Experimentos — preveja antes de conferir</p>
          <ol className="space-y-2">
            {lab.experiments.map((exp, i) => (
              <li key={i} className="flex gap-2.5 text-[0.86rem] leading-relaxed">
                <span className="mt-px font-mono text-2xs text-faint tabular">{String(i + 1).padStart(2, '0')}</span>
                <div className="min-w-0">
                  <p className="text-fg">
                    <RichText>{exp.do}</RichText>
                  </p>
                  <details className="group mt-0.5">
                    <summary className="inline-flex list-none items-center gap-1 text-[0.78rem] text-faint hover:text-accent [&::-webkit-details-marker]:hidden">
                      <span className="group-open:hidden">Mostrar o que observar</span>
                      <span className="hidden group-open:inline">Ocultar</span>
                    </summary>
                    <p className="mt-1 border-l border-line-strong pl-2.5 text-muted">
                      <RichText>{exp.observe}</RichText>
                    </p>
                  </details>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="bg-panel px-4 py-3">
          <p className="label mb-2">O que esta simulação simplifica</p>
          <p className="text-[0.84rem] leading-relaxed text-muted">
            <RichText>{lab.simplification}</RichText>
          </p>
        </div>
      </footer>
    </section>
  );
}
