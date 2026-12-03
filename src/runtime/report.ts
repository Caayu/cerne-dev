import {
  ARTIFACT_FILE,
  BUILD_STATUSES,
  CASE_OUTCOMES,
  CEILING,
  CONTRACT_VERSION,
  ISOLATIONS,
  ORIGINS,
  REPORT_FORMAT,
  REPORT_STATUSES,
  type Artifact,
  type CaseResult,
  type Diagnostic,
  type ExecutionReport,
  type SanitizerFinding,
  type SourceFile,
} from './contract.ts';
import { checkBuild, checkCase, checkLimits, checkSubject, isTranslationUnit, pathProblem } from './manifest.ts';
import { Checker, InvalidDocument, parseJson, utf8Bytes } from './validate.ts';
import { deriveStatus, judgeCase } from './verdict.ts';

/** SHA-256 em hexadecimal, ou null onde a Web Crypto não existe (página fora de contexto seguro). */
export async function sha256(text: string): Promise<string | null> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;
  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function hashSources(files: SourceFile[]): Promise<ExecutionReport['sources']> {
  return Promise.all(files.map(async (f) => ({ path: f.path, sha256: await sha256(f.content) })));
}

const REPORT_KEYS = ['format', 'version', 'origin', 'isolation', 'producedAt', 'platform', 'subject', 'sources', 'toolchain', 'config', 'limits', 'flags', 'build', 'cases', 'artifacts', 'status'] as const;
const CASE_EXTRA = ['outcome', 'stdout', 'stderr', 'exitCode', 'termination', 'finding', 'durationMs'] as const;

/** Lê um arquivo escolhido pelo usuário. O tamanho é conferido antes: o conteúdo só vai para a memória se couber no limite. */
export async function readReport(file: { size: number; text(): Promise<string> }): Promise<ExecutionReport> {
  if (file.size > CEILING.reportBytes) throw new InvalidDocument('Relatório inválido', [{ path: '', message: `o arquivo passa do limite de ${CEILING.reportBytes} bytes` }]);
  return parseReport(await file.text());
}

/**
 * Valida um relatório importado. Ele é um arquivo que o usuário forneceu, não
 * um atestado: aqui só se garante a forma e a coerência interna (o resultado
 * de cada caso e o estado geral têm de seguir dos fatos registrados).
 */
