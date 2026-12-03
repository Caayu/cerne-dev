import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lessons } from '@/content/lessons';
import { exerciseRequest, exerciseSubject } from '@/features/editor/exerciseRequest';
import { DEFAULT_BUILD, DEFAULT_LIMITS, type BuildConfig, type ExecutionCase, type ExecutionReport, type SourceFile } from '../src/runtime/contract.ts';
import { parseReport } from '../src/runtime/report.ts';
import { createLocalExecutor } from './localExecutor.ts';
import { EXIT, main } from './main.ts';
import { loadProject } from './project.ts';
import { findToolchains } from './toolchains.ts';

/**
 * Verificação REAL do Cerne Runtime, com cada compilador instalado nesta
 * máquina. Compila e executa código deste repositório, sem isolamento:
 *
 *   npm run verify:runtime
 */
const enabled = process.env.VERIFY_RUNTIME === '1';
const toolchains = enabled ? await findToolchains() : [];
const subject = { id: 'verificacao', title: 'Verificação' };
const main_ = (content: string): SourceFile[] => [{ path: 'main.cpp', content }];
const one: ExecutionCase[] = [{ label: 'A', stdin: '', expectedStdout: '' }];

it.skipIf(!enabled)('há ao menos uma toolchain instalada', () => expect(toolchains.length).toBeGreaterThan(0));

