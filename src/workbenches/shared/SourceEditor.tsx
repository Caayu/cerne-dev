import { useId } from 'react';

/** Editor de texto simples com as linhas com erro e a linha atual marcadas. */
export function SourceEditor({ label, value, onChange, errors, current, rows = 12 }: { label: string; value: string; onChange: (v: string) => void; errors: { line: number; message: string }[]; current?: number; rows?: number }) {
  const id = useId();
  const lines = value.split('\n');
  const height = Math.max(rows, lines.length) * 1.5;
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="relative flex overflow-hidden rounded-xs border border-line-strong bg-canvas font-mono text-[0.78rem] leading-6">
        <div aria-hidden className="w-9 shrink-0 border-r border-line bg-raised/50 text-right text-faint select-none">
          {lines.map((_, i) => {
            const bad = errors.some((e) => e.line === i + 1);
            const now = current === i + 1;
            return (
              <div key={i} className={`pr-2 ${bad ? 'bg-danger-soft text-danger' : now ? 'bg-accent-soft text-accent' : ''}`}>
                {now ? '▸' : ''}
                {i + 1}
              </div>
            );
          })}
        </div>
        <textarea
          id={id}
          value={value}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          wrap="off"
          onChange={(e) => onChange(e.target.value.slice(0, 4000))}
          aria-invalid={errors.length > 0}
          className="min-w-0 flex-1 resize-none overflow-x-auto bg-transparent px-2.5 leading-6 text-fg"
          style={{ height: `${height}rem` }}
        />
      </div>
      {errors.length ? (
        <ul role="alert" className="mt-1.5 space-y-0.5 text-[0.8rem] text-danger">
          {errors.slice(0, 4).map((e, i) => (
            <li key={i}>
              Linha {e.line}: {e.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
