import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Page } from '@/app/Shell';
import { availableLessons, useConceptStrengths } from '@/app/progress';
import { conceptById, concepts } from '@/content/concepts';
import type { ConceptStatus } from '@/learning/mastery';
import { PageHeader } from '@/ui/primitives';

const STATUS: Record<ConceptStatus, { label: string; fill: string; stroke: string; text: string }> = {
  unknown: { label: 'Sem respostas', fill: 'var(--color-panel)', stroke: 'var(--color-line-strong)', text: 'var(--color-muted)' },
  weak: { label: 'Frágil (< 60%)', fill: 'var(--color-danger-soft)', stroke: 'var(--color-danger)', text: 'var(--color-fg)' },
  developing: { label: 'Em desenvolvimento', fill: 'var(--color-accent-soft)', stroke: 'var(--color-accent)', text: 'var(--color-fg)' },
  strong: { label: 'Forte (≥ 80%)', fill: 'var(--color-ok-soft)', stroke: 'var(--color-ok)', text: 'var(--color-fg)' },
};

const NODE_W = 156;
const NODE_H = 34;
const GAP_X = 12;
const LANE_H = 64;
const LEFT = 16;
const TOP = 28;

const dateFmt = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });

interface Placed {
  id: string;
  x: number;
  y: number;
  lane: number;
}

