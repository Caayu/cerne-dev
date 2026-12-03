import { useEffect, useId, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Page } from '@/app/Shell';
import { isProduced, useLevels } from '@/app/progress';
import { areaById, stubById } from '@/content/curriculum';
import {
  defenseProtocol,
  milestoneKey,
  milestones,
  portfolioTemplate,
  slice,
  sliceSystems,
  type Milestone,
  type MilestoneStep,
} from '@/content/projects';
import type { Inline } from '@/content/schema';
import { levelLabel, levelRank, type Level } from '@/learning/mastery';
import { useStore, type MilestoneRecord } from '@/storage/store';
import { CodeBlock } from '@/ui/code/CodeBlock';
import { Badge, Meter, PageHeader, Segmented } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';

type Filter = 'all' | 'available' | 'planned';

const ENV_LABEL: Record<MilestoneStep['env'], { label: string; tone: 'info' | 'accent'; note: string }> = {
  toolchain: { label: 'Toolchain C++ local', tone: 'info', note: 'Executada no seu compilador, fora da plataforma.' },
  unreal: { label: 'Unreal Engine instalada', tone: 'accent', note: 'Executada no editor e na IDE, fora da plataforma.' },
};

function marks(record: MilestoneRecord | undefined, length: number): boolean[] {
  return Array.from({ length }, (_, i) => Boolean(record?.criteria[i]));
}

function stepProgress(milestone: Milestone, step: MilestoneStep, records: Record<string, MilestoneRecord>) {
  const done = marks(records[milestoneKey(milestone.id, step.id)], step.criteria.length).filter(Boolean).length;
  return { done, total: step.criteria.length, complete: done === step.criteria.length };
}

function BulletList({ items, ordered = false }: { items: Inline[]; ordered?: boolean }) {
  const Tag = ordered ? 'ol' : 'ul';
  return (
    <Tag className={`space-y-1.5 pl-5 text-[0.9rem] leading-relaxed text-muted ${ordered ? 'list-decimal' : 'list-disc'} marker:text-faint`}>
      {items.map((item, i) => (
        <li key={i} className="pl-1">
          <RichText>{item}</RichText>
        </li>
      ))}
    </Tag>
  );
}

