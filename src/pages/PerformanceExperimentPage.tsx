import { useMemo, useState } from 'react';
import { ReturnToLesson } from '@/app/lessonReturn';
import { Link, NavLink, useParams } from 'react-router-dom';
import { ArrowLeft, Bug, RotateCcw } from 'lucide-react';
import { Page } from '@/app/Shell';
import { CodeEditor } from '@/features/editor/CodeEditor';
import { ConfigPanel } from '@/features/performance/ConfigPanel';
import { HistoryList, ImportButton } from '@/features/performance/HistoryPanel';
import { Connect, Section, ServiceLine, usePerfService } from '@/features/performance/parts';
import { Pedagogy } from '@/features/performance/Pedagogy';
import { Results } from '@/features/performance/Results';
import { RunPanel } from '@/features/performance/RunPanel';
import { blocker, codeKey, firstChoices, placeOf } from '@/features/performance/setup';
import { shownKey, usePerf, type Service } from '@/features/performance/store';
import { isFinal, type BenchConfig, type Kind } from '@/performance/contract';
import { getExperiment, getLab, subjectId, type LabInfo } from '@/performance/experiments';
import { configFor, MINE, sharedFiles, starterFiles, variantFiles, type Choices } from '@/performance/experiments/request';
import type { PerformanceExperiment } from '@/performance/experiments/types';
import { useStore } from '@/storage/store';
import { CodeBlock } from '@/ui/code/CodeBlock';
import { Button, EmptyState, Segmented } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';

/** Arquivos da variante do aluno: o rascunho, se houver, sobre o código inicial. */
function useMine(e: PerformanceExperiment) {
  const drafts = useStore((s) => s.drafts);
  const setDraft = useStore((s) => s.setDraft);
  const starter = useMemo(() => starterFiles(e), [e]);
  const files = starter.map((f) => ({ path: f.path, content: drafts[codeKey(e, f.path)] ?? f.content }));
  return {
    files,
    edited: files.some((f, i) => f.content !== starter[i].content),
    change: (path: string, content: string) => setDraft(codeKey(e, path), content === starter.find((f) => f.path === path)!.content ? null : content),
    restore: () => starter.forEach((f) => setDraft(codeKey(e, f.path), null)),
  };
}

function Code({ experiment: e, mine, disabled }: { experiment: PerformanceExperiment; mine: ReturnType<typeof useMine>; disabled: boolean }) {
  const [open, setOpen] = useState<string>(MINE);
  const [file, setFile] = useState('variant.cpp');
  const own = open === MINE;
  const files = own ? mine.files : open === 'mundo' ? sharedFiles(e) : variantFiles(e, open);
  const current = files.find((f) => f.path === file) ?? files[files.length - 1];
  const options = [{ value: MINE, label: 'Sua variante' }, ...e.variants.map((v) => ({ value: v.id, label: v.label })), { value: 'mundo', label: 'Mundo (comum)' }];
  return (
    <div data-code={open}>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Segmented label="Código mostrado" value={open} onChange={setOpen} options={options} />
        {files.length > 1 ? <Segmented label="Arquivo" value={current.path} onChange={setFile} options={files.map((f) => ({ value: f.path, label: f.path }))} /> : null}
        {open === 'mundo' ? null : (
          <Link to={`/debugger/performance/${e.id}/${open}`} className="inline-flex items-center gap-1 text-[0.8rem] text-muted hover:text-fg">
            <Bug size={13} aria-hidden /> Abrir no Debugger
          </Link>
        )}
        {own && mine.edited ? (
          <Button size="sm" variant="ghost" onClick={mine.restore}>
            <RotateCcw size={13} aria-hidden /> Voltar ao código inicial
          </Button>
        ) : null}
      </div>
      {own ? (
        <div className={`overflow-hidden rounded-md border border-line bg-panel ${disabled ? 'pointer-events-none opacity-60' : ''}`}>
          <CodeEditor key={current.path} value={current.content} onChange={(v) => mine.change(current.path, v)} label={`Sua variante: ${current.path}`} minHeight="16rem" />
        </div>
      ) : (
        <CodeBlock key={`${open}/${current.path}`} code={current.content.trimEnd()} title={current.path} context="cpp-standard" dense className="!my-0 max-h-[34rem] overflow-auto" />
      )}
      <p className="mt-1.5 text-[0.79rem] leading-relaxed text-faint">
        {open === 'mundo' ? 'Dados, preparação e conferência, iguais para todas as variantes. A referência é calculada à parte e cada variante precisa produzir os mesmos valores.' : 'Define void kernel(World&): só o corpo dele é cronometrado, em lotes.'}
        {own ? ' O rascunho fica neste navegador.' : ''}
      </p>
    </div>
  );
}