describe.skipIf(!enabled).each(toolchains)('$family · $name', (toolchain) => {
  const executor = createLocalExecutor({ toolchain });
  const run = async (files: SourceFile[], change: { build?: Partial<BuildConfig>; cases?: ExecutionCase[]; limits?: object; signal?: AbortSignal } = {}): Promise<ExecutionReport> => {
    const report = await executor.run(
      subject,
      { files, build: { ...DEFAULT_BUILD, ...change.build }, cases: change.cases ?? one, limits: { ...DEFAULT_LIMITS, ...change.limits } },
      change.signal,
    );
    // Todo relatório produzido tem de ser aceito pela importação da plataforma.
    expect(parseReport(JSON.stringify(report))).toEqual(report);
    expect(report).toMatchObject({ origin: 'cerne-runtime', isolation: 'none', toolchain: { family: toolchain.family, name: toolchain.name } });
    expect(report.flags.compile.length).toBeGreaterThan(0);
    return report;
  };

  it('cenário 1: entradas diferentes, resultados diferentes', async () => {
    const lesson = lessons.find((l) => l.id === 'cerne-intro-functions')!;
    const exercise = lesson.exercises.find((e) => (e.testCases?.length ?? 0) > 1)!;
    const go = (code: string) => executor.run(exerciseSubject(lesson.id, exercise), exerciseRequest(exercise, code));
    const solved = await go(exercise.solution.code);
    expect(solved.status).toBe('passed');
    expect(new Set(solved.cases.map((c) => c.stdout)).size).toBeGreaterThan(1);
    const starter = await go(exercise.starter);
    expect(starter.status).toBe('failed');
    expect(starter.cases.map((c) => c.outcome)).toContain('wrong-output');
  });

  it('cenário 2: .h e .cpp compilam separados e linkam; sem uma definição, o linking falha', async () => {
    const { request } = await loadProject('examples/runtime/player/cerne.json');
    expect((await run(request.files, { cases: request.cases })).status).toBe('passed');
    const broken = await run(request.files.filter((f) => f.path !== 'player.cpp'), { cases: request.cases });
    expect(broken).toMatchObject({ status: 'build-failed', build: { status: 'link-error' } });
    expect(broken.build.output).toContain('takeDamage');
    expect(broken.build.diagnostics.some((d) => d.stage === 'link' && d.severity === 'error')).toBe(true);
  });

  it.skipIf(!toolchain.sanitizers.includes('address'))('cenário 3: AddressSanitizer acusa o use-after-free e aprova a correção', async () => {
    const { request } = await loadProject('examples/runtime/use-after-free/cerne.json');
    const report = await run(request.files, { build: request.build, cases: request.cases });
    expect(report).toMatchObject({ status: 'failed', cases: [{ outcome: 'sanitizer', finding: { tool: 'AddressSanitizer', kind: 'heap-use-after-free' } }] });
    expect(report.cases[0].stderr).toContain('uaf.cpp:5');
    const fixed = request.files.map((f) => ({ ...f, content: f.content.replace(/ {4}delete potion;\r?\n/, '').replace('    return 0;', '    delete potion;\n    return 0;') }));
    expect((await run(fixed, { build: request.build, cases: request.cases })).status).toBe('passed');
  });

  it.skipIf(!toolchain.sanitizers.includes('undefined'))('UndefinedBehaviorSanitizer acusa o overflow com sinal', async () => {
    const report = await run(main_('int main(int argc, char**) { int x = 2147483647; x += argc; return x == 0; }\n'), { build: { sanitizers: ['undefined'] } });
    expect(report.build).toMatchObject({ status: 'ok', warnings: 0 });
    expect(report.cases[0]).toMatchObject({ outcome: 'sanitizer', finding: { tool: 'UndefinedBehaviorSanitizer' } });
  });

  it('erro de compilação traz arquivo e linha, e nada é executado', async () => {
    const report = await run(main_('int main() {\n    return naoExiste;\n}\n'));
    expect(report).toMatchObject({ status: 'build-failed', build: { status: 'compile-error' }, cases: [{ outcome: 'not-run' }] });
    expect(report.build.diagnostics).toContainEqual(expect.objectContaining({ stage: 'compile', severity: 'error', file: 'main.cpp', line: 2 }));
  });

  it('um warning impede a aprovação', async () => {
    const report = await run(main_('int main() {\n    int sobra;\n    return 0;\n}\n'));
    expect(report).toMatchObject({ status: 'failed', cases: [{ outcome: 'passed' }] });
    expect(report.build.diagnostics).toContainEqual(expect.objectContaining({ severity: 'warning', line: 2 }));
  });

  it('casos são independentes: nem arquivo nem memória passam de um para outro', async () => {
    const source = '#include <fstream>\n#include <iostream>\nstatic int calls = 0;\nint main() {\n    ++calls;\n    std::cout << calls << std::ifstream("estado.txt").good();\n    std::ofstream("estado.txt") << 1;\n}\n';
    const report = await run(main_(source), { cases: ['A', 'B', 'C'].map((label) => ({ label, stdin: '', expectedStdout: '10' })) });
    expect(report.cases.map((c) => c.outcome)).toEqual(['passed', 'passed', 'passed']);
  });

  it('tempo esgotado em um caso não contamina o seguinte', async () => {
    const source = '#include <iostream>\nint main() {\n    int x = 0;\n    std::cin >> x;\n    volatile bool keep = x == 1;\n    while (keep) {}\n    std::cout << x;\n}\n';
    const report = await run(main_(source), { limits: { runTimeoutMs: 1_000 }, cases: [{ label: 'trava', stdin: '1', expectedStdout: '1' }, { label: 'segue', stdin: '2', expectedStdout: '2' }] });
    expect(report.cases.map((c) => c.outcome)).toEqual(['timeout', 'passed']);
    expect(report.cases[0].exitCode).toBeNull();
    expect(report.status).toBe('failed');
  });

  it('saída sem fim é interrompida no limite', async () => {
    const report = await run(main_('#include <iostream>\nint main() {\n    for (;;) std::cout << "xxxxxxxxxxxxxxxx\\n";\n}\n'), { limits: { maxOutputBytes: 4_096 } });
    expect(report.cases[0].outcome).toBe('output-limit');
    expect(report.cases[0].stdout.length).toBeLessThanOrEqual(4_096);
  });

  it('crash e código de saída são distinguidos', async () => {
    expect((await run(main_('int main() {\n    volatile int* p = nullptr;\n    return *p;\n}\n'), { build: { optimization: 'O0' } })).cases[0]).toMatchObject({ outcome: 'crash' });
    expect((await run(main_('int main() { return 3; }\n'))).cases[0]).toMatchObject({ outcome: 'nonzero-exit', exitCode: 3 });
  });

  it('cancelamento durante o build e durante a execução', async () => {
    const early = new AbortController();
    setTimeout(() => early.abort(), 30);
    const building = await run(main_('#include <iostream>\n#include <regex>\n#include <ranges>\nint main() {}\n'), { signal: early.signal });
    expect(building).toMatchObject({ status: 'cancelled', build: { status: 'cancelled' }, cases: [{ outcome: 'not-run' }] });

    const late = new AbortController();
    const source = main_('int main() {\n    volatile bool keep = true;\n    while (keep) {}\n}\n');
    setTimeout(() => late.abort(), 3_000);
    const running = await run(source, { signal: late.signal, limits: { runTimeoutMs: 30_000 }, cases: [...one, { label: 'B', stdin: '' }] });
    expect(running).toMatchObject({ status: 'cancelled', build: { status: 'ok' }, cases: [{ outcome: 'cancelled' }, { outcome: 'cancelled' }] });
  });

  it('build com tempo esgotado não executa', async () => {
    // Abaixo do mínimo que um manifesto aceita, para esgotar com certeza.
    const report = await executor.run(subject, { files: main_('int main() {}\n'), build: DEFAULT_BUILD, cases: one, limits: { ...DEFAULT_LIMITS, buildTimeoutMs: 1 } });
    expect(report).toMatchObject({ status: 'build-failed', build: { status: 'timeout' }, cases: [{ outcome: 'not-run' }] });
  });

  it('headers em subpastas e arquivos de mesmo nome', async () => {
    const files = [
      { path: 'main.cpp', content: '#include <iostream>\n#include "a/util.h"\n#include "b/util.h"\nint main() { std::cout << a() << b(); }\n' },
      { path: 'a/util.h', content: '#pragma once\nint a();\n' },
      { path: 'a/util.cpp', content: '#include "util.h"\nint a() { return 1; }\n' },
      { path: 'b/util.h', content: '#pragma once\nint b();\n' },
      { path: 'b/util.cpp', content: '#include "util.h"\nint b() { return 2; }\n' },
    ];
    expect((await run(files, { cases: [{ label: 'A', stdin: '', expectedStdout: '12' }] })).status).toBe('passed');
  });

  it('Assembly é gerado por unidade de tradução', async () => {
    const seen = new Map<string, string>();
    const withArtifacts = createLocalExecutor({ toolchain, onArtifact: async (file, content) => void seen.set(file, content.toString()) });
    const { request } = await loadProject('examples/runtime/player/cerne.json');
    const report = await withArtifacts.run(subject, { ...request, build: { ...request.build, assembly: true } });
    expect(report.artifacts.map((a) => a.source)).toEqual(['main.cpp', 'player.cpp']);
    expect(seen.get(report.artifacts[1].file)).toContain('takeDamage');
  });

  it('não deixa workspace para trás nem expõe a pasta do usuário', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cerne-raiz-'));
    try {
      const report = await createLocalExecutor({ toolchain, tmpRoot: root }).run(subject, { files: main_('#error parou\n'), build: DEFAULT_BUILD, cases: one, limits: DEFAULT_LIMITS });
      expect(JSON.stringify(report)).not.toContain('cerne-raiz-');
      expect(await readdir(root)).toEqual([]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it.runIf(process.platform === 'win32')('um processo deixado pelo programa é encerrado e o workspace é apagado', async () => {
    const source = [
      '#include <windows.h>',
      '#include <iostream>',
      'int main(int argc, char**) {',
      '    if (argc > 1) { Sleep(60000); return 0; }',
      '    char self[MAX_PATH];',
      '    GetModuleFileNameA(nullptr, self, MAX_PATH);',
      '    char command[] = "program child";',
      '    STARTUPINFOA startup{};',
      '    startup.cb = sizeof(startup);',
      '    PROCESS_INFORMATION child{};',
      '    if (!CreateProcessA(self, command, nullptr, nullptr, FALSE, DETACHED_PROCESS, nullptr, nullptr, &startup, &child)) return 1;',
      '    CloseHandle(child.hThread);',
      '    CloseHandle(child.hProcess);',
      '    std::cout << "ok";',
      '}',
      '',
    ].join('\n');
    const root = await mkdtemp(join(tmpdir(), 'cerne-orfao-'));
    const notices: string[] = [];
    try {
      const report = await createLocalExecutor({ toolchain, tmpRoot: root, onNotice: (m) => notices.push(m) }).run(subject, { files: main_(source), build: DEFAULT_BUILD, cases: [{ label: 'A', stdin: '', expectedStdout: 'ok' }], limits: DEFAULT_LIMITS });
      expect(report).toMatchObject({ status: 'passed', cases: [{ outcome: 'passed' }] });
      expect(notices).toEqual([expect.stringContaining('program.exe')]);
      // Um executável ainda em uso não poderia ser apagado.
      expect(await readdir(root)).toEqual([]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it('todas as soluções publicadas passam em todos os casos', async () => {
    const problems: string[] = [];
    let total = 0;
    for (const lesson of lessons) {
      for (const exercise of lesson.exercises.filter((e) => e.target === 'cpp')) {
        total++;
        const report = await executor.run(exerciseSubject(lesson.id, exercise), exerciseRequest(exercise, exercise.solution.code));
        if (report.status !== 'passed') problems.push(`${report.subject.id}: ${report.status} ${report.build.output}`);
      }
    }
    expect(problems).toEqual([]);
    expect(total).toBeGreaterThan(0);
  }, 600_000);
});

describe.skipIf(!enabled)('linha de comando, de ponta a ponta', () => {
  let dir = '';
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'cerne-e2e-'));
  });
  afterAll(() => rm(dir, { recursive: true, force: true }));
  const io = { out: () => {}, err: () => {} };

  it('grava o relatório e devolve o código de saída do resultado', async () => {
    const out = join(dir, 'ok.json');
    const argv = ['run', 'examples/runtime/player/cerne.json', '--trust-host-code', '--assembly', '--out', out];
    expect(await main(argv, io, new AbortController().signal)).toBe(EXIT.ok);
    const report = parseReport(await readFile(out, 'utf8'));
    expect(report).toMatchObject({ subject: { id: 'cpp-build-pipeline/t-toolchain' }, status: 'passed' });
    expect(await readdir(join(dir, 'ok-artifacts'))).toEqual(report.artifacts.map((a) => a.file));
    // Um relatório anterior pode ser substituído.
    expect(await main(argv, io, new AbortController().signal)).toBe(EXIT.ok);
    expect(await main(['run', 'examples/runtime/use-after-free/cerne.json', '--trust-host-code', '--out', join(dir, 'uaf.json')], io, new AbortController().signal)).toBe(EXIT.failed);
  });

  it('um cancelamento ainda grava o relatório', async () => {
    const manifest = join(dir, 'm.json');
    await writeFile(
      manifest,
      JSON.stringify({ format: 'cerne-runtime-manifest', version: 1, id: 'laco', title: 'Laço', files: [{ path: 'main.cpp', content: 'int main() { volatile bool k = true; while (k) {} }\n' }], cases: [{ label: 'A', stdin: '' }], limits: { runTimeoutMs: 30_000 } }),
    );
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 3_000);
    const out = join(dir, 'c.json');
    expect(await main(['run', manifest, '--trust-host-code', '--out', out], io, controller.signal)).toBe(EXIT.cancelled);
    expect(parseReport(await readFile(out, 'utf8')).status).toBe('cancelled');
  });
});
