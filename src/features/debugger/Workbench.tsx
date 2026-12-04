import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownToLine, ArrowLeft, ArrowUpFromLine, Bug, CornerDownRight, Pause, Play, RotateCcw, Square, StepForward, TriangleAlert } from 'lucide-react';
import { canRun, isLive, STATE_LABEL, type BreakpointRequest, type CommandRequest, type LaunchRequest, type SessionState } from '@/debug/contract';
import { stopText } from '@/debug/explain';
import type { Optimization, SourceFile, Subject } from '@/runtime/contract';
import { Badge, Button } from '@/ui/primitives';
import { DebugEditor, type BreakpointMark, type ExecutionLine } from './DebugEditor';
import { DisassemblyPanel, RegistersPanel } from './CpuPanel';
import { isRunningState, sameFiles, useDebug } from './debugStore';
import { HistoryPanel } from './HistoryPanel';
import { MemoryPanel } from './MemoryPanel';
import { Hint, Panel, Tabs, useSettled } from './parts';
import { ServiceDot, ServiceNotice, useServiceCheck } from './ServiceNotice';
import { StackPanel } from './StackPanel';
import { VariablesPanel, type MemoryRequest } from './VariablesPanel';

interface Props {
  subject: Subject;
  back: { to: string; label: string };
  files: SourceFile[];
  onChange: (path: string, content: string) => void;
  onRestore?: () => void;
  stdins: { label: string; stdin: string }[];
  suggested?: BreakpointRequest[];
  /** Roteiro da demonstração. */
  guide?: ReactNode;
}

type BottomTab = 'guide' | 'console' | 'build' | 'input';
type SideTab = 'memory' | 'cpu' | 'history';
type LineMap = Record<string, number[]>;

/** Breakpoints por programa, enquanto a página viver: sair e voltar não os perde. */
const remembered = new Map<string, LineMap>();

const STATE_TONE: Record<SessionState, Parameters<typeof Badge>[0]['tone']> = {
  disconnected: 'neutral',
  preparing: 'info',
  compiling: 'info',
  ready: 'ok',
  running: 'info',
  paused: 'accent',
  finished: 'ok',
  cancelled: 'neutral',
  error: 'danger',
};

const STATE_HELP: Record<SessionState, string> = {
  disconnected: 'Nenhuma sessão de debugging aberta.',
  preparing: 'Criando o container e conferindo o isolamento.',
  compiling: 'Compilando com informação de debug.',
  ready: 'Compilado e carregado no GDB; o programa ainda não começou.',
  running: 'O programa está executando. Os painéis mostram a última parada.',
  paused: 'O programa está parado: os painéis mostram este instante.',
  finished: 'O programa terminou. Reinicie para observar de novo.',
  cancelled: 'A sessão foi encerrada.',
  error: 'A sessão terminou com erro.',
};

type Control = { op: Extract<CommandRequest['op'], 'continue' | 'pause' | 'stepOver' | 'stepInto' | 'stepOut' | 'stepInstruction' | 'restart' | 'stop'>; label: string; keys: string; icon: typeof Play; text?: string };

const CONTROLS: Control[] = [
  { op: 'continue', label: 'Continuar', keys: 'F5 · ⌃⌥C', icon: Play },
  { op: 'pause', label: 'Pausar', keys: 'F6 · ⌃⌥P', icon: Pause },
  { op: 'stepOver', label: 'Step Over: executa a linha inteira', keys: 'F10 · ⌃⌥O', icon: StepForward, text: 'Over' },
  { op: 'stepInto', label: 'Step Into: entra na função chamada', keys: 'F11 · ⌃⌥I', icon: ArrowDownToLine, text: 'Into' },
  { op: 'stepOut', label: 'Step Out: executa até a função retornar', keys: '⇧F11 · ⌃⌥U', icon: ArrowUpFromLine, text: 'Out' },
  { op: 'stepInstruction', label: 'Step Instruction: uma instrução de máquina', keys: 'F8 · ⌃⌥M', icon: CornerDownRight, text: 'Instrução' },
  { op: 'restart', label: 'Reiniciar o programa', keys: '⇧⌘F5 · ⌃⌥R', icon: RotateCcw },
  { op: 'stop', label: 'Encerrar a sessão', keys: '⇧F5 · ⌃⌥X', icon: Square },
];