function Ready({ experiment: e, service, mine }: { experiment: PerformanceExperiment; service: Service & { kind: 'ready' }; mine: ReturnType<typeof useMine> }) {
  const { status } = service;
  const saved = usePerf((s) => s.choices[e.id]);
  const setChoices = usePerf((s) => s.setChoices);
  const measuring = usePerf((s) => !!s.run && !isFinal(s.run.status.state));
  const choices: Choices = saved ?? firstChoices(e, status);
  const place = placeOf(status, choices.modality);
  const make = (kind: Kind, change: Partial<Choices> = {}): BenchConfig => configFor(e, { ...choices, ...change }, { kind, maxThreads: place.maxThreads, fastCores: place.fastCores, mine: mine.files });
  const config = make('measure');
  return (
    <>
      <Section title="Configuração" aside={<ServiceLine service={service} />}>
        <ConfigPanel experiment={e} status={status} choices={choices} config={config} onChange={(c) => setChoices(e.id, c)} disabled={measuring} />
      </Section>
      <Section title="Executar">
        <RunPanel config={config} problem={blocker(choices, config, status)} status={status} onInspect={() => make('inspect')} onProfile={(v) => make('profile', { variants: [v], baseline: v, inspect: false })} />
      </Section>
    </>
  );
}

const KIND_LABEL: Record<Kind, string> = { measure: 'Medição', inspect: 'Só Assembly', profile: 'Pilha amostrada' };

function Outcome({ experiment: e }: { experiment: PerformanceExperiment }) {
  const subject = subjectId(e);
  const shown = usePerf((s) => s.shown);
  const compare = usePerf((s) => s.compare[subject] ?? null);
  const history = usePerf((s) => s.history);
  const open = usePerf((s) => s.open);
  const setCompare = usePerf((s) => s.setCompare);
  const problem = usePerf((s) => s.historyProblem);
  const runs = history.filter((h) => h.subject.id === subject);
  const kinds = (['measure', 'inspect', 'profile'] as const).filter((k) => shown[shownKey(subject, k)]);
  const [wanted, setKind] = useState<Kind>('measure');
  // A última coisa feita é a que aparece.
  const newest = [...kinds].sort((a, b) => shown[shownKey(subject, b)].result.producedAt.localeCompare(shown[shownKey(subject, a)].result.producedAt))[0];
  const [seen, setSeen] = useState(newest);
  const newestId = newest && shown[shownKey(subject, newest)].result.id;
  const [lastId, setLastId] = useState(newestId);
  if (newestId !== lastId) {
    setLastId(newestId);
    if (newest) setKind(newest);
    setSeen(newest);
  }
  const kind = kinds.includes(wanted) ? wanted : (seen ?? kinds[0]);
  const current = kind ? shown[shownKey(subject, kind)] : undefined;
  const others = runs.filter((h) => h.id !== current?.result.id);
  return (
    <>
      {current ? (
        <div className="border-t border-line" id="resultados">
          {kinds.length > 1 ? (
            <div className="px-4 pt-3">
              <Segmented label="Resultado mostrado" value={kind!} onChange={setKind} options={kinds.map((k) => ({ value: k, label: KIND_LABEL[k] }))} />
            </div>
          ) : null}
          <Results
            key={kind}
            shown={current}
            compare={compare}
            limits={e.limits}
            argLabel={e.arg?.label}
            argOption={(v) => e.arg?.options.find((o) => o.value === v)?.label ?? String(v)}
            choose={
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-[0.8rem] text-muted">
                  Comparar com
                  <select
                    value={compare?.result.id ?? ''}
                    onChange={(ev) => (ev.target.value ? void open(ev.target.value, 'compare') : setCompare(subject, null))}
                    className="mt-0.5 block h-7 max-w-full rounded-sm border border-line-strong bg-canvas px-1.5 text-[0.82rem] text-fg"
                    data-choose-run
                  >
                    <option value="">Escolha uma execução do histórico</option>
                    {others.map((h) => (
                      <option key={h.id} value={h.id}>
                        {new Date(h.producedAt).toLocaleString('pt-BR')} · {h.cpu} · {h.modality} · {h.toolchain.slice(0, 40)}
                        {h.origin === 'imported' ? ' · importado' : ''}
                      </option>
                    ))}
                  </select>
                </label>
                {others.length ? null : <span className="text-[0.82rem] text-faint">Ainda não há outra execução deste experimento.</span>}
              </div>
            }
          />
        </div>
      ) : null}
      <Section title="Histórico deste experimento" aside={<ImportButton subject={subject} />}>
        {problem ? (
          <p role="status" className="mb-2 text-[0.82rem] text-warn">
            {problem}
          </p>
        ) : null}
        <HistoryList entries={runs} subject={subject} />
      </Section>
    </>
  );
}

