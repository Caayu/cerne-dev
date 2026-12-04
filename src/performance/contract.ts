/**
 * Contrato do Performance Engineering Lab (Fase 3).
 *
 * Como `src/runtime` e `src/debug`, este diretório é puro (sem React, sem Node) e é importado pelo navegador, pelo
 * serviço local e pelo CLI; por isso os imports internos levam `.ts`. Nada aqui depende de sistema operacional: o que é
 * específico de uma plataforma vive nos adaptadores de `cli/bench`.
 *
 * O navegador só envia os campos enumerados aqui. Não existe campo para comando, flag livre ou caminho da máquina.
 */
import type { Diagnostic, Optimization, SourceFile, Subject } from '../runtime/contract.ts';

export const BENCH_PROTOCOL = 1;
export const RESULT_FORMAT = 'cerne-benchmark-result';
export const RESULT_VERSION = 1;
export const REQUEST_FORMAT = 'cerne-benchmark-request';

/** Tetos que nenhum pedido ultrapassa. Os padrões ficam em `DEFAULT_PLAN` e `DEFAULT_LIMITS`. */
export const BENCH_LIMITS = {
  /** Um benchmark por vez: dois ao mesmo tempo medem um ao outro. */
  sessions: 1,
  requestBytes: 2 * 1024 * 1024,
  resultBytes: 8 * 1024 * 1024,
  variants: 6,
  points: 12,
  rounds: 60,
  samplesPerProcess: 50,
  /** Processos de uma execução inteira (pilotos e medições). */
  processes: 1_500,
  iterations: 1_000_000_000,
  warmupMs: 2_000,
  minRegionMs: 500,
  n: 64 * 1024 * 1024,
  threads: 64,
  memoryBytes: 1024 * 1024 * 1024,
  buildTimeoutMs: 120_000,
  processTimeoutMs: 30_000,
  totalTimeoutMs: 15 * 60_000,
  /** stdout de um processo de benchmark. */
  outputBytes: 256 * 1024,
  checks: 256,
  assemblyBytes: 192 * 1024,
  remarks: 200,
  profileMs: 10_000,
  disconnectedMs: 20_000,
} as const;

export const MODALITIES = ['native', 'sandbox'] as const;
export type BenchModality = (typeof MODALITIES)[number];
export const MODALITY_LABEL: Record<BenchModality, string> = { native: 'Cerne Native', sandbox: 'Cerne Sandbox' };

export const FAMILIES = ['clang', 'gcc', 'msvc'] as const;
export type Family = (typeof FAMILIES)[number];

/** Conjunto de instruções pedido ao compilador: o padrão do alvo, ou AVX2 (x86-64, conferido antes de executar). */
export const ISAS = ['baseline', 'avx2'] as const;
export type Isa = (typeof ISAS)[number];

/** O que o processador E o sistema operacional precisam oferecer para a variante poder executar. */
export const SIMD_FEATURES = ['neon', 'sse2', 'sse4.1', 'avx', 'avx2', 'avx512f'] as const;
export type SimdFeature = (typeof SIMD_FEATURES)[number];

export interface VariantBuild {
  optimization: Optimization;
  isa: Isa;
  /** `false` desliga a vetorização automática, onde o compilador tem flag documentada para isso. */
  vectorize: boolean;
}
export const DEFAULT_VARIANT_BUILD: VariantBuild = { optimization: 'O2', isa: 'baseline', vectorize: true };

export interface VariantSpec {
  id: string;
  label: string;
  /** Arquivos próprios da variante; `variant.cpp` define `kernel`. */
  files: SourceFile[];
  build: VariantBuild;
  requires: SimdFeature[];
  /** Cópia da linha de base usada como controle A/A. */
  control: boolean;
}

export interface Point {
  n: number;
  threads: number;
  /** Parâmetro próprio do experimento (stride, campos, desequilíbrio…). */
  arg: number;
}
export const AXES = ['n', 'threads', 'arg'] as const;
export type Axis = (typeof AXES)[number];

export const ORDERS = ['random', 'alternate'] as const;
export type Order = (typeof ORDERS)[number];

export interface Plan {
  /** Repetições independentes: cada uma é um processo novo por variante e por ponto. */
  rounds: number;
  /** Amostras (lotes) por processo. */
  samples: number;
  /** Chamadas do kernel por amostra; 0 = calibrar no piloto para atingir `minRegionMs`. */
  iterations: number;
  warmupMs: number;
  /** Duração mínima útil da região medida. */
  minRegionMs: number;
  order: Order;
  orderSeed: number;
}
export const DEFAULT_PLAN: Plan = { rounds: 15, samples: 5, iterations: 0, warmupMs: 120, minRegionMs: 5, order: 'random', orderSeed: 1 };

