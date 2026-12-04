import { lazy, Suspense, useMemo, type ComponentType } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Page } from '@/app/Shell';
import { EmptyState } from '@/ui/primitives';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import { experimentPath, findEntry, type CatalogEntry } from '@/workbenches/catalog';
import { ExperimentHost } from '@/workbenches/host/ExperimentHost';
import { ReturnToLesson } from '@/app/lessonReturn';

const cache = new Map<string, ComponentType>();
/** Um componente preguiçoso por experimento, criado uma vez. */
function hostFor(entry: CatalogEntry): ComponentType {
  let component = cache.get(entry.id);
  if (!component) {
    component = lazy(async () => {
      const loaded = (await entry.load()).default;
      return { default: () => <ExperimentHost loaded={loaded} /> };
    });
    cache.set(entry.id, component);
  }
  return component;
}

export default function ExperimentPage() {
  const { benchId, experimentId } = useParams();
  const found = experimentId ? findEntry(experimentId) : undefined;
  const ok = found && found.bench.id === benchId;
  const Host = useMemo(() => (ok ? hostFor(found.entry) : null), [ok, found]);
  return (
    <Page wide>
      <ReturnToLesson />
      <p className="mb-3 text-[0.84rem]">
        <Link to="/workbenches" className="inline-flex items-center gap-1.5 text-muted hover:text-fg">
          <ArrowLeft size={13} aria-hidden /> Workbenches
        </Link>
      </p>
      {ok && Host ? (
        <>
          <nav aria-label={found.bench.title} className="mb-4 flex flex-wrap items-center gap-x-1 gap-y-1 border-b border-line pb-2">
            <span className="label mr-2">{found.bench.title}</span>
            {found.bench.experiments.map((e) => (
              <NavLink key={e.id} to={experimentPath(found.bench.id, e.id)} className={({ isActive }) => `rounded-sm px-2 py-1 text-[0.84rem] ${isActive ? 'bg-hover text-fg' : 'text-muted hover:bg-hover/60 hover:text-fg'}`}>
                {e.title}
              </NavLink>
            ))}
          </nav>
          <ErrorBoundary key={found.entry.id} what="o experimento">
            <Suspense fallback={<div className="flex h-64 items-center justify-center text-[0.85rem] text-faint">Carregando experimento…</div>}>
              <Host key={found.entry.id} />
            </Suspense>
          </ErrorBoundary>
        </>
      ) : (
        <EmptyState title="Experimento não encontrado">Não há experimento com este endereço.</EmptyState>
      )}
    </Page>
  );
}
