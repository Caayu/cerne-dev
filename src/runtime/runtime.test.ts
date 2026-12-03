import { describe, expect, it } from 'vitest';
import { lessons } from '@/content/lessons';
import { exerciseManifest } from '@/features/editor/exerciseRequest';
import { CEILING, DEFAULT_BUILD, DEFAULT_LIMITS, type CaseResult, type ExecutionReport } from './contract';
import { failedStage, parseDiagnostics, sanitizerFinding, windowsTermination } from './diagnostics';
import { parseManifest, pathProblem } from './manifest';
import { hashSources, parseReport, sha256 } from './report';
import { InvalidDocument } from './validate';
import { deriveStatus, judgeCase } from './verdict';

const base = () => ({
  format: 'cerne-runtime-manifest',
  version: 1,
  id: 'aula/exercicio',
  title: 'Dobro',
  files: [{ path: 'main.cpp', content: 'int main() {}\n' }] as Record<string, unknown>[],
  cases: [{ label: 'A', stdin: '', expectedStdout: '' }] as Record<string, unknown>[],
});

function issues(doc: unknown): string[] {
  try {
    parseManifest(typeof doc === 'string' ? doc : JSON.stringify(doc));
    return [];
  } catch (err) {
    if (err instanceof InvalidDocument) return err.issues.map((i) => `${i.path}: ${i.message}`);
    throw err;
  }
}

describe('manifesto', () => {
  it('aceita o mínimo e preenche os padrões', () => {
    const m = parseManifest(JSON.stringify(base()));
    expect(m.build).toEqual(DEFAULT_BUILD);
    expect(m.limits).toEqual(DEFAULT_LIMITS);
  });

  it('todo exercício C++ do currículo exporta um manifesto válido', () => {
    const exercises = lessons.flatMap((l) => l.exercises.filter((e) => e.target === 'cpp').map((e) => exerciseManifest(l.id, e, e.starter)));
    expect(exercises.length).toBeGreaterThan(0);
    for (const m of exercises) expect(parseManifest(JSON.stringify(m)), m.id).toEqual(m);
  });

  it.each([
    ['não JSON', '{'],
    ['lista', []],
    ['outro formato', { ...base(), format: 'x' }],
    ['versão futura', { ...base(), version: 2 }],
    ['sem arquivos', { ...base(), files: [] }],
    ['sem unidade de tradução', { ...base(), files: [{ path: 'a.h', content: '' }] }],
    ['sem casos', { ...base(), cases: [] }],
    ['rótulo repetido', { ...base(), cases: [base().cases[0], base().cases[0]] }],
    ['rótulo com controle de terminal', { ...base(), cases: [{ label: 'x\u001b[2J', stdin: '' }] }],
    ['id com caminho', { ...base(), id: '../x' }],
    ['id com três níveis', { ...base(), id: 'a/b/c' }],
    ['stdin que não é texto', { ...base(), cases: [{ label: 'A', stdin: 1 }] }],
    ['arquivo repetido sem diferenciar maiúsculas', { ...base(), files: [{ path: 'a.cpp', content: '' }, { path: 'A.cpp', content: '' }] }],
    ['standard não suportado', { ...base(), build: { standard: 'c++23' } }],
    ['otimização livre', { ...base(), build: { optimization: 'O3 -o /x' } }],
    ['sanitizer desconhecido', { ...base(), build: { sanitizers: ['thread'] } }],
    ['sanitizer repetido', { ...base(), build: { sanitizers: ['address', 'address'] } }],
    ['timeout acima do teto', { ...base(), limits: { runTimeoutMs: CEILING.runTimeoutMs + 1 } }],
    ['timeout fracionário', { ...base(), limits: { runTimeoutMs: 100.5 } }],
    ['saída acima do teto', { ...base(), limits: { maxOutputBytes: CEILING.outputBytes + 1 } }],
    ['tempo total acima do teto', { ...base(), limits: { runTimeoutMs: 30_000 }, cases: Array.from({ length: 11 }, (_, i) => ({ label: `c${i}`, stdin: '' })) }],
    ['casos demais', { ...base(), cases: Array.from({ length: CEILING.cases + 1 }, (_, i) => ({ label: `c${i}`, stdin: '' })) }],
    ['arquivo grande demais', { ...base(), files: [{ path: 'a.cpp', content: 'é'.repeat(CEILING.fileBytes / 2 + 1) }] }],
    ['fontes grandes demais no total', { ...base(), files: Array.from({ length: 5 }, (_, i) => ({ path: `f${i}.cpp`, content: 'x'.repeat(CEILING.fileBytes) })) }],
  ])('recusa: %s', (_, doc) => expect(issues(doc)).not.toEqual([]));

  it.each(['args', 'flags', 'command', 'env', 'compiler', '__proto__', 'shell'])('não tem campo "%s" em nenhum nível', (key) => {
    const inject = (doc: object) => JSON.stringify(doc).replace('{', `{${JSON.stringify(key)}:["x"],`);
    expect(issues(inject(base()))).toContain(`${key}: campo desconhecido`);
    const build = JSON.stringify({ ...base(), build: {} }).replace('"build":{', `"build":{${JSON.stringify(key)}:["x"]`);
    expect(issues(build)).toContain(`build.${key}: campo desconhecido`);
    const cases = JSON.stringify(base()).replace('"cases":[{', `"cases":[{${JSON.stringify(key)}:["x"],`);
    expect(issues(cases)).toContain(`cases[0].${key}: campo desconhecido`);
  });

  it.each([
    '../main.cpp', 'a/../../main.cpp', './main.cpp', '/etc/main.cpp', '//server/share/a.cpp', 'C:/main.cpp', 'C:main.cpp', '..\\main.cpp', 'a\\b.cpp', '\\\\?\\C:\\a.cpp',
    'main.cpp:stream.cpp', 'con.cpp', 'src/NUL.h', 'lpt1.x.cpp', '-o.cpp', '/Feevil.cpp', '@args.cpp', 'a//b.cpp', '', 'a b.cpp', 'a;b.cpp', 'a&b.cpp', '$(x).cpp', '`x`.cpp', '%TEMP%.cpp',
    '.hidden.cpp', 'dir./a.cpp', 'a.cpp ', 'a.cpp.', 'main.exe', 'main.bat', 'main', 'a\u0000.cpp', 'á.cpp', `${'d/'.repeat(8)}a.cpp`, `${'x'.repeat(130)}.cpp`,
  ])('recusa o caminho %j', (path) => {
    expect(pathProblem(path)).not.toBeNull();
    expect(issues({ ...base(), files: [{ path, content: '' }, { path: 'ok.cpp', content: '' }] })).not.toEqual([]);
  });

  it.each(['main.cpp', 'src/core/player.h', 'a_b-c.2.cpp', 'x.cc', 'x.cxx', 'x.hpp', 'x.inl'])('aceita o caminho %s', (path) => expect(pathProblem(path)).toBeNull());
});

