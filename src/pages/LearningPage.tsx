import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { Page } from '@/app/Shell';
import { useAdaptiveModel } from '@/app/adaptive';
import { activityKindLabel, activityRoute } from '@/content/activities';
import { lessonById } from '@/content/lessons';
import { COMPETENCES, competenceLabel, competenceSource, statusLabel, type CompetenceState, type CompetenceStatus } from '@/learning/adaptive/competence';
import type { ConceptStatus, Gap } from '@/learning/adaptive/diagnosis';
import { retentionLabel } from '@/learning/adaptive/retention';
import { EVIDENCE_NOTE, planSession, retrievalTarget, SESSION_MINUTES, SESSION_MODES, type SessionMode, type SessionPlan } from '@/learning/adaptive/session';
import type { AdaptiveModel } from '@/learning/adaptive/model';
import { useStore } from '@/storage/store';
import { Badge, Button, EmptyState, PageHeader, Segmented } from '@/ui/primitives';

const TONE: Record<CompetenceStatus, 'neutral' | 'ok' | 'warn' | 'danger' | 'info' | 'violet'> = {
  none: 'neutral',
  self: 'violet',
  emerging: 'info',
  demonstrated: 'ok',
  fragile: 'warn',
  struggling: 'danger',
};
const CELL: Record<CompetenceStatus, string> = {
  none: 'bg-line',
  self: 'bg-violet/50',
  emerging: 'bg-info/60',
  demonstrated: 'bg-ok',
  fragile: 'bg-warn',
  struggling: 'bg-danger',
};
const ORDER: ConceptStatus[] = ['struggling', 'fragile', 'emerging', 'self', 'demonstrated', 'none'];
const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' });