export function parseReport(text: string): ExecutionReport {
  const what = 'Relatório inválido';
  const root = parseJson(text, what, CEILING.reportBytes);
  const c = new Checker();
  const o = c.object(root, '', REPORT_KEYS);
  c.oneOf(o.format, 'format', [REPORT_FORMAT]);
  c.oneOf(o.version, 'version', [CONTRACT_VERSION]);
  c.finish(what);

  const nullableInt = (value: unknown, at: string, min: number, max: number) => (value === null ? null : c.int(value, at, min, max));
  const output = (value: unknown, at: string) => c.text(value, at, 4 * 1024 * 1024);

  const origin = c.oneOf(o.origin, 'origin', ORIGINS);
  const isolation = c.oneOf(o.isolation, 'isolation', ISOLATIONS);
  if ((origin === 'compiler-explorer') !== (isolation === 'service-sandbox')) c.fail('isolation', 'não corresponde à origem');
  const producedAt = c.line(o.producedAt, 'producedAt');
  if (Number.isNaN(Date.parse(producedAt))) c.fail('producedAt', 'deveria ser uma data');
  const platform = o.platform === null ? null : c.line(o.platform, 'platform');

  const s = c.object(o.subject, 'subject', ['id', 'title']);
  const subject = checkSubject(c, s.id, s.title, 'subject.');

  const sources = c.array(o.sources, 'sources', 1, CEILING.files).map((value, i) => {
    const f = c.object(value, `sources[${i}]`, ['path', 'sha256']);
    const hash = f.sha256 === null ? null : c.line(f.sha256, `sources[${i}].sha256`);
    if (hash !== null && !/^[0-9a-f]{64}$/.test(hash)) c.fail(`sources[${i}].sha256`, 'deveria ser um SHA-256 em hexadecimal');
    const path = c.line(f.path, `sources[${i}].path`);
    const problem = path ? pathProblem(path) : null;
    if (problem) c.fail(`sources[${i}].path`, problem);
    return { path, sha256: hash };
  });

  const t = c.object(o.toolchain, 'toolchain', ['family', 'name']);
  const toolchain = { family: c.oneOf(t.family, 'toolchain.family', ['gcc', 'clang', 'msvc'] as const), name: c.line(t.name, 'toolchain.name') };

  const config = checkBuild(c, o.config, 'config');
  const limits = o.limits === null ? null : checkLimits(c, o.limits);
  const f = c.object(o.flags, 'flags', ['compile', 'link']);
  const flagList = (value: unknown, at: string) => c.array(value, at, 0, 64).map((v, i) => c.line(v, `${at}[${i}]`));
  const flags = { compile: flagList(f.compile, 'flags.compile'), link: flagList(f.link, 'flags.link') };

  const b = c.object(o.build, 'build', ['status', 'warnings', 'diagnostics', 'output', 'durationMs']);
  const build = {
    status: c.oneOf(b.status, 'build.status', BUILD_STATUSES),
    warnings: c.int(b.warnings, 'build.warnings', 0, 1_000_000),
    diagnostics: c.array(b.diagnostics, 'build.diagnostics', 0, 5_000).map((value, i): Diagnostic => {
      const at = `build.diagnostics[${i}]`;
      const d = c.object(value, at, ['stage', 'severity', 'message', 'file', 'line', 'column', 'code']);
      return {
        stage: c.oneOf(d.stage, `${at}.stage`, ['compile', 'link'] as const),
        severity: c.oneOf(d.severity, `${at}.severity`, ['error', 'warning', 'note'] as const),
        message: c.text(d.message, `${at}.message`, 65_536),
        ...(d.file !== undefined ? { file: c.line(d.file, `${at}.file`, 2_000) } : {}),
        ...(d.line !== undefined ? { line: c.int(d.line, `${at}.line`, 0, 10_000_000) } : {}),
        ...(d.column !== undefined ? { column: c.int(d.column, `${at}.column`, 0, 10_000_000) } : {}),
        ...(d.code !== undefined ? { code: c.line(d.code, `${at}.code`) } : {}),
      };
    }),
    output: output(b.output, 'build.output'),
    durationMs: nullableInt(b.durationMs, 'build.durationMs', 0, Number.MAX_SAFE_INTEGER),
  };

  const cases = c.array(o.cases, 'cases', 1, CEILING.cases).map((value, i): CaseResult => {
    const at = `cases[${i}]`;
    const { raw, test } = checkCase(c, value, at, CASE_EXTRA);
    let finding: SanitizerFinding | undefined;
    if (raw.finding !== undefined) {
      const v = c.object(raw.finding, `${at}.finding`, ['tool', 'kind']);
      finding = {
        tool: c.oneOf(v.tool, `${at}.finding.tool`, ['AddressSanitizer', 'UndefinedBehaviorSanitizer', 'LeakSanitizer'] as const),
        kind: c.text(v.kind, `${at}.finding.kind`, 4_096),
      };
    }
    const result: CaseResult = {
      ...test,
      outcome: c.oneOf(raw.outcome, `${at}.outcome`, CASE_OUTCOMES),
      stdout: output(raw.stdout, `${at}.stdout`),
      stderr: output(raw.stderr, `${at}.stderr`),
      exitCode: nullableInt(raw.exitCode, `${at}.exitCode`, -2_147_483_648, 4_294_967_295),
      ...(raw.termination !== undefined ? { termination: c.line(raw.termination, `${at}.termination`) } : {}),
      ...(finding ? { finding } : {}),
      durationMs: nullableInt(raw.durationMs, `${at}.durationMs`, 0, Number.MAX_SAFE_INTEGER),
    };
    return result;
  });

  const artifacts = c.array(o.artifacts, 'artifacts', 0, CEILING.files).map((value, i): Artifact => {
    const a = c.object(value, `artifacts[${i}]`, ['kind', 'source', 'file', 'bytes']);
    return {
      kind: c.oneOf(a.kind, `artifacts[${i}].kind`, ['assembly'] as const),
      source: c.line(a.source, `artifacts[${i}].source`),
      file: c.line(a.file, `artifacts[${i}].file`),
      bytes: c.int(a.bytes, `artifacts[${i}].bytes`, 0, CEILING.artifactBytes),
    };
  });

  const status = c.oneOf(o.status, 'status', REPORT_STATUSES);
  // A coerência só se discute entre campos bem formados.
  c.finish(what);
  const report = { format: REPORT_FORMAT, version: CONTRACT_VERSION, origin, isolation, producedAt, platform, subject, sources, toolchain, config, limits, flags, build, cases, artifacts } as const;
  if (deriveStatus(build, cases) !== status) c.fail('status', 'não corresponde aos resultados registrados');
  checkCoherence(c, report);
  c.finish(what);
  return { ...report, status };
}

