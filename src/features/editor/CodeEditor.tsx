import { useEffect, useRef } from 'react';
import { basicSetup } from 'codemirror';
import { Compartment, EditorState, type Extension } from '@codemirror/state';
import { Decoration, EditorView, keymap, type DecorationSet } from '@codemirror/view';
import { indentWithTab } from '@codemirror/commands';
import { indentUnit, syntaxHighlighting } from '@codemirror/language';
import { cpp } from '@codemirror/lang-cpp';
import { MergeView } from '@codemirror/merge';
import { cerneHighlighter } from '@/ui/code/highlight';

/** Tema escuro do editor, com os tokens de cor da plataforma. */
const theme = EditorView.theme(
  {
    '&': { backgroundColor: 'transparent', color: '#d9dbe0', fontSize: '13px' },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.6' },
    '.cm-content': { caretColor: 'var(--color-accent)', padding: '12px 0' },
    '.cm-gutters': { backgroundColor: 'transparent', color: 'var(--color-faint)', border: 'none', borderRight: '1px solid var(--color-line)' },
    '.cm-activeLine': { backgroundColor: 'color-mix(in oklab, var(--color-hover) 70%, transparent)' },
    '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--color-muted)' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--color-accent)' },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: 'color-mix(in oklab, var(--color-accent) 26%, transparent)',
    },
    '&.cm-focused .cm-matchingBracket, .cm-matchingBracket': { backgroundColor: 'color-mix(in oklab, var(--color-info) 30%, transparent)', outline: 'none' },
    '.cm-foldPlaceholder': { backgroundColor: 'var(--color-raised)', border: '1px solid var(--color-line-strong)', color: 'var(--color-muted)' },
    '.cm-tooltip': { backgroundColor: 'var(--color-raised)', border: '1px solid var(--color-line-strong)', color: 'var(--color-fg)' },
    '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: 'var(--color-hover)', color: 'var(--color-fg)' },
    '.cm-panels': { backgroundColor: 'var(--color-raised)', color: 'var(--color-fg)', borderColor: 'var(--color-line)' },
    '.cm-textfield, .cm-button': { backgroundColor: 'var(--color-canvas)', backgroundImage: 'none', border: '1px solid var(--color-line-strong)', color: 'var(--color-fg)' },
    '.cm-searchMatch': { backgroundColor: 'color-mix(in oklab, var(--color-warn) 30%, transparent)' },
    '.cm-line-flag': { backgroundColor: 'color-mix(in oklab, var(--color-danger) 16%, transparent)' },
  },
  { dark: true },
);

export const editorBase: Extension[] = [basicSetup, cpp(), indentUnit.of('    '), EditorState.tabSize.of(4), syntaxHighlighting(cerneHighlighter), theme];

function flagLines(lines: number[]): Extension {
  return EditorView.decorations.of((view): DecorationSet => {
    const marks = [...new Set(lines)]
      .filter((n) => n >= 1 && n <= view.state.doc.lines)
      .sort((a, b) => a - b)
      .map((n) => Decoration.line({ class: 'cm-line-flag' }).range(view.state.doc.line(n).from));
    return Decoration.set(marks);
  });
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  /** Linhas a destacar (por exemplo, as citadas em erros do compilador). */
  flagged?: number[];
  label: string;
  minHeight?: string;
}

/** Editor de C++ (CodeMirror 6) com o mesmo realce de sintaxe dos blocos de código das aulas. */
export function CodeEditor({ value, onChange, flagged = [], label, minHeight = '14rem' }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const flags = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!host.current) return;
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          ...editorBase,
          keymap.of([indentWithTab]),
          flags.current.of(flagLines([])),
          EditorView.contentAttributes.of({ 'aria-label': label }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current(update.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = editor;
    return () => {
      editor.destroy();
      view.current = null;
    };
    // O editor é criado uma vez; `value` posterior é sincronizado no efeito abaixo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sincroniza mudanças externas (restaurar original, carregar rascunho).
  useEffect(() => {
    const editor = view.current;
    if (!editor) return;
    const current = editor.state.doc.toString();
    if (current !== value) editor.dispatch({ changes: { from: 0, to: current.length, insert: value } });
  }, [value]);

  const flaggedKey = flagged.join(',');
  useEffect(() => {
    view.current?.dispatch({ effects: flags.current.reconfigure(flagLines(flagged)) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flaggedKey]);

  return <div ref={host} className="overflow-auto" style={{ minHeight, maxHeight: '34rem' }} />;
}

/** Comparação lado a lado, somente leitura: o código do aluno e a solução de referência. */
export function DiffView({ mine, reference }: { mine: string; reference: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!host.current) return;
    const readOnly = [...editorBase, EditorState.readOnly.of(true), EditorView.editable.of(false)];
    const merge = new MergeView({
      parent: host.current,
      a: { doc: mine, extensions: readOnly },
      b: { doc: reference, extensions: readOnly },
      highlightChanges: true,
      gutter: true,
    });
    return () => merge.destroy();
  }, [mine, reference]);

  return (
    <div>
      <div className="grid grid-cols-2 border-b border-line bg-raised/60 text-2xs">
        <span className="label px-3 py-1.5">Seu código</span>
        <span className="label border-l border-line px-3 py-1.5 text-accent">Solução de referência</span>
      </div>
      <div ref={host} className="max-h-[34rem] overflow-auto" />
    </div>
  );
}
