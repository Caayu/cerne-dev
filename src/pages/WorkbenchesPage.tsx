import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Page } from '@/app/Shell';
import { PageHeader } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { experimentPath, workbenches } from '@/workbenches/catalog';
import { ProvenanceTag } from '@/workbenches/host/ProvenanceTag';
import { PROVENANCE } from '@/workbenches/provenance';
import type { Provenance } from '@/workbenches/types';

export default function WorkbenchesPage() {
  const total = workbenches.reduce((n, w) => n + w.experiments.length, 0);
  return (
    <Page>
      <PageHeader eyebrow="Investigação" title="Workbenches">
        {total} experimentos para formular uma hipótese, testá-la em um modelo declarado e, quando existe equivalente, conferir em um programa C++ de verdade. Não contam como estudo nem como domínio.
      </PageHeader>
      <dl className="mb-8 grid gap-x-8 gap-y-2 sm:grid-cols-2">
        {(Object.keys(PROVENANCE) as Provenance[]).map((k) => (
          <div key={k} className="flex items-start gap-3 text-[0.84rem] leading-snug">
            <dt className="shrink-0">
              <ProvenanceTag kind={k} />
            </dt>
            <dd className="text-muted">{PROVENANCE[k].help}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-8">
        {workbenches.map((w) => (
          <section key={w.id} id={w.id} aria-labelledby={`wb-${w.id}`}>
            <h2 id={`wb-${w.id}`} className="text-[1.1rem] font-semibold text-fg">
              {w.title}
            </h2>
            <p className="mt-0.5 mb-2 text-[0.88rem] text-muted">{w.summary}</p>
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">
              {w.experiments.map((e) => (
                <li key={e.id}>
                  <Link to={experimentPath(w.id, e.id)} className="group flex items-start gap-4 px-4 py-3 hover:bg-hover/60">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.98rem] font-medium text-fg">{e.title}</span>
                      <span className="mt-0.5 block text-[0.86rem] leading-relaxed text-muted">
                        <RichText plain>{e.summary}</RichText>
                      </span>
                    </span>
                    <ArrowRight size={15} className="mt-1.5 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Page>
  );
}