/** Saída de um processo: cada byte inválido vira um caractere de três bytes, e a redação de caminhos pode alongar o texto. */
const OUTPUT_GROWTH = 4;
/** Os temporizadores podem disparar um pouco antes do prazo. */
const TIMER_SLACK_MS = 50;

type Facts = Pick<ExecutionReport, 'origin' | 'config' | 'limits' | 'build'>;

/** Por que o resultado do caso não segue dos fatos que ele mesmo registra. */
function caseProblem(r: CaseResult, { origin, config, limits, build }: Facts): string | null {
  const local = origin === 'cerne-runtime';
  if (build.status !== 'ok') {
    if (r.outcome !== 'not-run') return 'um caso não pode ter executado sem build';
  } else if (r.outcome === 'not-run') return 'com o build concluído, todo caso é executado';
  if (r.outcome === 'not-run') {
    return r.stdout || r.stderr || r.exitCode !== null || r.durationMs !== null || r.termination || r.finding ? 'um caso não executado não tem saída, código nem duração' : null;
  }

  const stopped = r.outcome === 'timeout' || r.outcome === 'output-limit' || r.outcome === 'cancelled';
  if (r.finding && !config.sanitizers.includes(r.finding.tool === 'UndefinedBehaviorSanitizer' ? 'undefined' : 'address')) return 'achado de sanitizer sem instrumentação';
  if (r.termination && (stopped || r.exitCode === 0)) return 'o processo não pode ter caído e também terminado de outra forma';
  // Um processo interrompido pelo Runtime não chega a ter resultado próprio; os demais são recalculados.
  if (!stopped) {
    const outcome = judgeCase(r, { ...r, timedOut: false });
    if (outcome !== r.outcome) return `os fatos registrados correspondem a "${outcome}"`;
  }
  if (!local) return r.outcome === 'output-limit' || r.outcome === 'cancelled' || r.outcome === 'crash' ? 'resultado que o Compiler Explorer não produz' : null;

  if (r.durationMs === null) return 'falta a duração';
  if (stopped && r.exitCode !== null) return 'um processo interrompido não tem código de saída próprio';
  if (r.outcome === 'nonzero-exit' && r.exitCode === null) return 'falta o código de saída';
  if (limits) {
    if (r.outcome === 'timeout' && r.durationMs < limits.runTimeoutMs - TIMER_SLACK_MS) return 'tempo esgotado antes do limite declarado';
    if (Math.max(utf8Bytes(r.stdout), utf8Bytes(r.stderr)) > limits.maxOutputBytes * OUTPUT_GROWTH) return 'saída maior que o limite declarado';
  }
  return null;
}

