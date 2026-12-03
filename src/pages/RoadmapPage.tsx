import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { Page } from '@/app/Shell';
import { availableLessons, EvidencePips, isProduced, producedLesson } from '@/app/progress';
import { allStubs, areaById, areas, layerLabel, layerOrder, specializationLabel, tierLabel, tierOrder } from '@/content/curriculum';
import type { Area, LessonStub, Specialization, Tier } from '@/content/schema';
import { Badge, PageHeader, Segmented } from '@/ui/primitives';

type SpecFilter = Specialization | 'all';
type TierFilter = Tier | 'all';

function LessonRow({ stub }: { stub: LessonStub }) {
  const lesson = producedLesson(stub.id);
  return (
    <li>
      <Link to={`/aula/${stub.id}`} className={`group flex items-start gap-3 px-4 py-2.5 transition-colors hover:bg-hover/50 ${lesson ? '' : 'opacity-75'}`}>
        <span className="mt-1 w-4 shrink-0">{lesson ? <EvidencePips lesson={lesson} /> : <span className="block h-2.5 w-2.5 rounded-full border border-dashed border-line-strong" aria-hidden />}</span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className={`text-[0.94rem] ${lesson ? 'font-medium text-fg' : 'text-muted'}`}>{stub.title}</span>
            {lesson ? <span className="font-mono text-2xs text-ok">disponível</span> : <span className="font-mono text-2xs text-faint">planejada</span>}
          </span>
          <span className="mt-0.5 block text-[0.84rem] leading-relaxed text-faint">{stub.outcome}</span>
          {stub.lab ? <span className="mt-0.5 block text-[0.78rem] text-faint">Laboratório{lesson ? '' : ' previsto'}: {stub.lab}</span> : null}
        </span>
        <span className="mt-1 hidden shrink-0 gap-px sm:flex" aria-label={`Camadas: ${stub.layers.map((l) => layerLabel[l].short).join(', ')}`}>
          {layerOrder.map((layer) => (
            <span key={layer} title={`${layerOrder.indexOf(layer) + 1}. ${layerLabel[layer].long}`} className={`h-3 w-1.5 rounded-[1px] ${stub.layers.includes(layer) ? (lesson ? 'bg-accent/80' : 'bg-faint/60') : 'bg-line'}`} />
          ))}
        </span>
      </Link>
    </li>
  );
}

