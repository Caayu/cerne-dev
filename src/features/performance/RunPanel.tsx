import { useEffect, useId, useMemo, useState } from 'react';
import { Play, Square } from 'lucide-react';
import { isFinal, RUN_STATE_LABEL, trustText, type BenchConfig, type BenchStatus } from '@/performance/contract';
import { Badge, Button, Meter } from '@/ui/primitives';
import { duration, integer, millis, size } from './format';
import { Failures } from './Results';
import { digest, usePerf } from './store';
import { partialMedian } from './view';

/** Códigos que a pessoa já autorizou, enquanto a página viver. Vale para as fontes exatas, pelo hash. */
const authorized = new Set<string>();

function Consent({ config, granted, onGrant }: { config: BenchConfig; granted: boolean; onGrant: (hash: string) => void }) {
  const [hash, setHash] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const text = trustText(config);
  const id = useId();
  useEffect(() => {
    let live = true;
    setHash(null);
    void digest(config).then((h) => live && setHash(h));
    return () => {
      live = false;
    };
    // O hash depende só das fontes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  const files = [...config.shared.map((f) => ({ owner: 'comum', ...f })), ...config.variants.flatMap((v) => v.files.map((f) => ({ owner: v.label, ...f })))];
  return (
    <div className={`rounded-sm border px-3 py-2 text-[0.84rem] ${granted ? 'border-line' : 'border-warn/40 bg-warn-soft'}`} data-consent={granted ? 'sim' : 'nao'}>
      <p className="text-fg">
        O Cerne Native compila e executa estas fontes <strong className="font-medium text-warn">sem isolamento, com as permissões da sua conta</strong>. Autorize só o que você leu.
      </p>
      <p className="mt-1 text-[0.79rem] text-muted">
        {files.length} arquivo(s), {size(files.reduce((n, f) => n + f.content.length, 0))} · SHA-256 <span className="font-mono text-fg">{hash ? `${hash.slice(0, 16)}…` : 'calculando…'}</span> · a moldura de medição da Cerne é compilada junto.{' '}
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className="link">
          {open ? 'Esconder as fontes' : 'Ler as fontes'}
        </button>
      </p>
      <div id={id}>
        {open
          ? files.map((f) => (
              <details key={`${f.owner}/${f.path}`} className="mt-1" open={f.path === 'variant.cpp'}>
                <summary className="text-[0.79rem] text-muted">
                  {f.owner} · <span className="font-mono">{f.path}</span>
                </summary>
                <pre className="max-h-72 overflow-auto rounded-xs border border-line bg-canvas p-2 font-mono text-[0.74rem] text-muted">{f.content}</pre>
              </details>
            ))
          : null}
      </div>
      <label className="mt-1.5 flex cursor-pointer items-center gap-2 text-fg">
        <input type="checkbox" checked={granted} disabled={!hash || granted} onChange={() => hash && onGrant(hash)} className="accent-(--color-accent)" data-grant />
        Li o código e autorizo esta execução sem isolamento. Se qualquer arquivo mudar, é preciso autorizar de novo.
      </label>
    </div>
  );
}

export function RunPanel({ config, problem, status, onInspect, onProfile }: { config: BenchConfig; problem: string | null; status: BenchStatus; onInspect: () => BenchConfig; onProfile: (variant: string) => BenchConfig }) {
  const run = usePerf((s) => s.run);
  const start = usePerf((s) => s.start);
  const cancel = usePerf((s) => s.cancel);
  const dismiss = usePerf((s) => s.dismiss);
  const [, bump] = useState(0);
  const [cancelling, setCancelling] = useState(false);
  const [profiled, setProfiled] = useState('');
  const text = trustText(config);
  const [hash, setHash] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void digest(config).then((h) => live && setHash(h));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  const active = !!run && !isFinal(run.status.state);
  const mine = run?.config.subject.id === config.subject.id;
  const native = config.modality === 'native';
  const granted = !native || (hash !== null && authorized.has(hash));
  const ready = !active && !problem && granted && !(native && !hash);
  useEffect(() => {
    if (!active) setCancelling(false);
  }, [active]);
  // O consentimento cobre as fontes inteiras: inspecionar ou amostrar uma variante usa um subconjunto delas.
  const derived = (make: () => BenchConfig) => () => {
    const c = make();
    void start(c);
  };
  const stacks = status.capabilities.find((c) => c.id === 'stacks');
  const canProfile = native && stacks?.status === 'available';
  const target = config.variants.find((v) => v.id === profiled)?.id ?? config.variants[0]?.id ?? '';
  const total = run?.status.total ?? null;
  const medians = useMemo(() => {
    if (!run) return [];
    return run.config.variants.map((v) => ({ id: v.id, label: v.label, count: Object.entries(run.samples).reduce((n, [k, x]) => (k.endsWith(`/${v.id}`) ? n + x.length : n), 0), median: run.config.points.length === 1 ? partialMedian(run.samples[`0/${v.id}`]) : null }));
  }, [run]);
  return (
    <div className="space-y-3" data-run={run?.status.state ?? 'nenhuma'}>
      {native && !active && !problem ? (
        <Consent
          config={config}
          granted={granted}
          onGrant={(h) => {
            authorized.add(h);
            setHash(h);
            bump((n) => n + 1);
          }}
        />
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {active ? (
          <Button
            variant="danger"
            disabled={cancelling || !run?.id}
            onClick={() => {
              setCancelling(true);
              void cancel();
            }}
          >
            <Square size={13} aria-hidden /> {cancelling ? 'Cancelando…' : 'Cancelar'}
          </Button>
        ) : (
          <Button variant="primary" disabled={!ready} onClick={() => void start(config)}>
            <Play size={14} aria-hidden /> Medir
          </Button>
        )}
        <Button size="sm" disabled={!ready} onClick={derived(onInspect)} title="Compila as variantes e mostra o código gerado, sem medir">
          Só ver o Assembly
        </Button>
        <span className="inline-flex items-center gap-1.5">
          <Button size="sm" disabled={!ready || !canProfile} onClick={derived(() => onProfile(target))} title={canProfile ? 'Executa a variante com símbolos e amostra a pilha por alguns segundos' : native ? (stacks?.detail ?? 'Sem ferramenta de amostragem nesta plataforma') : 'Só no Cerne Native'}>
            Amostrar a pilha de
          </Button>
          <select aria-label="Variante a amostrar" value={target} disabled={!canProfile || active} onChange={(e) => setProfiled(e.target.value)} className="h-7 rounded-sm border border-line-strong bg-canvas px-1.5 text-[0.8rem] text-fg disabled:text-faint">
            {config.variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </span>
        {!active && problem ? <span className="text-[0.82rem] text-warn">{problem}</span> : null}
        {!active && !problem && native && !granted ? <span className="text-[0.82rem] text-muted">Falta a autorização acima.</span> : null}
      </div>
      {!canProfile && native && stacks ? <p className="text-[0.78rem] leading-relaxed text-faint">Amostragem de pilha: {stacks.detail}</p> : null}

      {run ? (
        <section aria-label="Execução" aria-live="polite" className="rounded-md border border-line bg-raised/40 px-3 py-2.5">
          <p className="flex flex-wrap items-center gap-2 text-[0.86rem]">
            <Badge tone={run.status.state === 'failed' ? 'danger' : run.status.state === 'done' ? 'ok' : run.status.state === 'cancelled' ? 'neutral' : 'info'}>{RUN_STATE_LABEL[run.status.state]}</Badge>
            {mine ? null : <span className="text-muted">{run.config.subject.title}</span>}
            {active && total ? (
              <span className="font-mono text-[0.78rem] text-muted" data-progress>
                {integer(run.status.done)} de {integer(total)} processos{run.status.estimatedMs ? ` · cerca de ${millis(run.status.estimatedMs)} no total` : ''}
              </span>
            ) : null}
            {!active ? (
              <button type="button" onClick={dismiss} className="ml-auto text-2xs text-faint hover:text-fg">
                Fechar
              </button>
            ) : null}
          </p>
          {active ? <Meter className="mt-2" value={total ? run.status.done / total : 0} tone="info" label="Processos concluídos" /> : null}
          {run.status.message ? <p className="mt-1.5 text-[0.84rem] whitespace-pre-line text-muted">{run.status.message}</p> : null}
          {run.problem ? <p className="mt-1.5 text-[0.84rem] text-danger">{run.problem}</p> : null}
          <ul className="mt-2 space-y-0.5 text-[0.8rem]" aria-label="Variantes">
            {run.config.variants.map((v) => {
              const r = run.variants.find((x) => x.id === v.id);
              const m = medians.find((x) => x.id === v.id);
              return (
                <li key={v.id} className="flex flex-wrap gap-x-3" data-progress-variant={v.id}>
                  <span className="text-fg">{v.label}</span>
                  <span className={r && r.status !== 'ok' ? 'text-danger' : 'text-muted'}>{!r ? 'aguardando' : r.status !== 'ok' ? r.status : r.compile ? `compilada em ${millis(r.compile.durationMs)}${r.compile.warnings ? `, ${r.compile.warnings} warning(s)` : ''}` : 'preparada'}</span>
                  {m?.count ? (
                    <span className="font-mono text-faint">
                      {m.count} amostras{m.median !== null && active ? ` · parcial ${duration(m.median)}` : ''}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {run.status.state === 'failed' ? (
            <div className="mt-2">
              <Failures variants={run.variants} />
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