/** Coerência entre as partes do relatório. Não autentica nada: um relatório coerente ainda pode ter sido escrito à mão. */
function checkCoherence(c: Checker, r: Omit<ExecutionReport, 'status'>): void {
  const local = r.origin === 'cerne-runtime';
  const unique = (values: string[], at: (i: number) => string, message: string) => values.forEach((v, i) => values.indexOf(v) !== i && c.fail(at(i), message));

  // O sistema de arquivos do Windows não distingue maiúsculas.
  unique(r.sources.map((s) => s.path.toLowerCase()), (i) => `sources[${i}].path`, 'arquivo repetido');
  if (r.sources.length && !r.sources.some((s) => isTranslationUnit(s.path))) c.fail('sources', 'nenhuma unidade de tradução');
  unique(r.cases.map((x) => x.label), (i) => `cases[${i}].label`, 'rótulo repetido');

  for (const [key, present] of [['limits', r.limits !== null], ['platform', r.platform !== null], ['build.durationMs', r.build.durationMs !== null]] as const) {
    if (present !== local) c.fail(key, local ? 'obrigatório em um relatório do Cerne Runtime' : 'não é informado pelo Compiler Explorer');
  }
  if (local && r.sources.some((s) => s.sha256 === null)) c.fail('sources', 'um relatório do Cerne Runtime identifica todas as fontes');

  const instrumented = r.flags.compile.flatMap((f) => f.match(/^[-/]fsanitize=(.*)$/)?.[1].split(',') ?? []);
  if ([...instrumented].sort().join() !== [...r.config.sanitizers].sort().join()) c.fail('flags.compile', 'não correspondem aos sanitizers da configuração');

  const { status, warnings, diagnostics } = r.build;
  const errors = diagnostics.filter((d) => d.severity === 'error');
  const listed = diagnostics.filter((d) => d.severity === 'warning').length;
  if (status === 'ok' && errors.length) c.fail('build', 'há erro registrado em um build bem-sucedido');
  if (status === 'link-error' && errors.some((d) => d.stage === 'compile')) c.fail('build.status', 'há erro de compilação registrado: o linking não teria acontecido');
  if (local && status === 'compile-error' && diagnostics.some((d) => d.stage === 'link')) c.fail('build.status', 'há mensagem do linker em um build que parou na compilação');
  if (!local && (status === 'timeout' || status === 'cancelled')) c.fail('build.status', 'estado que o Compiler Explorer não produz');
  if (warnings < listed || (local && diagnostics.length < CEILING.diagnostics && warnings !== listed)) c.fail('build.warnings', 'não corresponde aos warnings registrados');

  r.cases.forEach((x, i) => {
    const problem = caseProblem(x, r);
    if (problem) c.fail(`cases[${i}].outcome`, problem);
    else if (x.outcome !== 'cancelled' && r.cases[i - 1]?.outcome === 'cancelled') c.fail(`cases[${i}].outcome`, 'depois do cancelamento, nenhum caso é executado');
  });

  if (r.artifacts.length && (!local || !r.config.assembly || status !== 'ok')) c.fail('artifacts', 'não há artefato sem um build local bem-sucedido que o peça');
  unique(r.artifacts.map((a) => a.file), (i) => `artifacts[${i}].file`, 'artefato repetido');
  unique(r.artifacts.map((a) => a.source), (i) => `artifacts[${i}].source`, 'artefato repetido');
  r.artifacts.forEach((a, i) => {
    if (!ARTIFACT_FILE.test(a.file)) c.fail(`artifacts[${i}].file`, 'nome inválido');
    if (!isTranslationUnit(a.source) || !r.sources.some((s) => s.path === a.source)) c.fail(`artifacts[${i}].source`, 'não é uma unidade de tradução do relatório');
  });
}
