import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Page } from '@/app/Shell';
import { availableLessons, useSnapshot } from '@/app/progress';
import { conceptName } from '@/content/concepts';
import type { Flashcard, Lesson } from '@/content/schema';
import { PracticeQuestion } from '@/features/assessment/PracticeQuestion';
import { cumulativePool, drawCumulative, dueCards, type PoolQuestion } from '@/learning/recommend';
import { isRetained, previewIntervals, type Rating } from '@/learning/srs';
import { focusPool } from '@/learning/adaptive/retrieval';
import { interleave } from '@/learning/adaptive/session';
import { useStore } from '@/storage/store';
import { Button, EmptyState, Kbd, Meter, PageHeader, Segmented } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';

type Mode = 'cartoes' | 'cumulativo';

const cardIndex = new Map<string, { card: Flashcard; lesson: Lesson }>(availableLessons.flatMap((lesson) => lesson.flashcards.map((card) => [`${lesson.id}/${card.id}`, { card, lesson }] as const)));

const RATINGS: { rating: Rating; label: string; key: string; tone: string }[] = [
  { rating: 'again', label: 'Errei', key: '1', tone: 'hover:border-danger/60 hover:text-danger' },
  { rating: 'hard', label: 'Difícil', key: '2', tone: 'hover:border-warn/60 hover:text-warn' },
  { rating: 'good', label: 'Bom', key: '3', tone: 'hover:border-ok/60 hover:text-ok' },
  { rating: 'easy', label: 'Fácil', key: '4', tone: 'hover:border-info/60 hover:text-info' },
];

const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

