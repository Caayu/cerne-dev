import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ExternalLink, Search } from 'lucide-react';
import { Page } from '@/app/Shell';
import { isProduced } from '@/app/progress';
import {
  competencies,
  interviewCategoryLabel,
  interviewQuestions,
  mentionLabel,
  observations,
  plannedTracks,
  postings,
  reviewExercises,
  vocabulary,
  type InterviewCategory,
  type InterviewQuestion,
  type MentionLevel,
} from '@/content/career';
import { conceptName } from '@/content/concepts';
import { areaById, stubById } from '@/content/curriculum';
import { PracticeQuestion } from '@/features/assessment/PracticeQuestion';
import { useStore } from '@/storage/store';
import { Badge, Button, EmptyState, PageHeader, Segmented } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';

type Tab = 'competencias' | 'entrevista' | 'review' | 'vocabulario' | 'planejado';

const TABS: { value: Tab; label: string }[] = [
  { value: 'competencias', label: 'Competências' },
  { value: 'entrevista', label: 'Entrevista' },
  { value: 'review', label: 'Code review e debugging' },
  { value: 'vocabulario', label: 'Vocabulário' },
  { value: 'planejado', label: 'Planejado' },
];

function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function AreaLinks({ areaIds }: { areaIds: string[] }) {
  return (
    <ul className="space-y-0.5">
      {areaIds.map((id) => {
        const area = areaById.get(id);
        if (!area) return null;
        const produced = area.lessons.filter((l) => isProduced(l.id)).length;
        return (
          <li key={id} className="text-[0.82rem] leading-snug">
            <Link to={`/trilha#${id}`} className="text-fg underline decoration-line-strong underline-offset-2 hover:decoration-accent">
              {area.number}. {area.title}
            </Link>{' '}
            <span className="whitespace-nowrap text-faint tabular">
              {produced}/{area.lessons.length} aulas
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Competências                                                        */
/* ------------------------------------------------------------------ */

const MENTION_TONE: Record<MentionLevel, string> = {
  required: 'text-accent',
  duty: 'text-info',
  plus: 'text-teal',
  mentioned: 'text-muted',
};

function CompetenciesTab() {
  return (
    <div className="space-y-10">
      <section aria-labelledby="vagas-titulo">
        <h2 id="vagas-titulo" className="text-[1.1rem] font-semibold text-fg">
          Vagas lidas
        </h2>
        <p className="mt-1.5 max-w-3xl text-[0.9rem] leading-relaxed text-muted">
          A matriz abaixo foi montada a partir das páginas oficiais destas oito vagas, lidas em {formatDate(postings[0].readOn)}. Os textos são
          paráfrases. Vagas mudam e saem do ar: antes de citar qualquer requisito, confira a redação atual no link.
        </p>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {postings.map((p) => (
            <li key={p.id} className="grid gap-x-6 gap-y-1 py-3 md:grid-cols-[15rem_1fr]">
              <div>
                <p className="label">{p.studio}</p>
                <a href={p.url} target="_blank" rel="noreferrer noopener" className="mt-0.5 inline-flex items-baseline gap-1.5 text-[0.92rem] text-fg hover:text-accent-strong">
                  <span className="underline decoration-line-strong underline-offset-2">{p.title}</span>
                  <ExternalLink size={12} className="shrink-0 translate-y-px text-faint" aria-label="abre em nova aba" />
                </a>
              </div>
              <p className="text-[0.86rem] leading-relaxed text-muted">{p.summary}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="matriz-titulo">
        <h2 id="matriz-titulo" className="text-[1.1rem] font-semibold text-fg">
          Matriz de competências
        </h2>
        <p className="mt-1.5 max-w-3xl text-[0.9rem] leading-relaxed text-muted">
          Cada célula diz como a vaga trata a competência. Célula vazia significa apenas que a pesquisa não registrou a competência para aquela vaga
          — não que o estúdio a dispense. A última coluna mostra onde a trilha a desenvolve e quantas aulas dessas áreas já foram produzidas.
        </p>
        <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.8rem] text-muted">
          {(Object.keys(mentionLabel) as MentionLevel[]).map((level) => (
            <div key={level} className="flex items-baseline gap-1.5">
              <dt className={`font-mono text-2xs uppercase ${MENTION_TONE[level]}`}>{mentionLabel[level].short}</dt>
              <dd>{mentionLabel[level].long}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-4 overflow-x-auto rounded-md border border-line" tabIndex={0} role="region" aria-label="Matriz de competências por vaga">
          <table className="w-full min-w-[68rem] border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-panel">
                <th scope="col" className="label w-[19rem] px-3 py-2 font-normal">
                  Competência
                </th>
                {postings.map((p) => (
                  <th key={p.id} scope="col" className="label w-[5.2rem] px-1.5 py-2 text-center font-normal" title={`${p.studio} — ${p.title}`}>
                    {p.short}
                  </th>
                ))}
                <th scope="col" className="label px-3 py-2 font-normal">
                  Onde a trilha desenvolve
                </th>
              </tr>
            </thead>
            <tbody>
              {competencies.map((c) => {
                const byPosting = new Map(c.mentions.map((m) => [m.postingId, m.level]));
                return (
                  <tr key={c.id} className="border-b border-line align-top last:border-b-0">
                    <th scope="row" className="px-3 py-2.5 font-normal">
                      <span className="block text-[0.9rem] font-medium text-fg">{c.name}</span>
                      <span className="mt-0.5 block text-[0.8rem] leading-snug text-muted">{c.note}</span>
                    </th>
                    {postings.map((p) => {
                      const level = byPosting.get(p.id);
                      return (
                        <td key={p.id} className="px-1.5 py-2.5 text-center">
                          {level ? (
                            <span className={`font-mono text-2xs uppercase ${MENTION_TONE[level]}`} title={mentionLabel[level].long}>
                              {mentionLabel[level].short}
                            </span>
                          ) : (
                            <span className="text-line-strong" aria-label="não registrada">
                              ·
                            </span>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2.5">
                      <AreaLinks areaIds={c.areaIds} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="observacoes-titulo">
        <h2 id="observacoes-titulo" className="text-[1.1rem] font-semibold text-fg">
          O que a amostra não mostra
        </h2>
        <ul className="mt-3 max-w-3xl space-y-2.5">
          {observations.map((o) => (
            <li key={o.id} className="border-l-2 border-line-strong pl-3.5 text-[0.9rem] leading-relaxed text-muted">
              <RichText>{o.text}</RichText>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Entrevista                                                          */
/* ------------------------------------------------------------------ */

const RATINGS: { value: 0 | 1 | 2; label: string; tone: 'danger' | 'warn' | 'ok' }[] = [
  { value: 0, label: 'Não soube', tone: 'danger' },
  { value: 1, label: 'Parcial', tone: 'warn' },
  { value: 2, label: 'Responderia bem', tone: 'ok' },
];

type StatusFilter = 'todas' | 'pendentes' | 'fracas';

function InterviewCard({ item, number }: { item: InterviewQuestion; number: number }) {
  const record = useStore((s) => s.interview[item.id]);
  const [revealed, setRevealed] = useState(false);
  const [draft, setDraft] = useState('');
  const lesson = stubById.get(item.lessonId);
  const rating = record ? RATINGS[record.rating] : undefined;

  return (
    <li className="py-5">
      <article aria-labelledby={`entrevista-${item.id}`}>
        <p className="label flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="tabular">{String(number).padStart(2, '0')}</span>
          <span aria-hidden>·</span>
          <span>{interviewCategoryLabel[item.category]}</span>
          {rating ? (
            <Badge tone={rating.tone} className="ml-1 normal-case">
              {rating.label} · {new Date(record!.at).toLocaleDateString('pt-BR')}
            </Badge>
          ) : null}
        </p>
        <h3 id={`entrevista-${item.id}`} lang="en" className="mt-1.5 max-w-3xl text-[1.05rem] leading-snug font-medium text-fg">
          <RichText plain>{item.question}</RichText>
        </h3>
        <p className="mt-1.5 text-[0.8rem] text-faint">
          {lesson ? (
            <>
              Aula:{' '}
              <Link to={`/aula/${item.lessonId}`} className="text-muted underline decoration-line-strong underline-offset-2 hover:text-fg">
                {lesson.title}
              </Link>
              {' · '}
            </>
          ) : null}
          {item.concepts.map(conceptName).join(' · ')}
        </p>

        {!revealed ? (
          <div className="mt-3 max-w-3xl">
            <label className="block">
              <span className="text-[0.8rem] text-faint">
                Responda em voz alta, em inglês, como em uma entrevista — ou rascunhe aqui. O rascunho não é salvo.
              </span>
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={3}
                lang="en"
                className="mt-1 block w-full rounded-sm border border-line-strong bg-canvas px-3 py-2 text-[0.9rem] leading-relaxed text-fg outline-none placeholder:text-faint focus:border-accent"
                placeholder="Your answer…"
              />
            </label>
            <Button size="sm" className="mt-2.5" onClick={() => setRevealed(true)} aria-expanded={false}>
              Revelar resposta de referência
            </Button>
          </div>
        ) : (
          <div className="mt-4 max-w-3xl space-y-4">
            {draft.trim() ? (
              <div>
                <p className="label mb-1">Seu rascunho</p>
                <p lang="en" className="border-l-2 border-line-strong pl-3 text-[0.9rem] leading-relaxed whitespace-pre-wrap text-muted">
                  {draft}
                </p>
              </div>
            ) : null}
            <div>
              <p className="label mb-1.5">Uma boa resposta cobre</p>
              <ul className="list-disc space-y-1 pl-5 text-[0.9rem] leading-relaxed text-fg/90 marker:text-faint">
                {item.outline.map((point, i) => (
                  <li key={i}>
                    <RichText>{point}</RichText>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="label mb-1.5">Resposta de referência</p>
              <p className="text-[0.93rem] leading-relaxed text-muted">
                <RichText>{item.modelAnswer}</RichText>
              </p>
            </div>
            <div>
              <p className="label mb-1.5">Como dizer em inglês</p>
              <p lang="en" className="border-l-2 border-accent/60 pl-3 text-[0.93rem] leading-relaxed text-fg">
                {item.sayIt}
              </p>
            </div>
            <div>
              <p className="label mb-1.5">Perguntas de aprofundamento</p>
              <ul lang="en" className="list-disc space-y-0.5 pl-5 text-[0.9rem] leading-relaxed text-muted marker:text-faint">
                {item.followUps.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
              <Segmented
                label="Autoavaliação da sua resposta"
                value={record ? (String(record.rating) as '0' | '1' | '2') : ('' as '0')}
                onChange={(v) => useStore.getState().rateInterview(item.id, Number(v) as 0 | 1 | 2)}
                options={RATINGS.map((r) => ({ value: String(r.value) as '0' | '1' | '2', label: r.label }))}
              />
              <span className="text-[0.8rem] text-faint">
                {record ? 'Autoavaliação registrada. Você pode mudá-la.' : 'Compare com o que você realmente disse, não com o que sabia.'}
              </span>
              <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setRevealed(false)}>
                Ocultar resposta
              </Button>
            </div>
          </div>
        )}
      </article>
    </li>
  );
}

function InterviewTab() {
  const ratings = useStore((s) => s.interview);
  const [category, setCategory] = useState<InterviewCategory | 'todas'>('todas');
  const [status, setStatus] = useState<StatusFilter>('todas');

  const rated = interviewQuestions.filter((q) => ratings[q.id]).length;
  const strong = interviewQuestions.filter((q) => ratings[q.id]?.rating === 2).length;

  // O filtro de estado usa as avaliações do momento em que foi escolhido: uma
  // pergunta não some da lista no instante em que você a avalia.
  const [statusSnapshot, setStatusSnapshot] = useState(ratings);
  const visible = useMemo(
    () =>
      interviewQuestions.filter((q) => {
        if (category !== 'todas' && q.category !== category) return false;
        const r = statusSnapshot[q.id];
        if (status === 'pendentes') return !r;
        if (status === 'fracas') return Boolean(r) && r.rating < 2;
        return true;
      }),
    [category, status, statusSnapshot],
  );

  return (
    <div>
      <p className="max-w-3xl text-[0.9rem] leading-relaxed text-muted">
        {interviewQuestions.length} perguntas sobre o que as aulas já produzidas ensinam, feitas em inglês como seriam em uma entrevista. Responda
        antes de revelar a referência e avalie a resposta que você deu. Perguntas de áreas ainda não produzidas não aparecem aqui.
      </p>

      <div className="mt-5 flex flex-wrap items-end gap-x-5 gap-y-3 border-y border-line py-3">
        <label className="block">
          <span className="label mb-1 block">Categoria</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as InterviewCategory | 'todas')}
            className="h-8 rounded-sm border border-line-strong bg-raised px-2 text-[0.85rem] text-fg outline-none focus:border-accent"
          >
            <option value="todas">Todas</option>
            {(Object.keys(interviewCategoryLabel) as InterviewCategory[]).map((c) => (
              <option key={c} value={c}>
                {interviewCategoryLabel[c]}
              </option>
            ))}
          </select>
        </label>
        <div>
          <span className="label mb-1 block">Estado</span>
          <Segmented
            label="Filtrar por autoavaliação"
            size="md"
            value={status}
            onChange={(v) => {
              setStatus(v);
              setStatusSnapshot(ratings);
            }}
            options={[
              { value: 'todas', label: 'Todas' },
              { value: 'pendentes', label: 'Não avaliadas' },
              { value: 'fracas', label: 'Fracas', title: 'Avaliadas como "não soube" ou "parcial"' },
            ]}
          />
        </div>
        <p className="ml-auto text-[0.84rem] text-muted tabular" role="status">
          {rated} de {interviewQuestions.length} avaliadas · {strong} responderia bem
        </p>
      </div>

      {visible.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="Nenhuma pergunta neste filtro">
            {status === 'fracas' ? 'Nenhuma pergunta avaliada como "não soube" ou "parcial" nesta categoria.' : 'Todas as perguntas desta categoria já foram avaliadas.'}
          </EmptyState>
        </div>
      ) : (
        <ol className="divide-y divide-line">
          {visible.map((q) => (
            <InterviewCard key={q.id} item={q} number={interviewQuestions.indexOf(q) + 1} />
          ))}
        </ol>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Code review e debugging                                             */
/* ------------------------------------------------------------------ */

function ReviewTab() {
  return (
    <div>
      <p className="max-w-3xl text-[0.9rem] leading-relaxed text-muted">
        Exercícios no formato que aparece em processos seletivos: ler código de outra pessoa, apontar o defeito, prever o sintoma e propor a
        correção. São exercícios conceituais — nenhum código é compilado nesta página. As saídas afirmadas nos exercícios de C++ padrão foram
        conferidas com GCC x86-64 (<code className="inline-code">-std=c++20</code>); o exercício de Unreal depende da engine instalada. Cada
        resposta entra no seu histórico por conceito.
      </p>
      <ol className="mt-6 space-y-5">
        {reviewExercises.map((exercise, i) => (
          <li key={exercise.question.id}>
            <p className="label mb-1.5">{exercise.kind === 'code-review' ? 'Code review' : 'Debugging'}</p>
            <PracticeQuestion
              question={exercise.question}
              number={i + 1}
              onGraded={(grade) =>
                useStore.getState().logCumulative([
                  {
                    lessonId: exercise.lessonId,
                    questionId: `career/${exercise.question.id}`,
                    concepts: exercise.question.concepts,
                    score: grade.score,
                    correct: grade.correct,
                    context: 'cumulative',
                  },
                ])
              }
            />
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Vocabulário                                                         */
/* ------------------------------------------------------------------ */

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

function VocabularyTab() {
  const [query, setQuery] = useState('');
  const q = normalize(query.trim());
  const visible = q ? vocabulary.filter((v) => normalize(`${v.term} ${v.meaning} ${v.example}`).includes(q)) : vocabulary;

  return (
    <div>
      <p className="max-w-3xl text-[0.9rem] leading-relaxed text-muted">
        Expressões que aparecem nas vagas lidas e no dia a dia de um time: code review, bug reports e reuniões. Os termos técnicos de cada aula ficam no{' '}
        <Link to="/glossario" className="link">
          glossário
        </Link>
        .
      </p>
      <label className="mt-4 flex h-9 max-w-sm items-center gap-2 rounded-sm border border-line-strong bg-panel px-2.5 focus-within:border-accent">
        <Search size={14} className="shrink-0 text-faint" aria-hidden />
        <span className="sr-only">Filtrar vocabulário</span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filtrar expressões…"
          className="w-full bg-transparent text-[0.88rem] text-fg outline-none placeholder:text-faint"
          spellCheck={false}
        />
      </label>

      {visible.length === 0 ? (
        <div className="mt-5">
          <EmptyState title={`Nenhuma expressão contém “${query}”`} />
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-md border border-line" tabIndex={0} role="region" aria-label="Vocabulário profissional">
          <table className="w-full min-w-[46rem] border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-panel">
                <th scope="col" className="label w-[12rem] px-3 py-2 font-normal">
                  Expressão
                </th>
                <th scope="col" className="label px-3 py-2 font-normal">
                  Significado
                </th>
                <th scope="col" className="label w-[38%] px-3 py-2 font-normal">
                  Em uso
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((v) => (
                <tr key={v.id} className="border-b border-line align-top last:border-b-0">
                  <th scope="row" className="px-3 py-2.5 font-normal">
                    <span lang="en" className="block font-mono text-[0.84rem] text-fg">
                      {v.term}
                    </span>
                    <span className="label mt-0.5 block">{v.context}</span>
                  </th>
                  <td className="px-3 py-2.5 text-[0.88rem] leading-relaxed text-muted">{v.meaning}</td>
                  <td lang="en" className="px-3 py-2.5 text-[0.88rem] leading-relaxed text-fg/90">
                    {v.example}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Planejado                                                           */
/* ------------------------------------------------------------------ */

function PlannedTab() {
  return (
    <div>
      <p className="max-w-3xl text-[0.9rem] leading-relaxed text-muted">
        Estas trilhas de preparação ainda não existem na plataforma. Cada uma depende de aulas que estão no currículo mas não foram produzidas;
        aparecem aqui para que você saiba o que falta, não para parecer que está pronto.
      </p>
      <ul className="mt-5 divide-y divide-line border-y border-line">
        {plannedTracks.map((track) => (
          <li key={track.id} className="grid gap-x-8 gap-y-2 py-4 md:grid-cols-[1fr_17rem]">
            <div>
              <h3 className="flex flex-wrap items-center gap-2.5 text-[0.98rem] font-medium text-fg">
                {track.title}
                <Badge>Planejado</Badge>
              </h3>
              <p className="mt-1.5 max-w-2xl text-[0.88rem] leading-relaxed text-muted">{track.description}</p>
            </div>
            <div>
              <p className="label mb-1">Depende de</p>
              <AreaLinks areaIds={track.areaIds} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export default function CareerPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('aba');
  const tab: Tab = TABS.some((t) => t.value === requested) ? (requested as Tab) : 'competencias';

  return (
    <Page wide>
      <PageHeader eyebrow="Carreira" title="Preparação para Gameplay Engineer">
        O que as vagas de estúdios AAA pedem, onde a trilha desenvolve cada competência e como treinar para as etapas técnicas de um processo
        seletivo — com o que as aulas produzidas já permitem cobrar.
      </PageHeader>

      <Segmented
        label="Seções de carreira"
        size="md"
        className="mb-8"
        value={tab}
        onChange={(value) => setParams(value === 'competencias' ? {} : { aba: value }, { replace: true })}
        options={TABS}
      />

      {tab === 'competencias' ? <CompetenciesTab /> : null}
      {tab === 'entrevista' ? <InterviewTab /> : null}
      {tab === 'review' ? <ReviewTab /> : null}
      {tab === 'vocabulario' ? <VocabularyTab /> : null}
      {tab === 'planejado' ? <PlannedTab /> : null}
    </Page>
  );
}
