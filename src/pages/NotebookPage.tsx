import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { Page } from '@/app/Shell';
import { availableLessons, producedLesson } from '@/app/progress';
import { formatDuration } from '@/learning/recommend';
import { useStore, type Favorite } from '@/storage/store';
import { EmptyState, PageHeader } from '@/ui/primitives';

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });
const dayFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });

const KIND_LABEL: Record<Favorite['kind'], string> = { lesson: 'Aula', section: 'Seção', term: 'Termo', lab: 'Laboratório' };

function noteTitle(key: string): { title: string; to: string } {
  if (key.startsWith('lesson:')) {
    const lesson = producedLesson(key.slice(7));
    return { title: lesson?.title ?? key.slice(7), to: `/aula/${key.slice(7)}` };
  }
  return { title: key, to: '/' };
}

export default function NotebookPage() {
  const notes = useStore((s) => s.notes);
  const favorites = useStore((s) => s.favorites);
  const history = useStore((s) => s.history);
  const setNote = useStore((s) => s.setNote);
  const toggleFavorite = useStore((s) => s.toggleFavorite);

  const noteList = useMemo(() => Object.entries(notes).sort(([, a], [, b]) => b.updatedAt - a.updatedAt), [notes]);
  const favoriteList = useMemo(() => Object.entries(favorites).sort(([, a], [, b]) => b.at - a.at), [favorites]);
  const days = useMemo(
    () =>
      Object.entries(history)
        .filter(([, d]) => d.ms > 0 || d.questions > 0 || d.reviews > 0)
        .sort(([a], [b]) => b.localeCompare(a)),
    [history],
  );
  const totalMs = days.reduce((sum, [, d]) => sum + d.ms, 0);

  return (
    <Page>
      <PageHeader eyebrow="Seus registros" title="Caderno">
        Anotações, favoritos e o histórico de estudo. Tudo fica apenas neste navegador; exporte em Configurações para guardar uma cópia.
      </PageHeader>

      <section aria-labelledby="notas-h" className="mb-12">
        <h2 id="notas-h" className="mb-3 text-[1.05rem] font-semibold text-fg">
          Anotações <span className="ml-1 font-mono text-[0.8rem] font-normal text-faint tabular">{noteList.length}</span>
        </h2>
        {noteList.length === 0 ? (
          <EmptyState title="Nenhuma anotação ainda">Abra uma aula e use “Anotações” no cabeçalho. Escrever com as próprias palavras é parte do estudo.</EmptyState>
        ) : (
          <ul className="space-y-4">
            {noteList.map(([key, note]) => {
              const { title, to } = noteTitle(key);
              return (
                <li key={key} className="rounded-lg border border-line bg-panel">
                  <div className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-2">
                    <Link to={to} className="text-[0.95rem] font-medium text-fg hover:text-accent">
                      {title}
                    </Link>
                    <span className="text-[0.76rem] text-faint">editada em {dateTime.format(note.updatedAt)}</span>
                  </div>
                  <textarea
                    value={note.text}
                    onChange={(e) => setNote(key, e.target.value)}
                    rows={Math.min(14, Math.max(3, note.text.split('\n').length + 1))}
                    aria-label={`Anotação: ${title}`}
                    className="block w-full resize-y bg-transparent px-4 py-3 text-[0.92rem] leading-relaxed text-fg outline-none"
                  />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="fav-h" className="mb-12">
        <h2 id="fav-h" className="mb-3 text-[1.05rem] font-semibold text-fg">
          Favoritos <span className="ml-1 font-mono text-[0.8rem] font-normal text-faint tabular">{favoriteList.length}</span>
        </h2>
        {favoriteList.length === 0 ? (
          <EmptyState title="Nenhum favorito ainda">Marque aulas e termos do glossário com a estrela para reuni-los aqui.</EmptyState>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">
            {favoriteList.map(([key, fav]) => (
              <li key={key} className="flex items-center gap-3 px-4 py-2.5">
                <span className="label w-20 shrink-0">{KIND_LABEL[fav.kind]}</span>
                <Link to={fav.to} className="min-w-0 flex-1 truncate text-[0.93rem] text-fg hover:text-accent">
                  {fav.label}
                  {fav.context ? <span className="ml-2 text-[0.8rem] text-faint">{fav.context}</span> : null}
                </Link>
                <button type="button" onClick={() => toggleFavorite(key, fav)} aria-label={`Remover ${fav.label} dos favoritos`} className="rounded-xs p-1.5 text-accent hover:bg-hover">
                  <Star size={14} className="fill-accent" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="hist-h">
        <h2 id="hist-h" className="mb-3 text-[1.05rem] font-semibold text-fg">
          Histórico de estudo {days.length ? <span className="ml-1 text-[0.82rem] font-normal text-faint">{formatDuration(totalMs)} em {days.length} {days.length === 1 ? 'dia' : 'dias'}</span> : null}
        </h2>
        {days.length === 0 ? (
          <EmptyState title="Nenhum dia de estudo registrado">O tempo é contado apenas com a aba visível e interação recente.</EmptyState>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-line bg-panel">
            <table className="w-full border-collapse text-left text-[0.88rem]">
              <thead>
                <tr className="border-b border-line">
                  {['Dia', 'Tempo ativo', 'Questões', 'Revisões', 'Aulas'].map((h) => (
                    <th key={h} scope="col" className="px-4 py-2 font-mono text-2xs font-medium tracking-wide text-faint uppercase">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {days.slice(0, 60).map(([key, d]) => (
                  <tr key={key} className="border-b border-line last:border-0">
                    <th scope="row" className="px-4 py-2 font-normal whitespace-nowrap text-fg">
                      {dayFmt.format(new Date(`${key}T12:00:00`))}
                    </th>
                    <td className="px-4 py-2 text-fg/90 tabular">{formatDuration(d.ms)}</td>
                    <td className="px-4 py-2 text-fg/90 tabular">{d.questions}</td>
                    <td className="px-4 py-2 text-fg/90 tabular">{d.reviews}</td>
                    <td className="px-4 py-2 text-muted">
                      {Object.entries(d.byLesson)
                        .sort(([, a], [, b]) => b - a)
                        .map(([id, ms]) => `${availableLessons.find((l) => l.id === id)?.title ?? id} (${formatDuration(ms)})`)
                        .join(' · ') || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Page>
  );
}
