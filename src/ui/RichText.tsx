import { Fragment, memo, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Inline } from '@/content/schema';
import { getTerm } from '@/content/glossary';
import { parseInline, type InlineNode } from './inline';

function renderNodes(nodes: InlineNode[], interactive: boolean): ReactNode {
  return nodes.map((node, i) => {
    switch (node.t) {
      case 'text':
        return <Fragment key={i}>{node.text}</Fragment>;
      case 'code':
        return (
          <code key={i} className="inline-code">
            {node.text}
          </code>
        );
      case 'strong':
        return <strong key={i}>{renderNodes(node.children, interactive)}</strong>;
      case 'em':
        return <em key={i}>{renderNodes(node.children, interactive)}</em>;
      case 'link':
        return (
          <a key={i} href={node.href} target="_blank" rel="noreferrer noopener" className="link">
            {renderNodes(node.children, interactive)}
          </a>
        );
      case 'term':
        return <Term key={i} id={node.id} label={node.label} interactive={interactive} />;
    }
  });
}

const TOOLTIP_REM = 18; // w-72

function Term({ id, label, interactive }: { id: string; label?: string; interactive: boolean }) {
  const term = getTerm(id);
  const text = label ?? term?.term ?? id;
  // Deslocamento horizontal para a definição não sair da janela quando o termo está perto da borda direita.
  const [shift, setShift] = useState(0);
  if (!term || !interactive) return <>{text}</>;
  const place = (el: HTMLElement) => {
    const left = el.getBoundingClientRect().left;
    const room = document.documentElement.clientWidth - 12;
    const width = TOOLTIP_REM * parseFloat(getComputedStyle(document.documentElement).fontSize);
    setShift(Math.min(0, Math.max(room - (left + width), 12 - left)));
  };
  return (
    <span className="group/term relative inline" onPointerEnter={(e) => place(e.currentTarget)} onFocus={(e) => place(e.currentTarget)}>
      <Link to={`/glossario#${term.id}`} className="term" aria-describedby={`term-${term.id}`}>
        {text}
      </Link>
      {/* display: none enquanto oculta — um tooltip apenas invisível alargaria a página em telas estreitas. */}
      <span
        id={`term-${term.id}`}
        role="tooltip"
        style={{ transform: `translateX(${shift}px)` }}
        className="pointer-events-none absolute bottom-full left-0 z-30 mb-2 hidden w-72 rounded-md border border-line-strong bg-raised p-3 text-left text-[0.8rem] leading-snug font-normal text-muted shadow-xl shadow-black/40 group-focus-within/term:block group-hover/term:block"
      >
        <span className="mb-1 block font-mono text-[0.75rem] text-fg">
          {term.term}
          {term.pt ? <span className="text-faint"> · {term.pt}</span> : null}
        </span>
        <RichTextInner source={term.definition} interactive={false} />
      </span>
    </span>
  );
}

function RichTextInner({ source, interactive }: { source: Inline; interactive: boolean }) {
  const nodes = useMemo(() => parseInline(source), [source]);
  return <>{renderNodes(nodes, interactive)}</>;
}

/**
 * Renderiza a marcação em linha das aulas (ver tipo Inline).
 * `plain` desativa links de glossário — use dentro de botões e tooltips.
 */
export const RichText = memo(function RichText({ children, plain = false }: { children: Inline; plain?: boolean }) {
  return <RichTextInner source={children} interactive={!plain} />;
});
