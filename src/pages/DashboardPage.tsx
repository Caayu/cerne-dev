import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Page } from '@/app/Shell';
import { availableLessons, EvidencePips, levelLabel, useConceptStrengths, useLevels, useRecommendations } from '@/app/progress';
import { conceptById } from '@/content/concepts';
import { allStubs, areaById } from '@/content/curriculum';
import { levelRank, type Level } from '@/learning/mastery';
import { dueCards, formatDuration, recentDays, weakConcepts, type RecommendationKind } from '@/learning/recommend';
import { isRetained } from '@/learning/srs';
import { dayKey, useStore } from '@/storage/store';
import { PageHeader } from '@/ui/primitives';

const REC_LABEL: Record<RecommendationKind, { label: string; tone: string }> = {
  review: { label: 'Revisar', tone: 'text-teal' },
  reinforce: { label: 'Reforçar', tone: 'text-warn' },
  continue: { label: 'Continuar', tone: 'text-accent' },
  assess: { label: 'Avaliar', tone: 'text-ok' },
  start: { label: 'Começar', tone: 'text-info' },
};

const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
const dayMonth = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });

function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 className="text-[1.05rem] font-semibold text-fg">{children}</h2>
      {aside ? <div className="text-[0.82rem] text-faint">{aside}</div> : null}
    </div>
  );
}

