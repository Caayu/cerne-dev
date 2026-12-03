import { useEffect, useRef } from 'react';
import { EditorState, Prec, RangeSet, StateEffect, StateField, type Extension } from '@codemirror/state';
import { Decoration, EditorView, gutter, GutterMarker, keymap, lineNumbers, type DecorationSet } from '@codemirror/view';
import { indentWithTab } from '@codemirror/commands';
import { editorBase } from '@/features/editor/CodeEditor';

export interface BreakpointMark {
  line: number;
  status: 'idle' | 'resolved' | 'moved' | 'unresolved';
  title: string;
}

export interface ExecutionLine {
  line: number;
  /** `current`: próxima linha a executar; `caller`: linha de retorno do frame selecionado. */
  kind: 'current' | 'caller';
}

/** Marcas e linha atual entram por efeito: o documento e o cursor não são recriados a cada parada. */
const setExecution = StateEffect.define<ExecutionLine | null>();
const setMarks = StateEffect.define<BreakpointMark[]>();
const setFlags = StateEffect.define<number[]>();

class BreakpointMarker extends GutterMarker {
  readonly mark: BreakpointMark;
  constructor(mark: BreakpointMark) {
    super();
    this.mark = mark;
  }
  override eq(other: BreakpointMarker) {
    return other.mark.status === this.mark.status && other.mark.title === this.mark.title;
  }
  override toDOM() {
    const el = document.createElement('span');
    el.className = `cm-bp cm-bp-${this.mark.status}`;
    el.title = this.mark.title;
    return el;
  }
}

class ArrowMarker extends GutterMarker {
  readonly kind: ExecutionLine['kind'];
  constructor(kind: ExecutionLine['kind']) {
    super();
    this.kind = kind;
  }
  override eq(other: ArrowMarker) {
    return other.kind === this.kind;
  }
  override toDOM() {
    const el = document.createElement('span');
    el.className = `cm-exec-arrow cm-exec-arrow-${this.kind}`;
    el.textContent = '▶';
    el.setAttribute('aria-hidden', 'true');
    return el;
  }
}

const execution = StateField.define<{ deco: DecorationSet; arrow: RangeSet<GutterMarker> }>({
  create: () => ({ deco: Decoration.none, arrow: RangeSet.empty }),
  update(value, tr) {
    let next = tr.docChanged ? { deco: value.deco.map(tr.changes), arrow: value.arrow.map(tr.changes) } : value;
    for (const effect of tr.effects) {
      if (!effect.is(setExecution)) continue;
      const at = effect.value;
      if (!at || at.line < 1 || at.line > tr.state.doc.lines) next = { deco: Decoration.none, arrow: RangeSet.empty };
      else {
        const from = tr.state.doc.line(at.line).from;
        next = { deco: Decoration.set([Decoration.line({ class: `cm-exec cm-exec-${at.kind}` }).range(from)]), arrow: RangeSet.of([new ArrowMarker(at.kind).range(from)]) };
      }
    }
    return next;
  },
  provide: (f) => EditorView.decorations.from(f, (v) => v.deco),
});

/** As marcas acompanham o texto quando ele é editado. */
const marks = StateField.define<RangeSet<BreakpointMarker>>({
  create: () => RangeSet.empty,
  update(value, tr) {
    let next = tr.docChanged ? value.map(tr.changes) : value;
    for (const effect of tr.effects) {
      if (!effect.is(setMarks)) continue;
      const ranges = effect.value.filter((m) => m.line >= 1 && m.line <= tr.state.doc.lines).sort((a, b) => a.line - b.line);
      next = RangeSet.of(ranges.map((m) => new BreakpointMarker(m).range(tr.state.doc.line(m.line).from)));
    }
    return next;
  },
});

const flags = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, tr) {
    let next = tr.docChanged ? value.map(tr.changes) : value;
    for (const effect of tr.effects) {
      if (!effect.is(setFlags)) continue;
      const lines = [...new Set(effect.value)].filter((n) => n >= 1 && n <= tr.state.doc.lines).sort((a, b) => a - b);
      next = Decoration.set(lines.map((n) => Decoration.line({ class: 'cm-line-flag' }).range(tr.state.doc.line(n).from)));
    }
    return next;
  },
  provide: (f) => EditorView.decorations.from(f),
});

