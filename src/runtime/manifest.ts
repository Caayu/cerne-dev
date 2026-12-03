import {
  CEILING,
  CONTRACT_VERSION,
  DEFAULT_BUILD,
  DEFAULT_LIMITS,
  MANIFEST_FORMAT,
  OPTIMIZATIONS,
  SANITIZERS,
  type BuildConfig,
  type ExecutionCase,
  type ExecutionLimits,
  type ExecutionRequest,
  type Sanitizer,
  type Subject,
} from './contract.ts';
import { Checker, parseJson, utf8Bytes } from './validate.ts';

/**
 * Manifesto declarativo do Cerne Runtime (versão 1). Descreve o que compilar e
 * executar; não há campo para comando, argumento livre, variável de ambiente
 * ou caminho de ferramenta.
 */
export interface RuntimeManifest extends Subject {
  format: typeof MANIFEST_FORMAT;
  version: typeof CONTRACT_VERSION;
  /** Com `content`, o arquivo vem no próprio manifesto; sem, é lido ao lado dele. */
  files: { path: string; content?: string }[];
  build: BuildConfig;
  cases: ExecutionCase[];
  limits: ExecutionLimits;
}

const TRANSLATION_UNIT = /\.(cpp|cc|cxx)$/;
const SOURCE = /\.(cpp|cc|cxx|h|hpp|inl)$/;
const SEGMENT = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;
/** Nomes de dispositivo do Windows: abrir `con.cpp` não abre um arquivo. */
const DEVICE = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i;

export const isTranslationUnit = (path: string): boolean => TRANSLATION_UNIT.test(path);

/** Motivo pelo qual um caminho é recusado, ou null. Lista de permissão, não de bloqueio. */
export function pathProblem(path: string): string | null {
  if (path.length > 120) return 'caminho longo demais';
  if (path.includes('\\')) return 'use / como separador';
  if (path.startsWith('/') || path.includes(':')) return 'caminho absoluto não é permitido';
  const segments = path.split('/');
  if (segments.some((s) => s === '..' || s === '.')) return 'o caminho não pode sair do projeto';
  if (segments.length > 8) return 'pastas demais';
  for (const s of segments) {
    if (!SEGMENT.test(s) || s.endsWith('.')) return 'use apenas letras, números, _ - e . em cada nome';
    if (DEVICE.test(s)) return 'nome reservado pelo Windows';
  }
  return SOURCE.test(path) ? null : 'extensão não suportada (.cpp .cc .cxx .h .hpp .inl)';
}

const ID = /^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)?$/;

export function checkSubject(c: Checker, id: unknown, title: unknown, at = ''): Subject {
  const cleanId = c.line(id, `${at}id`, 160);
  if (typeof id === 'string' && !ID.test(cleanId)) c.fail(`${at}id`, 'use minúsculas, números e hífens, com no máximo uma /');
  return { id: cleanId, title: c.line(title, `${at}title`) };
}

export function checkBuild(c: Checker, value: unknown, at: string): BuildConfig {
  const o = c.object(value, at, ['standard', 'optimization', 'sanitizers', 'assembly']);
  const sanitizers =
    o.sanitizers === undefined ? [] : c.array(o.sanitizers, `${at}.sanitizers`, 0, SANITIZERS.length).map((s, i) => c.oneOf<Sanitizer>(s, `${at}.sanitizers[${i}]`, SANITIZERS));
  if (new Set(sanitizers).size !== sanitizers.length) c.fail(`${at}.sanitizers`, 'há repetição');
  return {
    standard: o.standard === undefined ? DEFAULT_BUILD.standard : c.oneOf(o.standard, `${at}.standard`, ['c++20']),
    optimization: o.optimization === undefined ? DEFAULT_BUILD.optimization : c.oneOf(o.optimization, `${at}.optimization`, OPTIMIZATIONS),
    sanitizers,
    assembly: o.assembly === undefined ? false : c.bool(o.assembly, `${at}.assembly`),
  };
}