export default function KnowledgeMapPage() {
  const strengths = useConceptStrengths();
  const [params, setParams] = useSearchParams();
  const [hover, setHover] = useState<string | null>(null);
  const selected = params.get('conceito') && conceptById.has(params.get('conceito')!) ? params.get('conceito')! : null;

  const { placed, width, height, lanes } = useMemo(() => {
    const laneList = availableLessons.filter((l) => concepts.some((c) => c.lessonId === l.id));
    const nodes: Placed[] = [];
    let maxCols = 0;
    laneList.forEach((lesson, lane) => {
      const own = concepts.filter((c) => c.lessonId === lesson.id);
      maxCols = Math.max(maxCols, own.length);
      own.forEach((c, col) => nodes.push({ id: c.id, lane, x: LEFT + col * (NODE_W + GAP_X), y: TOP + lane * LANE_H + 18 }));
    });
    return {
      placed: new Map(nodes.map((n) => [n.id, n])),
      width: LEFT * 2 + maxCols * (NODE_W + GAP_X) - GAP_X,
      height: TOP + laneList.length * LANE_H + 8,
      lanes: laneList,
    };
  }, []);

  const focus = hover ?? selected;
  const related = useMemo(() => {
    if (!focus) return null;
    const set = new Set([focus, ...(conceptById.get(focus)?.requires ?? [])]);
    concepts.filter((c) => c.requires.includes(focus)).forEach((c) => set.add(c.id));
    return set;
  }, [focus]);

  const select = (id: string | null) => setParams(id ? { conceito: id } : {}, { replace: true });
  const concept = selected ? conceptById.get(selected) : undefined;
  const strength = selected ? strengths.get(selected) : undefined;
  const lesson = concept ? availableLessons.find((l) => l.id === concept.lessonId) : undefined;
  const dependents = selected ? concepts.filter((c) => c.requires.includes(selected) && placed.has(c.id)) : [];
  const counts = (['strong', 'developing', 'weak', 'unknown'] as const).map((s) => ({ status: s, n: [...placed.keys()].filter((id) => (strengths.get(id)?.status ?? 'unknown') === s).length }));

  return (
    <Page wide>
      <PageHeader eyebrow="Competência por conceito" title="Mapa de conceitos">
        Os conceitos das aulas produzidas e de quais outros cada um depende. A cor vem das suas respostas — com mais peso para as recentes — e não do que você leu.
      </PageHeader>

      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[0.82rem] text-muted">
        {counts.map(({ status, n }) => (
          <li key={status} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-xs border" style={{ background: STATUS[status].fill, borderColor: STATUS[status].stroke }} aria-hidden />
            {STATUS[status].label} <span className="font-mono text-faint tabular">{n}</span>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="overflow-x-auto rounded-lg border border-line bg-panel">
          <svg viewBox={`0 0 ${width} ${height}`} role="group" aria-label="Grafo de conceitos por aula. Use Tab para percorrer os conceitos e Enter para ver detalhes." className="block h-auto w-full min-w-[45rem]">
            {lanes.map((l, i) => (
              <g key={l.id}>
                {i > 0 ? <line x1={0} x2={width} y1={TOP + i * LANE_H} y2={TOP + i * LANE_H} stroke="var(--color-line)" /> : null}
                <text x={LEFT} y={TOP + i * LANE_H + 12} className="fill-(--color-faint) font-mono text-[10px] tracking-wider uppercase">
                  {String(i + 1).padStart(2, '0')} · {l.title}
                </text>
              </g>
            ))}

            {concepts
              .filter((c) => placed.has(c.id))
              .flatMap((c) =>
                c.requires
                  .filter((r) => placed.has(r))
                  .map((r) => {
                    const from = placed.get(r)!;
                    const to = placed.get(c.id)!;
                    const sameLane = from.lane === to.lane;
                    const active = related ? (c.id === focus || r === focus) : false;
                    const x1 = sameLane ? from.x + NODE_W : from.x + NODE_W / 2;
                    const y1 = sameLane ? from.y + NODE_H / 2 : from.y + NODE_H;
                    const x2 = sameLane ? to.x : to.x + NODE_W / 2;
                    const y2 = sameLane ? to.y + NODE_H / 2 : to.y;
                    const d = sameLane
                      ? to.x - from.x <= NODE_W + GAP_X + 1
                        ? `M${x1},${y1} L${x2},${y2}`
                        : `M${x1},${y1} C${x1 + 20},${y1 - 26} ${x2 - 20},${y2 - 26} ${x2},${y2}`
                      : `M${x1},${y1} C${x1},${y1 + 22} ${x2},${y2 - 22} ${x2},${y2}`;
                    return (
                      <path
                        key={`${r}>${c.id}`}
                        d={d}
                        fill="none"
                        stroke={active ? 'var(--color-accent)' : 'var(--color-line-strong)'}
                        strokeWidth={active ? 1.6 : 1}
                        opacity={related && !active ? 0.25 : 0.9}
                        markerEnd={active ? 'url(#arrow-on)' : 'url(#arrow)'}
                      />
                    );
                  }),
              )}

            <defs>
              <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0,0 L8,4 L0,8 z" fill="var(--color-line-strong)" />
              </marker>
              <marker id="arrow-on" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0,0 L8,4 L0,8 z" fill="var(--color-accent)" />
              </marker>
            </defs>

            {[...placed.values()].map((node) => {
              const c = conceptById.get(node.id)!;
              const s = strengths.get(node.id);
              const status = STATUS[s?.status ?? 'unknown'];
              const dim = related && !related.has(node.id);
              const isSelected = selected === node.id;
              return (
                <g
                  key={node.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  aria-label={`${c.name}: ${status.label}${s?.attempts ? `, ${Math.round(s.strength * 100)}% em ${s.attempts} respostas` : ''}`}
                  onClick={() => select(isSelected ? null : node.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      select(isSelected ? null : node.id);
                    }
                  }}
                  onMouseEnter={() => setHover(node.id)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(node.id)}
                  onBlur={() => setHover(null)}
                  opacity={dim ? 0.35 : 1}
                  className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-(--color-fg)"
                >
                  <rect x={node.x} y={node.y} width={NODE_W} height={NODE_H} rx={5} fill={status.fill} stroke={isSelected ? 'var(--color-fg)' : status.stroke} strokeWidth={isSelected ? 1.8 : 1} />
                  <text x={node.x + 10} y={node.y + NODE_H / 2 + 4} fontSize={11.5} fill={status.text}>
                    {c.name.length > 24 ? `${c.name.slice(0, 23)}…` : c.name}
                  </text>
                  {s?.attempts ? (
                    <rect x={node.x + 6} y={node.y + NODE_H - 5} width={(NODE_W - 12) * s.strength} height={2} rx={1} fill={status.stroke} />
                  ) : null}
                </g>
              );
            })}
          </svg>
        </div>

        <aside aria-live="polite" className="xl:sticky xl:top-20 xl:self-start">
          {concept ? (
            <div className="rounded-lg border border-line bg-panel p-4">
              <p className="label">{STATUS[strength?.status ?? 'unknown'].label}</p>
              <h2 className="mt-1 text-[1.1rem] font-semibold text-fg">{concept.name}</h2>
              <p className="mt-1.5 text-[0.9rem] leading-relaxed text-fg/85">{concept.summary}</p>
              <dl className="mt-4 space-y-3 text-[0.86rem]">
                <div>
                  <dt className="label">Suas respostas</dt>
                  <dd className="mt-0.5 text-fg/90">
                    {strength?.attempts ? (
                      <>
                        <span className="font-mono tabular">{Math.round(strength.strength * 100)}%</span> ponderado em {strength.attempts} {strength.attempts === 1 ? 'resposta' : 'respostas'}
                        {strength.lastAt ? ` · última em ${dateFmt.format(strength.lastAt)}` : ''}
                        {strength.attempts < 2 ? <span className="block text-faint">Uma resposta só não classifica o conceito como forte ou frágil.</span> : null}
                      </>
                    ) : (
                      'Nenhuma ainda.'
                    )}
                  </dd>
                </div>
                {lesson ? (
                  <div>
                    <dt className="label">Ensinado em</dt>
                    <dd className="mt-0.5">
                      <Link to={`/aula/${lesson.id}`} className="link">
                        {lesson.title}
                      </Link>
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt className="label">Depende de</dt>
                  <dd className="mt-0.5">
                    {concept.requires.length ? (
                      <ul className="space-y-0.5">
                        {concept.requires.map((id) => (
                          <li key={id}>
                            <button type="button" className="link text-left" onClick={() => select(id)}>
                              {conceptById.get(id)?.name ?? id}
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-faint">Nenhum conceito anterior.</span>
                    )}
                  </dd>
                </div>
                {dependents.length ? (
                  <div>
                    <dt className="label">É pré-requisito de</dt>
                    <dd className="mt-0.5">
                      <ul className="space-y-0.5">
                        {dependents.map((d) => (
                          <li key={d.id}>
                            <button type="button" className="link text-left" onClick={() => select(d.id)}>
                              {d.name}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                ) : null}
              </dl>
              {strength?.status === 'weak' ? (
                <Link to="/revisao?modo=cumulativo" className="link mt-4 inline-block text-[0.86rem]">
                  Reforçar na prática cumulativa
                </Link>
              ) : null}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-line-strong px-4 py-5 text-[0.88rem] leading-relaxed text-muted">
              Selecione um conceito para ver o que ele é, do que depende e como estão as suas respostas. As setas vão do pré-requisito para o conceito que depende dele.
            </p>
          )}
        </aside>
      </div>
    </Page>
  );
}
