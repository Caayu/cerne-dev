/**
 * Contrato de execução de C++ do Cerne.
 *
 * Independe da interface e de onde o código roda: o Compiler Explorer e o
 * Cerne Runtime local recebem o mesmo `ExecutionRequest` e devolvem o mesmo
 * `ExecutionReport`. Este diretório é puro (sem React, sem Node) porque é
 * importado tanto pelo navegador quanto pelo CLI em `cli/`; por isso os
 * imports internos levam a extensão `.ts`, exigida pelo Node.
 */

export const MANIFEST_FORMAT = 'cerne-runtime-manifest';
export const REPORT_FORMAT = 'cerne-runtime-report';
export const CONTRACT_VERSION = 1;

/* ------------------------------------------------------------------ */
/* Pedido                                                              */
/* ------------------------------------------------------------------ */

export interface SourceFile {
  /** Caminho relativo ao projeto, com `/`. */
  path: string;
  content: string;
}

/** O3 entrou na Fase 3: documentos anteriores continuam válidos, e o MSVC, que não tem esse nível, recusa em vez de trocá-lo. */
export const OPTIMIZATIONS = ['O0', 'O1', 'O2', 'O3'] as const;
export type Optimization = (typeof OPTIMIZATIONS)[number];

export const SANITIZERS = ['address', 'undefined'] as const;
export type Sanitizer = (typeof SANITIZERS)[number];

/** Tudo o que um pedido pode configurar. Não há campo para argumentos livres do compilador. */
export interface BuildConfig {
  standard: 'c++20';
  optimization: Optimization;
  sanitizers: Sanitizer[];
  /** Gera o Assembly de cada unidade de tradução como artefato. */
  assembly: boolean;
}

export interface ExecutionCase {
  label: string;
  stdin: string;
  /** Sem saída esperada, o caso só é executado: não há o que aprovar. */
  expectedStdout?: string;
}

export interface ExecutionLimits {
  /** Orçamento total do build (todas as compilações e o linking). */
  buildTimeoutMs: number;
  /** Orçamento de cada caso. */
  runTimeoutMs: number;
  /** Por stream (stdout, stderr) e por caso. */
  maxOutputBytes: number;
}

export interface ExecutionRequest {
  files: SourceFile[];
  build: BuildConfig;
  cases: ExecutionCase[];
  /** O Compiler Explorer impõe os limites do próprio serviço e ignora estes. */
  limits: ExecutionLimits;
}

/** O que está sendo executado: `<lessonId>/<exerciseId>` ou o id de um projeto. */
export interface Subject {
  id: string;
  title: string;
}

export const DEFAULT_BUILD: BuildConfig = { standard: 'c++20', optimization: 'O1', sanitizers: [], assembly: false };
export const DEFAULT_LIMITS: ExecutionLimits = { buildTimeoutMs: 60_000, runTimeoutMs: 5_000, maxOutputBytes: 65_536 };

/** Tetos que nenhum manifesto pode ultrapassar. */
export const CEILING = {
  manifestBytes: 4 * 1024 * 1024,
  files: 32,
  fileBytes: 256 * 1024,
  totalSourceBytes: 1024 * 1024,
  cases: 32,
  caseTextBytes: 64 * 1024,
  buildTimeoutMs: 120_000,
  runTimeoutMs: 30_000,
  /** Soma do tempo de todos os casos, no pior caso. */
  totalRunMs: 300_000,
  outputBytes: 65_536,
  artifactBytes: 8 * 1024 * 1024,
  /** Binário que o Cerne Sandbox extrai do container de build. */
  binaryBytes: 64 * 1024 * 1024,
  reportBytes: 16 * 1024 * 1024,
  /** Diagnósticos que o executor local registra; a contagem de warnings usa todos. */
  diagnostics: 500,
} as const;

/** Nome que o executor local dá a um artefato: o índice da unidade de tradução. */
export const ARTIFACT_FILE = /^\d+\.(?:s|asm)$/;

/* ------------------------------------------------------------------ */
/* Resultado                                                           */
/* ------------------------------------------------------------------ */

export const ORIGINS = ['compiler-explorer', 'cerne-runtime'] as const;
export type Origin = (typeof ORIGINS)[number];

/**
 * Onde o binário rodou:
 *  - 'service-sandbox'  no sandbox do serviço remoto;
 *  - 'container'        em um container Docker local restrito (Cerne Sandbox);
 *  - 'none'             na máquina do aluno, com as permissões dele (Cerne Native).
 */
export const ISOLATIONS = ['service-sandbox', 'container', 'none'] as const;
export type Isolation = (typeof ISOLATIONS)[number];

export interface Toolchain {
  family: 'gcc' | 'clang' | 'msvc';
  /** Identificação dada pelo próprio compilador ou serviço. */
  name: string;
}

export interface Diagnostic {
  stage: 'compile' | 'link';
  severity: 'error' | 'warning' | 'note';
  message: string;
  file?: string;
  line?: number;
  column?: number;
  /** Código do diagnóstico, quando existe (C2065, LNK2019, -Wunused-variable). */
  code?: string;
}