function Flashcards() {
  const cards = useStore((s) => s.cards);
  const reviewCard = useStore((s) => s.reviewCard);
  // A fila é fixada ao abrir a sessão; cartões errados voltam ao fim dela.
  const [queue, setQueue] = useState<string[]>(() => dueCards(useStore.getState().cards, Date.now()).map((c) => c.id).filter((id) => cardIndex.has(id)));
  const [initial] = useState(queue.length);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(0);

  const currentId = queue[0];
  const current = currentId ? cardIndex.get(currentId) : undefined;
  const state = currentId ? cards[currentId] : undefined;

  const rate = (rating: Rating) => {
    if (!currentId) return;
    reviewCard(currentId, rating);
    setQueue((q) => (rating === 'again' ? [...q.slice(1), q[0]] : q.slice(1)));
    if (rating !== 'again') setDone((d) => d + 1);
    setRevealed(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'BUTTON', 'A'].includes(e.target.tagName) && e.key === ' ') return;
      if (!currentId) return;
      if (!revealed && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed) {
        const r = RATINGS.find((x) => x.key === e.key);
        if (r) rate(r.rating);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const all = Object.values(cards).filter((c) => cardIndex.has(c.id));
  const upcoming = all.filter((c) => c.due > Date.now()).sort((a, b) => a.due - b.due);

  if (all.length === 0) {
    return (
      <EmptyState title="Nenhum cartão na fila ainda">
        Os cartões de uma aula entram na revisão quando você a percorre inteira (ou os adiciona no resumo da aula). Assim você só revisa o que já estudou.
      </EmptyState>
    );
  }

  if (!current || !state) {
    return (
      <div>
        <div className="rounded-lg border border-line bg-panel px-6 py-8 text-center">
          <p className="text-[1.05rem] font-medium text-fg">{initial > 0 ? `Sessão concluída: ${done} ${done === 1 ? 'cartão revisado' : 'cartões revisados'}.` : 'Nenhum cartão vencido agora.'}</p>
          <p className="mx-auto mt-1.5 max-w-md text-[0.9rem] text-muted">
            {upcoming.length ? `O próximo vence em ${dateFmt.format(upcoming[0].due)}. Revisar antes da hora não melhora a retenção.` : 'Não há cartões agendados.'}
          </p>
        </div>
        <dl className="mt-6 grid grid-cols-3 divide-x divide-line overflow-hidden rounded-lg border border-line bg-panel">
          {[
            ['Na fila', all.length],
            ['Retidos (≥ 7 dias)', all.filter(isRetained).length],
            ['Com lapsos', all.filter((c) => c.lapses > 0).length],
          ].map(([label, value]) => (
            <div key={label} className="px-4 py-3">
              <dt className="label">{label}</dt>
              <dd className="mt-1 font-mono text-[1.4rem] leading-none text-fg tabular">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    );
  }

  const intervals = previewIntervals(state);
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex items-center gap-3 text-[0.8rem] text-faint">
        <span className="tabular">
          {done} de {initial} · restam {queue.length}
        </span>
        <Meter value={initial ? done / initial : 0} label="Progresso da sessão" className="flex-1" />
      </div>
      <article className="rounded-lg border border-line-strong bg-panel">
        <p className="label border-b border-line px-5 py-2.5">
          <Link to={`/aula/${current.lesson.id}`} className="hover:text-fg">
            {current.lesson.title}
          </Link>
          <span className="mx-2" aria-hidden>
            ·
          </span>
          {current.card.concepts.map(conceptName).join(' · ')}
        </p>
        <div className="px-5 py-6">
          <p className="text-[1.12rem] leading-relaxed text-fg">
            <RichText>{current.card.front}</RichText>
          </p>
          {revealed ? (
            <p className="mt-5 border-t border-line pt-5 text-[1.02rem] leading-relaxed text-fg/90" role="status">
              <RichText>{current.card.back}</RichText>
            </p>
          ) : null}
        </div>
        <div className="border-t border-line px-5 py-3.5">
          {!revealed ? (
            <div className="flex items-center gap-3">
              <Button variant="primary" onClick={() => setRevealed(true)}>
                Mostrar resposta
              </Button>
              <span className="flex items-center gap-1.5 text-[0.78rem] text-faint">
                <Kbd>Espaço</Kbd> responda em voz alta ou mentalmente antes
              </span>
            </div>
          ) : (
            <div>
              <p className="mb-2 text-[0.82rem] text-muted">Quão bem você lembrou, antes de ver a resposta?</p>
              <div className="grid grid-cols-4 gap-2">
                {RATINGS.map((r) => (
                  <button key={r.rating} type="button" onClick={() => rate(r.rating)} className={`rounded-md border border-line-strong bg-raised px-2 py-2 text-center transition-colors ${r.tone}`}>
                    <span className="block text-[0.9rem] font-medium text-fg">{r.label}</span>
                    <span className="mt-0.5 block font-mono text-2xs text-faint tabular">
                      {intervals[r.rating]} · tecla {r.key}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </article>
      <p className="mt-3 text-[0.8rem] leading-relaxed text-faint">
        “Errei” traz o cartão de volta nesta sessão e em 10 minutos. Os demais espaçam a próxima revisão pelo intervalo indicado (variante do algoritmo SM-2).
      </p>
    </div>
  );
}

const SET_SIZE = 8;

function Cumulative({ focus }: { focus: string[] }) {
  const snapshot = useSnapshot(useMemo(() => Date.now(), []));
  const logCumulative = useStore((s) => s.logCumulative);
  const [set, setSet] = useState<PoolQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);

  // O conjunto é fixado ao iniciar; responder não reembaralha o que já está na tela.
  const pool = useMemo(() => focusPool(cumulativePool(snapshot), focus, snapshot.attempts, snapshot.now), [snapshot, focus]);
  const lessonsInPool = new Set(pool.map((p) => p.lessonId)).size;

  const start = () => {
    // Intercala as aulas: duas questões seguidas da mesma aula só quando não há alternativa.
    setSet(interleave(drawCumulative(pool, SET_SIZE, Math.floor(Math.random() * 1e9) + 1), (q) => q.lessonId));
    setIndex(0);
    setResults([]);
  };

  if (pool.length === 0 && focus.length) {
    return (
      <EmptyState title="Nenhuma questão disponível para estes conceitos">
        As questões de um conceito entram aqui depois que a aula que o avalia foi percorrida; as da avaliação de domínio, só depois que a aula foi dominada.
      </EmptyState>
    );
  }

  if (pool.length === 0) {
    return (
      <EmptyState title="A prática cumulativa abre depois da primeira aula estudada">
        Ela mistura questões de todas as aulas que você já percorreu e dá mais peso ao que você errou, ao que não vê há mais tempo e aos conceitos frágeis.
      </EmptyState>
    );
  }

  if (!set) {
    return (
      <div className="max-w-2xl rounded-lg border border-line bg-panel p-5">
        <p className="text-[0.97rem] leading-relaxed text-fg/90">
          Um conjunto de até {SET_SIZE} questões sorteadas entre {pool.length} disponíveis, de {lessonsInPool} {lessonsInPool === 1 ? 'aula estudada' : 'aulas estudadas'}. O sorteio favorece o que você errou por último, o que não responde há mais tempo e os conceitos com
          aproveitamento baixo.
        </p>
        <p className="mt-2 text-[0.86rem] text-muted">Questões da avaliação de domínio só entram aqui depois que a aula correspondente foi dominada.</p>
        <Button variant="primary" className="mt-4" onClick={start}>
          Iniciar prática cumulativa
        </Button>
      </div>
    );
  }

  if (index >= set.length) {
    const correct = results.filter(Boolean).length;
    return (
      <div className="max-w-2xl rounded-lg border border-line bg-panel p-5" role="status">
        <p className="label">Conjunto concluído</p>
        <p className="mt-1 font-mono text-[1.8rem] leading-none text-fg tabular">
          {correct}/{set.length}
        </p>
        <p className="mt-2 text-[0.92rem] text-muted">As respostas atualizaram a força dos conceitos envolvidos. Veja o efeito no mapa de conceitos.</p>
        <div className="mt-4 flex gap-2">
          <Button variant="primary" onClick={start}>
            Outro conjunto
          </Button>
          <Link to="/mapa" className="inline-flex h-9 items-center rounded-sm border border-line-strong bg-raised px-3.5 text-[0.875rem] text-fg hover:bg-hover">
            Abrir o mapa
          </Link>
        </div>
      </div>
    );
  }

  const item = set[index];
  const answered = results.length > index;
  return (
    <div className="max-w-3xl">
      <div className="mb-3 flex items-center gap-3 text-[0.8rem] text-faint">
        <span className="tabular">
          Questão {index + 1} de {set.length}
        </span>
        <Meter value={results.length / set.length} label="Progresso do conjunto" className="flex-1" />
        <Link to={`/aula/${item.lessonId}`} className="hover:text-fg">
          {item.lessonTitle}
        </Link>
      </div>
      <PracticeQuestion
        key={item.globalId}
        question={item.question}
        allowRetry={false}
        onGraded={(g) => {
          logCumulative([{ lessonId: item.lessonId, questionId: item.globalId, concepts: item.question.concepts, score: g.score, correct: g.correct, context: 'cumulative' }]);
          setResults((r) => [...r, g.correct]);
        }}
      />
      <div className="mt-4">
        <Button variant="primary" disabled={!answered} onClick={() => setIndex((i) => i + 1)}>
          {index === set.length - 1 ? 'Ver resultado' : 'Próxima questão'}
        </Button>
      </div>
    </div>
  );
}

function FocusBanner({ focus }: { focus: string[] }) {
  return (
    <p className="mb-4 max-w-3xl rounded-md border border-line bg-panel px-4 py-2.5 text-[0.88rem] text-muted" role="note">
      Recuperação dirigida: <span className="text-fg">{focus.map(conceptName).join(', ')}</span>. Questões acertadas nas últimas 24 horas ficam de fora enquanto houver outras.{' '}
      <Link to="/aprendizado" className="link">
        Voltar ao aprendizado adaptativo
      </Link>
    </p>
  );
}

export default function ReviewPage() {
  const [params, setParams] = useSearchParams();
  const mode: Mode = params.get('modo') === 'cumulativo' ? 'cumulativo' : 'cartoes';
  const focusParam = params.get('conceitos') ?? '';
  const focus = useMemo(() => focusParam.split(',').filter((id) => id && conceptName(id) !== id), [focusParam]);
  return (
    <Page>
      <PageHeader
        eyebrow="Retenção"
        title="Revisão"
        actions={
          <Segmented<Mode>
            label="Modo de revisão"
            size="md"
            value={mode}
            onChange={(m) => setParams(m === 'cartoes' ? {} : { modo: m }, { replace: true })}
            options={[
              { value: 'cartoes', label: 'Cartões' },
              { value: 'cumulativo', label: 'Prática cumulativa' },
            ]}
          />
        }
      >
        Repetição espaçada para não esquecer, e prática cumulativa para misturar aulas — recuperar da memória, não reler.
      </PageHeader>
      {mode === 'cumulativo' && focus.length ? <FocusBanner focus={focus} /> : null}
      {mode === 'cartoes' ? <Flashcards /> : <Cumulative key={focusParam} focus={focus} />}
    </Page>
  );
}