export function checkLimits(c: Checker, value: unknown): ExecutionLimits {
  const o = c.object(value, 'limits', ['buildTimeoutMs', 'runTimeoutMs', 'maxOutputBytes']);
  const pick = (key: keyof ExecutionLimits, min: number, max: number) => (o[key] === undefined ? DEFAULT_LIMITS[key] : c.int(o[key], `limits.${key}`, min, max));
  return {
    buildTimeoutMs: pick('buildTimeoutMs', 1_000, CEILING.buildTimeoutMs),
    runTimeoutMs: pick('runTimeoutMs', 100, CEILING.runTimeoutMs),
    maxOutputBytes: pick('maxOutputBytes', 1_024, CEILING.outputBytes),
  };
}

const CASE_KEYS = ['label', 'stdin', 'expectedStdout'] as const;

/** Valida os campos do caso em `raw`; `extraKeys` são os que o relatório acrescenta. */
export function checkCase(c: Checker, value: unknown, at: string, extraKeys: readonly string[] = []): { test: ExecutionCase; raw: Record<string, unknown> } {
  const raw = c.object(value, at, [...CASE_KEYS, ...extraKeys]);
  const test: ExecutionCase = { label: c.line(raw.label, `${at}.label`), stdin: c.text(raw.stdin, `${at}.stdin`, CEILING.caseTextBytes) };
  if (raw.expectedStdout !== undefined) test.expectedStdout = c.text(raw.expectedStdout, `${at}.expectedStdout`, CEILING.caseTextBytes);
  return { test, raw };
}

/** Valida um manifesto inteiro. Lança `InvalidDocument` com todos os problemas encontrados. */
export function parseManifest(text: string): RuntimeManifest {
  const what = 'Manifesto inválido';
  const root = parseJson(text, what, CEILING.manifestBytes);
  const c = new Checker();
  const o = c.object(root, '', ['format', 'version', 'id', 'title', 'files', 'build', 'cases', 'limits']);
  c.oneOf(o.format, 'format', [MANIFEST_FORMAT]);
  c.oneOf(o.version, 'version', [CONTRACT_VERSION]);
  // Sem reconhecer formato e versão, as demais mensagens só confundiriam.
  c.finish(what);

  const subject = checkSubject(c, o.id, o.title);
  const seen = new Set<string>();
  const files = c.array(o.files, 'files', 1, CEILING.files).map((value, i) => {
    const at = `files[${i}]`;
    const f = c.object(value, at, ['path', 'content']);
    const path = c.line(f.path, `${at}.path`);
    const problem = typeof f.path === 'string' ? pathProblem(path) : null;
    if (problem) c.fail(`${at}.path`, problem);
    // O sistema de arquivos do Windows não distingue maiúsculas.
    if (seen.has(path.toLowerCase())) c.fail(`${at}.path`, 'arquivo repetido');
    seen.add(path.toLowerCase());
    return f.content === undefined ? { path } : { path, content: c.text(f.content, `${at}.content`, CEILING.fileBytes) };
  });
  if (files.length && !files.some((f) => isTranslationUnit(f.path))) c.fail('files', 'nenhuma unidade de tradução (.cpp, .cc ou .cxx)');
  if (files.reduce((n, f) => n + utf8Bytes(f.content ?? ''), 0) > CEILING.totalSourceBytes) c.fail('files', `as fontes passam de ${CEILING.totalSourceBytes} bytes`);

  const build = checkBuild(c, o.build === undefined ? {} : o.build, 'build');
  const limits = checkLimits(c, o.limits === undefined ? {} : o.limits);
  const labels = new Set<string>();
  const cases = c.array(o.cases, 'cases', 1, CEILING.cases).map((value, i) => {
    const { test } = checkCase(c, value, `cases[${i}]`);
    if (labels.has(test.label)) c.fail(`cases[${i}].label`, 'rótulo repetido');
    labels.add(test.label);
    return test;
  });
  if (cases.length * limits.runTimeoutMs > CEILING.totalRunMs) c.fail('limits.runTimeoutMs', `com ${cases.length} casos, a execução poderia passar de ${CEILING.totalRunMs} ms`);

  c.finish(what);
  return { format: MANIFEST_FORMAT, version: CONTRACT_VERSION, ...subject, files, build, cases, limits };
}

export function createManifest(subject: Subject, request: ExecutionRequest): RuntimeManifest {
  return { format: MANIFEST_FORMAT, version: CONTRACT_VERSION, id: subject.id, title: subject.title, ...request };
}

/** Nome de arquivo seguro para um id (`aula/exercicio` → `aula.exercicio`). */
export const fileStem = (id: string): string => id.replace('/', '.');
