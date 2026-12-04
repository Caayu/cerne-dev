import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Page } from '@/app/Shell';
import { Capabilities, Connect, ServiceLine, usePerfService } from '@/features/performance/parts';
import { usePerf } from '@/features/performance/store';
import { labs } from '@/performance/experiments';
import { MODALITY_LABEL } from '@/performance/contract';
import { PageHeader } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';

export default function PerformancePage() {
  const service = usePerfService();
  const count = usePerf((s) => s.history.length);
  const total = labs.reduce((n, l) => n + l.experiments.length, 0);
  return (
    <Page>
      <PageHeader
        eyebrow="Investigação"
        title="Performance Lab"
        actions={
          <Link to="/performance/historico" className="link text-[0.88rem]">
            Histórico ({count})
          </Link>
        }
      >
        {total} experimentos com programas C++ reais, compilados e medidos na sua máquina. Nenhuma medição começa sozinha, e nada aqui conta como estudo nem como domínio.
      </PageHeader>
      <div className="mb-8 space-y-3">
        {service.kind === 'ready' ? (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[0.84rem] text-muted" data-machine>
            <ServiceLine service={service} />
            <span className="text-fg">{service.status.machine.cpu}</span>
            <span>
              {service.status.machine.arch} · {service.status.os.name}
            </span>
            <span>
              {service.status.machine.groups.length > 1 ? service.status.machine.groups.map((g) => `${g.physical} núcleos ${g.name}`).join(' + ') : `${service.status.machine.physicalCores ?? '?'} núcleos, ${service.status.machine.logicalCores} threads`}
            </span>
            <span>
              {MODALITY_LABEL.native}: {service.status.native.allowed ? service.status.native.toolchains.map((t) => t.name.split(' (')[0]).join(', ') || 'sem compilador' : 'desligado'}
            </span>
            <span>
              {MODALITY_LABEL.sandbox}: {service.status.sandbox.ready ? 'GCC e Clang' : 'não pronto'}
            </span>
          </div>
        ) : (
          <Connect service={service} />
        )}
      </div>
      <div className="space-y-8">
        {labs.map((l) => (
          <section key={l.id} id={l.id} aria-labelledby={`pl-${l.id}`}>
            <h2 id={`pl-${l.id}`} className="text-[1.1rem] font-semibold text-fg">
              {l.title}
            </h2>
            <p className="mt-0.5 mb-2 text-[0.88rem] text-muted">
              {l.summary} {l.intro}
            </p>
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">
              {l.experiments.map((e) => (
                <li key={e.id}>
                  <Link to={`/performance/${l.id}/${e.id}`} className="group flex items-start gap-4 px-4 py-3 hover:bg-hover/60">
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
        {service.kind === 'ready' ? (
          <section aria-labelledby="pl-cap" id="capacidades">
            <h2 id="pl-cap" className="text-[1.1rem] font-semibold text-fg">
              O que dá para medir nesta máquina
            </h2>
            <p className="mt-0.5 mb-2 text-[0.88rem] text-muted">Diagnóstico do sistema atual. A Cerne não instala ferramentas, não pede privilégio e não estima o que não mede.</p>
            <Capabilities status={service.status} />
          </section>
        ) : null}
      </div>
    </Page>
  );
}
