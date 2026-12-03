import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InvalidDocument } from '../src/runtime/validate.ts';
import { UnsupportedError, DEFAULT_BUILD, DEFAULT_LIMITS, type ExecutionRequest } from '../src/runtime/contract.ts';
import { createLocalExecutor } from './localExecutor.ts';
import { EXIT, main } from './main.ts';
import { runProcess, type ProcessRequest } from './process.ts';
import { loadProject } from './project.ts';
import { baseEnv, compileArgs, flagsFor, linkArgs, type LocalToolchain } from './toolchains.ts';

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'cerne-test-'));
});
afterEach(() => rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));

/** Processos reais (Node), sem depender de compilador instalado. */
const node = (script: string, change: Partial<ProcessRequest> = {}) =>
  runProcess({ command: process.execPath, args: ['-e', script], cwd: dir, env: baseEnv(), timeoutMs: 10_000, maxOutputBytes: 65_536, ...change });

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const gone = async (pid: number) => {
  for (let i = 0; i < 50 && alive(pid); i++) await new Promise((r) => setTimeout(r, 100));
  return !alive(pid);
};

describe('processos', () => {
  it('entrega stdin e captura stdout, stderr e código de saída', async () => {
    const r = await node('process.stdin.on("data", d => { process.stdout.write("eco " + d); process.stderr.write("erro"); process.exitCode = 7 })', { stdin: 'olá\n' });
    expect(r).toMatchObject({ stdout: 'eco olá\n', stderr: 'erro', exitCode: 7, timedOut: false, cancelled: false, outputLimited: false });
  });

  it('interrompe ao passar do tempo', async () => {
    const r = await node('console.log(process.pid); setInterval(() => {}, 1000)', { timeoutMs: 500 });
    expect(r).toMatchObject({ timedOut: true, cancelled: false });
    expect(r.durationMs).toBeLessThan(5_000);
    expect(await gone(Number(r.stdout))).toBe(true);
  });

  it('interrompe também os processos filhos', async () => {
    const script = 'const c = require("child_process").spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "inherit" }); console.log(c.pid); setInterval(() => {}, 1000)';
    const r = await node(script, { timeoutMs: 800 });
    expect(r.timedOut).toBe(true);
    expect(await gone(Number(r.stdout))).toBe(true);
  });

  it('cancela durante a execução', async () => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 400);
    const r = await node('console.log(process.pid); setInterval(() => {}, 1000)', { signal: controller.signal });
    expect(r).toMatchObject({ cancelled: true, timedOut: false });
    expect(await gone(Number(r.stdout))).toBe(true);
  });

  it('não inicia nada se já foi cancelado', async () => {
    const r = await node('require("fs").writeFileSync("marca", "")', { signal: AbortSignal.abort() });
    expect(r.cancelled).toBe(true);
    expect(await readdir(dir)).toEqual([]);
  });

  it('limita o volume de saída por stream', async () => {
    const r = await node('const s = "x".repeat(65536); (function f() { process.stdout.write(s, f) })()', { maxOutputBytes: 2_048 });
    expect(r.outputLimited).toBe(true);
    expect(r.stdout).toHaveLength(2_048);
  });

  it('não fica preso a um neto que herdou os pipes', async () => {
    const script = 'require("child_process").spawn(process.execPath, ["-e", "setTimeout(() => {}, 4000)"], { stdio: "inherit", detached: true }).unref(); console.log("fim")';
    const r = await node(script);
    expect(r).toMatchObject({ exitCode: 0, stdout: 'fim\n', timedOut: false });
    expect(r.durationMs).toBeLessThan(3_900);
  });

  it('um programa que não lê a entrada não derruba o CLI', async () => {
    const r = await node('process.exit(0)', { stdin: 'x'.repeat(60_000) });
    expect(r.exitCode).toBe(0);
  });

  it('não interpreta argumentos com shell', async () => {
    const hostile = '"; echo INVADIDO & echo %PATH% $(echo x) `x` > marca';
    const r = await runProcess({ command: process.execPath, args: ['-e', 'console.log(JSON.stringify(process.argv[1]))', hostile], cwd: dir, env: baseEnv(), timeoutMs: 10_000, maxOutputBytes: 65_536 });
    expect(JSON.parse(r.stdout)).toBe(hostile);
    expect(await readdir(dir)).toEqual([]);
  });

  it('não repassa o ambiente do usuário', async () => {
    process.env.CERNE_SEGREDO = 'token';
    try {
      const r = await node('console.log(JSON.stringify(process.env))');
      expect(r.stdout).not.toContain('CERNE_SEGREDO');
      // As que o libuv sempre acrescenta no Windows; qualquer outra seria vazamento do terminal.
      const system = ['HOMEDRIVE', 'HOMEPATH', 'LOGONSERVER', 'PATH', 'SYSTEMDRIVE', 'SYSTEMROOT', 'TEMP', 'USERDOMAIN', 'USERNAME', 'USERPROFILE', 'WINDIR', 'VSLANG', 'LANG'];
      expect(Object.keys(JSON.parse(r.stdout)).filter((k) => !system.includes(k.toUpperCase()))).toEqual([]);
    } finally {
      delete process.env.CERNE_SEGREDO;
    }
  });

  it('um executável inexistente é um erro, não um resultado', async () => {
    await expect(node('', { command: join(dir, 'nada.exe') })).rejects.toThrow();
  });
});