describe('diagnósticos', () => {
  it('GCC e Clang', () => {
    expect(parseDiagnostics("main.cpp:3:28: warning: unused variable 'x' [-Wunused-variable]\n    3 | int x;\n<source>:7:1: error: expected ';'\nmain.cpp:9:2: fatal error: no.h: No such file")).toEqual([
      { stage: 'compile', severity: 'warning', file: 'main.cpp', line: 3, column: 28, code: '-Wunused-variable', message: "unused variable 'x'" },
      { stage: 'compile', severity: 'error', file: '<source>', line: 7, column: 1, message: "expected ';'" },
      { stage: 'compile', severity: 'error', file: 'main.cpp', line: 9, column: 2, message: 'no.h: No such file' },
    ]);
  });

  it('MSVC, com e sem coluna', () => {
    expect(parseDiagnostics("main.cpp\r\na.cpp(3,28): warning C4101: 'unused': unreferenced local variable\r\nC:\\p\\b.cpp(5): error C2065: 'x': undeclared identifier")).toEqual([
      { stage: 'compile', severity: 'warning', file: 'a.cpp', line: 3, column: 28, code: 'C4101', message: "'unused': unreferenced local variable" },
      { stage: 'compile', severity: 'error', file: 'C:\\p\\b.cpp', line: 5, code: 'C2065', message: "'x': undeclared identifier" },
    ]);
  });

  it.each([
    'a.obj : error LNK2019: unresolved external symbol "int __cdecl f(int)" (?f@@YAHH@Z) referenced in function main\nx.exe : fatal error LNK1120: 1 unresolved externals',
    'lld-link: error: undefined symbol: int __cdecl f(int)\n>>> referenced by a.o:(main)\nclang++: error: linker command failed with exit code 1 (use -v to see invocation)',
    "/usr/bin/ld: /tmp/a.o: in function `main':\nmain.cpp:(.text+0x10): undefined reference to `f(int)'\ncollect2: error: ld returned 1 exit status",
  ])('distingue falha de linking: %#', (output) => {
    const d = parseDiagnostics(output);
    expect(d.every((x) => x.stage === 'link' && x.severity === 'error')).toBe(true);
    expect(failedStage(d)).toBe('link-error');
  });

  it('erro de compilação prevalece e, sem evidência, a etapa fica indeterminada', () => {
    expect(failedStage(parseDiagnostics("a.cpp:1:1: error: x\ncollect2: error: ld returned 1 exit status"))).toBe('compile-error');
    expect(failedStage(parseDiagnostics('internal error, sorry'))).toBe('build-error');
  });

  it('sanitizer só vale em binário instrumentado', () => {
    const asan = '==12==ERROR: AddressSanitizer: heap-use-after-free on address 0x1';
    expect(sanitizerFinding(asan, [])).toBeUndefined();
    expect(sanitizerFinding(asan, ['undefined'])).toBeUndefined();
    expect(sanitizerFinding(asan, ['address'])).toEqual({ tool: 'AddressSanitizer', kind: 'heap-use-after-free' });
    expect(sanitizerFinding('==1==ERROR: AddressSanitizer: attempting double-free on 0x1', ['address'])?.kind).toBe('double-free');
    expect(sanitizerFinding('==1==ERROR: LeakSanitizer: detected memory leaks', ['address'])).toEqual({ tool: 'LeakSanitizer', kind: 'detected memory leaks' });
    expect(sanitizerFinding('main.cpp:7:31: runtime error: signed integer overflow: 1', ['undefined'])).toEqual({ tool: 'UndefinedBehaviorSanitizer', kind: 'signed integer overflow: 1' });
  });

  it('reconhece a forma de término no Windows', () => {
    expect(windowsTermination(3221225477)).toBe('STATUS_ACCESS_VIOLATION');
    expect(windowsTermination(-1073741819)).toBe('STATUS_ACCESS_VIOLATION');
    expect(windowsTermination(0xc0000abc)).toBe('0xC0000ABC');
    expect([0, 1, 255, -1, null].map(windowsTermination)).toEqual([undefined, undefined, undefined, undefined, undefined]);
  });
});

