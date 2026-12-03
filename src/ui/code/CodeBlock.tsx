import { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { CodeContext, CodeSample, Lang } from '@/content/schema';
import { RichText } from '@/ui/RichText';
import { highlightLines } from './highlight';

const CONTEXT_LABEL: Record<CodeContext, { label: string; tone: string }> = {
  'cpp-standard': { label: 'C++ padrão', tone: 'text-info' },
  unreal: { label: 'Unreal C++', tone: 'text-accent' },
  typescript: { label: 'TypeScript', tone: 'text-violet' },
  pseudo: { label: 'Pseudocódigo', tone: 'text-faint' },
  output: { label: 'Saída', tone: 'text-faint' },
  build: { label: 'Build', tone: 'text-teal' },
  config: { label: 'Configuração', tone: 'text-teal' },
};

function defaultLang(sample: CodeSample): Lang {
  if (sample.lang) return sample.lang;
  if (sample.context === 'typescript') return 'ts';
  if (sample.context === 'output' || sample.context === 'pseudo') return 'text';
  return 'cpp';
}

function expandHighlight(highlight: CodeSample['highlight']): Set<number> {
  const set = new Set<number>();
  for (const h of highlight ?? []) {
    if (typeof h === 'number') set.add(h);
    else for (let i = h[0]; i <= h[1]; i++) set.add(i);
  }
  return set;
}

export function useCopy(text: string) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };
  return { copied, copy };
}

export function CopyButton({ text, label = 'Copiar código' }: { text: string; label?: string }) {
  const { copied, copy } = useCopy(text);
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex h-6 items-center gap-1.5 rounded-sm px-1.5 text-2xs text-faint transition-colors hover:bg-hover hover:text-fg"
      aria-label={label}
      title={label}
    >
      {copied ? <Check size={13} className="text-ok" /> : <Copy size={13} />}
      <span aria-live="polite">{copied ? 'Copiado' : 'Copiar'}</span>
    </button>
  );
}

interface CodeBlockProps extends CodeSample {
  /** Linhas selecionáveis (usado em questões de revisão de código). */
  selectable?: boolean;
  selected?: Set<number>;
  onToggleLine?: (line: number) => void;
  /** Marcação de linhas após correção: certo/errado/perdido. */
  lineMarks?: Map<number, 'hit' | 'miss' | 'wrong'>;
  dense?: boolean;
  className?: string;
}

/**
 * Bloco de código somente leitura: numeração, destaque de linhas e anotações
 * numeradas que explicam decisões (o porquê), ligadas visualmente às linhas.
 */