const manifest = (files: object[]) => JSON.stringify({ format: 'cerne-runtime-manifest', version: 1, id: 'p', title: 'P', files, cases: [{ label: 'A', stdin: '' }] });

describe('projeto em disco', () => {
  it('lê arquivos ao lado do manifesto', async () => {
    await mkdir(join(dir, 'src'));
    await writeFile(join(dir, 'src', 'main.cpp'), 'int main() {}');
    await writeFile(join(dir, 'cerne.json'), manifest([{ path: 'src/main.cpp' }]));
    expect((await loadProject(join(dir, 'cerne.json'))).request.files).toEqual([{ path: 'src/main.cpp', content: 'int main() {}' }]);
  });

  it('recusa symlink ou junction que sai da pasta', async () => {
    const outside = await mkdtemp(join(tmpdir(), 'cerne-fora-'));
    try {
      await writeFile(join(outside, 'segredo.cpp'), '// segredo');
      const project = join(dir, 'projeto');
      await mkdir(project);
      // Junction: no Windows, não exige privilégio.
      await symlink(outside, join(project, 'link'), 'junction');
      await writeFile(join(project, 'cerne.json'), manifest([{ path: 'link/segredo.cpp' }]));
      await expect(loadProject(join(project, 'cerne.json'))).rejects.toThrow('fora da pasta do projeto');
    } finally {
      await rm(outside, { recursive: true, force: true });
    }
  });

  it('recusa path traversal, arquivo ausente, pasta e arquivo grande', async () => {
    const attempt = async (path: string) => {
      await writeFile(join(dir, 'cerne.json'), manifest([{ path }]));
      return loadProject(join(dir, 'cerne.json'));
    };
    await expect(attempt('../x.cpp')).rejects.toThrow(InvalidDocument);
    await expect(attempt('nao.cpp')).rejects.toThrow('não encontrado');
    await mkdir(join(dir, 'pasta.cpp'));
    await expect(attempt('pasta.cpp')).rejects.toThrow(InvalidDocument);
    await writeFile(join(dir, 'g.cpp'), 'x'.repeat(256 * 1024 + 1));
    await expect(attempt('g.cpp')).rejects.toThrow('limite');
  });
});

