import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Search, Star } from 'lucide-react';
import { Page } from '@/app/Shell';
import { normalize } from '@/app/searchIndex';
import { glossaryTerms, getTerm, type IndexedTerm } from '@/content/glossary';
import { useStore } from '@/storage/store';
import { plainText } from '@/ui/inline';
import { EmptyState, PageHeader, Toggle } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';

function TermEntry({ term, highlighted }: { term: IndexedTerm; highlighted: boolean }) {
  const favorite = useStore((s) => Boolean(s.favorites[`term:${term.id}`]));
  const toggleFavorite = useStore((s) => s.toggleFavorite);
  return (
    <li id={term.id} className={`scroll-mt-24 border-b border-line py-4 pr-2 pl-3 transition-colors ${highlighted ? 'border-l-2 border-l-accent bg-accent-soft/40' : 'border-l-2 border-l-transparent'}`}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="flex flex-wrap items-baseline gap-x-2.5">
            <span className="font-mono text-[0.98rem] font-medium text-fg" lang="en">
              {term.term}
            </span>
            {term.pt ? <span className="text-[0.86rem] text-muted">{term.pt}</span> : null}
            {term.aliases?.length ? <span className="text-[0.78rem] text-faint">também: {term.aliases.join(', ')}</span> : null}
          </h3>
          <p className="mt-1 max-w-[46rem] text-[0.95rem] leading-relaxed text-fg/90">
            <RichText>{term.definition}</RichText>
          </p>
          {term.usage ? (
            <p className="mt-1.5 max-w-[46rem] text-[0.88rem] leading-relaxed text-muted" lang="en">
              <span className="label mr-2">Em uso</span>
              <em>{term.usage}</em>
            </p>
          ) : null}
          <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-[0.8rem] text-faint">
            <span>
              Aula:{' '}
              <Link to={`/aula/${term.lessonId}`} className="text-muted underline-offset-2 hover:text-fg hover:underline">
                {term.lessonTitle}
              </Link>
            </span>
            {term.see?.filter((id) => getTerm(id)).length ? (
              <span>
                Ver também:{' '}
                {term.see
                  .filter((id) => getTerm(id))
                  .map((id, i) => (
                    <span key={id}>
                      {i > 0 ? ', ' : ''}
                      <a href={`#${id}`} className="text-muted underline-offset-2 hover:text-fg hover:underline">
                        {getTerm(id)!.term}
                      </a>
                    </span>
                  ))}
              </span>
            ) : null}
          </p>
        </div>
        <button
          type="button"
          aria-pressed={favorite}
          aria-label={favorite ? `Remover ${term.term} dos favoritos` : `Favoritar ${term.term}`}
          onClick={() => toggleFavorite(`term:${term.id}`, { kind: 'term', to: `/glossario#${term.id}`, label: term.term, context: term.lessonTitle })}
          className="rounded-xs p-1.5 text-faint hover:bg-hover hover:text-fg"
        >
          <Star size={14} className={favorite ? 'fill-accent text-accent' : ''} />
        </button>
      </div>
    </li>
  );
}

export default function GlossaryPage() {
  const terms = glossaryTerms();
  const [query, setQuery] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const favorites = useStore((s) => s.favorites);
  const location = useLocation();
  const target = decodeURIComponent(location.hash.slice(1));

  // Uma âncora sempre vence o filtro: o termo pedido precisa estar na página.
  useEffect(() => {
    if (target) {
      setQuery('');
      setOnlyFavorites(false);
    }
  }, [target]);

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    return terms.filter((t) => {
      if (onlyFavorites && !favorites[`term:${t.id}`]) return false;
      if (!q) return true;
      return normalize(`${t.term} ${t.pt ?? ''} ${(t.aliases ?? []).join(' ')} ${plainText(t.definition)}`).includes(q);
    });
  }, [terms, query, onlyFavorites, favorites]);

  const groups = useMemo(() => {
    const map = new Map<string, IndexedTerm[]>();
    for (const t of filtered) {
      const letter = normalize(t.term)[0]?.toUpperCase() ?? '#';
      const key = /[A-Z]/.test(letter) ? letter : '#';
      map.set(key, [...(map.get(key) ?? []), t]);
    }
    return [...map].sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  return (
    <Page>
      <PageHeader eyebrow="Vocabulário técnico" title="Glossário">
        Os termos ensinados nas aulas produzidas, com o nome em inglês usado na indústria, a forma em português quando existe e uma frase de uso real — como em documentação, code review ou entrevista.
      </PageHeader>

      <div className="mb-2 flex flex-wrap items-center gap-4">
        <label className="flex h-9 w-full max-w-sm items-center gap-2 rounded-sm border border-line-strong bg-panel px-2.5 focus-within:border-accent">
          <Search size={14} className="text-faint" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar por termo, tradução ou definição"
            aria-label="Filtrar o glossário"
            className="h-full w-full bg-transparent text-[0.9rem] text-fg outline-none placeholder:text-faint"
          />
        </label>
        <Toggle checked={onlyFavorites} onChange={setOnlyFavorites}>
          Só favoritos
        </Toggle>
        <p className="ml-auto text-[0.82rem] text-faint tabular" aria-live="polite">
          {filtered.length} de {terms.length} termos
        </p>
      </div>

      {groups.length > 1 ? (
        <nav aria-label="Letras" className="sticky top-14 z-10 -mx-1 mb-2 flex flex-wrap gap-0.5 bg-canvas/95 px-1 py-2 backdrop-blur-sm">
          {groups.map(([letter]) => (
            <a key={letter} href={`#letra-${letter}`} className="flex h-6 w-6 items-center justify-center rounded-xs font-mono text-[0.78rem] text-muted hover:bg-hover hover:text-fg">
              {letter}
            </a>
          ))}
        </nav>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState title={terms.length === 0 ? 'Nenhum termo cadastrado' : 'Nenhum termo corresponde ao filtro'}>
          {onlyFavorites ? 'Você ainda não favoritou termos, ou nenhum favorito corresponde à busca.' : 'O glossário cobre apenas o que as aulas produzidas ensinam.'}
        </EmptyState>
      ) : (
        groups.map(([letter, list]) => (
          <section key={letter} id={`letra-${letter}`} aria-label={`Letra ${letter}`} className="scroll-mt-28">
            <h2 className="mt-6 border-b border-line-strong pb-1 font-mono text-[0.9rem] text-accent">{letter}</h2>
            <ul>
              {list.map((t) => (
                <TermEntry key={t.id} term={t} highlighted={t.id === target} />
              ))}
            </ul>
          </section>
        ))
      )}
    </Page>
  );
}