export interface BenchLimits {
  buildTimeoutMs: number;
  processTimeoutMs: number;
  totalTimeoutMs: number;
  /** Memória residente de pico de cada processo. */
  memoryBytes: number;
}
export const DEFAULT_BENCH_LIMITS: BenchLimits = { buildTimeoutMs: 60_000, processTimeoutMs: 10_000, totalTimeoutMs: 4 * 60_000, memoryBytes: 512 * 1024 * 1024 };

/** `measure` mede; `inspect` só compila e mostra o código gerado; `profile` amostra a pilha de uma variante. */
export const KINDS = ['measure', 'inspect', 'profile'] as const;
export type Kind = (typeof KINDS)[number];

export interface BenchConfig {
  kind: Kind;
  subject: Subject;
  modality: BenchModality;
  toolchain: Family;
  /** Dados, preparação, conferência e referência do experimento, iguais para todas as variantes. */
  shared: SourceFile[];
  variants: VariantSpec[];
  baseline: string;
  points: Point[];
  axis: Axis | null;
  seed: number;
  plan: Plan;
  /** Diferença relativa aceita entre valores conferidos (0 = iguais). */
  tolerance: number;
  /** Gerar Assembly e relatórios de otimização depois de medir. */
  inspect: boolean;
  limits: BenchLimits;
}

export interface BenchRequest extends BenchConfig {
  protocol: typeof BENCH_PROTOCOL;
  /** SHA-256 das fontes exibidas a quem autorizou a execução sem isolamento (`trustDigest`). Obrigatório no Native. */
  trust: string | null;
}

/** Pedido gravado em arquivo, para repetir em outra máquina. Não leva autorização: ela é de quem executa. */
export interface RequestDocument extends BenchConfig {
  format: typeof REQUEST_FORMAT;
  version: 1;
}

/* ------------------------------------------------------------------ */
/* Resultado                                                           */
/* ------------------------------------------------------------------ */

/** Uma amostra: um lote de `iterations` chamadas do kernel, cronometrado de ponta a ponta. */
export interface Sample {
  round: number;
  /** Posição do processo dentro da rodada (0 = primeiro a executar). */
  position: number;
  index: number;
  /** Duração do lote. */
  ns: number;
  iterations: number;
  /** Tempo de CPU do processo (todas as threads) no lote; null quando o sistema não informa com resolução útil. */
  cpuNs: number | null;
  instructions: number | null;
  cycles: number | null;
  /** Ciclos em núcleos de desempenho (Apple Silicon). */
  pCycles: number | null;
  /** Trocas de contexto involuntárias. */
  switches: number | null;
  faults: number | null;
}

export interface ProcessRun {
  round: number;
  position: number;
  /** Do pedido de criação ao fim do processo, visto de fora. */
  wallMs: number;
  /** Duração de `main`, vista de dentro. A diferença é inicialização e encerramento do processo. */
  mainMs: number;
  prepareMs: number;
  warmupMs: number;
  /** Soma das regiões medidas. */
  measuredMs: number;
  /** Conferência dos resultados, depois das medições. */
  verifyMs: number;
  peakRssBytes: number | null;
}

/** Divisão de um lote paralelo instrumentado, fora das amostras: a instrumentação custa tempo. */
export interface Anatomy {
  workers: number;
  createNs: number;
  totalNs: number;
  /** Do despacho até a última thread começar. */
  lastStartNs: number;
  /** Trabalho de cada thread. */
  busyNs: number[];
  /** Do fim da primeira thread ao fim da última. */
  imbalanceNs: number;
}

export interface Series {
  variant: string;
  iterations: number;
  samples: Sample[];
  /** Lotes descartados antes das medições, do primeiro processo: mostram o aquecimento. */
  warmup: number[];
  processes: ProcessRun[];
  anatomy: Anatomy | null;
}

export interface PointResult extends Point {
  /** Itens e bytes LÓGICOS processados por chamada do kernel, declarados pelo experimento. Não são tráfego físico de memória. */
  items: number;
  bytes: number;
  series: Series[];
}

