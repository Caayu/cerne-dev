import type { Inline } from '@/content/schema';

/** Nós da marcação em linha descrita em src/content/schema.ts (tipo Inline). */
export type InlineNode =
  | { t: 'text'; text: string }
  | { t: 'code'; text: string }
  | { t: 'strong'; children: InlineNode[] }
  | { t: 'em'; children: InlineNode[] }
  | { t: 'link'; href: string; children: InlineNode[] }
  | { t: 'term'; id: string; label?: string };

const PATTERN =
  /(`[^`]+`)|(\[\[([^\]|]+)(?:\|([^\]]+))?\]\])|(\[([^\]]+)\]\((https?:[^)\s]+)\))|(\*\*((?:[^*]|\*(?!\*))+)\*\*)|(\*([^*\s][^*]*)\*)/g;

export function parseInline(source: Inline): InlineNode[] {
  const nodes: InlineNode[] = [];
  let last = 0;
  const pushText = (text: string) => {
    if (text) nodes.push({ t: 'text', text });
  };
  for (const m of source.matchAll(PATTERN)) {
    const index = m.index ?? 0;
    pushText(source.slice(last, index));
    if (m[1]) nodes.push({ t: 'code', text: m[1].slice(1, -1) });
    else if (m[2]) nodes.push({ t: 'term', id: m[3].trim(), label: m[4]?.trim() });
    else if (m[5]) nodes.push({ t: 'link', href: m[7], children: parseInline(m[6]) });
    else if (m[8]) nodes.push({ t: 'strong', children: parseInline(m[9]) });
    else if (m[10]) nodes.push({ t: 'em', children: parseInline(m[11]) });
    last = index + m[0].length;
  }
  pushText(source.slice(last));
  return nodes;
}

/** Texto sem marcação — usado na busca e em rótulos acessíveis. */
export function plainText(source: Inline, termLabel: (id: string) => string = (id) => id): string {
  const walk = (nodes: InlineNode[]): string =>
    nodes
      .map((n) => {
        switch (n.t) {
          case 'text':
          case 'code':
            return n.text;
          case 'term':
            return n.label ?? termLabel(n.id);
          default:
            return walk(n.children);
        }
      })
      .join('');
  return walk(parseInline(source));
}

/** Ids de termos do glossário referenciados em um texto. */
export function termRefs(source: Inline): string[] {
  const ids: string[] = [];
  const walk = (nodes: InlineNode[]) => {
    for (const n of nodes) {
      if (n.t === 'term') ids.push(n.id);
      else if ('children' in n) walk(n.children);
    }
  };
  walk(parseInline(source));
  return ids;
}
