import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CornerDownLeft, Search } from 'lucide-react';
import { pages, search, type SearchEntry } from './searchIndex';
import { Kbd } from '@/ui/primitives';

const KIND_TONE: Record<SearchEntry['kind'], string> = {
  página: 'text-muted',
  aula: 'text-accent',
  seção: 'text-muted',
  termo: 'text-teal',
  laboratório: 'text-info',
  experimento: 'text-info',
  conceito: 'text-violet',
  área: 'text-muted',
  planejada: 'text-faint',
};

/** Busca global: aulas, seções, termos do glossário, laboratórios, conceitos e páginas. */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const listId = useId();

  const results = useMemo<SearchEntry[]>(
    () => (query.trim() ? search(query) : pages.map((p) => ({ kind: 'página' as const, title: p.title, detail: p.detail, to: p.to, haystack: '', rank: 0 }))),
    [query],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setQuery('');
      setActive(0);
      dialog.showModal();
      inputRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const go = (entry: SearchEntry | undefined) => {
    if (!entry) return;
    onClose();
    navigate(entry.to);
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      aria-label="Busca global"
      className="m-0 mx-auto mt-[12vh] w-[min(40rem,calc(100vw-2rem))] max-w-none rounded-lg border border-line-strong bg-panel p-0 text-fg shadow-2xl shadow-black/60 backdrop:bg-black/60"
    >
      <div className="flex items-center gap-2.5 border-b border-line px-3.5">
        <Search size={16} className="shrink-0 text-faint" aria-hidden />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((i) => Math.min(results.length - 1, i + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((i) => Math.max(0, i - 1));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              go(results[active]);
            }
          }}
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
          aria-label="Buscar aulas, termos, laboratórios e páginas"
          placeholder="Buscar aulas, termos, laboratórios…"
          className="h-12 w-full bg-transparent text-[0.95rem] text-fg outline-none placeholder:text-faint"
          autoComplete="off"
          spellCheck={false}
        />
        <Kbd>Esc</Kbd>
      </div>
      <ul ref={listRef} id={listId} role="listbox" className="max-h-[50vh] overflow-y-auto p-1.5">
        {results.length === 0 ? (
          <li className="px-3 py-6 text-center text-[0.875rem] text-muted">Nada encontrado para “{query}”.</li>
        ) : (
          results.map((entry, i) => (
            <li
              key={`${entry.kind}:${entry.to}`}
              id={`${listId}-${i}`}
              data-index={i}
              role="option"
              aria-selected={i === active}
              onMouseMove={() => setActive(i)}
              onClick={() => go(entry)}
              className={`flex cursor-pointer items-baseline gap-3 rounded-sm px-2.5 py-2 ${i === active ? 'bg-hover' : ''}`}
            >
              <span className={`w-[5.2rem] shrink-0 font-mono text-2xs tracking-wide uppercase ${KIND_TONE[entry.kind]}`}>{entry.kind}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.9rem] text-fg">{entry.title}</span>
                {entry.detail ? <span className="block truncate text-[0.78rem] text-faint">{entry.detail}</span> : null}
              </span>
              {i === active ? <CornerDownLeft size={13} className="shrink-0 self-center text-faint" aria-hidden /> : null}
            </li>
          ))
        )}
      </ul>
      <div className="flex items-center gap-4 border-t border-line px-3.5 py-2 text-2xs text-faint">
        <span className="flex items-center gap-1.5">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd> navegar
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>Enter</Kbd> abrir
        </span>
        {!query.trim() ? <span className="ml-auto">Digite para buscar em todo o conteúdo</span> : <span className="ml-auto tabular">{results.length} resultado(s)</span>}
      </div>
    </dialog>
  );
}
