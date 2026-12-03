import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Clock, ExternalLink, NotebookPen, Star, X } from 'lucide-react';
import { availableLessons, isProduced, levelLabel, producedLesson, useEvidence, useLevel, useLevels } from '@/app/progress';
import { baseline } from '@/content/baseline';
import { areaById, layerLabel, layerOrder, recommendedPath, stubById, tierLabel } from '@/content/curriculum';
import type { Lesson, Section, SectionKind } from '@/content/schema';
import { MasteryAssessment } from '@/features/assessment/MasteryAssessment';
import { levelRank, MASTERY_THRESHOLD } from '@/learning/mastery';
import { formatDuration } from '@/learning/recommend';
import { useStore } from '@/storage/store';
import { Badge, Button, Meter } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { BlockView, isWide } from './Blocks';
import { useActiveAnchor, useSectionSeen, useStudyTimer } from './hooks';
import { Challenges, Comprehension, Exercises, FieldTasks, Mistakes } from './Practice';

const KIND_LABEL: Record<SectionKind, string> = {
  problem: 'Problema',
  intuition: 'Intuição',
  model: 'Modelo mental',
  lab: 'Laboratório',
  deep: 'Aprofundamento',
  cpp: 'C++ padrão',
  unreal: 'Unreal Engine',
  blueprint: 'Blueprint',
  cost: 'Custos',
  debug: 'Investigação',
  industry: 'Indústria',
};

const READING = 'mx-auto w-full max-w-[44rem]';
const WIDE = 'mx-auto w-full max-w-[66rem]';

function SectionView({ lesson, section, index, seen }: { lesson: Lesson; section: Section; index: number; seen: boolean }) {
  const markSectionSeen = useStore((s) => s.markSectionSeen);
  const { startRef, endRef } = useSectionSeen(() => markSectionSeen(lesson.id, section.id), !seen);
  return (
    <section id={section.id} aria-labelledby={`${section.id}-h`} className="scroll-mt-20 border-t border-line pt-10 pb-4">
      <div ref={startRef} className="h-px" aria-hidden />
      <div className={READING}>
        <p className="label flex items-center gap-2">
          <span className="tabular">{String(index + 1).padStart(2, '0')}</span>
          <span className="text-muted">{KIND_LABEL[section.kind]}</span>
          {seen ? (
            <span className="flex items-center gap-1 text-ok normal-case">
              <Check size={11} aria-hidden /> percorrida
            </span>
          ) : null}
        </p>
        <h2 id={`${section.id}-h`} className="mt-1.5 text-[1.5rem] leading-snug font-semibold tracking-[-0.012em] text-fg">
          {section.title}
        </h2>
      </div>
      <div className="prose-lesson !max-w-none">
        {section.blocks.map((block, i) => (
          <div key={i} className={isWide(block) ? WIDE : READING}>
            <BlockView block={block} lesson={lesson} figureId={`${section.id}-${i}`} />
          </div>
        ))}
      </div>
      <div ref={endRef} className="h-px" aria-hidden />
    </section>
  );
}

function PracticeSection({ id, title, eyebrow, intro, wide = true, children }: { id: string; title: string; eyebrow: string; intro?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-20 border-t border-line pt-10 pb-4">
      <div className={wide ? WIDE : READING}>
        <p className="label">{eyebrow}</p>
        <h2 id={`${id}-h`} className="mt-1.5 text-[1.5rem] leading-snug font-semibold tracking-[-0.012em] text-fg">
          {title}
        </h2>
        {intro ? <p className="mt-2 mb-5 max-w-[44rem] text-[0.98rem] leading-relaxed text-muted">{intro}</p> : <div className="h-5" />}
        {children}
      </div>
    </section>
  );
}