export const BUILD_STATUSES = ['ok', 'compile-error', 'link-error', 'build-error', 'timeout', 'cancelled'] as const;
/** `build-error`: o build falhou e não há evidência de que etapa foi. */
export type BuildStatus = (typeof BUILD_STATUSES)[number];

export interface BuildResult {
  status: BuildStatus;
  /** Quantidade de warnings; um build com warnings não aprova o conjunto. */
  warnings: number;
  diagnostics: Diagnostic[];
  /** Saída do compilador e do linker, como veio. */
  output: string;
  durationMs: number | null;
}

export const CASE_OUTCOMES = [
  'passed',
  'wrong-output',
  /** Terminou com código 0, sem saída esperada para comparar. */
  'executed',
  'nonzero-exit',
  'crash',
  'sanitizer',
  'timeout',
  'output-limit',
  'cancelled',
  'not-run',
] as const;
export type CaseOutcome = (typeof CASE_OUTCOMES)[number];

export interface SanitizerFinding {
  tool: 'AddressSanitizer' | 'UndefinedBehaviorSanitizer' | 'LeakSanitizer';
  /** `heap-use-after-free`, ou a mensagem do UBSan. */
  kind: string;
}

export interface CaseResult extends ExecutionCase {
  outcome: CaseOutcome;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  /** Sinal (POSIX) ou nome do NTSTATUS (Windows), quando o processo foi derrubado. */
  termination?: string;
  finding?: SanitizerFinding;
  durationMs: number | null;
}

export interface Artifact {
  kind: 'assembly';
  source: string;
  /** Nome do arquivo na pasta de artefatos do relatório. */
  file: string;
  bytes: number;
}

export const REPORT_STATUSES = ['passed', 'executed', 'failed', 'build-failed', 'cancelled'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export interface ExecutionReport {
  format: typeof REPORT_FORMAT;
  version: typeof CONTRACT_VERSION;
  origin: Origin;
  isolation: Isolation;
  /** ISO 8601, no relógio de quem executou. */
  producedAt: string;
  /** Sistema em que o binário rodou (`win32 x64`), quando conhecido. */
  platform: string | null;
  subject: Subject;
  sources: { path: string; sha256: string | null }[];
  toolchain: Toolchain;
  config: BuildConfig;
  /** Limites aplicados; null quando quem os define é o serviço remoto. */
  limits: ExecutionLimits | null;
  /** Flags realmente passadas ao compilador e ao linker. */
  flags: { compile: string[]; link: string[] };
  build: BuildResult;
  cases: CaseResult[];
  artifacts: Artifact[];
  /** Só com `isolation: 'container'`. Relatórios anteriores à Fase 1B não têm o campo. */
  sandbox?: SandboxInfo;
  status: ReportStatus;
}

/** Limites de recursos de um container do Cerne Sandbox. */
export interface ContainerLimits {
  cpus: number;
  memoryBytes: number;
  pids: number;
  /** Soma dos tmpfs graváveis (a memória deles conta na do container). */
  tmpfsBytes: number;
}

/** Fatos lidos de dentro do container, antes de qualquer código do exercício rodar nele. */
export interface ObservedIsolation {
  uid: number;
  /** Capabilities efetivas em hexadecimal (`0000000000000000` sem nenhuma). */
  capEff: string;
  noNewPrivs: boolean;
  /** 2 = filtro seccomp ativo. */
  seccompMode: number;
  /** Interfaces de rede ativas (IFF_UP) além de `lo`. */
  foreignInterfaces: number;
}

/**
 * Identidade do ambiente do Cerne Sandbox. Descreve o que o Runtime aplicou e
 * observou; no relatório importado é uma declaração, não uma prova.
 */
export interface SandboxInfo {
  /** Identifica a execução e rotula os containers dela. */
  runId: string;
  /** `Docker Engine 29.9.3 · linux/amd64`. */
  engine: string;
  image: {
    reference: string;
    /** `sha256:…` — identidade do conteúdo da imagem. */
    id: string;
    /** Hash do contexto de construção (Dockerfile e supervisor). */
    contextHash: string;
  };
  seccomp: { profile: string; sha256: string };
  /** Usuário imposto a todo container. */
  user: string;
  build: ContainerLimits;
  run: ContainerLimits;
  observed: ObservedIsolation;
}

export interface Executor {
  readonly origin: Origin;
  run(subject: Subject, request: ExecutionRequest, signal?: AbortSignal): Promise<ExecutionReport>;
}

/** O pedido foi cancelado antes de haver qualquer resultado a relatar. */
export class CancelledError extends Error {
  override name = 'CancelledError';
}

/** Docker ou o sistema operacional falhou: nada a ver com o código do aluno. Nenhum relatório é produzido. */
export class InfrastructureError extends Error {
  override name = 'InfrastructureError';
}

/** Uma proteção obrigatória não pôde ser aplicada ou confirmada: nada foi executado. */
export class IsolationError extends Error {
  override name = 'IsolationError';
}

/** O executor não consegue atender ao pedido como ele foi feito — e não o degrada em silêncio. */
export class UnsupportedError extends Error {
  override name = 'UnsupportedError';
}
