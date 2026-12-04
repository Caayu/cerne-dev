/**
 * Contrato do Debugger Workbench entre o navegador e o serviço local.
 *
 * Como `src/runtime`, este diretório é puro (sem React, sem Node) e é importado
 * pelo navegador e pelo CLI; por isso os imports internos levam `.ts`.
 *
 * O navegador só envia operações enumeradas aqui. Não existe campo para comando
 * de shell, comando do GDB, expressão ou caminho fora do projeto.
 */
import type { Diagnostic, Optimization, SourceFile, Subject } from '../runtime/contract.ts';

export const DEBUG_PROTOCOL = 1;
export const DEFAULT_DEBUG_PORT = 5190;

/** Tetos do serviço. Nenhum pedido os altera. */
export const DEBUG_LIMITS = {
  sessions: 3,
  requestBytes: 2 * 1024 * 1024,
  buildTimeoutMs: 60_000,
  /** Execução contínua sem parada: depois disto o programa é pausado, não encerrado. */
  runTimeoutMs: 60_000,
  idleMs: 15 * 60_000,
  sessionMs: 60 * 60_000,
  /** Sem nenhum navegador ouvindo os eventos, a sessão é encerrada. */
  disconnectedMs: 20_000,
  commandTimeoutMs: 20_000,
  stdinBytes: 64 * 1024,
  /** Saída do programa por início. */
  outputBytes: 256 * 1024,
  breakpoints: 64,
  frames: 64,
  memoryBytes: 512,
  instructions: 500,
  expanded: 64,
} as const;

/* ------------------------------------------------------------------ */
/* Estados                                                             */
/* ------------------------------------------------------------------ */

export const SESSION_STATES = ['disconnected', 'preparing', 'compiling', 'ready', 'running', 'paused', 'finished', 'cancelled', 'error'] as const;
export type SessionState = (typeof SESSION_STATES)[number];

export const STATE_LABEL: Record<SessionState, string> = {
  disconnected: 'Desconectado',
  preparing: 'Preparando',
  compiling: 'Compilando',
  ready: 'Pronto',
  running: 'Executando',
  paused: 'Pausado',
  finished: 'Finalizado',
  cancelled: 'Cancelado',
  error: 'Erro',
};

export const OPERATIONS = ['start', 'continue', 'pause', 'stepInto', 'stepOver', 'stepOut', 'stepInstruction', 'restart', 'stop', 'setBreakpoints', 'selectFrame', 'expand', 'readMemory'] as const;
export type Operation = (typeof OPERATIONS)[number];

/** Operações aceitas em cada estado. Fora daqui, o pedido é recusado sem chegar ao GDB. */
export const ALLOWED: Record<SessionState, readonly Operation[]> = {
  disconnected: [],
  preparing: ['stop'],
  compiling: ['stop'],
  ready: ['start', 'stop', 'setBreakpoints'],
  running: ['pause', 'restart', 'stop', 'setBreakpoints'],
  paused: ['continue', 'stepInto', 'stepOver', 'stepOut', 'stepInstruction', 'restart', 'stop', 'setBreakpoints', 'selectFrame', 'expand', 'readMemory'],
  finished: ['restart', 'stop', 'setBreakpoints'],
  cancelled: [],
  error: [],
};

export const isLive = (state: SessionState): boolean => ALLOWED[state].length > 0;
export const canRun = (state: SessionState, operation: Operation): boolean => ALLOWED[state].includes(operation);

/* ------------------------------------------------------------------ */
/* Pedidos                                                             */
/* ------------------------------------------------------------------ */

export interface LaunchRequest {
  protocol: typeof DEBUG_PROTOCOL;
  subject: Subject;
  files: SourceFile[];
  toolchain: 'gcc' | 'clang';
  optimization: Optimization;
  stdin: string;
  breakpoints: BreakpointRequest[];
}

export interface BreakpointRequest {
  file: string;
  line: number;
}

/**
 * Nó da árvore de variáveis: chave da raiz e índices de filhos. A raiz é
 * `nome@linha.nível.deslocamento`, onde os dois últimos identificam o bloco léxico da
 * declaração (nível a partir da função e início em hexadecimal, relativo ao dela). A chave
 * não muda enquanto a declaração está em escopo; não identifica o objeto, cuja duração
 * pode acabar e recomeçar (uma volta de laço) sob a mesma chave.
 */
export type NodeKey = string;

