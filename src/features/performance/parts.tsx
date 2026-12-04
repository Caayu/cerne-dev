import { useEffect, useState, type ReactNode } from 'react';
import { PlugZap } from 'lucide-react';
import { parseLink } from '@/features/debugger/connection';
import { isFinal, AVAILABILITY_LABEL, type Availability, type BenchStatus } from '@/performance/contract';
import { CopyButton } from '@/ui/code/CodeBlock';
import { Badge, Button } from '@/ui/primitives';
import { usePerf, type Service } from './store';

/** Confere a conexão ao abrir e enquanto ela não estiver pronta. Nunca inicia uma medição, e não pergunta nada durante uma. */
export function usePerfService(): Service {
  const service = usePerf((s) => s.service);
  const initialize = usePerf((s) => s.initialize);
  const check = usePerf((s) => s.check);
  const measuring = usePerf((s) => !!s.run && !isFinal(s.run.status.state));
  const ready = service.kind === 'ready';
  useEffect(() => {
    initialize();
    void usePerf.getState().refreshHistory();
    window.addEventListener('hashchange', initialize);
    return () => window.removeEventListener('hashchange', initialize);
  }, [initialize]);
  useEffect(() => {
    if (measuring) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') void check();
    }, ready ? 30_000 : 4_000);
    return () => window.clearInterval(id);
  }, [ready, measuring, check]);
  return service;
}

const TITLE: Record<Exclude<Service['kind'], 'ready'>, string> = { checking: 'Procurando o serviço local…', unpaired: 'Serviço local ainda não conectado', offline: 'Serviço local indisponível', refused: 'Conexão recusada' };

export function ServiceLine({ service }: { service: Service }) {
  const ready = service.kind === 'ready';
  return (
    <span className="inline-flex items-center gap-1.5 text-[0.76rem]">
      <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${ready ? 'bg-ok' : service.kind === 'checking' ? 'bg-faint' : 'bg-danger'}`} />
      <span className={ready ? 'text-muted' : 'text-fg'}>{ready ? 'Serviço local conectado' : TITLE[service.kind]}</span>
    </span>
  );
}

const COMMANDS = [
  ['npm run workbench -- --trust-host-code', 'Com o Cerne Native (sem isolamento, só depois de você autorizar cada código)'],
  ['npm run workbench', 'Só com o Cerne Sandbox (container)'],
] as const;

export function Connect({ service }: { service: Service }) {
  const pair = usePerf((s) => s.pair);
  const check = usePerf((s) => s.check);
  const [code, setCode] = useState('');
  if (service.kind === 'ready') return null;
  const link = parseLink(code);
  return (
    <section className="rounded-md border border-line-strong bg-panel px-4 py-3" aria-label="Conexão com o serviço local" role="status">
      <p className="flex items-center gap-2 text-[0.92rem] font-medium text-warn">
        <PlugZap size={15} aria-hidden /> {TITLE[service.kind]}
      </p>
      {service.kind === 'refused' ? <p className="mt-1 text-[0.86rem] text-muted">{service.message}</p> : null}
      {service.kind === 'checking' ? null : (
        <>
          <p className="mt-1 max-w-[46rem] text-[0.86rem] leading-relaxed text-muted">O navegador não compila nem executa nada. Quem mede é o serviço local, o mesmo do Debugger, que você inicia no terminal, na pasta do projeto. Abra o link que ele imprime.</p>
          {COMMANDS.map(([command, why]) => (
            <div key={command} className="mt-2 flex flex-wrap items-center gap-x-2">
              <code className="rounded-xs border border-line bg-canvas px-2.5 py-1 font-mono text-[0.82rem] text-fg">{command}</code>
              <CopyButton text={command} label={`Copiar: ${command}`} />
              <span className="text-[0.8rem] text-faint">{why}</span>
            </div>
          ))}
          <form
            className="mt-2.5 flex flex-wrap items-center gap-2"
            onSubmit={(ev) => {
              ev.preventDefault();
              if (link) void pair(link).then(() => setCode(''));
            }}
          >
            <label className="flex items-center gap-2 text-[0.82rem] text-muted">
              Ou cole aqui o link impresso
              <input value={code} onChange={(ev) => setCode(ev.target.value)} spellCheck={false} autoComplete="off" aria-invalid={code !== '' && !link} className="h-7 w-72 rounded-sm border border-line-strong bg-canvas px-2 font-mono text-[0.78rem] text-fg aria-invalid:border-danger" />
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

const TONE: Record<Availability, Parameters<typeof Badge>[0]['tone']> = { available: 'ok', unavailable: 'warn', unsupported: 'neutral', 'not-measured': 'neutral' };

export function Capabilities({ status }: { status: BenchStatus }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel" data-list="capacidades">
      {status.capabilities.map((c) => (
        <li key={c.id} className="grid gap-x-4 gap-y-0.5 px-4 py-2 sm:grid-cols-[8.5rem_minmax(0,1fr)]" data-capability={c.id} data-status={c.status}>
          <span>
            <Badge tone={TONE[c.status]}>{AVAILABILITY_LABEL[c.status]}</Badge>
          </span>
          <span className="min-w-0 text-[0.84rem]">
            <span className="text-fg">{c.label}</span>
            {c.source ? <span className="ml-2 font-mono text-[0.75rem] text-faint">{c.source}</span> : null}
            <span className="block text-[0.8rem] leading-relaxed text-muted">{c.detail}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function NumberField({ label, value, min, max, step = 1, onChange, title, unit }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; title?: string; unit?: string }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const n = Number(text.replace(',', '.'));
    const next = Number.isFinite(n) ? Math.min(max, Math.max(min, step >= 1 ? Math.round(n) : n)) : value;
    setText(String(next));
    if (next !== value) onChange(next);
  };
  return (
    <label className="block text-[0.8rem] text-muted" title={title}>
      {label}
      <span className="mt-0.5 flex items-center gap-1">
        <input type="number" min={min} max={max} step={step} value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} className="h-7 w-20 rounded-sm border border-line-strong bg-canvas px-1.5 font-mono text-[0.82rem] text-fg" />
        {unit ? <span className="text-2xs text-faint">{unit}</span> : null}
      </span>
    </label>
  );
}

export function Section({ title, aside, children, id }: { title: string; aside?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section aria-label={title} id={id} className="scroll-mt-20 border-t border-line px-4 py-4 first:border-t-0">
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-[1.02rem] font-semibold text-fg">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
