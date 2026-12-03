import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Page } from '@/app/Shell';
import { debugDemos } from '@/content/debugDemos';
import { ServiceDot, ServiceNotice, useServiceCheck } from '@/features/debugger/ServiceNotice';
import { PageHeader } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';

export default function DebuggerPage() {
  const service = useServiceCheck();
  return (
    <Page>
      <PageHeader eyebrow="Execução observada" title="Debugger Workbench" actions={<ServiceDot service={service} />}>
        Programas C++ reais, compilados e depurados com o GDB em um container Docker na sua máquina. Tudo o que aparece — variáveis, pilha, memória, registradores, instruções — foi lido do processo.
      </PageHeader>
      <div className="mb-8">
        <ServiceNotice service={service} />
      </div>
      <h2 className="label mb-2">Programas demonstrativos</h2>
      <ol className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">
        {debugDemos.map((demo, i) => (
          <li key={demo.id}>
            <Link to={`/debugger/${demo.id}`} className="group flex items-start gap-4 px-4 py-3 hover:bg-hover/60">
              <span className="mt-0.5 font-mono text-[0.8rem] text-faint tabular">{String(i + 1).padStart(2, '0')}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[1rem] font-medium text-fg">{demo.title}</span>
                <span className="mt-0.5 block text-[0.88rem] leading-relaxed text-muted">
                  <RichText plain>{demo.objective}</RichText>
                </span>
              </span>
              <span className="mt-1 shrink-0 font-mono text-2xs text-faint">{demo.files.length > 1 ? `${demo.files.length} arquivos` : ''}</span>
              <ArrowRight size={15} className="mt-1.5 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
      <p className="mt-4 max-w-[46rem] text-[0.86rem] leading-relaxed text-faint">
        Os exercícios de C++ das aulas também podem ser depurados, pelo botão “Depurar” de cada um, sem mudar o conteúdo deles. Usar o debugger não conta como estudo nem como prática: o domínio continua vindo das evidências de cada aula.
      </p>
    </Page>
  );
}
