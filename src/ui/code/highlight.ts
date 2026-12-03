import { parser as cppParser } from '@lezer/cpp';
import { parser as jsParser } from '@lezer/javascript';
import { parser as jsonParser } from '@lezer/json';
import { highlightTree, tagHighlighter, tags as t } from '@lezer/highlight';
import type { Lang } from '@/content/schema';

/**
 * Um único highlighter para blocos estáticos e para o editor (CodeMirror),
 * de modo que o mesmo código tenha as mesmas cores em toda a plataforma.
 * As classes são estilizadas em src/index.css.
 */
export const cerneHighlighter = tagHighlighter([
  { tag: [t.keyword, t.self, t.null], class: 'tok-keyword' },
  { tag: t.typeName, class: 'tok-type' },
  { tag: t.className, class: 'tok-class' },
  { tag: t.namespace, class: 'tok-namespace' },
  { tag: [t.string, t.character], class: 'tok-string' },
  { tag: [t.number, t.bool, t.atom, t.literal], class: 'tok-number' },
  { tag: t.comment, class: 'tok-comment' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], class: 'tok-fn' },
  { tag: t.propertyName, class: 'tok-prop' },
  { tag: t.variableName, class: 'tok-var' },
  { tag: t.operator, class: 'tok-op' },
  { tag: t.punctuation, class: 'tok-punct' },
  { tag: [t.processingInstruction, t.meta, t.macroName, t.special(t.name)], class: 'tok-pp' },
]);

export interface Token {
  text: string;
  cls?: string;
}

const tsParser = jsParser.configure({ dialect: 'ts' });

function parserFor(lang: Lang) {
  switch (lang) {
    case 'cpp':
    case 'csharp': // aproximação: C# compartilha o léxico básico (palavras-chave, strings, comentários)
      return cppParser;
    case 'ts':
      return tsParser;
    case 'json':
      return jsonParser;
    default:
      return null;
  }
}

/** Identificadores em CAIXA_ALTA são, por convenção em C++, macros (UCLASS, GENERATED_BODY, TEXT…). */
const MACRO_LIKE = /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)*$/;

function tokenize(source: string, lang: Lang): Token[] {
  const parser = parserFor(lang);
  if (!parser) return [{ text: source }];
  const tree = parser.parse(source);
  const tokens: Token[] = [];
  let pos = 0;
  highlightTree(tree, cerneHighlighter, (from, to, cls) => {
    if (from > pos) tokens.push({ text: source.slice(pos, from) });
    let text = source.slice(from, to);
    let klass = cls;
    if (lang === 'cpp' && text.length >= 3 && MACRO_LIKE.test(text) && /tok-(var|fn|type)/.test(cls)) {
      klass = 'tok-macro';
    }
    tokens.push({ text, cls: klass });
    pos = to;
    text = '';
  });
  if (pos < source.length) tokens.push({ text: source.slice(pos) });
  return tokens;
}

/** Código → linhas de tokens, pronto para renderizar com numeração e destaques por linha. */
export function highlightLines(source: string, lang: Lang = 'cpp'): Token[][] {
  const lines: Token[][] = [[]];
  for (const token of tokenize(source, lang)) {
    const parts = token.text.split('\n');
    parts.forEach((part, i) => {
      if (i > 0) lines.push([]);
      if (part) lines[lines.length - 1].push({ text: part, cls: token.cls });
    });
  }
  return lines;
}