function shortcut(e: KeyboardEvent): Control['op'] | 'go' | null {
  if (e.ctrlKey && e.altKey && !e.metaKey && !e.shiftKey) return ({ KeyC: 'go', KeyP: 'pause', KeyO: 'stepOver', KeyI: 'stepInto', KeyU: 'stepOut', KeyM: 'stepInstruction', KeyR: 'restart', KeyX: 'stop' } as const)[e.code] ?? null;
  if (e.altKey) return null;
  if (e.key === 'F5') return e.shiftKey ? (e.ctrlKey || e.metaKey ? 'restart' : 'stop') : e.ctrlKey || e.metaKey ? null : 'go';
  if (e.ctrlKey || e.metaKey) return null;
  if (e.key === 'F11') return e.shiftKey ? 'stepOut' : 'stepInto';
  if (e.shiftKey) return null;
  return ({ F6: 'pause', F10: 'stepOver', F8: 'stepInstruction' } as const)[e.key] ?? null;
}

export function Workbench({ subject, back, files, onChange, onRestore, stdins, suggested = [], guide }: Props) {
  const service = useServiceCheck();
  const { id, status, reconnecting, launched, build, target, startup, breakpoints, console: output, stop, snapshot, history, expanded, problem, latency } = useDebug();
  const open = useDebug((s) => s.open);
  const send = useDebug((s) => s.send);
  const toggleExpanded = useDebug((s) => s.toggleExpanded);
  const leave = useDebug((s) => s.leave);

  const [active, setActive] = useState(files[0].path);
  const [lines, setLinesState] = useState<LineMap>(() => remembered.get(subject.id) ?? {});
  const [toolchain, setToolchain] = useState<LaunchRequest['toolchain']>('gcc');
  const [optimization, setOptimization] = useState<Optimization>('O0');
  const [stdin, setStdin] = useState(stdins[0]?.stdin ?? '');
  const [bottom, setBottom] = useState<BottomTab>(guide ? 'guide' : 'console');
  const [side, setSide] = useState<SideTab>('memory');
  const [panels, setPanels] = useState({ variables: true, stack: true, inspect: true });
  const [showCompiled, setShowCompiled] = useState(false);
  const [selectedVariable, setSelectedVariable] = useState<string | null>(null);
  const [memorySubject, setMemorySubject] = useState<MemoryRequest | null>(null);
  const autoStart = useRef(false);

  const setLines = useCallback(
    (update: (current: LineMap) => LineMap) =>
      setLinesState((current) => {
        const next = update(current);
        remembered.set(subject.id, next);
        return next;
      }),
    [subject.id],
  );

  const state = status.state;
  const live = isLive(state);
  const paused = state === 'paused';
  const stale = launched !== null && !sameFiles(launched, files);
  /** O que o editor mostra: o código em edição ou exatamente o que foi compilado. */
  const compiledView = stale && showCompiled && launched !== null;
  const shownFiles = compiledView ? launched.files : files;
  const file = shownFiles.find((f) => f.path === active) ?? shownFiles[0];
  const dim = useSettled(state === 'running', 180);
  const ready = service.kind === 'ready';

  // Sair da página encerra a sessão; fechar a aba também.
  useEffect(() => {
    const onHide = () => leave();
    window.addEventListener('pagehide', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      leave();
    };
  }, [leave, subject.id]);

  useEffect(() => {
    if (state === 'ready' && autoStart.current) {
      autoStart.current = false;
      void send({ op: 'start' });
    }
  }, [state, send]);

  // Cada parada leva o editor ao arquivo do frame observado.
  const frame = snapshot?.frames[snapshot.view.level];
  const focusFile = paused ? (snapshot && snapshot.stop.n === stop?.n ? frame?.file : stop?.location.file) : null;
  useEffect(() => {
    if (focusFile) setActive(focusFile);
  }, [focusFile, stop?.n, snapshot?.view.level]);
  useEffect(() => {
    if (stop) setShowCompiled(true);
  }, [stop]);
  useEffect(() => {
    if (state === 'error' && build && build.status !== 'ok') setBottom('build');
  }, [state, build]);
  useEffect(() => {
    setSelectedVariable(null);
  }, [frame?.func]);

  const launch = useCallback(() => {
    if (!ready) return;
    const bps = files.flatMap((f) => (lines[f.path] ?? []).filter((n) => n <= f.content.split('\n').length).map((line) => ({ file: f.path, line })));
    autoStart.current = true;
    setShowCompiled(false);
    setMemorySubject(null);
    void open({ protocol: 1, subject, files, toolchain, optimization, stdin, breakpoints: bps });
    setBottom((b) => (b === 'build' ? 'console' : b));
  }, [ready, files, lines, subject, toolchain, optimization, stdin, open]);

  const perform = useCallback(
    (op: Control['op'] | 'go') => {
      if (op === 'go') {
        if (paused) void send({ op: 'continue' });
        else if (state === 'finished' && live && !stale) void send({ op: 'restart' });
        else if (!isRunningState(state)) launch();
      } else void send({ op });
    },
    [paused, state, live, stale, send, launch],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const op = shortcut(e);
      if (!op) return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat || op.startsWith('step')) perform(op);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [perform]);

  const applyLines = useCallback(
    (next: LineMap) => {
      setLines(() => next);
      // Com o código editado, as linhas já não são as do binário: valem para a próxima compilação.
      if (id && live && !stale) void send({ op: 'setBreakpoints', breakpoints: Object.entries(next).flatMap(([path, list]) => list.map((line) => ({ file: path, line }))) });
    },
    [setLines, id, live, stale, send],
  );
  const toggleLine = (line: number) => {
    const current = lines[active] ?? [];
    applyLines({ ...lines, [active]: current.includes(line) ? current.filter((n) => n !== line) : [...current, line].sort((a, b) => a - b) });
  };
  const markSuggested = () => {
    const next: LineMap = { ...lines };
    for (const b of suggested) next[b.file] = [...new Set([...(next[b.file] ?? []), b.line])].sort((a, b) => a - b);
    applyLines(next);
  };

  const trustSession = launched !== null && !stale;
  const marks = useMemo((): BreakpointMark[] => {
    const own = compiledView ? breakpoints.filter((b) => b.file === file.path).map((b) => b.line) : (lines[file.path] ?? []);
    return own.map((line) => {
      const placed = trustSession || compiledView ? breakpoints.find((b) => b.file === file.path && b.line === line) : undefined;
      if (!placed || !id) return { line, status: 'idle', title: 'Breakpoint ainda não enviado ao GDB' };
      if (!placed.resolved) return { line, status: 'unresolved', title: `Não resolvido: ${placed.message ?? 'nenhuma instrução nesta linha'}` };
      const hits = placed.hits ? ` · atingido ${placed.hits}×` : '';
      if (placed.actualLine !== null && placed.actualLine !== line) return { line, status: 'moved', title: `Esta linha não gera instruções: o GDB o colocou na linha ${placed.actualLine}${hits}` };
      return { line, status: 'resolved', title: `Resolvido em ${placed.locations} ${placed.locations === 1 ? 'endereço' : 'endereços'}${hits}` };
    });
  }, [breakpoints, lines, file.path, compiledView, trustSession, id]);

  const execution = useMemo((): ExecutionLine | null => {
    if (!paused || (stale && !compiledView)) return null;
    const fresh = snapshot && snapshot.stop.n === stop?.n;
    if (fresh && snapshot.view.level > 0) return frame?.file === file.path && frame.line ? { line: frame.line, kind: 'caller' } : null;
    const at = stop?.location;
    return at && at.file === file.path && at.line ? { line: at.line, kind: 'current' } : null;
  }, [paused, stale, compiledView, snapshot, stop, frame, file.path]);

  const flagged = useMemo(() => (build && build.status !== 'ok' && !stale ? build.diagnostics.filter((d) => d.severity !== 'note' && d.file === file.path && d.line).map((d) => d.line!) : []), [build, stale, file.path]);
  const sources = useMemo(() => new Map((launched?.files ?? []).map((f) => [f.path, f.content.split('\n')])), [launched]);
  const previous = useMemo(() => {
    const i = history.findIndex((s) => s.stop.n === snapshot?.stop.n);
    return i > 0 && history[i - 1].stop.run === snapshot?.stop.run ? history[i - 1] : null;
  }, [history, snapshot]);

  const readMemory = (address: string, count: number, from: MemoryRequest | null) => {
    setMemorySubject(from);
    setSide('memory');
    setPanels((p) => ({ ...p, inspect: true }));
    void send({ op: 'readMemory', range: { address, count } });
  };
  const openMemory = (request: MemoryRequest) => readMemory(request.address, Math.max(64, Math.min(512, Math.ceil((request.size ?? 0) / 8) * 8)), request);
  const pointers = snapshot?.registers.filter((r) => r.group === 'pointer' && r.value) ?? [];
  const shortcuts = [...pointers.map((r) => ({ label: r.name, address: r.value! })), ...(snapshot?.registers.filter((r) => ['x29', 'rbp'].includes(r.name) && r.value && r.value !== '0x0').map((r) => ({ label: r.name, address: r.value! })) ?? [])];
  const locked = !paused || dim;
  const observing = snapshot && (paused || state === 'running');
  const buildErrors = build?.diagnostics.filter((d) => d.severity === 'error').length ?? 0;

  return (
    <div className="flex h-[calc(100vh-3.5rem)] min-h-[40rem] flex-col">
      {/* Cabeçalho e controles */}
      <header className="flex min-h-11 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 bg-panel px-3 py-1">
        <Link to={back.to} className="flex items-center gap-1 text-[0.8rem] text-faint hover:text-fg" title={back.label}>
          <ArrowLeft size={14} aria-hidden /> <span className="sr-only">{back.label}</span>
        </Link>
        <h1 className="max-w-[22rem] truncate text-[0.92rem] font-medium text-fg" title={subject.title}>
          {subject.title}
        </h1>
        <Button variant={live && !stale ? 'secondary' : 'primary'} size="sm" disabled={!ready || state === 'preparing' || state === 'compiling'} onClick={launch} title="Compila o código do editor com informação de debug e abre o GDB (F5)">
          <Bug size={13} aria-hidden /> {launched ? (stale ? 'Recompilar e depurar' : 'Recompilar') : 'Compilar e depurar'}
        </Button>
        <div role="toolbar" aria-label="Controles de execução" className="flex items-center gap-px rounded-sm border border-line bg-canvas p-0.5">
          {CONTROLS.map(({ op, label, keys, icon: Icon, text }) => (
            <button
              key={op}
              type="button"
              aria-label={label}
              title={`${label} (${keys})`}
              aria-disabled={!canRun(state, op) || status.closing}
              onClick={() => perform(op)}
              className={`inline-flex h-6 items-center gap-1 rounded-xs px-1.5 text-[0.76rem] transition-colors ${canRun(state, op) && !status.closing ? `hover:bg-hover ${op === 'stop' ? 'text-danger' : op === 'continue' ? 'text-ok' : 'text-fg'}` : 'cursor-not-allowed text-faint/50'}`}
            >
              <Icon size={14} aria-hidden /> {text ? <span className="hidden min-[1280px]:inline">{text}</span> : null}
            </button>
          ))}
        </div>
        <span className="ml-auto flex items-center gap-3">
          <label className="flex items-center gap-1 text-[0.76rem] text-faint">
            <span className="sr-only">Compilador</span>
            <select value={toolchain} onChange={(e) => setToolchain(e.target.value as typeof toolchain)} disabled={live} title={live ? 'Encerre a sessão para trocar' : 'Compilador'} className="h-6 rounded-xs border border-line bg-canvas px-1 font-mono text-[0.74rem] text-muted disabled:text-faint">
              <option value="gcc">GCC</option>
              <option value="clang">Clang</option>
            </select>
          </label>
          <label className="flex items-center gap-1 text-[0.76rem] text-faint">
            <span className="sr-only">Otimização</span>
            <select value={optimization} onChange={(e) => setOptimization(e.target.value as Optimization)} disabled={live} title={live ? 'Encerre a sessão para trocar' : '-O0 preserva a relação com o código; com otimização, variáveis somem e linhas se misturam'} className="h-6 rounded-xs border border-line bg-canvas px-1 font-mono text-[0.74rem] text-muted disabled:text-faint">
              <option value="O0">-O0</option>
              <option value="O1">-O1</option>
              <option value="O2">-O2</option>
              <option value="O3">-O3</option>
            </select>
          </label>
          <ServiceDot service={service} />
        </span>
      </header>
      {/* Altura fixa: a chegada de uma parada não desloca o editor. */}
      <div role="status" aria-live="polite" className="flex h-7 shrink-0 items-center gap-2 border-b border-line px-3 text-[0.8rem]">
        <span title={STATE_HELP[state]}>
          <Badge tone={reconnecting ? 'warn' : STATE_TONE[state]}>{reconnecting ? 'Reconectando' : status.closing ? 'Encerrando' : STATE_LABEL[state]}</Badge>
        </span>
        <span className="truncate text-muted">
          {paused && stop ? (
            <>
              {snapshot?.stop.n !== stop.n && status.message ? `${status.message} ` : null}
              {stopText(stop)} · <span className="font-mono text-[0.76rem] text-fg">{stop.location.func}{stop.location.file ? ` · ${stop.location.file}:${stop.location.line}` : ' · sem fonte'}</span>
            </>
          ) : (
            status.message ?? ''
          )}
        </span>
      </div>

      {!ready && !live ? (
        <div className="border-b border-line p-3">
          <ServiceNotice service={service} />
        </div>
      ) : null}
      {problem ? (
        <p role="alert" className="border-b border-warn/30 bg-warn-soft px-3 py-1 text-[0.82rem] text-fg">
          <TriangleAlert size={13} className="mr-1.5 inline text-warn" aria-hidden />O GDB recusou a operação: {problem}
        </p>
      ) : null}
      {stop?.reason === 'signal' && paused ? (
        <p role="alert" className="border-b border-danger/30 bg-danger-soft px-3 py-1 text-[0.82rem] text-fg">
          <TriangleAlert size={13} className="mr-1.5 inline text-danger" aria-hidden />
          {status.message} Suba pela call stack até o seu código e inspecione as variáveis envolvidas. Continuar encerra o programa pelo sinal.
        </p>
      ) : null}
      {stale ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 border-b border-warn/30 bg-warn-soft px-3 py-1 text-[0.82rem] text-fg">
          <span className="min-w-0">
            <TriangleAlert size={13} className="mr-1.5 inline text-warn" aria-hidden />O código foi editado depois da compilação. {live ? 'A sessão continua no binário antigo' : 'O que está nos painéis é do binário antigo'}: recompile para observar a versão nova.
          </span>
          <span className="ml-auto flex items-center gap-1">
            <Button size="sm" variant={compiledView ? 'ghost' : 'secondary'} aria-pressed={!compiledView} onClick={() => setShowCompiled(false)}>
              Código editado
            </Button>
            <Button size="sm" variant={compiledView ? 'secondary' : 'ghost'} aria-pressed={compiledView} onClick={() => setShowCompiled(true)}>
              Código compilado
            </Button>
          </span>
        </div>
      ) : null}

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(26rem,44%)]">
        {/* Editor e console */}
        <div className="flex min-h-0 min-w-0 flex-col border-r border-line">
          <Tabs
            label="Arquivos do programa"
            items={shownFiles.map((f) => ({ id: f.path, label: f.path, badge: stop?.location.file === f.path && paused ? <span className="text-accent" title="Execução neste arquivo">▶</span> : null }))}
            value={file.path}
            onChange={setActive}
            trailing={
              <>
                {compiledView ? <span className="text-2xs text-warn">somente leitura: o que foi compilado</span> : null}
                {onRestore && !compiledView ? (
                  <button type="button" onClick={onRestore} className="text-2xs text-faint hover:text-fg">
                    Restaurar original
                  </button>
                ) : null}
              </>
            }
          />
          <div className="min-h-0 flex-[3_1_0]">
            <DebugEditor
              key={`${compiledView ? 'c' : 'e'}:${file.path}`}
              value={file.content}
              onChange={
                compiledView
                  ? undefined
                  : (content) => {
                      // Quem está digitando continua no próprio código; a visão compilada volta na próxima parada.
                      setShowCompiled(false);
                      onChange(file.path, content);
                    }
              }
              label={`Editor: ${file.path}`}
              marks={marks}
              execution={execution}
              flagged={flagged}
              onToggle={compiledView ? undefined : toggleLine}
              onMoved={compiledView ? undefined : (moved) => setLines((l) => ({ ...l, [file.path]: moved }))}
            />
          </div>
          <Tabs<BottomTab>
            label="Saída e roteiro"
            items={[
              ...(guide ? [{ id: 'guide' as const, label: 'Roteiro' }] : []),
              { id: 'console', label: 'Console' },
              { id: 'build', label: 'Compilação', badge: buildErrors ? <span className="text-danger">{buildErrors}</span> : build?.warnings ? <span className="text-warn">{build.warnings}</span> : null },
              { id: 'input', label: 'Entrada (stdin)', badge: stdin ? <span className="text-faint">{new TextEncoder().encode(stdin).length} B</span> : null },
            ]}
            value={bottom}
            onChange={setBottom}
            trailing={
              suggested.length && bottom === 'guide' ? (
                <button type="button" onClick={markSuggested} disabled={stale} className="text-2xs text-accent hover:text-accent-strong disabled:text-faint">
                  Marcar breakpoints sugeridos
                </button>
              ) : null
            }
          />
          <div className="min-h-0 flex-[1.4_1_0] overflow-auto" role="tabpanel">
            {bottom === 'guide' ? guide : null}
            {bottom === 'console' ? <Console output={output} empty={state === 'disconnected' ? 'Nenhum programa foi iniciado.' : 'O programa ainda não escreveu nada.'} /> : null}
            {bottom === 'build' ? <BuildOutput /> : null}
            {bottom === 'input' ? (
              <div className="flex h-full flex-col gap-2 px-3 py-2">
                <p className="text-[0.78rem] text-faint">
                  Texto entregue ao programa como entrada padrão, definido antes de iniciar. {live && launched && launched.stdin !== stdin ? <span className="text-warn">Mudou desde a compilação: recompile para usá-lo.</span> : null}
                </p>
                {stdins.length > 1 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {stdins.map((s) => (
                      <button key={s.label} type="button" onClick={() => setStdin(s.stdin)} aria-pressed={stdin === s.stdin} className={`rounded-xs border px-2 py-0.5 text-[0.76rem] ${stdin === s.stdin ? 'border-accent/50 text-fg' : 'border-line text-muted hover:text-fg'}`}>
                        {s.label}
                      </button>
                    ))}
                  </div>
                ) : null}
                <textarea value={stdin} onChange={(e) => setStdin(e.target.value)} aria-label="Entrada padrão do programa" spellCheck={false} className="min-h-12 flex-1 resize-none rounded-sm border border-line bg-canvas px-2 py-1.5 font-mono text-[0.78rem] text-fg" />
              </div>
            ) : null}
          </div>
        </div>

        {/* Inspeção */}
        <div className="flex min-h-0 min-w-0 flex-col" aria-busy={dim}>
          <Panel title="Variáveis" grow={3.6} open={panels.variables} onToggle={() => setPanels((p) => ({ ...p, variables: !p.variables }))} dim={dim} aside={observing ? <ViewLabel stale={stale} level={snapshot.view.level} func={frame?.func} /> : null}>
            {observing ? (
              <VariablesPanel snapshot={snapshot} history={history} expanded={expanded} selected={selectedVariable} disabled={locked} byteOrder={target?.byteOrder ?? 'little'} onSelect={setSelectedVariable} onExpand={toggleExpanded} onMemory={openMemory} />
            ) : (
              <Hint>{EMPTY[state] ?? 'As variáveis aparecem quando o programa para.'}</Hint>
            )}
          </Panel>
          <Panel title="Call stack" grow={1.6} open={panels.stack} onToggle={() => setPanels((p) => ({ ...p, stack: !p.stack }))} dim={dim} aside={observing ? `${snapshot.depth} ${snapshot.depth === 1 ? 'frame' : 'frames'} · thread ${snapshot.stop.thread}` : null}>
            {observing ? <StackPanel snapshot={snapshot} previous={previous} disabled={locked} onSelect={(level) => void send({ op: 'selectFrame', level })} /> : <Hint>A pilha de chamadas aparece quando o programa para.</Hint>}
          </Panel>
          <section className="flex min-h-0 flex-col" style={panels.inspect ? { flex: '4.2 1 0' } : { flex: '0 0 auto' }} aria-label="Inspeção de baixo nível">
            <Tabs<SideTab>
              label="Inspeção de baixo nível"
              items={[
                { id: 'memory', label: 'Memória' },
                { id: 'cpu', label: 'CPU e Assembly' },
                { id: 'history', label: 'Histórico', badge: history.length ? <span className="text-faint tabular">{history.length}</span> : null },
              ]}
              value={side}
              onChange={(t) => {
                setSide(t);
                setPanels((p) => ({ ...p, inspect: true }));
              }}
              trailing={
                <button type="button" className="text-2xs text-faint hover:text-fg" aria-expanded={panels.inspect} onClick={() => setPanels((p) => ({ ...p, inspect: !p.inspect }))}>
                  {panels.inspect ? 'recolher' : 'abrir'}
                </button>
              }
            />
            {panels.inspect ? (
              <div role="tabpanel" className={`min-h-0 flex-1 overflow-auto transition-opacity duration-100 ${dim && side !== 'history' ? 'opacity-50' : ''}`}>
                {side === 'memory' ? (
                  observing ? (
                    <MemoryPanel memory={snapshot.memory} previous={previous?.memory ?? null} subject={memorySubject} byteOrder={target?.byteOrder ?? 'little'} disabled={locked} shortcuts={shortcuts} onRead={readMemory} />
                  ) : (
                    <Hint>A memória só pode ser lida com o programa parado.</Hint>
                  )
                ) : null}
                {side === 'cpu' ? (
                  observing ? (
                    <div className="flex h-full min-h-0 flex-col">
                      <div className="min-h-0 flex-[3_1_0] overflow-auto border-b border-line">
                        <DisassemblyPanel snapshot={snapshot} target={target} sources={sources} />
                      </div>
                      <div className="min-h-0 flex-[2_1_0] overflow-auto">
                        <RegistersPanel snapshot={snapshot} previous={previous} target={target} />
                      </div>
                    </div>
                  ) : (
                    <Hint>Registradores e instruções aparecem quando o programa para.</Hint>
                  )
                ) : null}
                {side === 'history' ? <HistoryPanel history={history} /> : null}
              </div>
            ) : null}
          </section>
        </div>
      </div>

      <footer className="flex h-6 shrink-0 items-center gap-4 overflow-hidden border-t border-line bg-panel px-3 font-mono text-2xs whitespace-nowrap text-faint">
        {target ? (
          <>
            <span title="Processo do debugger, dentro do container">GDB {target.gdb}{status.processes.debugger ? ` · pid ${status.processes.debugger}` : ''}</span>
            <span title="Processo do programa depurado, dentro do container">{status.processes.program ? `programa · pid ${status.processes.program}` : 'programa não está em execução'}</span>
            <span title={`${target.compiler} · ${target.flags.join(' ')}`}>{target.target} · {launched?.toolchain === 'clang' ? 'Clang' : 'GCC'} {target.flags.find((f) => /^-O/.test(f))}</span>
            {startup ? <span title={`container ${startup.containerMs} ms · compilação ${startup.compileMs} ms · GDB ${startup.debuggerMs} ms`}>início {startup.totalMs} ms</span> : null}
            {latency ? (
              <span title={`Último comando: ${latency.command}. Tempo entre o comando sair do navegador e chegar a parada; e até chegar o estado completo${snapshot ? ` (leitura no GDB: ${snapshot.tookMs} ms)` : ''}.`} data-latency>
                parada {latency.stopMs.toFixed(0)} ms{latency.snapshotMs !== null ? ` · painéis ${latency.snapshotMs.toFixed(0)} ms` : ''}
              </span>
            ) : null}
          </>
        ) : (
          <span>Nada é executado até você clicar em “Compilar e depurar”. Usar o debugger não altera seu progresso nas aulas.</span>
        )}
      </footer>
    </div>
  );
}