describe('veredito', () => {
  const test = { label: 'A', stdin: '', expectedStdout: '4\n' };
  const ok = { stdout: '4\r\n', exitCode: 0, timedOut: false };
  it('saída certa não compensa outra falha', () => {
    expect(judgeCase(test, ok)).toBe('passed');
    expect(judgeCase(test, { ...ok, stdout: '5' })).toBe('wrong-output');
    expect(judgeCase(test, { ...ok, exitCode: 1 })).toBe('nonzero-exit');
    expect(judgeCase(test, { ...ok, exitCode: null })).toBe('nonzero-exit');
    expect(judgeCase(test, { ...ok, termination: 'SIGSEGV' })).toBe('crash');
    expect(judgeCase(test, { ...ok, finding: { tool: 'AddressSanitizer', kind: 'x' } })).toBe('sanitizer');
    expect(judgeCase(test, { ...ok, outputLimited: true })).toBe('output-limit');
    expect(judgeCase(test, { ...ok, timedOut: true })).toBe('timeout');
    expect(judgeCase(test, { ...ok, cancelled: true })).toBe('cancelled');
    expect(judgeCase({ label: 'A', stdin: '' }, ok)).toBe('executed');
  });
  it('um conjunto só é aprovado sem warnings e com todos os casos', () => {
    expect(deriveStatus({ status: 'ok', warnings: 0 }, [{ outcome: 'passed' }])).toBe('passed');
    expect(deriveStatus({ status: 'ok', warnings: 1 }, [{ outcome: 'passed' }])).toBe('failed');
    expect(deriveStatus({ status: 'ok', warnings: 0 }, [])).toBe('failed');
    expect(deriveStatus({ status: 'ok', warnings: 0 }, [{ outcome: 'passed' }, { outcome: 'not-run' }])).toBe('failed');
    expect(deriveStatus({ status: 'ok', warnings: 0 }, [{ outcome: 'passed' }, { outcome: 'executed' }])).toBe('executed');
    expect(deriveStatus({ status: 'link-error', warnings: 0 }, [{ outcome: 'not-run' }])).toBe('build-failed');
    expect(deriveStatus({ status: 'ok', warnings: 0 }, [{ outcome: 'cancelled' }])).toBe('cancelled');
  });
});

