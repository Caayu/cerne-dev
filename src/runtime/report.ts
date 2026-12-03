import {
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
import { checkBuild, checkCase, checkLimits, checkSubject } from './manifest.ts';
import { Checker, parseJson } from './validate.ts';
import { deriveStatus, sameOutput } from './verdict.ts';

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
    return { path: c.line(f.path, `sources[${i}].path`), sha256: hash };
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
  if (build.status === 'ok' && build.diagnostics.some((d) => d.severity === 'error')) c.fail('build', 'há erro registrado em um build bem-sucedido');
  if (build.warnings < build.diagnostics.filter((d) => d.severity === 'warning').length) c.fail('build.warnings', 'menor que os warnings registrados');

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
    const problem = build.status !== 'ok' && result.outcome !== 'not-run' ? 'um caso não pode ter executado sem build' : incoherence(result, config.sanitizers.length > 0);
    if (problem) c.fail(`${at}.outcome`, problem);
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
  if (deriveStatus(build, cases) !== status) c.fail('status', 'não corresponde aos resultados registrados');
  c.finish(what);
  return { format: REPORT_FORMAT, version: CONTRACT_VERSION, origin, isolation, producedAt, platform, subject, sources, toolchain, config, limits, flags, build, cases, artifacts, status };
}

function incoherence(r: CaseResult, instrumented: boolean): string | null {
  if (r.outcome === 'passed') {
    if (r.expectedStdout === undefined) return 'aprovado sem saída esperada';
    if (r.exitCode !== 0 || r.finding || r.termination) return 'aprovado sem terminar com código 0';
    if (!sameOutput(r.stdout, r.expectedStdout)) return 'aprovado com saída diferente da esperada';
  }
  if (r.outcome === 'executed' && (r.expectedStdout !== undefined || r.exitCode !== 0)) return 'não corresponde aos fatos do caso';
  if (r.outcome === 'sanitizer' && (!r.finding || !instrumented)) return 'achado de sanitizer sem instrumentação';
  return null;
}