export type CommandRequest =
  | { op: 'start' | 'continue' | 'pause' | 'stepInto' | 'stepOver' | 'stepOut' | 'stepInstruction' | 'restart' | 'stop' }
  | { op: 'setBreakpoints'; breakpoints: BreakpointRequest[] }
  | { op: 'selectFrame'; level: number }
  /** Conjunto completo de nós abertos no frame selecionado. */
  | { op: 'expand'; keys: NodeKey[] }
  /** `null` deixa de acompanhar a região. */
  | { op: 'readMemory'; range: { address: string; count: number } | null };

/* ------------------------------------------------------------------ */
/* Observações                                                         */
/* ------------------------------------------------------------------ */

export interface Location {
  func: string;
  /** Caminho relativo ao projeto; null fora do código do aluno. */
  file: string | null;
  line: number | null;
  address: string;
  /** De onde vem o código sem fonte no projeto (uma biblioteca, por exemplo). */
  module?: string;
}

export interface Breakpoint extends BreakpointRequest {
  /** Linha em que o GDB realmente parou de procurar código. Difere de `line` quando a pedida não gera instruções. */
  actualLine: number | null;
  /** Quantos endereços de máquina o breakpoint cobre (0 = não resolvido). */
  locations: number;
  resolved: boolean;
  hits: number;
  message?: string;
}

export const STOP_REASONS = ['entry', 'breakpoint', 'step', 'function-finished', 'paused', 'run-limit', 'signal', 'other'] as const;
export type StopReason = (typeof STOP_REASONS)[number];

export interface StopInfo {
  /** Número da parada na sessão. */
  n: number;
  /** Número do início do programa: muda a cada restart. */
  run: number;
  reason: StopReason;
  signal?: { name: string; meaning: string };
  /** Valor devolvido pela função, quando Step Out observou um. */
  returnValue?: string;
  thread: number;
  location: Location;
}

export interface FrameArgument {
  name: string;
  value: string | null;
}

export interface Frame extends Location {
  level: number;
  args: FrameArgument[];
}

export const VARIABLE_STATES = ['ok', 'pending', 'optimized-out', 'unavailable', 'unreadable', 'null', 'bad-pointer'] as const;
export type VariableState = (typeof VARIABLE_STATES)[number];
export type VariableDoubt = 'prologue' | 'declaring' | 'constructing' | 'destroying';

export interface VariableNode {
  name: string;
  key: NodeKey;
  role: 'argument' | 'local' | 'static' | 'synthetic' | 'member' | 'base' | 'artificial' | 'element' | 'pointee';
  type: string;
  size: number | null;
  address: string | null;
  kind: 'int' | 'float' | 'bool' | 'char' | 'enum' | 'pointer' | 'function' | 'reference' | 'struct' | 'array' | 'library' | 'other';
  state: VariableState;
  value: string | null;
  expandable: boolean;
  children?: VariableNode[];
  truncated?: boolean;
  count?: number;
  /** Destino de um ponteiro ou referência. */
  target?: string | null;
  /** Para uma referência a ponteiro: o destino do ponteiro. */
  pointee?: string | null;
  /** Bytes do objeto, na ordem da memória (até 16). */
  bytes?: string;
  /** Resumo dos bytes de um objeto maior: só para detectar mudança. */
  digest?: string;
  detail?: string;
  doubt?: VariableDoubt;
  /** Há outra variável de mesmo nome em um bloco mais interno. */
  shadowed?: boolean;
  line?: number;
}

export interface VariableSet {
  /** false em funções sem informação de debug. */
  available: boolean;
  variables: VariableNode[];
  /** Alguma parte da árvore foi cortada pelos limites. */
  truncated: boolean;
  /** Há variáveis em escopo que ficaram fora da lista: ausência não significa saída de escopo. */
  omitted?: boolean;
}

export interface Register {
  name: string;
  /** Hexadecimal com `0x`; null quando o GDB não o obteve. */
  value: string | null;
  group: 'general' | 'pointer' | 'status';
  /** Como o GDB descreve um registrador de status (`[ EL=0 C Z ]`). */
  description?: string;
}

export interface Instruction {
  address: string;
  /** Bytes na ordem da memória. */
  bytes: string;
  mnemonic: string;
  operands: string;
  func: string | null;
  offset: number | null;
  file: string | null;
  line: number | null;
}