export function CodeBlock({
  code,
  title,
  context,
  highlight,
  notes,
  selectable,
  selected,
  onToggleLine,
  lineMarks,
  dense,
  className = '',
  ...rest
}: CodeBlockProps) {
  const lang = defaultLang({ code, context, ...rest });
  const lines = useMemo(() => highlightLines(code, lang), [code, lang]);
  const highlighted = useMemo(() => expandHighlight(highlight), [highlight]);
  const [activeNote, setActiveNote] = useState<number | null>(null);
  const noteByLine = useMemo(() => {
    const map = new Map<number, number>();
    notes?.forEach((n, i) => map.set(n.line, i));
    return map;
  }, [notes]);
  const ctx = context ? CONTEXT_LABEL[context] : null;
  const showHeader = Boolean(title || ctx);
  const isOutput = context === 'output';

  return (
    <figure className={`group/code my-5 overflow-hidden rounded-md border border-line bg-panel ${className}`}>
      {showHeader ? (
        <figcaption className="flex h-8 items-center justify-between gap-3 border-b border-line bg-raised/60 pr-1.5 pl-3">
          <span className="flex min-w-0 items-center gap-2.5">
            {title ? <span className="truncate font-mono text-[0.75rem] text-muted">{title}</span> : null}
            {ctx ? <span className={`label ${ctx.tone}`}>{ctx.label}</span> : null}
          </span>
          {!selectable && !isOutput ? <CopyButton text={code} /> : null}
        </figcaption>
      ) : null}
      <div className="relative overflow-x-auto">
        {!showHeader && !selectable ? (
          <div className="absolute top-1 right-1 opacity-0 transition-opacity group-hover/code:opacity-100 focus-within:opacity-100">
            <CopyButton text={code} />
          </div>
        ) : null}
        <pre
          className={`min-w-full font-mono ${dense ? 'py-2 text-[12px]' : 'py-3 text-[12.5px]'} leading-[1.65]`}
          tabIndex={0}
          aria-label={title ? `Código: ${title}` : 'Código'}
        >
          <code className="block w-max min-w-full">
            {lines.map((tokens, i) => {
              const n = i + 1;
              const noteIndex = noteByLine.get(n);
              const isHot = highlighted.has(n) || (noteIndex !== undefined && activeNote === noteIndex);
              const isSelected = selected?.has(n);
              const mark = lineMarks?.get(n);
              const markClass =
                mark === 'hit'
                  ? 'bg-ok/15'
                  : mark === 'wrong'
                    ? 'bg-danger/15'
                    : mark === 'miss'
                      ? 'bg-warn/15'
                      : isSelected
                        ? 'bg-accent/15'
                        : isHot
                          ? 'bg-accent/[0.08]'
                          : '';
              const row = (
                <>
                  <span
                    className={`inline-block w-10 shrink-0 pr-3 text-right select-none tabular ${
                      isHot || isSelected ? 'text-accent' : 'text-faint/70'
                    }`}
                    aria-hidden
                  >
                    {isOutput ? '' : n}
                  </span>
                  <span className={`flex-1 pr-4 ${isOutput ? 'text-muted' : ''}`}>
                    {tokens.length === 0 ? '​' : tokens.map((tk, k) => (tk.cls ? <span key={k} className={tk.cls}>{tk.text}</span> : tk.text))}
                  </span>
                  {noteIndex !== undefined ? (
                    <span
                      className="mr-2 inline-flex h-4 min-w-4 shrink-0 items-center justify-center self-center rounded-full bg-accent px-1 font-sans text-[10px] font-semibold text-accent-ink"
                      aria-hidden
                    >
                      {noteIndex + 1}
                    </span>
                  ) : null}
                </>
              );
              if (selectable) {
                return (
                  <button
                    key={i}
                    type="button"
                    role="checkbox"
                    aria-checked={Boolean(isSelected)}
                    aria-label={`Linha ${n}`}
                    onClick={() => onToggleLine?.(n)}
                    className={`flex w-full border-l-2 text-left whitespace-pre hover:bg-hover ${
                      isSelected ? 'border-accent' : 'border-transparent'
                    } ${markClass}`}
                  >
                    {row}
                  </button>
                );
              }
              return (
                <span
                  key={i}
                  className={`flex border-l-2 whitespace-pre ${isHot ? 'border-accent' : 'border-transparent'} ${markClass}`}
                >
                  {row}
                </span>
              );
            })}
          </code>
        </pre>
      </div>
      {notes?.length ? (
        <ol className="border-t border-line bg-canvas/40 px-3 py-2.5">
          {notes.map((note, i) => (
            <li
              key={i}
              onMouseEnter={() => setActiveNote(i)}
              onMouseLeave={() => setActiveNote(null)}
              className={`flex gap-2.5 rounded-sm px-1.5 py-1.5 text-[0.86rem] leading-relaxed transition-colors ${
                activeNote === i ? 'bg-hover text-fg' : 'text-muted'
              }`}
            >
              <span className="mt-[3px] inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-ink">
                {i + 1}
              </span>
              <span>
                <span className="mr-1.5 font-mono text-2xs text-faint">linha {note.line}</span>
                <RichText>{note.text}</RichText>
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </figure>
  );
}