const EMPTY: Partial<Record<SessionState, string>> = {
  disconnected: 'Clique em “Compilar e depurar”. Sem breakpoints, a execução para na entrada de main.',
  preparing: 'Criando o container…',
  compiling: 'Compilando com informação de debug…',
  ready: 'Programa carregado. Iniciando…',
  running: 'O programa está executando. Pause-o ou espere um breakpoint.',
  finished: 'O programa terminou: não há variáveis para ler. O histórico guarda as paradas observadas.',
  error: 'A sessão terminou com erro. Veja a aba Compilação ou a mensagem acima.',
  cancelled: 'A sessão foi encerrada. O histórico guarda as paradas observadas.',
};

function ViewLabel({ stale, level, func }: { stale: boolean; level: number; func?: string }) {
  return (
    <>
      {stale ? <span className="text-warn">binário antigo</span> : null}
      <span className="truncate font-mono">
        frame {level}: {func ?? '?'}
      </span>
    </>
  );
}

function Console({ output, empty }: { output: { stream: 'stdout' | 'stderr' | 'system'; text: string }[]; empty: string }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [output]);
  return (
    <div className="px-3 py-2 font-mono text-[0.78rem] leading-5">
      {output.length ? (
        <pre className="break-all whitespace-pre-wrap" aria-label="Saída do programa">
          {output.map((chunk, i) => (
            <span key={i} className={chunk.stream === 'stderr' ? 'text-danger' : chunk.stream === 'system' ? 'text-faint italic' : 'text-fg'} title={chunk.stream === 'system' ? 'mensagem do Workbench' : chunk.stream}>
              {chunk.text}
            </span>
          ))}
        </pre>
      ) : (
        <p className="text-faint">{empty}</p>
      )}
      <div ref={end} />
      <p className="mt-2 font-sans text-2xs text-faint">
        stdout em branco, <span className="text-danger">stderr</span> em vermelho. Os dois estão ligados a pseudoterminais: como em um terminal, stdout sai a cada fim de linha — texto sem quebra de linha pode ainda estar no buffer do programa.
      </p>
    </div>
  );
}

function BuildOutput() {
  const build = useDebug((s) => s.build);
  const state = useDebug((s) => s.status.state);
  if (!build) return <Hint>{state === 'compiling' ? 'Compilando…' : 'Nada foi compilado nesta sessão.'}</Hint>;
  return (
    <div className="px-3 py-2">
      <p className={`text-[0.82rem] ${build.status === 'ok' ? 'text-ok' : 'text-danger'}`}>
        {build.status === 'ok' ? 'Compilado com informação de debug' : build.status === 'link-error' ? 'Erro de linking' : build.status === 'timeout' ? 'Tempo de compilação esgotado' : 'Erro de compilação'}
        <span className="text-faint"> · {build.durationMs} ms{build.warnings ? ` · ${build.warnings} warning(s)` : ''}</span>
      </p>
      {build.output ? <pre className="mt-1.5 overflow-x-auto font-mono text-[0.76rem] leading-5 whitespace-pre-wrap text-muted">{build.output}</pre> : <p className="mt-1 text-[0.78rem] text-faint">O compilador não emitiu mensagens.</p>}
    </div>
  );
}