describe('linha de comando', () => {
  const call = async (...argv: string[]) => {
    const text: string[] = [];
    const io = { out: (l: string) => text.push(l), err: (l: string) => text.push(l) };
    return { code: await main(argv, io, new AbortController().signal), text: text.join('\n') };
  };
  const inline = async () => {
    const path = join(dir, 'm.json');
    await writeFile(path, manifest([{ path: 'main.cpp', content: 'int main() {}' }]));
    return path;
  };

  it('sem confiança declarada, não compila nem executa', async () => {
    const out = join(dir, 'r.json');
    const r = await call('run', await inline(), '--out', out);
    expect(r.code).toBe(EXIT.untrusted);
    expect(r.text).toContain('--trust-host-code');
    expect(await readdir(dir)).toEqual(['m.json']);
  });

  it('valida sem executar', async () => expect((await call('validate', await inline())).code).toBe(EXIT.ok));

  it('recusa manifesto inválido antes de qualquer outra coisa', async () => {
    await writeFile(join(dir, 'm.json'), manifest([{ path: '../../x.cpp', content: '' }]));
    expect((await call('run', join(dir, 'm.json'), '--trust-host-code')).code).toBe(EXIT.invalid);
  });

  it.each([['run'], ['nada'], ['run', 'a', 'b'], ['doctor', '--flags', 'x'], []])('recusa uso: %j', async (...argv) => {
    expect((await call(...argv)).code).toBe(EXIT.invalid);
  });

  it('recusa sanitizer e toolchain fora da lista', async () => {
    const path = await inline();
    expect((await call('run', path, '--trust-host-code', '--sanitize', 'address,-fplugin=x')).code).toBe(EXIT.invalid);
    expect((await call('run', path, '--trust-host-code', '--toolchain', 'C:/x/cl.exe', '--out', join(dir, 'r.json'))).code).toBe(EXIT.invalid);
  });

  it('não sobrescreve arquivo que não seja relatório', async () => {
    const path = await inline();
    const r = await call('run', path, '--trust-host-code', '--out', path);
    expect(r.code).toBe(EXIT.invalid);
    expect((await loadProject(path)).subject.id).toBe('p');
  });

  it('não deixa o conteúdo comandar o terminal', async () => {
    const path = join(dir, 'm.json');
    await writeFile(path, manifest([{ path: 'a\u001b[2J.cpp', content: '' }]));
    expect((await call('validate', path)).text).not.toContain('\u001b');
  });
});

describe('executor local', () => {
  const fake = (change: Partial<LocalToolchain> = {}): LocalToolchain => ({ family: 'msvc', name: 'fake', compiler: process.execPath, linker: process.execPath, env: baseEnv(), sanitizers: [], ...change });
  const request: ExecutionRequest = { files: [{ path: 'main.cpp', content: '' }], build: DEFAULT_BUILD, cases: [{ label: 'A', stdin: '' }], limits: DEFAULT_LIMITS };
  const subject = { id: 'p', title: 'P' };

  it('recusa sanitizer que a toolchain não oferece, sem rodar sem ele', async () => {
    const run = createLocalExecutor({ toolchain: fake(), tmpRoot: dir }).run(subject, { ...request, build: { ...DEFAULT_BUILD, sanitizers: ['address'] } });
    await expect(run).rejects.toThrow(UnsupportedError);
  });

  it('recusa sanitizer que não acusa o defeito de controle', async () => {
    const run = createLocalExecutor({ toolchain: fake({ sanitizers: ['address'] }), tmpRoot: dir }).run(subject, { ...request, build: { ...DEFAULT_BUILD, sanitizers: ['address'] } });
    await expect(run).rejects.toThrow('defeito de controle');
  });

  it('revalida os caminhos mesmo sem passar pelo manifesto', async () => {
    const run = createLocalExecutor({ toolchain: fake(), tmpRoot: dir }).run(subject, { ...request, files: [{ path: '../fora.cpp', content: '' }] });
    await expect(run).rejects.toThrow(UnsupportedError);
    expect(await readdir(dir)).toEqual([]);
  });

  it('apaga o workspace, mesmo quando o build falha', async () => {
    const report = await createLocalExecutor({ toolchain: fake(), tmpRoot: dir }).run(subject, request);
    expect(report).toMatchObject({ status: 'build-failed', build: { status: 'compile-error' }, cases: [{ outcome: 'not-run' }] });
    expect(await readdir(dir)).toEqual([]);
  });

  it('as flags derivam só da configuração enumerada', () => {
    const build = { ...DEFAULT_BUILD, optimization: 'O2' as const, sanitizers: ['address' as const] };
    expect(flagsFor(fake(), build).compile).toEqual(expect.arrayContaining(['/std:c++20', '/O2', '/W4', '/fsanitize=address']));
    expect(flagsFor(fake({ family: 'gcc' }), build).compile).toEqual(expect.arrayContaining(['-std=c++20', '-O2', '-Wall', '-Wextra', '-fsanitize=address']));
    expect(compileArgs(fake(), ['/W4'], 'a.cpp', 'o')).toEqual(['/W4', '/c', 'a.cpp', '/Foo']);
    expect(linkArgs(fake({ family: 'gcc' }), ['-g'], ['0.o', '1.o'], 'x')).toEqual(['0.o', '1.o', '-o', 'x', '-g']);
  });
});
