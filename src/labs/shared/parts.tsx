import type { ReactNode } from 'react';

/**
 * Átomos visuais compartilhados pelos laboratórios, para que todos tenham a
 * mesma linguagem: painéis rotulados, faixa de narração e legenda.
 *
 * Cores com significado fixo em TODOS os laboratórios:
 *   info (azul)     stack / automático / fluxo de execução
 *   violet (violeta) heap / dinâmico / Blueprint
 *   teal (verde-azulado) estático / gerado por ferramenta
 *   accent (âmbar)  foco atual / o que mudou neste passo
 *   danger (coral)  erro, comportamento indefinido, estado inválido
 *   ok (verde)      válido / resolvido
 */

export function LabPanel({
  title,
  aside,
  children,
  className = '',
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex min-w-0 flex-col rounded-sm border border-line bg-canvas ${className}`}>
      <div className="flex h-7 shrink-0 items-center justify-between gap-2 border-b border-line px-2.5">
        <span className="label">{title}</span>
        {aside}
      </div>
      <div className="min-h-0 flex-1 p-2.5">{children}</div>
    </div>
  );
}

type Tone = 'neutral' | 'info' | 'ok' | 'warn' | 'danger';

const NOTE_TONE: Record<Tone, string> = {
  neutral: 'border-line-strong text-muted',
  info: 'border-info/50 text-fg',
  ok: 'border-ok/50 text-fg',
  warn: 'border-warn/60 text-fg',
  danger: 'border-danger/60 text-fg',
};

/** Narração do passo atual: o que acabou de acontecer e por quê. */
export function LabNarration({ tone = 'neutral', title, children }: { tone?: Tone; title?: string; children: ReactNode }) {
  return (
    <div aria-live="polite" className={`min-h-16 rounded-sm border-l-2 bg-raised px-3 py-2.5 text-[0.875rem] leading-relaxed ${NOTE_TONE[tone]}`}>
      {title ? <p className="mb-0.5 font-medium text-fg">{title}</p> : null}
      <div className="text-muted">{children}</div>
    </div>
  );
}

export function Legend({ items }: { items: { color: string; label: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-2xs text-muted">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[2px]" style={{ background: item.color }} aria-hidden />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/** Cores semânticas para uso em SVG/Canvas (mesmos valores dos tokens CSS). */
export const labColor = {
  stack: 'var(--color-info)',
  heap: 'var(--color-violet)',
  static: 'var(--color-teal)',
  focus: 'var(--color-accent)',
  danger: 'var(--color-danger)',
  ok: 'var(--color-ok)',
  line: 'var(--color-line-strong)',
  faint: 'var(--color-faint)',
  muted: 'var(--color-muted)',
  fg: 'var(--color-fg)',
  panel: 'var(--color-panel)',
  raised: 'var(--color-raised)',
} as const;
