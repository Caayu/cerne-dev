import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Page } from '@/app/Shell';
import { availableLessons, isProduced } from '@/app/progress';
import { labs } from '@/labs/registry';
import { EmptyState, PageHeader } from '@/ui/primitives';

export default function LabsPage() {
  const groups = availableLessons.map((lesson) => ({ lesson, labs: labs.filter((lab) => lab.lessonId === lesson.id) })).filter((g) => g.labs.length > 0);
  const total = labs.filter((lab) => isProduced(lab.lessonId)).length;
  return (
    <Page>
      <PageHeader eyebrow="Simulações interativas" title="Laboratórios">
        {total} laboratórios, cada um com um objetivo pedagógico específico e experimentos para prever antes de conferir. Todos são modelos simplificados: cada um declara o que omite em relação ao compilador ou à engine reais.
      </PageHeader>
      {groups.length === 0 ? (
        <EmptyState title="Nenhum laboratório disponível" />
      ) : (
        <div className="space-y-8">
          {groups.map(({ lesson, labs: list }) => (
            <section key={lesson.id} aria-labelledby={`labs-${lesson.id}`}>
              <h2 id={`labs-${lesson.id}`} className="label mb-2">
                <Link to={`/aula/${lesson.id}`} className="hover:text-fg">
                  {lesson.title}
                </Link>
              </h2>
              <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">
                {list.map((lab) => (
                  <li key={lab.id}>
                    <Link to={`/laboratorios/${lab.id}`} className="group flex items-start gap-4 px-4 py-3.5 hover:bg-hover/60">
                      <span className="min-w-0 flex-1">
                        <span className="block text-[1rem] font-medium text-fg">{lab.title}</span>
                        <span className="mt-0.5 block text-[0.88rem] leading-relaxed text-muted">{lab.objective}</span>
                        <span className="mt-1 block font-mono text-2xs text-faint">{lab.experiments.length} experimentos guiados</span>
                      </span>
                      <ArrowRight size={15} className="mt-1.5 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Page>
  );
}