describe('relatório', () => {
  const passed: CaseResult = { label: 'A', stdin: '2\n', expectedStdout: '4\n', outcome: 'passed', stdout: '4\n', stderr: '', exitCode: 0, durationMs: 3 };
  const report = (change: Partial<ExecutionReport> = {}): ExecutionReport => ({
    format: 'cerne-runtime-report',
    version: 1,
    origin: 'cerne-runtime',
    isolation: 'none',
    producedAt: '2026-12-03T12:00:00.000Z',
    platform: 'win32 x64',
    subject: { id: 'aula/exercicio', title: 'Dobro' },
    sources: [{ path: 'main.cpp', sha256: 'a'.repeat(64) }],
    toolchain: { family: 'msvc', name: 'cl' },
    config: DEFAULT_BUILD,
    limits: DEFAULT_LIMITS,
    flags: { compile: ['/W4'], link: [] },
    build: { status: 'ok', warnings: 0, diagnostics: [], output: '', durationMs: 10 },
    cases: [passed],
    artifacts: [],
    status: 'passed',
    ...change,
  });
  const read = (r: unknown) => parseReport(JSON.stringify(r));

  it('ida e volta', () => expect(read(report())).toEqual(report()));

  it.each<[string, unknown]>([
    ['estado declarado acima dos fatos', report({ cases: [{ ...passed, outcome: 'wrong-output', stdout: '5' }] })],
    ['aprovado com saída errada', report({ cases: [{ ...passed, stdout: '5\n' }] })],
    ['aprovado com código de saída', report({ cases: [{ ...passed, exitCode: 1 }] })],
    ['aprovado com achado de sanitizer', report({ cases: [{ ...passed, finding: { tool: 'AddressSanitizer', kind: 'x' } }] })],
    ['achado sem instrumentação', report({ cases: [{ ...passed, outcome: 'sanitizer', finding: { tool: 'AddressSanitizer', kind: 'x' } }], status: 'failed' })],
    ['aprovado com warnings', report({ build: { ...report().build, warnings: 2 } })],
    ['warnings omitidos na contagem', report({ build: { ...report().build, diagnostics: [{ stage: 'compile', severity: 'warning', message: 'x' }] } })],
    ['caso executado sem build', report({ build: { ...report().build, status: 'link-error' }, status: 'build-failed' })],
    ['sem casos', report({ cases: [] })],
    ['isolamento que não corresponde à origem', report({ isolation: 'service-sandbox' })],
    ['campo desconhecido', { ...report(), mastered: true }],
    ['versão futura', { ...report(), version: 2 }],
    ['hash malformado', report({ sources: [{ path: 'main.cpp', sha256: 'zz' }] })],
    ['tipo errado', { ...report(), cases: 'x' }],
    ['outro documento', { app: 'cerne', version: 1 }],
  ])('recusa: %s', (_, doc) => expect(() => read(doc)).toThrow(InvalidDocument));

  it('recusa texto que não é JSON ou grande demais', () => {
    expect(() => parseReport('x')).toThrow(InvalidDocument);
    expect(() => parseReport(' '.repeat(CEILING.reportBytes + 1))).toThrow('limite');
  });

  it('identifica as fontes por SHA-256', async () => {
    expect(await sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(await hashSources([{ path: 'a.cpp', content: 'abc' }])).toEqual([{ path: 'a.cpp', sha256: await sha256('abc') }]);
  });
});