function SectionTitle({ id, children, aside }: { id: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 id={id} className="text-[1.05rem] font-semibold text-fg">
        {children}
      </h2>
      {aside ? <div className="text-[0.82rem] text-faint">{aside}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sessão                                                              */
/* ------------------------------------------------------------------ */

function PlanList({ plan, model, done, onToggle, since }: { plan: Pick<SessionPlan, 'items'>; model: AdaptiveModel; done?: Record<string, number>; onToggle?: (id: string) => void; since?: number }) {
  return (
    <ol className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">
      {plan.items.map((item, i) => {
        const fresh = since === undefined ? 0 : model.events.filter((e) => e.at >= since && e.objective && item.concepts.includes(e.conceptId)).length;
        const checked = Boolean(done?.[item.id]);
        return (
          <li key={item.id} className="flex items-start gap-3 px-4 py-3" data-item={item.kind}>
            {onToggle ? (
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                aria-label={`Marcar como feito: ${item.title}`}
                onClick={() => onToggle(item.id)}
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-xs border ${checked ? 'border-ok bg-ok text-canvas' : 'border-line-strong hover:border-faint'}`}
              >
                {checked ? <Check size={11} aria-hidden /> : null}
              </button>
            ) : (
              <span className="mt-0.5 w-4 shrink-0 font-mono text-2xs text-faint tabular">{i + 1}</span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <Link to={item.to} className={`text-[0.95rem] hover:text-accent ${checked ? 'text-muted line-through decoration-faint' : 'text-fg'}`}>
                  {item.title}
                </Link>
                <span className="font-mono text-[0.76rem] text-faint tabular">~{item.minutes} min{item.exceeds ? ' · passa do tempo escolhido' : ''}</span>
              </div>
              <p className="mt-0.5 text-[0.85rem] leading-relaxed text-muted">{item.reason}</p>
              <p className="mt-0.5 text-[0.78rem] text-faint">
                {EVIDENCE_NOTE[item.kind]}
                {since !== undefined && item.concepts.length ? (
                  <span className={fresh ? 'text-ok' : ''}> {fresh ? `${fresh} ${fresh === 1 ? 'evidência objetiva registrada' : 'evidências objetivas registradas'} desde o início da sessão.` : 'Nenhuma evidência nova desde o início da sessão.'}</span>
                ) : null}
              </p>
            </div>
            <Link to={item.to} aria-hidden tabIndex={-1} className="mt-1 text-faint hover:text-fg">
              <ArrowRight size={15} />
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/** Resumo das últimas sessões encerradas: organização do estudo, não evidência. */
function SessionHistory() {
  const history = useStore((s) => s.adaptive.history);
  if (!history.length) return null;
  return (
    <details className="mt-4 text-[0.84rem] text-muted">
      <summary className="cursor-pointer text-faint hover:text-fg">Sessões encerradas ({history.length})</summary>
      <ul className="mt-2 space-y-1">
        {history.slice(0, 10).map((h) => (
          <li key={h.createdAt} className="tabular">
            {dateFmt.format(h.endedAt)} · {SESSION_MODES.find((m) => m.mode === h.mode)?.label ?? h.mode} · {h.minutes} min · {h.done} de {h.planned} marcadas
          </li>
        ))}
      </ul>
    </details>
  );
}

function SessionSection({ model }: { model: AdaptiveModel }) {
  const session = useStore((s) => s.adaptive.session);
  const startSession = useStore((s) => s.startSession);
  const toggleSessionItem = useStore((s) => s.toggleSessionItem);
  const endSession = useStore((s) => s.endSession);
  const [mode, setMode] = useState<SessionMode>('auto');
  const [minutes, setMinutes] = useState<(typeof SESSION_MINUTES)[number]>(30);
  const plan = useMemo(() => planSession(model, mode, minutes), [model, mode, minutes]);

  if (session) {
    const doneCount = session.items.filter((i) => session.done[i.id]).length;
    const label = SESSION_MODES.find((m) => m.mode === session.mode)?.label ?? session.mode;
    return (
      <section aria-labelledby="sessao-h" className="mb-10">
        <SectionTitle id="sessao-h" aside={`${label} · ${session.minutes} min · iniciada em ${dateFmt.format(session.createdAt)} · ${doneCount} de ${session.items.length} marcadas`}>
          Sessão em andamento
        </SectionTitle>
        <PlanList plan={session} model={model} done={session.done} onToggle={toggleSessionItem} since={session.createdAt} />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button onClick={endSession}>Encerrar sessão</Button>
          <p className="text-[0.8rem] text-faint">Marcar um item como feito organiza a sessão; não conta como evidência. O que conta é o que você responde, compila e verifica.</p>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="sessao-h" className="mb-10">
      <SectionTitle id="sessao-h" aside="Os minutos são estimativas, não promessas.">
        Sessão de estudo
      </SectionTitle>
      <div className="rounded-lg border border-line bg-panel p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="label">Tempo</span>
          <Segmented label="Duração da sessão" value={String(minutes)} onChange={(v) => setMinutes(Number(v) as typeof minutes)} options={SESSION_MINUTES.map((m) => ({ value: String(m), label: `${m} min` }))} />
        </div>
        <fieldset className="mt-3">
          <legend className="label mb-1.5">Foco</legend>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {SESSION_MODES.map((m) => (
              <label key={m.mode} className={`flex cursor-pointer items-start gap-2 rounded-sm border px-2.5 py-1.5 ${mode === m.mode ? 'border-accent/60 bg-accent-soft' : 'border-line hover:border-line-strong'}`}>
                <input type="radio" name="foco" className="mt-1 accent-[var(--color-accent)]" checked={mode === m.mode} onChange={() => setMode(m.mode)} />
                <span>
                  <span className="block text-[0.88rem] text-fg">{m.label}</span>
                  <span className="block text-[0.78rem] text-faint">{m.help}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="mt-4" aria-live="polite">
        {plan.items.length ? (
          <>
            <p className="mb-2 text-[0.84rem] text-muted">
              {plan.items.length} {plan.items.length === 1 ? 'atividade' : 'atividades'}, cerca de {plan.estimated} min.
            </p>
            <PlanList plan={plan} model={model} />
          </>
        ) : null}
        {plan.notes.map((n) => (
          <p key={n} className="mt-2 text-[0.86rem] text-muted">
            {n}
          </p>
        ))}
        {plan.items.length ? (
          <Button variant="primary" className="mt-3" onClick={() => startSession(plan)}>
            Começar esta sessão
          </Button>
        ) : null}
      </div>
      <SessionHistory />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Lacunas e revisões                                                  */
/* ------------------------------------------------------------------ */

const KIND_LABEL = { difficulty: ['Dificuldade', 'danger'], forgotten: ['Possível esquecimento', 'warn'], hypothesis: ['Hipótese', 'violet'] } as const;

function GapCard({ gap, model }: { gap: Gap; model: AdaptiveModel }) {
  const node = (id: string) => model.input.graph.nodes.get(id)!;
  const where = (id: string) => {
    const n = node(id);
    const section = n.sections.find((s) => s.lessonId === n.lessonId) ?? n.sections[0];
    return section ? { to: `/aula/${section.lessonId}#${section.sectionId}`, label: `seção “${section.title}”` } : { to: `/aula/${n.lessonId}`, label: lessonById.get(n.lessonId)?.title ?? n.lessonId };
  };
  return (
    <li className="px-4 py-3">
      <p className="text-[0.95rem] text-fg">
        Dificuldade demonstrada em <strong className="font-medium">{node(gap.conceptId).name}</strong>
      </p>
      <p className="mt-0.5 text-[0.82rem] text-muted">{gap.evidence}.</p>
      {gap.candidates.length ? (
        <ul className="mt-2 space-y-1.5">
          {gap.candidates.map((c) => {
            const w = where(c.conceptId);
            const [label, tone] = KIND_LABEL[c.kind];
            return (
              <li key={c.conceptId} className="flex items-start gap-2 text-[0.84rem]">
                <Badge tone={tone}>{label}</Badge>
                <span className="min-w-0 flex-1 text-muted">
                  {c.why}{' '}
                  <Link to={w.to} className="link">
                    Rever: {w.label}
                  </Link>
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-2 text-[0.84rem] text-muted">Os pré-requisitos diretos estão demonstrados e em dia: a dificuldade parece estar no próprio conceito.</p>
      )}
      {gap.ruledOut.length ? <p className="mt-1.5 text-[0.78rem] text-faint">Descartados (demonstrados e em dia): {gap.ruledOut.map((id) => node(id).name).join(', ')}.</p> : null}
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Conceitos                                                           */
/* ------------------------------------------------------------------ */

function counts(s: CompetenceState): string {
  const parts = [];
  if (s.independentSuccesses) parts.push(`${s.independentSuccesses} ${s.independentSuccesses === 1 ? 'acerto independente' : 'acertos independentes'}`);
  if (s.assistedSuccesses) parts.push(`${s.assistedSuccesses} com ajuda`);
  if (s.objectiveFailures) parts.push(`${s.objectiveFailures} ${s.objectiveFailures === 1 ? 'erro' : 'erros'}`);
  if (s.selfReports) parts.push(`${s.selfReports} ${s.selfReports === 1 ? 'autoavaliação' : 'autoavaliações'}`);
  if (s.novelSuccesses) parts.push(`${s.novelSuccesses} em problema novo`);
  return parts.join(' · ');
}

function ConceptDetail({ id, model }: { id: string; model: AdaptiveModel }) {
  const node = model.input.graph.nodes.get(id)!;
  const comp = model.competences.get(id)!;
  const r = model.retention.get(id)!;
  const name = (x: string) => model.input.graph.nodes.get(x)?.name ?? x;
  return (
    <div className="border-t border-line bg-canvas/50 px-4 py-3 text-[0.84rem]">
      <p className="text-muted">{node.summary}</p>
      <table className="mt-2 w-full border-collapse text-left">
        <caption className="sr-only">Competências de {node.name}</caption>
        <thead>
          <tr className="text-[0.74rem] text-faint">
            <th className="py-1 pr-3 font-normal">Competência</th>
            <th className="py-1 pr-3 font-normal">Estado</th>
            <th className="py-1 font-normal">Por quê</th>
          </tr>
        </thead>
        <tbody>
          {COMPETENCES.map((k) => {
            const s = comp.byCompetence[k];
            return (
              <tr key={k} className="border-t border-line/60 align-top">
                <th scope="row" className="py-1.5 pr-3 font-normal text-fg" title={competenceSource[k]}>
                  {competenceLabel[k]}
                </th>
                <td className="py-1.5 pr-3">
                  <Badge tone={TONE[s.status]}>{statusLabel[s.status]}</Badge>
                </td>
                <td className="py-1.5 text-muted">
                  {s.status === 'none' ? competenceSource[k] : s.why}
                  {counts(s) ? <span className="block text-[0.76rem] text-faint">{counts(s)}</span> : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-muted">
        <span className="text-fg">Retenção estimada:</span> {retentionLabel[r.status]}. {r.why}
      </p>
      <p className="mt-1 text-faint">
        Pré-requisitos: {node.requires.length ? node.requires.map(name).join(', ') : 'nenhum'}. Ensinado em{' '}
        <Link to={`/aula/${node.lessonId}`} className="link">
          {lessonById.get(node.lessonId)?.title ?? node.lessonId}
        </Link>
        .
      </p>
      {node.activities.length ? (
        <p className="mt-1 text-faint">
          Para investigar:{' '}
          {node.activities.map((a, i) => (
            <span key={`${a.kind}:${a.id}`}>
              {i ? ' · ' : ''}
              <Link to={activityRoute(a)} className="link">
                {a.title}
              </Link>{' '}
              ({activityKindLabel[a.kind]})
            </span>
          ))}
        </p>
      ) : null}
    </div>
  );
}

type Filter = 'all' | ConceptStatus;
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'struggling', label: 'Dificuldade' },
  { value: 'fragile', label: 'Frágeis' },
  { value: 'emerging', label: 'Em formação' },
  { value: 'self', label: 'Só autoavaliação' },
  { value: 'demonstrated', label: 'Demonstrados' },
  { value: 'none', label: 'Sem evidência' },
];

function ConceptTable({ model }: { model: AdaptiveModel }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<string | null>(null);
  const rows = model.input.graph.order.filter((id) => filter === 'all' || model.summaries.get(id)!.status === filter);
  return (
    <section aria-labelledby="conceitos-h">
      <SectionTitle id="conceitos-h" aside={<Segmented label="Filtrar conceitos" value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ ...f, label: `${f.label}${f.value === 'all' ? '' : ` ${[...model.summaries.values()].filter((s) => s.status === f.value).length}`}` }))} />}>
        Conceitos
      </SectionTitle>
      <p className="mb-2 text-[0.8rem] text-faint">
        Cada quadrado é uma competência, na ordem: {COMPETENCES.map((k) => competenceLabel[k].toLowerCase()).join(', ')}. Verde é demonstrada; azul, em formação; violeta, só autoavaliação; amarelo, frágil; vermelho, dificuldade; cinza, sem evidência.
      </p>
      {rows.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">
          {rows.map((id) => {
            const node = model.input.graph.nodes.get(id)!;
            const sum = model.summaries.get(id)!;
            const comp = model.competences.get(id)!;
            const expanded = open === id;
            return (
              <li key={id} data-concept={id}>
                <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : id)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-hover/60">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.92rem] text-fg">{node.name}</span>
                    <span className="block truncate text-[0.74rem] text-faint">{lessonById.get(node.lessonId)?.title ?? node.lessonId}</span>
                  </span>
                  <span className="hidden gap-0.5 sm:flex" aria-hidden>
                    {COMPETENCES.map((k) => (
                      <span key={k} title={`${competenceLabel[k]}: ${statusLabel[comp.byCompetence[k].status]}`} className={`h-3 w-3 rounded-[2px] ${CELL[comp.byCompetence[k].status]}`} />
                    ))}
                  </span>
                  <span className="w-36 text-right">
                    <Badge tone={TONE[sum.status]}>{statusLabel[sum.status]}</Badge>
                  </span>
                  <span className={`hidden w-40 text-right text-[0.76rem] md:block ${sum.retention.status === 'due' || sum.retention.status === 'overdue' || sum.retention.status === 'relearn' ? 'text-warn' : 'text-faint'}`}>{retentionLabel[sum.retention.status]}</span>
                </button>
                {expanded ? <ConceptDetail id={id} model={model} /> : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="Nenhum conceito neste filtro" />
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */

export default function LearningPage() {
  const now = useMemo(() => Date.now(), []);
  const model = useAdaptiveModel(now);
  const summaries = [...model.summaries.values()];
  const count = (s: ConceptStatus) => summaries.filter((x) => x.status === s).length;
  const due = summaries.filter((s) => ['due', 'overdue', 'relearn'].includes(s.retention.status)).sort((a, b) => (a.retention.dueAt ?? 0) - (b.retention.dueAt ?? 0));
  const name = (id: string) => model.input.graph.nodes.get(id)?.name ?? id;

  return (
    <Page>
      <PageHeader eyebrow="Aprendizado adaptativo" title="O que você já demonstrou">
        Calculado só do que você fez: respostas conferidas, exercícios compilados e verificações dos Workbenches. Ler, abrir um laboratório ou medir não contam como domínio; autoavaliação aparece separada. Nada aqui é uma nota sobre você — é o registro das evidências.
      </PageHeader>

      <dl className="mb-10 grid grid-cols-2 divide-line overflow-hidden rounded-lg border border-line bg-panel sm:grid-cols-3 lg:grid-cols-6 lg:divide-x" aria-label="Conceitos por estado">
        {ORDER.map((s) => (
          <div key={s} className="border-line px-4 py-3 max-lg:border-b">
            <dt className="label">{statusLabel[s]}</dt>
            <dd className="mt-1 font-mono text-[1.4rem] leading-none text-fg tabular">{count(s)}</dd>
          </div>
        ))}
      </dl>

      <SessionSection model={model} />

      <div className="mb-10 grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-10 lg:grid-cols-2">
        <section aria-labelledby="lacunas-h">
          <SectionTitle id="lacunas-h" aside={model.gaps.length ? `${model.gaps.length} ${model.gaps.length === 1 ? 'dificuldade' : 'dificuldades'}` : undefined}>
            Lacunas
          </SectionTitle>
          {model.gaps.length ? (
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">
              {model.gaps.map((g) => (
                <GapCard key={g.conceptId} gap={g} model={model} />
              ))}
            </ul>
          ) : (
            <p className="rounded-lg border border-line bg-panel px-4 py-3.5 text-[0.9rem] text-muted">Nenhuma dificuldade demonstrada. Lacunas só são investigadas a partir de erros registrados: a falta de evidência não é tratada como lacuna.</p>
          )}
        </section>
        <section aria-labelledby="revisoes-h">
          <SectionTitle id="revisoes-h" aside={due.length ? `${due.length} vencidas` : undefined}>
            Revisões pendentes
          </SectionTitle>
          {due.length ? (
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">
              {due.slice(0, 10).map((s) => {
                const target = retrievalTarget(model, s.conceptId);
                return (
                  <li key={s.conceptId} className="flex items-start gap-3 px-4 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.92rem] text-fg">{name(s.conceptId)}</span>
                      <span className="block text-[0.78rem] text-muted">{s.retention.why}</span>
                    </span>
                    <Link to={target.to} className="shrink-0 text-[0.82rem] text-accent hover:text-accent-strong">
                      {target.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-lg border border-line bg-panel px-4 py-3.5 text-[0.9rem] text-muted">Nenhuma revisão vencida pela estimativa. A estimativa é uma regra de espaçamento declarada, não uma medida da sua memória.</p>
          )}
        </section>
      </div>

      <ConceptTable model={model} />
    </Page>
  );
}
