import { useEffect, useState } from 'react';
import { PlugZap } from 'lucide-react';
import { CopyButton } from '@/ui/code/CodeBlock';
import { Button } from '@/ui/primitives';
import { parseLink } from './connection';
import { useDebug, type ServiceState } from './debugStore';

const TEXT: Record<Exclude<ServiceState['kind'], 'ready'>, { title: string; tone: string }> = {
  checking: { title: 'Procurando o serviço local…', tone: 'text-muted' },
  unpaired: { title: 'Serviço local ainda não conectado', tone: 'text-warn' },
  offline: { title: 'Serviço local indisponível', tone: 'text-danger' },
  refused: { title: 'Conexão recusada', tone: 'text-danger' },
  'not-ready': { title: 'Serviço conectado, ambiente não pronto', tone: 'text-warn' },
};

/** Confere a conexão ao abrir e de novo enquanto ela não estiver pronta. Nunca inicia uma execução. */
export function useServiceCheck(): ServiceState {
  const service = useDebug((s) => s.service);
  const initialize = useDebug((s) => s.initialize);
  const check = useDebug((s) => s.check);
  const ready = service.kind === 'ready';
  useEffect(() => {
    initialize();
    // Um link novo colado na barra de endereços só muda o fragmento: a página não recarrega.
    window.addEventListener('hashchange', initialize);
    return () => window.removeEventListener('hashchange', initialize);
  }, [initialize]);
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') void check();
    }, ready ? 20_000 : 4_000);
    return () => window.clearInterval(id);
  }, [ready, check]);
  return service;
}

export function ServiceDot({ service }: { service: ServiceState }) {
  const ready = service.kind === 'ready';
  return (
    <span className="inline-flex items-center gap-1.5 text-[0.76rem]" title={ready ? `${service.status.engine} · ${service.status.image}` : undefined}>
      <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${ready ? 'bg-ok' : service.kind === 'checking' ? 'bg-faint' : 'bg-danger'}`} />
      <span className={ready ? 'text-muted' : 'text-fg'}>{ready ? 'Serviço local conectado' : TEXT[service.kind].title}</span>
    </span>
  );
}

const COMMAND = 'npm run workbench';

export function ServiceNotice({ service }: { service: ServiceState }) {
  const pair = useDebug((s) => s.pair);
  const check = useDebug((s) => s.check);
  const [code, setCode] = useState('');
  if (service.kind === 'ready') return null;
  const { title, tone } = TEXT[service.kind];
  const link = parseLink(code);
  return (
    <section className="rounded-md border border-line-strong bg-panel px-4 py-3" aria-label="Conexão com o serviço local" role="status">
      <p className={`flex items-center gap-2 text-[0.92rem] font-medium ${tone}`}>
        <PlugZap size={15} aria-hidden /> {title}
      </p>
      {service.kind === 'refused' || service.kind === 'not-ready' ? <p className="mt-1 text-[0.86rem] whitespace-pre-line text-muted">{service.message}</p> : null}
      {service.kind === 'checking' ? null : service.kind === 'not-ready' ? (
        <p className="mt-1 text-[0.84rem] text-faint">A verificação se repete sozinha; não é preciso recarregar a página.</p>
      ) : (
        <>
          <p className="mt-1 max-w-[46rem] text-[0.86rem] leading-relaxed text-muted">
            O debugger roda na sua máquina, em um container Docker restrito. O navegador não abre programas: você inicia o serviço no terminal, na pasta do projeto, e abre o link que ele imprime.
          </p>
          <div className="mt-2 flex items-center gap-2">
            <code className="rounded-xs border border-line bg-canvas px-2.5 py-1 font-mono text-[0.82rem] text-fg">{COMMAND}</code>
            <CopyButton text={COMMAND} label="Copiar o comando" />
          </div>
          <form
            className="mt-2.5 flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (link) void pair(link).then(() => setCode(''));
            }}
          >
            <label className="flex items-center gap-2 text-[0.82rem] text-muted">
              Ou cole aqui o link impresso
              <input value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} autoComplete="off" aria-invalid={code !== '' && !link} className="h-7 w-72 rounded-sm border border-line-strong bg-canvas px-2 font-mono text-[0.78rem] text-fg aria-invalid:border-danger" />
            </label>
            <Button size="sm" type="submit" disabled={!link}>
              Conectar
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void check()}>
              Verificar de novo
            </Button>
          </form>
        </>
      )}
    </section>
  );
}
