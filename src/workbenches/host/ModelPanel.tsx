import { Link } from 'react-router-dom';
import type { Inline } from '@/content/schema';
import { producedLesson } from '@/app/progress';
import { labById } from '@/labs/registry';
import { RichText } from '@/ui/RichText';
import type { Experiment } from '../types';

function List({ title, items }: { title: string; items: Inline[] }) {
  return (
    <section>
      <h3 className="label">{title}</h3>
      <ul className="mt-1 list-disc space-y-1 pl-4 marker:text-faint">
        {items.map((i) => (
          <li key={i}>
            <RichText>{i}</RichText>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** O contrato do experimento, visível: modelo, parâmetros, limites e critérios. */
export function ModelPanel({ experiment: e }: { experiment: Experiment<any> }) {
  return (
    <section id="modelo" aria-label="Modelo e limites" className="border-t border-line px-4 py-4">
      <h2 className="text-[1.02rem] font-semibold text-fg">Modelo, limites e critérios</h2>
      <div className="mt-3 grid gap-x-10 gap-y-5 text-[0.86rem] leading-relaxed text-muted lg:grid-cols-2">
        <div className="space-y-5">
          <section>
            <h3 className="label">Modelo utilizado</h3>
            <p className="mt-1 text-fg">
              <RichText>{e.model}</RichText>
            </p>
          </section>
          <List title="O que este modelo simplifica ou omite" items={e.limitations} />
          <section>
            <h3 className="label">Termos usados aqui</h3>
            <dl className="mt-1 space-y-1">
              {e.terms.map((t) => (
                <div key={t.term}>
                  <dt className="inline font-medium text-fg">{t.term}: </dt>
                  <dd className="inline">
                    <RichText>{t.meaning}</RichText>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
        <div className="space-y-5">
          <section>
            <h3 className="label">Parâmetros</h3>
            <ul className="mt-1 space-y-1">
              {e.parameters.map((p) => (
                <li key={p.name}>
                  <span className="text-fg">{p.name}.</span> <RichText>{p.effect}</RichText>
                </li>
              ))}
            </ul>
          </section>
          <List title="Ações disponíveis" items={e.actions} />
          <List title="Critérios de compreensão" items={e.criteria} />
          <section>
            <h3 className="label">Antes deste experimento</h3>
            <ul className="mt-1 space-y-1">
              {e.prerequisites.map((p) => {
                const lesson = producedLesson(p.lessonId);
                return (
                  <li key={p.lessonId}>
                    {lesson ? (
                      <Link to={`/aula/${p.lessonId}`} className="link">
                        {lesson.title}
                      </Link>
                    ) : null}
                    : <RichText>{p.why}</RichText>
                  </li>
                );
              })}
            </ul>
            {e.relatedLabs.length ? (
              <p className="mt-2">
                Laboratórios de aula relacionados:{' '}
                {e.relatedLabs.map((id, i) => (
                  <span key={id}>
                    {i ? ', ' : ''}
                    <Link to={`/laboratorios/${id}`} className="link">
                      {labById.get(id)?.title ?? id}
                    </Link>
                  </span>
                ))}
                .
              </p>
            ) : null}
          </section>
        </div>
      </div>
    </section>
  );
}
