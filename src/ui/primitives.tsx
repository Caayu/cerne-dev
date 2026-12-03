import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md';

const VARIANT: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink font-medium hover:bg-accent-strong disabled:bg-line-strong disabled:text-faint',
  secondary: 'border border-line-strong bg-raised text-fg hover:bg-hover hover:border-faint/60 disabled:text-faint disabled:hover:bg-raised',
  ghost: 'text-muted hover:bg-hover hover:text-fg disabled:text-faint/60 disabled:hover:bg-transparent',
  danger: 'border border-danger/40 text-danger hover:bg-danger-soft disabled:opacity-50',
};

const SIZE: Record<Size, string> = {
  sm: 'h-7 px-2.5 text-[0.8rem] gap-1.5',
  md: 'h-9 px-3.5 text-[0.875rem] gap-2',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({ variant = 'secondary', size = 'md', className = '', type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex shrink-0 items-center justify-center rounded-sm whitespace-nowrap transition-colors duration-100 ${VARIANT[variant]} ${SIZE[size]} ${className}`}
      {...props}
    />
  );
}

type Tone = 'neutral' | 'accent' | 'ok' | 'warn' | 'danger' | 'info' | 'violet' | 'teal';

const TONE: Record<Tone, string> = {
  neutral: 'border-line-strong text-muted',
  accent: 'border-accent/40 text-accent bg-accent-soft',
  ok: 'border-ok/35 text-ok bg-ok-soft',
  warn: 'border-warn/35 text-warn bg-warn-soft',
  danger: 'border-danger/35 text-danger bg-danger-soft',
  info: 'border-info/35 text-info bg-info-soft',
  violet: 'border-violet/35 text-violet bg-violet-soft',
  teal: 'border-teal/35 text-teal bg-teal-soft',
};

/** Etiqueta de estado. Use apenas quando o estado informa uma decisão do aluno. */
export function Badge({ tone = 'neutral', children, className = '' }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex h-5 items-center gap-1 rounded-xs border px-1.5 font-mono text-[0.6875rem] leading-none tracking-wide whitespace-nowrap ${TONE[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-xs border border-line-strong bg-raised px-1 font-mono text-[0.6875rem] text-muted">
      {children}
    </kbd>
  );
}

interface SegmentedProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: ReactNode; title?: string }[];
  label: string;
  size?: Size;
  className?: string;
}

/** Seleção exclusiva entre poucas opções (radiogroup). */
export function Segmented<T extends string>({ value, onChange, options, label, size = 'sm', className = '' }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className={`inline-flex flex-wrap gap-px rounded-sm border border-line bg-canvas p-0.5 ${className}`}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={opt.title}
            onClick={() => onChange(opt.value)}
            className={`rounded-xs px-2.5 transition-colors ${size === 'sm' ? 'h-6 text-[0.78rem]' : 'h-8 text-[0.85rem]'} ${
              active ? 'bg-hover text-fg shadow-[inset_0_0_0_1px_var(--color-line-strong)]' : 'text-muted hover:text-fg'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  children,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className={`inline-flex items-center gap-2 text-[0.84rem] ${disabled ? 'text-faint' : 'cursor-pointer text-muted hover:text-fg'}`}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-4 w-7 shrink-0 rounded-full border transition-colors ${
          checked ? 'border-accent bg-accent/30' : 'border-line-strong bg-raised'
        }`}
      >
        <span
          className={`absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full transition-all ${
            checked ? 'left-[13px] bg-accent' : 'left-[2px] bg-faint'
          }`}
        />
      </button>
      <span>{children}</span>
    </label>
  );
}

/** Barra de proporção 0–1. */
export function Meter({ value, tone = 'accent', label, className = '' }: { value: number; tone?: 'accent' | 'ok' | 'info'; label: string; className?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  const color = tone === 'ok' ? 'bg-ok' : tone === 'info' ? 'bg-info' : 'bg-accent';
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={`h-1 overflow-hidden rounded-full bg-line ${className}`}
    >
      <div className={`h-full rounded-full ${color} transition-[width] duration-300`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-line-strong px-5 py-8 text-center">
      <p className="text-[0.95rem] text-fg">{title}</p>
      {children ? <div className="mx-auto mt-1.5 max-w-md text-[0.85rem] text-muted">{children}</div> : null}
    </div>
  );
}

export function PageHeader({ eyebrow, title, children, actions }: { eyebrow?: string; title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
      <div className="max-w-2xl">
        {eyebrow ? <p className="label mb-2">{eyebrow}</p> : null}
        <h1 className="text-[1.6rem] leading-tight font-semibold tracking-[-0.015em] text-fg">{title}</h1>
        {children ? <div className="mt-2 text-[0.95rem] leading-relaxed text-muted">{children}</div> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </header>
  );
}