function markedLines(state: EditorState): number[] {
  const lines = new Set<number>();
  for (const cursor = state.field(marks).iter(); cursor.value; cursor.next()) lines.add(state.doc.lineAt(cursor.from).number);
  return [...lines].sort((a, b) => a - b);
}

interface Props {
  value: string;
  onChange?: (value: string) => void;
  label: string;
  marks: BreakpointMark[];
  execution: ExecutionLine | null;
  flagged: number[];
  /** Ausente quando os breakpoints não podem mudar nesta visão. */
  onToggle?: (line: number) => void;
  /** Linhas dos breakpoints depois de uma edição que as deslocou. */
  onMoved?: (lines: number[]) => void;
}

/** Editor com breakpoints e linha de execução. Trocar de arquivo é trocar a `key`. */
export function DebugEditor({ value, onChange, label, marks: wanted, execution: at, flagged, onToggle, onMoved }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const handlers = useRef({ onChange, onToggle, onMoved });
  handlers.current = { onChange, onToggle, onMoved };
  const readOnly = !onChange;

  useEffect(() => {
    if (!host.current) return;
    const click = (editor: EditorView, position: number) => {
      handlers.current.onToggle?.(editor.state.doc.lineAt(position).number);
      return true;
    };
    const extensions: Extension[] = [
      gutter({
        class: 'cm-bp-gutter',
        markers: (editor) => [editor.state.field(marks), editor.state.field(execution).arrow],
        initialSpacer: () => new BreakpointMarker({ line: 1, status: 'idle', title: '' }),
        domEventHandlers: { mousedown: (editor, line) => click(editor, line.from) },
      }),
      lineNumbers({ domEventHandlers: { mousedown: (editor, line) => click(editor, line.from) } }),
      ...editorBase,
      execution,
      marks,
      flags,
      keymap.of([indentWithTab]),
      Prec.high(
        keymap.of([
          {
            key: 'F9',
            preventDefault: true,
            run: (editor) => click(editor, editor.state.selection.main.head),
          },
        ]),
      ),
      EditorView.contentAttributes.of({ 'aria-label': label }),
      EditorView.updateListener.of((update) => {
        if (!update.docChanged) return;
        handlers.current.onChange?.(update.state.doc.toString());
        const before = markedLines(update.startState);
        const after = markedLines(update.state);
        if (before.join() !== after.join()) handlers.current.onMoved?.(after);
      }),
      ...(readOnly ? [EditorState.readOnly.of(true)] : []),
    ];
    const editor = new EditorView({ parent: host.current, state: EditorState.create({ doc: value, extensions }) });
    view.current = editor;
    return () => {
      editor.destroy();
      view.current = null;
    };
    // Criado uma vez por arquivo e modo; o resto é sincronizado nos efeitos abaixo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const editor = view.current;
    if (!editor) return;
    const current = editor.state.doc.toString();
    if (current !== value) editor.dispatch({ changes: { from: 0, to: current.length, insert: value } });
  }, [value]);

  const marksKey = wanted.map((m) => `${m.line}${m.status}${m.title}`).join('|');
  useEffect(() => {
    view.current?.dispatch({ effects: setMarks.of(wanted) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marksKey]);

  const flaggedKey = flagged.join(',');
  useEffect(() => {
    view.current?.dispatch({ effects: setFlags.of(flagged) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flaggedKey]);

  const line = at?.line;
  const kind = at?.kind;
  useEffect(() => {
    const editor = view.current;
    if (!editor) return;
    const target = line !== undefined && kind !== undefined && line >= 1 && line <= editor.state.doc.lines ? { line, kind } : null;
    editor.dispatch({
      effects: [setExecution.of(target), ...(target ? [EditorView.scrollIntoView(editor.state.doc.line(target.line).from, { y: 'nearest', yMargin: 60 })] : [])],
    });
  }, [line, kind]);

  return <div ref={host} className="cm-debug h-full min-h-0 overflow-hidden" />;
}