function AreaPanel({ area, open, onToggle, tier }: { area: Area; open: boolean; onToggle: () => void; tier: TierFilter }) {
  const produced = area.lessons.filter((l) => isProduced(l.id)).length;
  const tiers = tierOrder.filter((t) => (tier === 'all' || tier === t) && area.lessons.some((l) => l.tier === t));
  return (
    <section id={area.id} aria-labelledby={`${area.id}-h`} className="scroll-mt-20 border-t border-line">
      <h2 id={`${area.id}-h`}>
        <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-start gap-4 py-4 text-left hover:bg-hover/30">
          <span className="mt-0.5 w-7 shrink-0 font-mono text-[1.05rem] text-faint tabular">{String(area.number).padStart(2, '0')}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[1.12rem] font-semibold tracking-[-0.005em] text-fg">{area.title}</span>
            <span className="mt-0.5 block text-[0.9rem] text-muted">{area.subtitle}</span>
          </span>
          <span className="mt-1 shrink-0 text-right">
            <span className={`block font-mono text-[0.8rem] tabular ${produced ? 'text-ok' : 'text-faint'}`}>
              {produced}/{area.lessons.length}
            </span>
            <span className="label">{produced ? 'produzidas' : 'planejada'}</span>
          </span>
          <ChevronDown size={16} className={`mt-1.5 shrink-0 text-faint transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
        </button>
      </h2>

      {open ? (
        <div className="grid gap-x-10 gap-y-6 pb-8 pl-11 lg:grid-cols-[1.5fr_1fr]">
          <div className="min-w-0">
            <p className="max-w-[44rem] text-[0.95rem] leading-relaxed text-fg/90">{area.goal}</p>
            {tiers.map((t) => (
              <div key={t} className="mt-5">
                <p className="label mb-1.5">Nível {tierLabel[t].toLowerCase()}</p>
                <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">
                  {area.lessons
                    .filter((l) => l.tier === t)
                    .map((stub) => (
                      <LessonRow key={stub.id} stub={stub} />
                    ))}
                </ul>
              </div>
            ))}
            {tiers.length === 0 ? <p className="mt-4 text-[0.88rem] text-faint">Nenhuma aula desta área no nível filtrado.</p> : null}
          </div>

          <div className="space-y-5 text-[0.9rem] leading-relaxed">
            <div>
              <p className="label mb-1.5">Competências ao final</p>
              <ul className="list-disc space-y-1 pl-4 text-fg/85 marker:text-faint">
                {area.competencies.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="label mb-1.5">Entrega para a vertical slice</p>
              <p className="text-fg/85">{area.sliceMilestone}</p>
              <Link to={`/projeto#marco-${area.id}`} className="link mt-1 inline-block text-[0.84rem]">
                Ver no projeto
              </Link>
            </div>
            <div>
              <p className="label mb-1.5 text-violet">Problema aberto de defesa</p>
              <p className="text-fg/85">{area.defense}</p>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-3">
              <div>
                <p className="label mb-1.5">Depende de</p>
                {area.requires.length ? (
                  <ul className="space-y-0.5">
                    {area.requires.map((id) => (
                      <li key={id}>
                        <a href={`#${id}`} className="link">
                          {areaById.get(id)?.number}. {areaById.get(id)?.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-faint">Nenhuma área.</p>
                )}
              </div>
              <div>
                <p className="label mb-1.5">Especializações</p>
                <ul className="flex max-w-xs flex-wrap gap-1">
                  {area.specializations.map((s) => (
                    <li key={s}>
                      <Badge>{specializationLabel[s]}</Badge>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function DepthMatrix({ visible }: { visible: Area[] }) {
  return (
    <figure className="mb-10">
      <div className="overflow-x-auto rounded-lg border border-line bg-panel">
        <table className="w-full min-w-[46rem] border-collapse text-[0.8rem]">
          <caption className="sr-only">Quantidade de aulas de cada área que cobrem cada uma das dez camadas de profundidade</caption>
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="px-3 py-2 text-left font-mono text-2xs font-medium tracking-wide text-faint uppercase">
                Área
              </th>
              {layerOrder.map((layer, i) => (
                <th key={layer} scope="col" title={layerLabel[layer].long} className="w-[6.2%] px-1 py-2 text-center font-mono text-2xs font-medium text-faint">
                  <span className="block text-muted tabular">{i + 1}</span>
                  <span className="hidden normal-case xl:block">{layerLabel[layer].short}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((area) => (
              <tr key={area.id} className="border-b border-line last:border-0">
                <th scope="row" className="px-3 py-1.5 text-left font-normal whitespace-nowrap">
                  <a href={`#${area.id}`} className="text-fg/90 hover:text-accent">
                    <span className="mr-2 font-mono text-2xs text-faint tabular">{String(area.number).padStart(2, '0')}</span>
                    {area.title}
                  </a>
                </th>
                {layerOrder.map((layer) => {
                  const covering = area.lessons.filter((l) => l.layers.includes(layer));
                  const produced = covering.filter((l) => isProduced(l.id)).length;
                  const ratio = covering.length / area.lessons.length;
                  return (
                    <td key={layer} className="p-0.5 text-center">
                      <span
                        title={`${layerLabel[layer].long}: ${covering.length} de ${area.lessons.length} aulas (${produced} produzidas)`}
                        className={`flex h-6 items-center justify-center rounded-xs font-mono text-2xs tabular ${covering.length === 0 ? 'text-faint/40' : produced ? 'text-accent-ink' : 'text-fg/80'}`}
                        style={{
                          background: covering.length === 0 ? 'transparent' : produced ? `color-mix(in oklab, var(--color-accent) ${35 + ratio * 65}%, var(--color-panel))` : `color-mix(in oklab, var(--color-faint) ${12 + ratio * 38}%, var(--color-panel))`,
                        }}
                      >
                        {covering.length || '·'}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="mt-2 text-[0.8rem] leading-relaxed text-faint">
        Cada célula conta as aulas da área que cobrem a camada. Em âmbar: áreas com aulas já produzidas; em cinza: apenas planejadas. Camadas: {layerOrder.map((l, i) => `${i + 1} ${layerLabel[l].long.toLowerCase()}`).join(' · ')}.
      </figcaption>
    </figure>
  );
}

export default function RoadmapPage() {
  const [spec, setSpec] = useState<SpecFilter>('all');
  const [tier, setTier] = useState<TierFilter>('all');
  const [open, setOpen] = useState<Set<string>>(() => {
    const hash = decodeURIComponent(window.location.hash.slice(1));
    return new Set([...areas.filter((a) => a.lessons.some((l) => isProduced(l.id))).map((a) => a.id), ...(areaById.has(hash) ? [hash] : [])]);
  });

  const visible = useMemo(() => areas.filter((a) => spec === 'all' || a.specializations.includes(spec)), [spec]);
  const allOpen = visible.every((a) => open.has(a.id));
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Page>
      <PageHeader eyebrow="Currículo permanente" title="Trilha">
        Quatorze áreas, de C++ ao portfólio, para atuar como Gameplay Engineer em um estúdio AAA. Cada sistema é ensinado em cinco níveis e dez camadas de profundidade. {availableLessons.length} das {allStubs.length} aulas estão produzidas; as outras estão rotuladas como planejadas e não têm conteúdo.
      </PageHeader>

      <div className="mb-6 flex flex-wrap items-end gap-x-8 gap-y-3">
        <div>
          <p className="label mb-1.5">Especialização</p>
          <Segmented<SpecFilter>
            label="Filtrar por especialização"
            value={spec}
            onChange={setSpec}
            options={[{ value: 'all', label: 'Todas' }, ...(Object.keys(specializationLabel) as Specialization[]).map((s) => ({ value: s, label: specializationLabel[s].replace(/ (Engineering|Programming)$/, ''), title: specializationLabel[s] }))]}
          />
        </div>
        <div>
          <p className="label mb-1.5">Nível</p>
          <Segmented<TierFilter> label="Filtrar por nível" value={tier} onChange={setTier} options={[{ value: 'all', label: 'Todos' }, ...tierOrder.map((t) => ({ value: t, label: tierLabel[t] }))]} />
        </div>
        <button type="button" className="ml-auto text-[0.84rem] text-muted underline-offset-2 hover:text-fg hover:underline" onClick={() => setOpen(allOpen ? new Set() : new Set(visible.map((a) => a.id)))}>
          {allOpen ? 'Recolher todas' : 'Expandir todas'}
        </button>
      </div>

      <h2 className="mb-3 text-[1.05rem] font-semibold text-fg">Mapa de profundidade</h2>
      <DepthMatrix visible={visible} />

      <div className="border-b border-line">
        {visible.map((area) => (
          <AreaPanel key={area.id} area={area} open={open.has(area.id)} onToggle={() => toggle(area.id)} tier={tier} />
        ))}
      </div>
    </Page>
  );
}