export const FAILURES = [
  'unsupported',
  'compile-error',
  'link-error',
  'build-timeout',
  'build-error',
  'crash',
  'nonzero-exit',
  'timeout',
  'output-limit',
  'memory-limit',
  'protocol',
  'incorrect',
  'nondeterministic',
  'cancelled',
] as const;
export type Failure = (typeof FAILURES)[number];
export const FAILURE_LABEL: Record<Failure, string> = {
  unsupported: 'sem suporte aqui',
  'compile-error': 'erro de compilação',
  'link-error': 'erro do linker',
  'build-timeout': 'prazo do build esgotado',
  'build-error': 'falha no build',
  crash: 'encerrada por falha',
  'nonzero-exit': 'código de saída diferente de zero',
  timeout: 'prazo esgotado',
  'output-limit': 'limite de saída',
  'memory-limit': 'limite de memória',
  protocol: 'saída não reconhecida',
  incorrect: 'resultado incorreto',
  nondeterministic: 'não determinística',
  cancelled: 'cancelada',
};

export interface Instruction {
  text: string;
  /** Linha de `variant.cpp`, quando o compilador a informou. */
  line: number | null;
}
export interface AsmFunction {
  symbol: string;
  name: string;
  /** Rótulos locais e instruções, na ordem emitida. */
  body: (Instruction & { label?: boolean })[];
  instructions: number;
  /** Instruções com operandos vetoriais, por contagem textual dos registradores. */
  vector: number;
  branches: number;
}
export interface Inspection {
  /** Assembly emitido pelo compilador com as flags da variante e `-g1` (linhas), sem diretivas. */
  functions: AsmFunction[];
  truncated: boolean;
  syntax: 'aarch64' | 'x86-64 intel' | 'x86-64 msvc' | 'outra';
  flags: string[];
  /** Bytes das seções executáveis do objeto de `variant.cpp`; null quando o formato não foi lido. */
  codeBytes: number | null;
  /** Relatório de otimização do próprio compilador. */
  remarks: Remark[];
  remarksSource: string | null;
}
export interface Remark {
  kind: 'applied' | 'missed' | 'analysis';
  pass: string;
  message: string;
  line: number | null;
}

export interface VariantResult {
  id: string;
  label: string;
  control: boolean;
  build: VariantBuild;
  status: 'ok' | Failure;
  message?: string;
  compile: {
    durationMs: number;
    warnings: number;
    diagnostics: Diagnostic[];
    output: string;
    flags: { compile: string[]; link: string[] };
  } | null;
  /** Valores conferidos, da variante e da referência, quando divergem. */
  mismatch?: { index: number; expected: number; actual: number }[];
  inspection: Inspection | null;
}

export interface CoreGroup {
  name: string;
  physical: number;
  logical: number;
  /** Caches que o sistema declara para o grupo. São descrição do hardware, não medição. */
  l1dBytes?: number;
  l2Bytes?: number;
}
export interface Machine {
  cpu: string;
  arch: string;
  physicalCores: number | null;
  logicalCores: number;
  /** Mais de um grupo: núcleos heterogêneos (Apple Silicon). */
  groups: CoreGroup[];
  memoryBytes: number;
  /** Linha de cache declarada pelo sistema. */
  cacheLineBytes: number | null;
  /** Impressão digital do hardware e do sistema, sem nome, usuário ou número de série. */
  fingerprint: string;
}
export interface Environment {
  os: { platform: string; release: string; name: string };
  machine: Machine;
  modality: BenchModality;
  toolchain: { family: Family; name: string; target: string | null };
  /** Detectado pelo programa em execução: processador e sistema. */
  simd: SimdFeature[];
  /** Fatos do momento da medição: alimentação, modo de economia, carga. */
  conditions: { label: string; value: string }[];
  container?: { image: string; imageId: string; engine: string; cpus: number; memoryBytes: number };
}

export interface Timings {
  environmentMs: number;
  compileMs: number;
  pilotMs: number;
  /** Soma das regiões medidas: o único tempo que entra nas estatísticas. */
  measuredMs: number;
  /** Preparação dos dados, dentro dos processos. */
  prepareMs: number;
  warmupMs: number;
  verifyMs: number;
  /** Inicialização e encerramento dos processos. */
  processMs: number;
  /** Leitura e interpretação das saídas, transferência do container. */
  collectMs: number;
  inspectMs: number;
  totalMs: number;
}

export interface Note {
  code: string;
  severity: 'info' | 'warning' | 'error';
  message: string;
  variant?: string;
}

export interface ProfileFunction {
  name: string;
  /** Amostras com a função no topo da pilha. */
  self: number;
  /** Amostras em que ela aparece em qualquer nível. */
  total: number;
  location: string | null;
}
export interface Profile {
  variant: string;
  tool: string;
  intervalMs: number;
  durationMs: number;
  samples: number;
  functions: ProfileFunction[];
  raw: string;
}

