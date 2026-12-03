import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

/** `value`, mas só depois de permanecer verdadeiro por `ms`: um passo de poucos ms não faz a interface piscar. */
export function useSettled(value: boolean, ms: number): boolean {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!value) {
      setSettled(false);
      return;
    }
    const id = window.setTimeout(() => setSettled(true), ms);
    return () => window.clearTimeout(id);
  }, [value, ms]);
  return value && settled;
}

interface PanelProps {
  title: string;
  aside?: ReactNode;
  open: boolean;
  onToggle: () => void;
  /** Proporção do espaço livre quando aberto. */
  grow: number;
  dim?: boolean;
  children: ReactNode;
}

/** Painel recolhível da coluna de inspeção. */
export function Panel({ title, aside, open, onToggle, grow, dim = false, children }: PanelProps) {
  const id = `painel-${title.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <section className="flex min-h-0 flex-col border-b border-line last:border-b-0" style={open ? { flex: `${grow} 1 0` } : { flex: '0 0 auto' }} aria-label={title}>
      <header className="flex h-7 shrink-0 items-center gap-1.5 border-b border-line bg-raised/60 px-2">
        <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={id} className="label flex items-center gap-1 hover:text-fg">
          {open ? <ChevronDown size={12} aria-hidden /> : <ChevronRight size={12} aria-hidden />}
          {title}
        </button>
        <span className="ml-auto flex min-w-0 items-center gap-2 truncate text-2xs text-faint">{aside}</span>
      </header>
      {open ? (
        <div id={id} className={`min-h-0 flex-1 overflow-auto transition-opacity duration-100 ${dim ? 'opacity-50' : ''}`}>
          {children}
        </div>
      ) : null}
    </section>
  );
}

export interface TabItem<T extends string> {
  id: T;
  label: string;
  badge?: ReactNode;
}

/** Abas com as setas do teclado, como em WAI-ARIA tabs. */
export function Tabs<T extends string>({ items, value, onChange, label, trailing }: { items: TabItem<T>[]; value: T; onChange: (id: T) => void; label: string; trailing?: ReactNode }) {
  return (
    <div className="flex h-8 shrink-0 items-stretch border-b border-line bg-raised/60">
      <div
        role="tablist"
        aria-label={label}
        className="flex min-w-0 items-stretch overflow-x-auto"
        onKeyDown={(e) => {
          if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
          const i = items.findIndex((t) => t.id === value);
          const next = items[(i + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length];
          onChange(next.id);
          e.currentTarget.querySelector<HTMLButtonElement>(`[data-tab="${CSS.escape(next.id)}"]`)?.focus();
        }}
      >
        {items.map((t) => {
          const active = t.id === value;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              data-tab={t.id}
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(t.id)}
              className={`flex items-center gap-1.5 border-b-2 px-3 text-[0.78rem] whitespace-nowrap transition-colors focus-visible:outline-offset-[-2px] ${active ? 'border-accent text-fg' : 'border-transparent text-muted hover:text-fg'}`}
            >
              {t.label}
              {t.badge}
            </button>
          );
        })}
      </div>
      {trailing ? <div className="ml-auto flex items-center gap-2 px-2">{trailing}</div> : null}
    </div>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="px-3 py-3 text-[0.8rem] leading-relaxed text-faint">{children}</p>;
}

/** Nota pedagógica curta, recolhida: o conteúdo técnico continua sendo o principal. */
export function Note({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="border-t border-line px-3 py-1.5 text-[0.78rem] leading-relaxed text-muted">
      <summary className="label cursor-pointer select-none hover:text-fg">{title}</summary>
      <div className="mt-1 max-w-[40rem] space-y-1.5 pb-1">{children}</div>
    </details>
  );
}