function SupportLessons({ ids, levels }: { ids: string[]; levels: Record<string, Level> }) {
  return (
    <ul className="space-y-1">
      {ids.map((id) => {
        const stub = stubById.get(id);
        const produced = isProduced(id);
        const level = levels[id] ?? 'none';
        const studied = levelRank[level] >= levelRank.studied;
        return (
          <li key={id} className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 text-[0.88rem]">
            <Link to={`/aula/${id}`} className="link">
              {stub?.title ?? id}
            </Link>
            {!produced ? (
              <span className="text-[0.8rem] text-faint">aula planejada — ainda não produzida</span>
            ) : studied ? (
              <span className="text-[0.8rem] text-ok">{levelLabel[level].toLowerCase()}</span>
            ) : (
              <span className="text-[0.8rem] text-warn">ainda não estudada — a etapa pressupõe este conteúdo</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function StepView({
  milestone,
  step,
  index,
  open,
  onToggle,
  levels,
}: {
  milestone: Milestone;
  step: MilestoneStep;
  index: number;
  open: boolean;
  onToggle: () => void;
  levels: Record<string, Level>;
}) {
  const key = milestoneKey(milestone.id, step.id);
  const record = useStore((s) => s.milestones[key]);
  const setMilestone = useStore((s) => s.setMilestone);
  const bodyId = useId();
  const noteId = useId();
  const criteria = marks(record, step.criteria.length);
  const done = criteria.filter(Boolean).length;
  const complete = done === step.criteria.length;
  const env = ENV_LABEL[step.env];

  return (
    <li id={`${milestone.id}--${step.id}`} className="scroll-mt-20 border-t border-line first:border-t-0">
      <h4>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={onToggle}
          className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-hover/50"
        >
          {open ? <ChevronDown size={15} className="shrink-0 text-faint" aria-hidden /> : <ChevronRight size={15} className="shrink-0 text-faint" aria-hidden />}
          <span className="w-5 shrink-0 font-mono text-2xs text-faint tabular">{String(index + 1).padStart(2, '0')}</span>
          <span className="min-w-0 flex-1 text-[0.95rem] font-medium text-fg">{step.title}</span>
          <Badge tone={env.tone} className="hidden sm:inline-flex">
            {env.label}
          </Badge>
          <span className={`w-12 shrink-0 text-right font-mono text-[0.78rem] tabular ${complete ? 'text-ok' : 'text-muted'}`} aria-label={`${done} de ${step.criteria.length} critérios marcados`}>
            {done}/{step.criteria.length}
          </span>
        </button>
      </h4>

      {open ? (
        <div id={bodyId} className="space-y-6 px-4 pt-1 pb-6 sm:pl-[3.25rem]">
          <div>
            <p className="max-w-3xl text-[0.95rem] leading-relaxed text-fg/90">
              <RichText>{step.goal}</RichText>
            </p>
            <p className="mt-1.5 text-[0.8rem] text-faint">{env.note} A plataforma não executa nem verifica esta etapa: você marca o que comprovou.</p>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section>
              <p className="label mb-2">O que construir</p>
              <BulletList items={step.build} />
            </section>
            <section>
              <p className="label mb-2">Como conduzir</p>
              <BulletList items={step.guidance} ordered />
            </section>
          </div>

          <section>
            <div className="mb-2 flex items-center justify-between gap-4">
              <p className="label">Critérios de aceitação</p>
              <Meter value={step.criteria.length ? done / step.criteria.length : 0} tone={complete ? 'ok' : 'accent'} label={`Critérios marcados em ${step.title}`} className="w-28" />
            </div>
            <ul className="divide-y divide-line rounded-md border border-line">
              {step.criteria.map((criterion, i) => (
                <li key={i}>
                  <label className="flex cursor-pointer gap-3 px-3 py-2.5 text-[0.9rem] leading-relaxed hover:bg-hover/40">
                    <input
                      type="checkbox"
                      checked={criteria[i]}
                      onChange={(e) => setMilestone(key, { criteria: criteria.map((c, k) => (k === i ? e.target.checked : c)), note: record?.note })}
                      className="mt-1 h-3.5 w-3.5 shrink-0 accent-(--color-accent)"
                    />
                    <span className={criteria[i] ? 'text-muted' : 'text-fg'}>
                      <RichText plain>{criterion}</RichText>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section>
              <p className="label mb-2">Evidências a registrar</p>
              <BulletList items={step.evidence} />
            </section>
            <section>
              <p className="label mb-2 text-warn">Armadilhas</p>
              <BulletList items={step.pitfalls} />
            </section>
          </div>

          <section>
            <p className="label mb-2">Aulas de apoio</p>
            <SupportLessons ids={step.lessons} levels={levels} />
          </section>

          <section>
            <label htmlFor={noteId} className="label mb-2 block">
              Notas da etapa — decisões, medições, onde ficou a evidência
            </label>
            <textarea
              id={noteId}
              value={record?.note ?? ''}
              onChange={(e) => setMilestone(key, { criteria, note: e.target.value })}
              rows={4}
              placeholder="Ex.: caminho do repositório, o que mediu e como, a alternativa que rejeitou."
              className="block w-full max-w-3xl rounded-sm border border-line-strong bg-canvas px-3 py-2 text-[0.9rem] leading-relaxed text-fg outline-none placeholder:text-faint focus:border-accent"
            />
            <p className="mt-1 text-[0.78rem] text-faint">Salvo automaticamente neste navegador.</p>
          </section>
        </div>
      ) : null}
    </li>
  );
}

function MilestoneView({
  milestone,
  records,
  levels,
  openSteps,
  toggleStep,
}: {
  milestone: Milestone;
  records: Record<string, MilestoneRecord>;
  levels: Record<string, Level>;
  openSteps: Set<string>;
  toggleStep: (id: string) => void;
}) {
  const area = areaById.get(milestone.areaId)!;
  const planned = milestone.status === 'planned';
  const progress = milestone.steps.map((step) => stepProgress(milestone, step, records));
  const done = progress.reduce((sum, p) => sum + p.done, 0);
  const total = progress.reduce((sum, p) => sum + p.total, 0);
  const stepsDone = progress.filter((p) => p.complete).length;

  return (
    <li id={milestone.id} className={`scroll-mt-20 rounded-lg border ${planned ? 'border-line' : 'border-line-strong bg-panel'}`}>
      <div className="px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-mono text-[0.8rem] text-faint tabular">{String(area.number).padStart(2, '0')}</span>
          <h3 className={`text-[1.05rem] font-semibold ${planned ? 'text-muted' : 'text-fg'}`}>{milestone.title}</h3>
          {planned ? <Badge>planejado</Badge> : <Badge tone={stepsDone === milestone.steps.length ? 'ok' : 'accent'}>{`${stepsDone}/${milestone.steps.length} etapas`}</Badge>}
          <Link to={`/trilha#${area.id}`} className="ml-auto text-[0.8rem] text-faint hover:text-fg">
            Área {area.number} · {area.title}
          </Link>
        </div>

        <dl className="mt-3 grid gap-x-8 gap-y-3 text-[0.9rem] leading-relaxed md:grid-cols-2">
          <div>
            <dt className="label mb-1">Entrega para a slice</dt>
            <dd className="text-muted">{area.sliceMilestone}</dd>
          </div>
          <div>
            <dt className="label mb-1">Problema de defesa</dt>
            <dd className="text-muted">{area.defense}</dd>
          </div>
        </dl>

        {area.requires.length ? (
          <p className="mt-3 text-[0.84rem] text-faint">
            Depende de:{' '}
            {area.requires.map((id, i) => (
              <span key={id}>
                {i > 0 ? ', ' : ''}
                <a href={`#marco-${id}`} className="text-muted underline decoration-line-strong underline-offset-2 hover:text-fg">
                  {areaById.get(id)?.title ?? id}
                </a>
              </span>
            ))}
          </p>
        ) : null}

        {planned ? (
          <p className="mt-3 text-[0.84rem] text-faint">
            As etapas deste marco serão escritas junto com as aulas da área. Enquanto elas não existem, não há checklist: nada aqui pode ser marcado como feito.
          </p>
        ) : (
          <>
            {milestone.pending ? (
              <p className="mt-3 max-w-3xl border-l-2 border-line-strong pl-3 text-[0.86rem] leading-relaxed text-muted">
                <RichText>{milestone.pending}</RichText>
              </p>
            ) : null}
            <div className="mt-4 flex items-center gap-3">
              <Meter value={total ? done / total : 0} tone={done === total ? 'ok' : 'accent'} label={`Critérios marcados em ${milestone.title}`} className="max-w-xs flex-1" />
              <span className="font-mono text-[0.78rem] text-muted tabular">
                {done}/{total} critérios
              </span>
            </div>
          </>
        )}
      </div>

      {!planned ? (
        <ol className="border-t border-line">
          {milestone.steps.map((step, i) => (
            <StepView
              key={step.id}
              milestone={milestone}
              step={step}
              index={i}
              open={openSteps.has(`${milestone.id}--${step.id}`)}
              onToggle={() => toggleStep(`${milestone.id}--${step.id}`)}
              levels={levels}
            />
          ))}
        </ol>
      ) : null}
    </li>
  );
}

export default function ProjectsPage() {
  const records = useStore((s) => s.milestones);
  const levels = useLevels();
  const location = useLocation();
  const [filter, setFilter] = useState<Filter>('all');
  const [openSteps, setOpenSteps] = useState<Set<string>>(() => new Set());

  // Uma âncora de etapa (#marco-x--etapa) abre a etapa correspondente.
  useEffect(() => {
    const target = decodeURIComponent(location.hash.slice(1));
    if (!target) return;
    const known = milestones.some((m) => m.id === target || m.steps.some((s) => `${m.id}--${s.id}` === target));
    if (!known) return;
    setFilter('all');
    if (target.includes('--')) setOpenSteps((current) => new Set(current).add(target));
  }, [location.hash]);

  const toggleStep = (id: string) =>
    setOpenSteps((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const overview = useMemo(() => {
    const available = milestones.filter((m) => m.status === 'available');
    const steps = available.flatMap((m) => m.steps.map((step) => ({ milestone: m, step, ...stepProgress(m, step, records) })));
    return {
      available: available.length,
      steps: steps.length,
      stepsDone: steps.filter((s) => s.complete).length,
      criteria: steps.reduce((sum, s) => sum + s.total, 0),
      criteriaDone: steps.reduce((sum, s) => sum + s.done, 0),
      next: steps.find((s) => !s.complete),
    };
  }, [records]);

  const visible = milestones.filter((m) => filter === 'all' || m.status === filter);

  return (
    <Page>
      <PageHeader eyebrow="Projeto longitudinal" title={slice.title}>
        {slice.pitch}
      </PageHeader>

      <section aria-labelledby="progresso-titulo" className="mb-10 grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-[1.3fr_1fr]">
        <div className="bg-panel px-5 py-4">
          <h2 id="progresso-titulo" className="label mb-3">
            Progresso registrado
          </h2>
          <div className="flex items-baseline gap-2">
            <span className="text-[1.8rem] leading-none font-semibold text-fg tabular">{overview.criteriaDone}</span>
            <span className="text-[0.9rem] text-muted">de {overview.criteria} critérios de aceitação marcados</span>
          </div>
          <Meter value={overview.criteria ? overview.criteriaDone / overview.criteria : 0} label="Critérios de aceitação marcados no projeto" className="mt-3" />
          <p className="mt-3 text-[0.84rem] leading-relaxed text-muted">
            {overview.stepsDone} de {overview.steps} etapas concluídas, em {overview.available} marcos executáveis hoje. Os outros {milestones.length - overview.available} marcos dependem de aulas ainda
            não produzidas e não entram nesta conta.
          </p>
        </div>
        <div className="bg-panel px-5 py-4">
          <h2 className="label mb-3">Próxima etapa</h2>
          {overview.next ? (
            <>
              <p className="text-[0.98rem] font-medium text-fg">{overview.next.step.title}</p>
              <p className="mt-1 text-[0.84rem] text-muted">
                {overview.next.milestone.title} · {overview.next.done}/{overview.next.total} critérios
              </p>
              <Link to={`/projeto#${overview.next.milestone.id}--${overview.next.step.id}`} className="link mt-3 inline-block text-[0.88rem]">
                Abrir a etapa
              </Link>
            </>
          ) : (
            <p className="text-[0.9rem] leading-relaxed text-muted">Todas as etapas executáveis hoje estão com os critérios marcados. Novas etapas chegam com as próximas aulas.</p>
          )}
        </div>
      </section>

      <section aria-labelledby="visao-titulo" className="mb-10">
        <h2 id="visao-titulo" className="mb-4 text-[1.15rem] font-semibold text-fg">
          O que é este projeto
        </h2>
        <div className="grid gap-x-10 gap-y-6 lg:grid-cols-3">
          <div>
            <p className="label mb-2 text-ok">É</p>
            <BulletList items={slice.is} />
          </div>
          <div>
            <p className="label mb-2 text-danger">Não é</p>
            <BulletList items={slice.isNot} />
          </div>
          <div>
            <p className="label mb-2">Restrições</p>
            <BulletList items={slice.constraints} />
          </div>
        </div>
      </section>

      <section aria-labelledby="sistemas-titulo" className="mb-10">
        <h2 id="sistemas-titulo" className="mb-1 text-[1.15rem] font-semibold text-fg">
          Sistemas da slice
        </h2>
        <p className="mb-4 max-w-3xl text-[0.9rem] text-muted">Cada sistema é a entrega de uma área e vira uma peça de portfólio documentada.</p>
        <div className="overflow-x-auto rounded-md border border-line">
          <table className="w-full min-w-[40rem] text-left text-[0.88rem]">
            <thead>
              <tr className="border-b border-line bg-raised/50">
                <th scope="col" className="label px-3 py-2 font-normal">
                  Sistema
                </th>
                <th scope="col" className="label px-3 py-2 font-normal">
                  O que entrega
                </th>
                <th scope="col" className="label px-3 py-2 font-normal">
                  Área
                </th>
                <th scope="col" className="label px-3 py-2 font-normal">
                  Estado
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sliceSystems.map((system) => {
                const area = areaById.get(system.areaId)!;
                const milestone = milestones.find((m) => m.areaId === system.areaId)!;
                return (
                  <tr key={system.areaId}>
                    <th scope="row" className="px-3 py-2 align-top font-medium whitespace-nowrap text-fg">
                      <a href={`#${milestone.id}`} className="hover:text-accent-strong">
                        {system.name}
                      </a>
                    </th>
                    <td className="px-3 py-2 align-top leading-relaxed text-muted">{system.description}</td>
                    <td className="px-3 py-2 align-top whitespace-nowrap text-muted">
                      <span className="font-mono text-2xs text-faint tabular">{String(area.number).padStart(2, '0')}</span> {area.title}
                    </td>
                    <td className="px-3 py-2 align-top">{milestone.status === 'available' ? <Badge tone="accent">executável</Badge> : <Badge>planejado</Badge>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="marcos-titulo" className="mb-12">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="marcos-titulo" className="text-[1.15rem] font-semibold text-fg">
              Marcos
            </h2>
            <p className="mt-1 text-[0.9rem] text-muted">Um por área, na ordem do currículo.</p>
          </div>
          <Segmented<Filter>
            label="Filtrar marcos"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: `Todos (${milestones.length})` },
              { value: 'available', label: `Executáveis (${overview.available})` },
              { value: 'planned', label: `Planejados (${milestones.length - overview.available})` },
            ]}
          />
        </div>
        <ol className="space-y-3">
          {visible.map((milestone) => (
            <MilestoneView key={milestone.id} milestone={milestone} records={records} levels={levels} openSteps={openSteps} toggleStep={toggleStep} />
          ))}
        </ol>
      </section>

      <section id="portfolio" aria-labelledby="portfolio-titulo" className="mb-12 scroll-mt-20">
        <h2 id="portfolio-titulo" className="mb-1 text-[1.15rem] font-semibold text-fg">
          Documentação de portfólio
        </h2>
        <p className="max-w-3xl text-[0.9rem] leading-relaxed text-muted">
          Cada sistema concluído ganha um documento com esta estrutura, no repositório da slice. Os títulos ficam em inglês porque é assim que o portfólio será lido; a regra das métricas não tem exceção: só
          entra número que você mediu, com método e hardware.
        </p>
        <CodeBlock code={portfolioTemplate} lang="text" title="docs/<system>.md" context="config" />
      </section>

      <section id="defesa" aria-labelledby="defesa-titulo" className="scroll-mt-20">
        <h2 id="defesa-titulo" className="mb-1 text-[1.15rem] font-semibold text-fg">
          Protocolo de defesa
        </h2>
        <p className="mb-4 max-w-3xl text-[0.9rem] leading-relaxed text-muted">
          Um marco só está concluído quando você consegue defendê-lo. A defesa é feita sem assistente de IA, como em uma entrevista técnica.
        </p>
        <ol className="max-w-3xl divide-y divide-line rounded-md border border-line">
          {defenseProtocol.map((item, i) => (
            <li key={item.title} className="flex gap-3 px-4 py-3">
              <span className="mt-0.5 font-mono text-2xs text-faint tabular">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <p className="text-[0.95rem] font-medium text-fg">{item.title}</p>
                <p className="mt-1 text-[0.9rem] leading-relaxed text-muted">
                  <RichText>{item.text}</RichText>
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </Page>
  );
}