function StudyChart({ now }: { now: number }) {
  const history = useStore((s) => s.history);
  const days = useMemo(() => recentDays(history, 14, now, dayKey), [history, now]);
  const max = Math.max(30 * 60_000, ...days.map((d) => d.ms));
  const total = days.reduce((sum, d) => sum + d.ms, 0);
  const active = days.filter((d) => d.ms >= 60_000).length;
  const [focus, setFocus] = useState<number | null>(null);
  const shown = focus !== null ? days[focus] : null;

  return (
    <div>
      <SectionTitle aside={`${formatDuration(total)} em 14 dias · ${active} ${active === 1 ? 'dia' : 'dias'} com estudo`}>Tempo de estudo</SectionTitle>
      <div className="rounded-lg border border-line bg-panel px-4 pt-4 pb-3">
        <div className="flex h-28 items-end gap-1.5" role="img" aria-label={`Tempo de estudo ativo nos últimos 14 dias: ${formatDuration(total)} no total.`}>
          {days.map((d, i) => (
            <button
              key={d.key}
              type="button"
              onMouseEnter={() => setFocus(i)}
              onMouseLeave={() => setFocus(null)}
              onFocus={() => setFocus(i)}
              onBlur={() => setFocus(null)}
              aria-label={`${dayMonth.format(d.date)}: ${formatDuration(d.ms)}`}
              className="group flex h-full flex-1 cursor-default flex-col justify-end"
            >
              <span
                className={`block w-full rounded-t-[2px] transition-colors ${d.ms > 0 ? (i === days.length - 1 ? 'bg-accent' : 'bg-accent/45 group-hover:bg-accent/80 group-focus-visible:bg-accent/80') : 'bg-line'}`}
                style={{ height: d.ms > 0 ? `${Math.max(4, (d.ms / max) * 100)}%` : '2px' }}
              />
            </button>
          ))}
        </div>
        <div className="mt-1.5 flex gap-1.5" aria-hidden>
          {days.map((d, i) => (
            <span key={d.key} className={`flex-1 text-center font-mono text-[0.6rem] ${i === days.length - 1 ? 'text-muted' : 'text-faint'}`}>
              {weekday.format(d.date).slice(0, 1).toUpperCase()}
            </span>
          ))}
        </div>
        <p className="mt-2 h-4 text-[0.78rem] text-faint tabular" aria-live="polite">
          {shown ? `${dayMonth.format(shown.date)} — ${formatDuration(shown.ms)} · ${shown.questions} questões · ${shown.reviews} revisões` : 'Só conta tempo com a aba visível e interação recente.'}
        </p>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [now] = useState(() => Date.now());
  const recommendations = useRecommendations(now);
  const levels = useLevels();
  const strengths = useConceptStrengths();
  const cards = useStore((s) => s.cards);
  const progress = useStore((s) => s.lessons);
  const attempts = useStore((s) => s.attempts);

  const weak = weakConcepts(strengths);
  const strong = [...strengths.values()].filter((s) => s.status === 'strong').length;
  const assessed = [...strengths.values()].filter((s) => s.attempts > 0).length;
  const cardList = Object.values(cards);
  const due = dueCards(cards, now).length;
  const retained = cardList.filter(isRetained).length;
  const count = (min: Level) => availableLessons.filter((l) => levelRank[levels[l.id]] >= levelRank[min]).length;
  const untouched = attempts.length === 0 && Object.keys(progress).length === 0;

  const recent = availableLessons
    .filter((l) => progress[l.id]?.lastVisitedAt)
    .sort((a, b) => (progress[b.id].lastVisitedAt ?? 0) - (progress[a.id].lastVisitedAt ?? 0))
    .slice(0, 4);

  return (
    <Page>
      <PageHeader eyebrow="Formação em Gameplay Engineering · C++ e Unreal Engine" title="Painel">
        {untouched
          ? 'Nada foi registrado ainda. Tudo o que aparece aqui vem do que você fizer nas aulas — não há dados de exemplo.'
          : 'O estado real do seu estudo: o que fazer agora, o que já está evidenciado e o que está enfraquecendo.'}
      </PageHeader>

      <section aria-labelledby="proximos" className="mb-10">
        <SectionTitle>
          <span id="proximos">Próximos passos</span>
        </SectionTitle>
        {recommendations.length === 0 ? (
          <p className="rounded-lg border border-line bg-panel px-4 py-4 text-[0.92rem] text-muted">
            Todas as aulas produzidas estão dominadas e não há revisões vencidas. Use o tempo no{' '}
            <Link to="/projeto" className="link">
              projeto
            </Link>{' '}
            ou na preparação de{' '}
            <Link to="/carreira" className="link">
              carreira
            </Link>
            .
          </p>
        ) : (
          <ol className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">
            {recommendations.map((rec, i) => (
              <li key={rec.to + rec.kind}>
                <Link to={rec.to} className="group flex items-start gap-4 px-4 py-3.5 transition-colors hover:bg-hover/60">
                  <span className={`label mt-1 w-[4.6rem] shrink-0 ${REC_LABEL[rec.kind].tone}`}>{REC_LABEL[rec.kind].label}</span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-fg ${i === 0 ? 'text-[1.05rem] font-medium' : 'text-[0.97rem]'}`}>{rec.title}</span>
                    <span className="mt-0.5 block text-[0.86rem] leading-relaxed text-muted">{rec.reason}</span>
                  </span>
                  <ArrowRight size={15} className="mt-1.5 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden />
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section aria-labelledby="dominio-h">
          <SectionTitle aside={`${count('mastered')} dominadas · ${count('understood')} compreendidas · ${count('studied')} estudadas`}>
            <span id="dominio-h">Domínio por aula</span>
          </SectionTitle>
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">
            {availableLessons.map((lesson, i) => (
              <li key={lesson.id}>
                <Link to={`/aula/${lesson.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-hover/60">
                  <span className="w-5 font-mono text-2xs text-faint tabular">{String(i + 1).padStart(2, '0')}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.93rem] text-fg">{lesson.title}</span>
                    <span className="block truncate text-[0.76rem] text-faint">{areaById.get(lesson.areaId)?.title}</span>
                  </span>
                  <span className={`hidden text-[0.78rem] sm:block ${levels[lesson.id] === 'mastered' ? 'text-ok' : levels[lesson.id] === 'none' ? 'text-faint' : 'text-muted'}`}>{levelLabel[levels[lesson.id]]}</span>
                  <EvidencePips lesson={lesson} size="md" />
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-2.5 text-[0.8rem] leading-relaxed text-faint">
            As quatro marcas são evidências independentes: estudada, compreendida, praticada e dominada. {availableLessons.length} de {allStubs.length} aulas do currículo estão produzidas; as demais aparecem como planejadas na{' '}
            <Link to="/trilha" className="link">
              trilha
            </Link>
            .
          </p>
        </section>

        <div className="space-y-10">
          <section aria-labelledby="revisao-h">
            <SectionTitle>
              <span id="revisao-h">Revisão</span>
            </SectionTitle>
            <dl className="grid grid-cols-3 divide-x divide-line overflow-hidden rounded-lg border border-line bg-panel">
              {[
                { label: 'Para hoje', value: due, tone: due > 0 ? 'text-accent' : 'text-fg' },
                { label: 'Na fila', value: cardList.length, tone: 'text-fg' },
                { label: 'Retidos', value: retained, tone: 'text-fg' },
              ].map((stat) => (
                <div key={stat.label} className="px-4 py-3">
                  <dt className="label">{stat.label}</dt>
                  <dd className={`mt-1 font-mono text-[1.5rem] leading-none tabular ${stat.tone}`}>{stat.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2.5 text-[0.8rem] leading-relaxed text-faint">
              {cardList.length === 0 ? 'Os cartões de uma aula entram na fila quando você a percorre inteira.' : 'Retido = cartão já espaçado para sete dias ou mais.'}{' '}
              {due > 0 ? (
                <Link to="/revisao" className="link">
                  Revisar agora
                </Link>
              ) : null}
            </p>
          </section>

          <section aria-labelledby="conceitos-h">
            <SectionTitle aside={assessed ? `${strong} fortes de ${assessed} avaliados` : undefined}>
              <span id="conceitos-h">Conceitos frágeis</span>
            </SectionTitle>
            {weak.length === 0 ? (
              <p className="rounded-lg border border-line bg-panel px-4 py-3.5 text-[0.9rem] text-muted">
                {assessed === 0 ? 'Sem respostas registradas ainda. A força de cada conceito é calculada das suas respostas, com mais peso para as recentes.' : 'Nenhum conceito abaixo de 60% nas respostas recentes.'}
              </p>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">
                {weak.slice(0, 6).map((w) => {
                  const concept = conceptById.get(w.conceptId);
                  return (
                    <li key={w.conceptId}>
                      <Link to={`/mapa?conceito=${w.conceptId}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-hover/60">
                        <span className="min-w-0 flex-1 truncate text-[0.92rem] text-fg">{concept?.name ?? w.conceptId}</span>
                        <span className="font-mono text-[0.8rem] text-danger tabular">{Math.round(w.strength * 100)}%</span>
                        <span className="w-16 text-right text-[0.76rem] text-faint tabular">{w.attempts} resp.</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <StudyChart now={now} />
        <section aria-labelledby="recentes-h">
          <SectionTitle>
            <span id="recentes-h">Estudadas recentemente</span>
          </SectionTitle>
          {recent.length === 0 ? (
            <p className="rounded-lg border border-line bg-panel px-4 py-3.5 text-[0.9rem] text-muted">Nenhuma aula visitada ainda.</p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">
              {recent.map((lesson) => (
                <li key={lesson.id}>
                  <Link to={`/aula/${lesson.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-hover/60">
                    <span className="min-w-0 flex-1 truncate text-[0.92rem] text-fg">{lesson.title}</span>
                    <span className="text-[0.76rem] text-faint tabular">{formatDuration(progress[lesson.id].timeMs)}</span>
                    <span className="text-[0.76rem] text-faint tabular">{dayMonth.format(progress[lesson.id].lastVisitedAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Page>
  );
}