export interface Disassembly {
  instructions: Instruction[];
  /** Instrução do frame: no frame 0, a próxima a executar; nos demais, a de retorno. */
  current: string;
  truncated: boolean;
}

export interface MemoryRegion {
  start: string;
  end: string;
  permissions: string;
  /** Nome em /proc/<pid>/maps: `[stack]`, `[heap]`, um arquivo, ou vazio para um mapeamento anônimo. */
  name: string;
}

export interface MemoryRead {
  address: string;
  count: number;
  /** Um item por byte; null onde o GDB não conseguiu ler. */
  bytes: (number | null)[];
  region: MemoryRegion | null;
  message?: string;
}

/** Tudo o que acompanha o frame selecionado. */
export interface FrameView {
  level: number;
  variables: VariableSet;
  disassembly: Disassembly | null;
}

/** Estado observado em uma parada. */
export interface Snapshot {
  stop: StopInfo;
  depth: number;
  frames: Frame[];
  view: FrameView;
  /** Registradores físicos no ponto de parada (frame 0). */
  registers: Register[];
  memory: MemoryRead | null;
  /** Tempo entre a parada informada pelo GDB e este conjunto pronto, no serviço. */
  tookMs: number;
}

export interface TargetInfo {
  gdb: string;
  machine: string;
  bits: number;
  byteOrder: 'little' | 'big';
  compiler: string;
  target: string;
  flags: string[];
  image: { reference: string; id: string };
  engine: string;
}

export interface BuildInfo {
  status: 'ok' | 'compile-error' | 'link-error' | 'timeout';
  warnings: number;
  diagnostics: Diagnostic[];
  output: string;
  durationMs: number;
}

/** Como o programa terminou. */
export interface ExitInfo {
  code: number | null;
  signal: string | null;
}

/** Processos distintos: o debugger observa, o programa é observado. */
export interface Processes {
  debugger: number | null;
  program: number | null;
}

export interface StartupTimings {
  containerMs: number;
  compileMs: number;
  debuggerMs: number;
  totalMs: number;
}

export interface SessionStatus {
  state: SessionState;
  /** Explicação para quem está usando, quando há o que explicar. */
  message?: string;
  /** Pedido de encerramento em andamento. */
  closing: boolean;
  processes: Processes;
  exit?: ExitInfo;
}

/** Retrato completo: abre todo fluxo de eventos, inclusive depois de uma reconexão. */
export interface SessionSync {
  id: string;
  subject: Subject;
  status: SessionStatus;
  build: BuildInfo | null;
  target: TargetInfo | null;
  breakpoints: Breakpoint[];
  console: ConsoleChunk[];
  stop: StopInfo | null;
  snapshot: Snapshot | null;
  startup: StartupTimings | null;
}

export interface ConsoleChunk {
  stream: 'stdout' | 'stderr' | 'system';
  text: string;
}

export type SessionEvent =
  | { type: 'sync'; sync: SessionSync }
  | { type: 'status'; status: SessionStatus }
  | { type: 'build'; build: BuildInfo }
  | { type: 'target'; target: TargetInfo; startup: StartupTimings }
  | { type: 'breakpoints'; breakpoints: Breakpoint[] }
  | { type: 'console'; chunk: ConsoleChunk }
  | { type: 'console-clear' }
  | { type: 'stopped'; stop: StopInfo }
  | { type: 'snapshot'; snapshot: Snapshot }
  | { type: 'ping' };

export type CommandResult =
  | { ok: true; view?: FrameView; memory?: MemoryRead | null; tookMs: number }
  | { ok: false; error: CommandError };

export type CommandError = { code: 'invalid' | 'state' | 'debugger' | 'gone'; message: string };

export interface ServiceStatus {
  protocol: typeof DEBUG_PROTOCOL;
  /** O ambiente (Docker e imagem) está pronto para abrir sessões. */
  ready: boolean;
  /** Por que não está. */
  problem?: string;
  image?: string;
  engine?: string;
  sessions: number;
}

/** Endereço aceito nas leituras: hexadecimal de até 64 bits. */
export const ADDRESS = /^0x[0-9a-f]{1,16}$/;
/** Chave de nó; a parte do nome aceita identificadores com acento. */
export const NODE_KEY = /^[\p{L}_$<][\p{L}\p{N}_$<>]*@\d{1,7}\.\d{1,3}(?:\.[0-9a-f]{1,16})?(?:\/\d{1,4}){0,12}$/u;