/** Estatística derivada, guardada para leitura fora da plataforma e reconferida na importação. */
export interface Derived {
  point: number;
  variant: string;
  medianNs: number;
  ci: { low: number; high: number } | null;
  speedup: { value: number; low: number; high: number } | null;
}

export interface BenchResult {
  format: typeof RESULT_FORMAT;
  version: typeof RESULT_VERSION;
  id: string;
  producedAt: string;
  outcome: 'complete' | 'cancelled' | 'failed';
  config: BenchConfig;
  hashes: { harness: string; shared: string; variants: Record<string, string> };
  environment: Environment;
  clock: { source: string; tickNs: number; overheadNs: number } | null;
  /** Como instruções e ciclos foram obtidos; null quando não foram. */
  counters: { source: string; what: string } | null;
  variants: VariantResult[];
  points: PointResult[];
  derived: Derived[];
  timings: Timings;
  notes: Note[];
  profile: Profile | null;
}

/* ------------------------------------------------------------------ */
/* Serviço                                                             */
/* ------------------------------------------------------------------ */

export const RUN_STATES = ['preparing', 'compiling', 'calibrating', 'measuring', 'inspecting', 'profiling', 'done', 'failed', 'cancelled'] as const;
export type RunState = (typeof RUN_STATES)[number];
export const RUN_STATE_LABEL: Record<RunState, string> = {
  preparing: 'Preparando o ambiente',
  compiling: 'Compilando',
  calibrating: 'Calibrando e conferindo',
  measuring: 'Medindo',
  inspecting: 'Gerando Assembly',
  profiling: 'Amostrando a pilha',
  done: 'Concluído',
  failed: 'Falhou',
  cancelled: 'Cancelado',
};
export const isFinal = (s: RunState): boolean => s === 'done' || s === 'failed' || s === 'cancelled';

export interface RunStatus {
  state: RunState;
  message?: string;
  /** Processos concluídos e previstos; previsto só depois da calibração. */
  done: number;
  total: number | null;
  estimatedMs: number | null;
}
export interface RunSync {
  id: string;
  subject: Subject;
  status: RunStatus;
  variants: VariantResult[];
  result: BenchResult | null;
}
export type RunEvent =
  | { type: 'sync'; sync: RunSync }
  | { type: 'status'; status: RunStatus }
  | { type: 'variant'; variant: VariantResult }
  | { type: 'samples'; point: number; variant: string; samples: number[] }
  | { type: 'result'; result: BenchResult }
  | { type: 'ping' };

/** As quatro respostas possíveis a "dá para medir isto aqui?". */
export const AVAILABILITY = ['available', 'unavailable', 'unsupported', 'not-measured'] as const;
export type Availability = (typeof AVAILABILITY)[number];
export const AVAILABILITY_LABEL: Record<Availability, string> = { available: 'Disponível', unavailable: 'Indisponível', unsupported: 'Não suportada', 'not-measured': 'Não medida' };

export interface Capability {
  id: string;
  label: string;
  status: Availability;
  /** Ferramenta ou API que a fornece. */
  source: string | null;
  detail: string;
}

export interface ToolchainInfo {
  family: Family;
  name: string;
  target: string | null;
  optimizations: { level: Optimization; flag: string }[];
  /** Existe flag documentada para desligar a vetorização automática. */
  canDisableVectorizer: boolean;
}
export interface BenchStatus {
  protocol: typeof BENCH_PROTOCOL;
  os: Environment['os'];
  machine: Machine;
  native: { allowed: boolean; problem: string | null; toolchains: ToolchainInfo[]; maxThreads: number };
  sandbox: { ready: boolean; problem: string | null; toolchains: ToolchainInfo[]; maxThreads: number; image: string | null; engine: string | null };
  capabilities: Capability[];
  busy: boolean;
  /** Sessões de debugging vivas: um benchmark não começa enquanto houver alguma. */
  debugSessions: number;
}

/** O que uma pessoa autoriza ao executar sem isolamento: exatamente estas fontes. */
export const trustText = (c: Pick<BenchConfig, 'shared' | 'variants'>): string =>
  [...c.shared.map((f) => ['shared', f] as const), ...c.variants.flatMap((v) => v.files.map((f) => [v.id, f] as const))]
    .map(([owner, f]) => `${owner}/${f.path}\0${f.content}\0`)
    .join('');

export const pointKey = (p: Point): string => `${p.n}/${p.threads}/${p.arg}`;