function ExperimentView({ experiment: e, lab }: { experiment: PerformanceExperiment; lab: LabInfo }) {
  const service = usePerfService();
  const mine = useMine(e);
  const subject = subjectId(e);
  const shown = usePerf((s) => s.shown[subject]);
  const history = usePerf((s) => s.history);
  const measuring = usePerf((s) => !!s.run && !isFinal(s.run.status.state));
  return (
    <article className="overflow-clip rounded-lg border border-line-strong bg-panel" data-performance={e.id}>
      <header className="border-b border-line px-4 py-3">
        <p className="label mb-1">{lab.title}</p>
        <h1 className="text-[1.2rem] font-semibold text-fg">{e.title}</h1>
        <div className="mt-1 max-w-3xl space-y-1.5 text-[0.9rem] leading-relaxed text-muted">
          {e.problem.map((p) => (
            <p key={p}>
              <RichText>{p}</RichText>
            </p>
          ))}
        </div>
        {e.terms?.length ? (
          <dl className="mt-2 max-w-3xl space-y-0.5 text-[0.82rem] text-muted">
            {e.terms.map((t) => (
              <div key={t.term}>
                <dt className="inline font-medium text-fg">{t.term}</dt>: <dd className="inline"><RichText plain>{t.meaning}</RichText></dd>
              </div>
            ))}
          </dl>
        ) : null}
        <p className="mt-2 max-w-3xl text-[0.82rem] text-faint">
          <span className="text-muted">Dentro da região medida:</span> <RichText plain>{e.region}</RichText>
        </p>
      </header>
      <div className="grid xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="min-w-0">
          <Section title="Código">
            <Code experiment={e} mine={mine} disabled={measuring} />
          </Section>
          {service.kind === 'ready' ? (
            <Ready experiment={e} service={service} mine={mine} />
          ) : (
            <div className="border-t border-line p-4">
              <Connect service={service} />
            </div>
          )}
        </div>
        <aside className="border-t border-line xl:border-t-0 xl:border-l" aria-label="Roteiro">
          <Pedagogy key={e.id} experiment={e} evidence={{ result: shown?.result ?? null, runs: history.filter((h) => h.subject.id === subject), edited: mine.edited }} />
        </aside>
      </div>
      <Outcome experiment={e} />
    </article>
  );
}

export default function PerformanceExperimentPage() {
  const { labId, experimentId } = useParams();
  const lab = getLab(labId);
  const experiment = getExperiment(experimentId);
  const ok = lab && experiment && experiment.lab === lab.id;
  return (
    <Page wide>
      <ReturnToLesson />
      <p className="mb-3 text-[0.84rem]">
        <Link to="/performance" className="inline-flex items-center gap-1.5 text-muted hover:text-fg">
          <ArrowLeft size={13} aria-hidden /> Performance Lab
        </Link>
      </p>
      {ok ? (
        <>
          <nav aria-label={lab.title} className="mb-4 flex flex-wrap items-center gap-x-1 gap-y-1 border-b border-line pb-2">
            <span className="label mr-2">{lab.title}</span>
            {lab.experiments.map((e) => (
              <NavLink key={e.id} to={`/performance/${lab.id}/${e.id}`} className={({ isActive }) => `rounded-sm px-2 py-1 text-[0.84rem] ${isActive ? 'bg-hover text-fg' : 'text-muted hover:bg-hover/60 hover:text-fg'}`}>
                {e.title}
              </NavLink>
            ))}
          </nav>
          <ExperimentView key={experiment.id} experiment={experiment} lab={lab} />
        </>
      ) : (
        <EmptyState title="Experimento não encontrado">Não há experimento com este endereço.</EmptyState>
      )}
    </Page>
  );
}