function EvidencePanel({ lesson }: { lesson: Lesson }) {
  const e = useEvidence(lesson);
  const rows = [
    { key: 'studied', label: 'Estudada', item: e.studied, href: '' },
    { key: 'understood', label: 'Compreendida', item: e.understood, href: '#compreensao' },
    { key: 'practiced', label: 'Praticada', item: e.practiced, href: '#pratica' },
    { key: 'mastered', label: 'Dominada', item: e.mastered, href: '#dominio' },
  ] as const;
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {rows.map((row) => (
        <div key={row.key}>
          <dt className="flex items-center justify-between gap-2 text-[0.84rem]">
            <span className={`flex items-center gap-1.5 font-medium ${row.item.done ? (row.key === 'mastered' ? 'text-ok' : 'text-accent') : 'text-fg'}`}>
              {row.item.done ? <Check size={13} aria-hidden /> : null}
              {row.href ? (
                <a href={row.href} className="hover:underline">
                  {row.label}
                </a>
              ) : (
                row.label
              )}
            </span>
          </dt>
          <dd className="mt-1">
            <Meter value={row.item.value} tone={row.key === 'mastered' && row.item.done ? 'ok' : 'accent'} label={row.label} />
            <p className="mt-1 text-[0.78rem] leading-snug text-faint">{row.item.detail}</p>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function NotesPanel({ lesson, onClose }: { lesson: Lesson; onClose: () => void }) {
  const key = `lesson:${lesson.id}`;
  const note = useStore((s) => s.notes[key]);
  const setNote = useStore((s) => s.setNote);
  return (
    <aside aria-label="Anotações da aula" className="fixed right-4 bottom-4 z-30 flex w-[min(26rem,calc(100vw-2rem))] flex-col rounded-lg border border-line-strong bg-raised shadow-2xl shadow-black/50">
      <div className="flex items-center justify-between border-b border-line px-3.5 py-2">
        <p className="label text-muted">Anotações — {lesson.title}</p>
        <button type="button" onClick={onClose} aria-label="Fechar anotações" className="rounded-xs p-1 text-muted hover:bg-hover hover:text-fg">
          <X size={14} />
        </button>
      </div>
      <textarea
        autoFocus
        value={note?.text ?? ''}
        onChange={(e) => setNote(key, e.target.value)}
        rows={10}
        placeholder="Escreva com suas palavras: o que ficou claro, o que ainda confunde, o que testar na Unreal."
        className="block w-full resize-y bg-transparent px-3.5 py-3 text-[0.9rem] leading-relaxed text-fg outline-none placeholder:text-faint"
      />
      <p className="border-t border-line px-3.5 py-1.5 text-2xs text-faint">Salvo automaticamente neste navegador. Todas as anotações ficam no Caderno.</p>
    </aside>
  );
}

function Toc({ lesson, seen }: { lesson: Lesson; seen: Set<string> }) {
  const practice = [
    { id: 'erros', label: 'Erros comuns' },
    { id: 'compreensao', label: 'Compreensão' },
    { id: 'pratica', label: 'Prática' },
    { id: 'dominio', label: 'Avaliação de domínio' },
    { id: 'resumo', label: 'Resumo e referências' },
  ];
  const ids = useMemo(() => [...lesson.sections.map((s) => s.id), ...practice.map((p) => p.id)], [lesson]); // eslint-disable-line react-hooks/exhaustive-deps
  const active = useActiveAnchor(ids);
  const item = (id: string, label: string, mark?: ReactNode) => (
    <li key={id}>
      <a
        href={`#${id}`}
        aria-current={active === id ? 'location' : undefined}
        className={`flex items-start gap-2 border-l py-1 pl-3 text-[0.8rem] leading-snug transition-colors ${
          active === id ? 'border-accent text-fg' : 'border-line text-faint hover:text-muted'
        }`}
      >
        <span className="min-w-0 flex-1">{label}</span>
        {mark}
      </a>
    </li>
  );
  return (
    <nav aria-label="Nesta aula" className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-2 pb-6">
      <p className="label mb-2">Nesta aula</p>
      <ol>{lesson.sections.map((s) => item(s.id, s.title, seen.has(s.id) ? <Check size={11} className="mt-0.5 shrink-0 text-ok" aria-label="percorrida" /> : null))}</ol>
      <p className="label mt-4 mb-2">Prática e avaliação</p>
      <ol>{practice.map((p) => item(p.id, p.label))}</ol>
    </nav>
  );
}

function ProducedLesson({ lesson }: { lesson: Lesson }) {
  const progress = useStore((s) => s.lessons[lesson.id]);
  const favorite = useStore((s) => Boolean(s.favorites[`lesson:${lesson.id}`]));
  const hasNote = useStore((s) => Boolean(s.notes[`lesson:${lesson.id}`]));
  const toggleFavorite = useStore((s) => s.toggleFavorite);
  const visitLesson = useStore((s) => s.visitLesson);
  const unlockCards = useStore((s) => s.unlockCards);
  const cardsUnlocked = useStore((s) => lesson.flashcards.some((f) => s.cards[`${lesson.id}/${f.id}`]));
  const level = useLevel(lesson);
  const levels = useLevels();
  const evidence = useEvidence(lesson);
  const [notesOpen, setNotesOpen] = useState(false);
  useStudyTimer(lesson.id);

  useEffect(() => {
    visitLesson(lesson.id);
    document.title = `${lesson.title} — Cerne`;
    return () => {
      document.title = 'Cerne';
    };
  }, [lesson, visitLesson]);

  // Os cartões de revisão são liberados quando a aula foi inteiramente percorrida.
  useEffect(() => {
    if (evidence.studied.done) unlockCards(lesson);
  }, [evidence.studied.done, lesson, unlockCards]);

  const area = areaById.get(lesson.areaId);
  const seen = useMemo(() => new Set(progress?.sectionsSeen ?? []), [progress?.sectionsSeen]);
  const position = recommendedPath.indexOf(lesson.id);
  const previous = producedLesson(recommendedPath[position - 1]);
  const next = producedLesson(recommendedPath[position + 1]);
  const required = lesson.unrealTasks.filter((t) => !t.optional).length;

  return (
    <div className="px-4 pb-24 sm:px-8">
      <div className="mx-auto grid max-w-[84rem] gap-10 xl:grid-cols-[minmax(0,1fr)_13.5rem]">
        <article className="min-w-0">
          <header className={`${WIDE} pt-9 pb-9`}>
            <p className="label">
              <Link to={`/trilha#${lesson.areaId}`} className="hover:text-fg">
                Área {area?.number} · {area?.title}
              </Link>
            </p>
            <h1 className="mt-2 max-w-[44rem] text-[2.05rem] leading-[1.15] font-semibold tracking-[-0.02em] text-fg">{lesson.title}</h1>
            <p className="mt-2.5 max-w-[44rem] text-[1.08rem] leading-relaxed text-muted">{lesson.subtitle}</p>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.84rem] text-muted">
              <Badge tone={level === 'mastered' ? 'ok' : level === 'none' ? 'neutral' : 'accent'}>{levelLabel[level]}</Badge>
              <span>Nível {tierLabel[lesson.tier].toLowerCase()}</span>
              <span className="flex items-center gap-1.5">
                <Clock size={13} aria-hidden /> cerca de {lesson.duration} min de estudo ativo
              </span>
              {(progress?.timeMs ?? 0) >= 60_000 ? <span className="text-faint">você já estudou {formatDuration(progress?.timeMs ?? 0)}</span> : null}
              <span className="ml-auto flex gap-1">
                <Button size="sm" variant="ghost" aria-pressed={favorite} onClick={() => toggleFavorite(`lesson:${lesson.id}`, { kind: 'lesson', to: `/aula/${lesson.id}`, label: lesson.title })}>
                  <Star size={13} className={favorite ? 'fill-accent text-accent' : ''} aria-hidden /> {favorite ? 'Favorita' : 'Favoritar'}
                </Button>
                <Button size="sm" variant="ghost" aria-pressed={notesOpen} onClick={() => setNotesOpen((o) => !o)}>
                  <NotebookPen size={13} className={hasNote ? 'text-accent' : ''} aria-hidden /> Anotações
                </Button>
              </span>
            </div>

            <div className="mt-7 grid gap-x-10 gap-y-7 border-t border-line pt-6 lg:grid-cols-[1.25fr_1fr]">
              <div>
                <p className="label mb-2">Ao final você consegue</p>
                <ul className="space-y-1.5 text-[0.95rem] leading-relaxed text-fg/90">
                  {lesson.objectives.map((objective, i) => (
                    <li key={i} className="flex gap-2.5">
                      <span className="mt-[0.6rem] h-1 w-1 shrink-0 rounded-full bg-accent" aria-hidden />
                      <span>
                        <RichText>{objective}</RichText>
                      </span>
                    </li>
                  ))}
                </ul>

                <p className="label mt-6 mb-2">Pré-requisitos</p>
                <ul className="space-y-1.5 text-[0.92rem] leading-relaxed">
                  {lesson.prerequisites.length === 0 ? <li className="text-muted">Nenhum: esta é a porta de entrada da formação.</li> : null}
                  {lesson.prerequisites.map((p, i) => {
                    const target = p.lessonId && isProduced(p.lessonId) ? producedLesson(p.lessonId) : undefined;
                    const met = target ? levelRank[levels[target.id] ?? 'none'] >= levelRank.studied : undefined;
                    return (
                      <li key={i} className="flex flex-wrap items-baseline gap-x-2 text-fg/90">
                        {target ? (
                          <Link to={`/aula/${target.id}`} className="link">
                            {target.title}
                          </Link>
                        ) : null}
                        {met !== undefined ? <span className={`font-mono text-2xs ${met ? 'text-ok' : 'text-warn'}`}>{met ? 'estudada' : 'ainda não estudada'}</span> : null}
                        <span className="basis-full text-muted">
                          <RichText>{p.text}</RichText>
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <p className="label mt-6 mb-2">Camadas de profundidade cobertas</p>
                <ul className="flex flex-wrap gap-1.5">
                  {layerOrder
                    .filter((l) => lesson.layers.includes(l))
                    .map((l) => (
                      <li key={l} title={layerLabel[l].long} className="rounded-xs border border-line px-1.5 py-0.5 font-mono text-2xs text-muted">
                        {layerOrder.indexOf(l) + 1} · {layerLabel[l].short}
                      </li>
                    ))}
                </ul>
              </div>

              <div>
                <p className="label mb-3">Evidências de domínio</p>
                <EvidencePanel lesson={lesson} />
                <p className="mt-3 text-[0.8rem] leading-relaxed text-faint">Abrir ou ler a aula não gera domínio. Cada evidência tem a sua fonte e é registrada separadamente.</p>
                {!evidence.studied.done && !progress?.masteryAttempts.length ? (
                  <p className="mt-3 border-l-2 border-accent pl-3 text-[0.86rem] leading-relaxed text-fg/90">
                    Já domina este assunto?{' '}
                    <a href="#dominio" className="link">
                      Faça o diagnóstico
                    </a>{' '}
                    — com {Math.round(MASTERY_THRESHOLD * 100)}% ou mais você avança sem estudar a aula.
                  </p>
                ) : null}
              </div>
            </div>
          </header>

          {lesson.sections.map((section, i) => (
            <SectionView key={section.id} lesson={lesson} section={section} index={i} seen={seen.has(section.id)} />
          ))}

          <PracticeSection id="erros" eyebrow="Diagnóstico" title="Erros comuns e suas causas" intro="Cada erro pelo sintoma que você verá na tela, a causa real e a correção. Reconhecer o sintoma é metade da investigação.">
            <Mistakes mistakes={lesson.mistakes} />
          </PracticeSection>

          <PracticeSection
            id="compreensao"
            eyebrow="Evidência: compreendida"
            title="Exercícios de compreensão"
            intro={`${lesson.comprehension.length} questões com correção imediata e explicação. A aula conta como compreendida com todas respondidas e ao menos 80% de aproveitamento; vale a última resposta de cada uma.`}
          >
            <Comprehension lesson={lesson} />
          </PracticeSection>

          <PracticeSection
            id="pratica"
            eyebrow="Evidência: praticada"
            title="Prática"
            intro={`${lesson.exercises.length} exercícios de programação e ${required} ${required === 1 ? 'prática de campo obrigatória' : 'práticas de campo obrigatórias'}. Escreva o código você mesmo: nada aqui deve ser resolvido pedindo a uma IA.`}
          >
            <h3 className="mb-1 text-[1.12rem] font-semibold text-fg">Exercícios de programação</h3>
            <p className="mb-4 max-w-[44rem] text-[0.9rem] text-muted">
              Os exercícios de C++ padrão podem ser compilados e executados de verdade: ao clicar em “Compilar e executar”, o código do editor é enviado ao Compiler Explorer (godbolt.org). Nenhum resultado é simulado.
            </p>
            <Exercises lesson={lesson} />

            <h3 className="mt-10 mb-1 text-[1.12rem] font-semibold text-fg">Práticas de campo</h3>
            <p className="mb-4 max-w-[44rem] text-[0.9rem] text-muted">Feitas fora da plataforma, na Unreal Engine {baseline.unreal.version} ou no compilador da sua máquina. A plataforma não as executa: você registra o que observou.</p>
            <FieldTasks lesson={lesson} />

            <h3 className="mt-10 mb-4 text-[1.12rem] font-semibold text-fg">Desafios</h3>
            <Challenges challenges={lesson.challenges} />
          </PracticeSection>

          <PracticeSection id="dominio" eyebrow="Evidência: dominada" title="Avaliação de domínio">
            <MasteryAssessment lesson={lesson} studied={evidence.studied.done} />
          </PracticeSection>

          <PracticeSection id="resumo" eyebrow="Revisão" title="Resumo e referências" wide={false}>
            <ol className="space-y-2.5 text-[1rem] leading-relaxed text-fg/90">
              {lesson.summary.map((item, i) => (
                <li key={i} className="flex gap-3">
                  <span className="mt-1 font-mono text-[0.75rem] text-faint tabular">{String(i + 1).padStart(2, '0')}</span>
                  <span>
                    <RichText>{item}</RichText>
                  </span>
                </li>
              ))}
            </ol>

            <div className="mt-7 rounded-md border border-line bg-panel px-4 py-3.5">
              <p className="label mb-1">Repetição espaçada</p>
              {cardsUnlocked ? (
                <p className="text-[0.92rem] text-fg/90">
                  Os {lesson.flashcards.length} cartões desta aula estão na sua{' '}
                  <Link to="/revisao" className="link">
                    fila de revisão
                  </Link>
                  .
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="min-w-0 flex-1 text-[0.92rem] text-fg/90">
                    {lesson.flashcards.length} cartões entram na revisão quando você percorre todas as seções. Para adiantar, adicione-os agora.
                  </p>
                  <Button size="sm" onClick={() => unlockCards(lesson)}>
                    Adicionar à revisão
                  </Button>
                </div>
              )}
            </div>

            <h3 className="mt-9 mb-3 text-[1.12rem] font-semibold text-fg">Referências oficiais</h3>
            <ul className="space-y-2.5">
              {lesson.references.map((ref) => (
                <li key={ref.url} className="text-[0.93rem] leading-snug">
                  <a href={ref.url} target="_blank" rel="noreferrer noopener" className="link inline-flex items-baseline gap-1.5">
                    {ref.title} <ExternalLink size={11} className="shrink-0 self-center" aria-hidden />
                  </a>
                  <span className="ml-2 font-mono text-2xs text-faint">{ref.source}</span>
                  {ref.note ? <p className="mt-0.5 text-[0.84rem] text-muted"><RichText plain>{ref.note}</RichText></p> : null}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[0.8rem] text-faint">
              Conteúdo de Unreal verificado contra a versão {baseline.unreal.hotfix} em {baseline.unreal.verifiedOn}. Os links da Epic estão fixados nessa versão.
            </p>

            <nav aria-label="Aulas vizinhas" className="mt-10 grid gap-3 border-t border-line pt-6 sm:grid-cols-2">
              {previous ? (
                <Link to={`/aula/${previous.id}`} className="group rounded-md border border-line px-4 py-3 hover:border-line-strong">
                  <span className="label flex items-center gap-1.5">
                    <ArrowLeft size={11} aria-hidden /> Anterior na trilha
                  </span>
                  <span className="mt-1 block text-[0.95rem] text-fg">{previous.title}</span>
                </Link>
              ) : (
                <span />
              )}
              {next ? (
                <Link to={`/aula/${next.id}`} className="group rounded-md border border-line px-4 py-3 text-right hover:border-line-strong">
                  <span className="label flex items-center justify-end gap-1.5">
                    Próxima na trilha <ArrowRight size={11} aria-hidden />
                  </span>
                  <span className="mt-1 block text-[0.95rem] text-fg">{next.title}</span>
                </Link>
              ) : (
                <Link to="/trilha" className="rounded-md border border-line px-4 py-3 text-right hover:border-line-strong">
                  <span className="label">Fim das aulas produzidas</span>
                  <span className="mt-1 block text-[0.95rem] text-fg">Ver o que está planejado na trilha</span>
                </Link>
              )}
            </nav>
          </PracticeSection>
        </article>

        <div className="hidden pt-10 xl:block">
          <Toc lesson={lesson} seen={seen} />
        </div>
      </div>
      {notesOpen ? <NotesPanel lesson={lesson} onClose={() => setNotesOpen(false)} /> : null}
    </div>
  );
}

function PlannedLesson({ lessonId }: { lessonId: string }) {
  const stub = stubById.get(lessonId);
  if (!stub) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <p className="label mb-2">Aula não encontrada</p>
        <h1 className="text-[1.5rem] font-semibold text-fg">Não existe aula com o identificador “{lessonId}”.</h1>
        <Link to="/trilha" className="link mt-4 inline-block">
          Ver a trilha completa
        </Link>
      </div>
    );
  }
  const area = areaById.get(stub.areaId);
  return (
    <div className="mx-auto max-w-3xl px-6 py-14">
      <p className="label">
        <Link to={`/trilha#${stub.areaId}`} className="hover:text-fg">
          Área {area?.number} · {area?.title}
        </Link>
      </p>
      <h1 className="mt-2 text-[1.9rem] leading-tight font-semibold tracking-[-0.02em] text-fg">{stub.title}</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        <Badge tone="warn">Planejada · conteúdo ainda não produzido</Badge>
        <Badge>Nível {tierLabel[stub.tier].toLowerCase()}</Badge>
      </div>
      <p className="mt-6 text-[1.02rem] leading-relaxed text-fg/90">
        Esta aula faz parte do currículo permanente, mas ainda não foi escrita. Não há texto, laboratório nem exercícios para ela — o que existe é o compromisso abaixo.
      </p>
      <dl className="mt-6 space-y-5 border-t border-line pt-6 text-[0.95rem] leading-relaxed">
        <div>
          <dt className="label mb-1">Resultado esperado</dt>
          <dd className="text-fg/90">{stub.outcome}</dd>
        </div>
        <div>
          <dt className="label mb-1">Camadas de profundidade previstas</dt>
          <dd className="flex flex-wrap gap-1.5">
            {stub.layers.map((l) => (
              <span key={l} className="rounded-xs border border-line px-1.5 py-0.5 font-mono text-2xs text-muted" title={layerLabel[l].long}>
                {layerOrder.indexOf(l) + 1} · {layerLabel[l].short}
              </span>
            ))}
          </dd>
        </div>
        {stub.requires?.length ? (
          <div>
            <dt className="label mb-1">Pré-requisitos</dt>
            <dd>
              <ul className="space-y-1">
                {stub.requires.map((id) => (
                  <li key={id}>
                    <Link to={`/aula/${id}`} className="link">
                      {stubById.get(id)?.title ?? id}
                    </Link>
                    <span className="ml-2 font-mono text-2xs text-faint">{isProduced(id) ? 'disponível' : 'planejada'}</span>
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        ) : null}
        {stub.lab ? (
          <div>
            <dt className="label mb-1">Laboratório previsto</dt>
            <dd className="text-fg/90">{stub.lab}</dd>
          </div>
        ) : null}
      </dl>
      <p className="mt-8 text-[0.9rem] text-muted">
        Enquanto isso, as {availableLessons.length} aulas já produzidas estão na{' '}
        <Link to="/trilha" className="link">
          trilha
        </Link>
        .
      </p>
    </div>
  );
}

export default function LessonPage() {
  const { lessonId = '' } = useParams();
  const lesson = producedLesson(lessonId);
  return lesson ? <ProducedLesson key={lesson.id} lesson={lesson} /> : <PlannedLesson lessonId={lessonId} />;
}
