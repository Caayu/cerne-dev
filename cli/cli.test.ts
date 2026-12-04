import { copyFile, link, mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InvalidDocument } from '../src/runtime/validate.ts';
import { CEILING, REPORT_FORMAT, UnsupportedError, DEFAULT_BUILD, DEFAULT_LIMITS, type ExecutionReport, type ExecutionRequest } from '../src/runtime/contract.ts';
import { parseReport } from '../src/runtime/report.ts';
import { parseSnapshot, snapshot, survivorsOf, sweepDescendants, terminateConfirmed, type ProcessRow } from './descendants.ts';
import { createLocalExecutor } from './localExecutor.ts';
import { EXIT, main } from './main.ts';
import { openOutput, OutputError } from './output.ts';
import { runProcess, type ProcessRequest } from './process.ts';
import { loadProject } from './project.ts';
import { baseEnv, compileArgs, findToolchains, flagsFor, linkArgs, type LocalToolchain } from './toolchains.ts';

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

  it('só resolve depois de encerrar, e sem esperar além do prazo', async () => {
    const r = await node('console.log(process.pid); setInterval(() => {}, 1000)', { timeoutMs: 500 });
    expect(alive(Number(r.stdout))).toBe(false);
    expect(r.leftover).toBeUndefined();
  });

  it('com o orçamento esgotado, nem inicia', async () => {
    const r = await node('require("fs").writeFileSync("marca", "")', { timeoutMs: 0 });
    expect(r).toMatchObject({ timedOut: true, exitCode: null });
    expect(r.span).toBeUndefined();
    expect(await readdir(dir)).toEqual([]);
  });

  /** Uma cópia do Node dentro de `dir` faz o papel do programa compilado no workspace. */
  const program = async (script: string, change: Partial<ProcessRequest> = {}) => {
    const exe = join(await realpath(dir), 'program.exe');
    await copyFile(process.execPath, exe);
    return node(script, { command: exe, ownsDescendants: true, ...change });
  };
  const windows = process.platform === 'win32';
  const child = (script: string, stdio: string, command = 'process.execPath') => `require("child_process").spawn(${command}, ["-e", ${JSON.stringify(script)}], { stdio: "${stdio}", windowsHide: true, detached: ${windows} })`;
  const idle = 'setInterval(() => {}, 1000)';

  it.each(['inherit', 'ignore'])('encerra o que o programa deixou rodando depois de terminar (stdio %s)', async (stdio) => {
    const r = await program(`const c = ${child(idle, stdio)}; c.unref(); console.log(c.pid); process.exit(0)`);
    const orphan = Number(r.stdout);
    expect(r).toMatchObject({ exitCode: 0, timedOut: false });
    // Em POSIX o grupo cai na saída; no Windows, na varredura.
    const swept = await sweepDescendants([r.span!], await realpath(dir));
    expect(swept).toMatchObject({ incomplete: false, unconfirmed: [] });
    expect(await gone(orphan)).toBe(true);
    if (windows) expect(swept.killed.map((p) => p.pid)).toEqual([orphan]);
  }, 20_000);

  it.runIf(windows)('a varredura alcança descendentes do que sobrou, mesmo de fora do workspace, e poupa quem não descende', async () => {
    const bystander = spawn(process.execPath, ['-e', idle], { stdio: 'ignore', windowsHide: true });
    try {
      // O neto executa um programa de fora do workspace; o pai dele, confirmado e vivo, responde por ele.
      const middle = `const c = ${child(idle, 'ignore', JSON.stringify(process.execPath))}; require("fs").writeSync(1, c.pid + "\\n"); ${idle}`;
      const r = await program(`const c = ${child(middle, 'inherit')}; console.log(c.pid); setTimeout(() => process.exit(0), 1000)`);
      expect(r.leftover).toBe('pipes');
      const pids = r.stdout.trim().split(/\s+/).map(Number);
      expect(pids).toHaveLength(2);
      const swept = await sweepDescendants([r.span!], await realpath(dir));
      expect(swept.killed.map((p) => p.pid).sort()).toEqual([...pids].sort());
      expect(swept.unconfirmed).toEqual([]);
      for (const pid of pids) expect(await gone(pid)).toBe(true);
      expect(alive(bystander.pid!)).toBe(true);
    } finally {
      bystander.kill();
    }
  }, 20_000);

  it.runIf(windows)('o que parece descender do programa, mas não se confirma, é relatado e continua vivo', async () => {
    // Filho direto de um programa já terminado, com executável de fora do workspace: só o PID do pai o liga a nós.
    const r = await program(`const c = ${child(idle, 'ignore', JSON.stringify(process.execPath))}; c.unref(); console.log(c.pid); process.exit(0)`);
    const suspect = Number(r.stdout);
    try {
      expect(await sweepDescendants([r.span!], await realpath(dir))).toMatchObject({ killed: [], unconfirmed: [{ pid: suspect }], incomplete: false });
      expect(alive(suspect)).toBe(true);
    } finally {
      process.kill(suspect);
    }
  }, 20_000);

  describe.runIf(windows)('PID reutilizado entre a identificação e o encerramento', () => {
    let exe = '';
    let workspace = '';
    const started: ReturnType<typeof spawn>[] = [];
    /** Processo real, com executável dentro do workspace: seria encerrado se a identidade conferisse. */
    const start = async (command = exe): Promise<ProcessRow> => {
      const p = spawn(command, ['-e', idle], { stdio: 'ignore', windowsHide: true });
      started.push(p);
      await new Promise((ok, fail) => p.once('spawn', ok).once('error', fail));
      return (await snapshot()).find((r) => r.pid === p.pid)!;
    };
    beforeEach(async () => {
      workspace = await realpath(dir);
      exe = join(workspace, 'program.exe');
      await copyFile(process.execPath, exe);
    });
    afterEach(async () => {
      for (const p of started.splice(0)) {
        const exited = p.exitCode !== null || p.signalCode !== null ? null : new Promise((ok) => p.once('exit', ok));
        p.kill();
        await exited;
      }
    });

    it('o PID agora é de outro processo: não encerra', async () => {
      const now = await start();
      // Identificado antes como um processo mais antigo, com o mesmo PID.
      for (const createdUs of [now.createdUs - 1, now.createdUs + 1, now.createdUs - 60_000_000]) {
        expect(await terminateConfirmed([{ pid: now.pid, createdUs }], workspace)).toEqual(new Map([[now.pid, 'gone']]));
      }
      expect(alive(now.pid)).toBe(true);
      // Controle: com a identidade certa, encerra.
      expect(await terminateConfirmed([now], workspace)).toEqual(new Map([[now.pid, 'killed']]));
      expect(await gone(now.pid)).toBe(true);
    }, 30_000);

    it('um PID que ninguém usa mais não é confundido com outro', async () => {
      const row = await start();
      started[0].kill();
      expect(await gone(row.pid)).toBe(true);
      expect((await terminateConfirmed([row], workspace)).get(row.pid)).not.toBe('killed');
    }, 20_000);

    it('identidade igual, mas sem prova de que é desta execução: incerto, e continua vivo', async () => {
      const outside = await start(process.execPath);
      expect(await terminateConfirmed([outside], workspace)).toEqual(new Map([[outside.pid, 'uncertain']]));
      // Pasta de nome parecido não é o workspace.
      const inside = await start();
      expect(await terminateConfirmed([inside], workspace.slice(0, -1))).toEqual(new Map([[inside.pid, 'uncertain']]));
      expect(await terminateConfirmed([inside], '')).toEqual(new Map([[inside.pid, 'uncertain']]));
      expect([outside.pid, inside.pid].map(alive)).toEqual([true, true]);
    }, 30_000);

    it('um pai alegado que não confere não autoriza encerrar o filho', async () => {
      const parent = await start();
      const other = await start(process.execPath);
      // O pai real de `other` é este processo de teste, não `parent`.
      expect(await terminateConfirmed([parent, other], workspace)).toEqual(new Map([[parent.pid, 'killed'], [other.pid, 'uncertain']]));
      expect(alive(other.pid)).toBe(true);
    }, 20_000);

    it('uma varredura não atinge quem herdou o PID do programa', async () => {
      const heir = await start();
      const now = heir.createdUs / 1000;
      // O intervalo é de um programa que já terminou; o PID dele hoje é de `heir`.
      expect(await sweepDescendants([{ pid: heir.pid, startedAt: now - 5_000, endedAt: now - 1_000 }], workspace)).toEqual({ killed: [], unconfirmed: [], incomplete: false });
      expect(alive(heir.pid)).toBe(true);
    }, 20_000);
  });

  it('o CLI encerrado no meio leva junto o programa e os filhos dele', async () => {
    const program = 'const c = require("child_process").spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" }); require("fs").writeFileSync("pids", process.pid + " " + c.pid); setInterval(() => {}, 1000)';
    const url = pathToFileURL(join(process.cwd(), 'cli', 'process.ts')).href;
    const host = `const { runProcess } = await import(${JSON.stringify(url)});
      runProcess({ command: process.execPath, args: ["-e", ${JSON.stringify(program)}], cwd: process.cwd(), env: { ...process.env }, timeoutMs: 60000, maxOutputBytes: 1024 });
      const t = setInterval(() => { if (require("fs").existsSync("pids")) { clearInterval(t); setTimeout(() => process.exit(130), 200); } }, 50);`;
    await writeFile(join(dir, 'host.mjs'), `import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);\n${host}`);
    const r = await runProcess({ command: process.execPath, args: ['--no-warnings', join(dir, 'host.mjs')], cwd: dir, env: baseEnv(), timeoutMs: 15_000, maxOutputBytes: 65_536 });
    expect(r).toMatchObject({ exitCode: 130, timedOut: false });
    for (const pid of (await readFile(join(dir, 'pids'), 'utf8')).split(' ').map(Number)) expect(await gone(pid)).toBe(true);
  }, 20_000);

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
      // No macOS, o CoreFoundation cria esta variável dentro do próprio filho; não vem do terminal.
      if (process.platform === 'darwin') system.push('__CF_USER_TEXT_ENCODING');
      expect(Object.keys(JSON.parse(r.stdout)).filter((k) => !system.includes(k.toUpperCase()))).toEqual([]);
    } finally {
      delete process.env.CERNE_SEGREDO;
    }
  });

  it('um executável inexistente é um erro, não um resultado', async () => {
    await expect(node('', { command: join(dir, 'nada.exe') })).rejects.toThrow();
  });
});

describe('descendentes', () => {
  const span = { pid: 100, startedAt: 1_000, endedAt: 2_000 };
  const row = (pid: number, parent: number, createdAt: number, name = 'a.exe') => ({ pid, parent, createdUs: createdAt * 1000, name });
  const pids = (rows: ReturnType<typeof row>[], spans = [span]) => survivorsOf(spans, rows).map((r) => r.pid).sort();

  it('segue a árvore a partir do que nasceu enquanto o PID era nosso', () => {
    expect(pids([row(1, 100, 1_500), row(2, 1, 1_600), row(3, 2, 5_000), row(4, 999, 1_500)])).toEqual([1, 2, 3]);
  });
  it('um PID reaproveitado por outro processo não conta', () => {
    expect(pids([row(1, 100, 2_300), row(2, 100, 700)])).toEqual([]);
    // Dentro da folga de relógio, mas filho do dono atual do PID.
    expect(pids([row(100, 4, 2_050), row(1, 100, 2_100), row(2, 100, 1_500)])).toEqual([2]);
    // O "pai" é mais novo que o filho: o PID dele foi reaproveitado.
    expect(pids([row(1, 100, 1_500), row(2, 1, 1_400)])).toEqual([1]);
  });
  it('tolera a divergência entre o relógio do Node e o do sistema, nos dois sentidos', () => {
    expect(pids([row(1, 100, 2_008), row(2, 100, 992)])).toEqual([1, 2]);
  });
  it('pais vêm antes de filhos, para a confirmação seguir a cadeia', () => {
    const order = survivorsOf([span], [row(3, 2, 1_700), row(2, 1, 1_600), row(1, 100, 1_500)]).map((r) => r.pid);
    expect(order).toEqual([1, 2, 3]);
  });
  it('ignora os auxiliares do sistema', () => expect(pids([row(1, 100, 1_500, 'conhost.exe'), row(2, 100, 1_500, 'WerFault.exe')])).toEqual([]));
  it('limite conhecido: um elo intermediário morto interrompe a busca', () => expect(pids([row(3, 50, 1_500)])).toEqual([]));
  it('lê a lista de processos', () => {
    expect(parseSnapshot('12 4 1700000000000000 a b.exe\r\nlixo\r\n')).toEqual([{ pid: 12, parent: 4, createdUs: 1_700_000_000_000_000, name: 'a b.exe' }]);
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

  it('cancelado antes de compilar, não grava nada', async () => {
    const text: string[] = [];
    const io = { out: (l: string) => text.push(l), err: (l: string) => text.push(l) };
    expect(await main(['run', await inline(), '--trust-host-code', '--out', join(dir, 'r.json')], io, AbortSignal.abort())).toBe(EXIT.cancelled);
    expect(await readdir(dir)).toEqual(['m.json']);
    expect(await findToolchains(AbortSignal.abort())).toEqual([]);
  });

  it('não deixa o conteúdo comandar o terminal', async () => {
    const path = join(dir, 'm.json');
    await writeFile(path, manifest([{ path: 'a\u001b[2J.cpp', content: '' }]));
    expect((await call('validate', path)).text).not.toContain('\u001b');
  });
});

describe('gravação do relatório e dos artefatos', () => {
  const old = (artifacts: { file: string; bytes: number }[] = []) => JSON.stringify({ format: REPORT_FORMAT, artifacts });
  const report = { format: REPORT_FORMAT, novo: true } as unknown as ExecutionReport;
  const out = () => join(dir, 'r.json');
  const artifacts = () => join(dir, 'r-artifacts');
  const read = (path: string) => readFile(path, 'utf8');
  const fileLink = async (target: string, path: string): Promise<boolean> => {
    try {
      await symlink(target, path, 'file');
      return true;
    } catch {
      // Windows sem modo de desenvolvedor: o privilégio não existe.
      return false;
    }
  };

  it('grava e substitui um relatório anterior, sem deixar temporários', async () => {
    await (await openOutput(out(), false)).writeReport(report);
    await (await openOutput(out(), false)).writeReport(report);
    expect(JSON.parse(await read(out()))).toEqual(report);
    expect(await readdir(dir)).toEqual(['r.json']);
  });

  it('recusa arquivo alheio, pasta, arquivo grande demais e pasta inexistente', async () => {
    for (const content of ['texto', 'null', '[]', '{"format":"outro"}', '']) {
      await writeFile(out(), content);
      await expect(openOutput(out(), false)).rejects.toThrow(OutputError);
      expect(await read(out())).toBe(content);
    }
    await writeFile(out(), old().padEnd(CEILING.reportBytes + 1));
    await expect(openOutput(out(), false)).rejects.toThrow('limite');
    await rm(out());
    await mkdir(out());
    await expect(openOutput(out(), false)).rejects.toThrow('arquivo comum');
    await expect(openOutput(join(dir, 'nada', 'r.json'), false)).rejects.toThrow('não existe');
  });

  it.each(['a.txt:b.json', 'nul.json', 'COM1.json', 'a|b.json'])('recusa o nome %s', async (name) => {
    await expect(openOutput(join(dir, name), false)).rejects.toThrow(OutputError);
    expect(await readdir(dir)).toEqual([]);
  });

  it('um arquivo criado no destino durante a execução não é sobrescrito', async () => {
    const output = await openOutput(out(), false);
    await writeFile(out(), 'meu');
    await expect(output.writeReport(report)).rejects.toThrow(OutputError);
    expect(await read(out())).toBe('meu');
    expect(await readdir(dir)).toEqual(['r.json']);
  });

  it('recusa symlink como destino, mesmo que aponte para um relatório ou para nada', async ({ skip }) => {
    const target = join(dir, 'alvo.json');
    if (!(await fileLink(target, out()))) return skip('criar symlink exige privilégio nesta máquina');
    await expect(openOutput(out(), false)).rejects.toThrow('link');
    await writeFile(target, old());
    await expect(openOutput(out(), false)).rejects.toThrow('link');
    expect(await read(target)).toBe(old());
  });

  it('um link trocado durante a execução não leva a gravação para o alvo', async () => {
    const target = join(dir, 'alvo');
    await mkdir(target);
    const output = await openOutput(out(), false);
    await symlink(target, out(), 'junction');
    await expect(output.writeReport(report)).rejects.toThrow('link');
    expect(await readdir(target)).toEqual([]);
  });

  it('não altera o conteúdo de outro nome do mesmo arquivo (hard link)', async () => {
    const other = join(dir, 'outro.json');
    await writeFile(other, old());
    await link(other, out());
    await (await openOutput(out(), false)).writeReport(report);
    expect(await read(other)).toBe(old());
  });

  it('recusa junction no lugar da pasta de artefatos, antes e durante', async () => {
    const target = join(dir, 'alvo');
    await mkdir(target);
    const output = await openOutput(out(), true);
    await symlink(target, artifacts(), 'junction');
    await expect(openOutput(out(), true)).rejects.toThrow('pasta comum');
    await expect(output.writeArtifact('0.s', Buffer.from('x'))).rejects.toThrow('pasta comum');
    expect(await readdir(target)).toEqual([]);
    await rm(artifacts());
    await writeFile(artifacts(), 'arquivo');
    await expect(openOutput(out(), true)).rejects.toThrow('pasta comum');
  });

  it('só substitui artefatos que o relatório anterior declara e que não mudaram', async () => {
    await mkdir(artifacts());
    await writeFile(join(artifacts(), '0.s'), 'meu');
    await expect(openOutput(out(), true)).rejects.toThrow('não pertence');
    await writeFile(out(), old([{ file: '0.s', bytes: 99 }]));
    await expect(openOutput(out(), true)).rejects.toThrow('não pertence');
    expect(await read(join(artifacts(), '0.s'))).toBe('meu');
    await writeFile(out(), old([{ file: '0.s', bytes: 3 }]));
    const output = await openOutput(out(), true);
    await output.writeArtifact('0.s', Buffer.from('novo'));
    await output.writeReport(report);
    expect(await read(join(artifacts(), '0.s'))).toBe('novo');
  });

  it('remove só os artefatos que deixaram de valer e preserva o resto da pasta', async () => {
    await mkdir(artifacts());
    for (const name of ['0.s', '1.s', 'notas.txt']) await writeFile(join(artifacts(), name), 'abc');
    const listed = ['0.s', '1.s', '..\\..\\x.s', 'notas.txt'].map((file) => ({ file, bytes: 3 }));
    await writeFile(out(), old(listed));
    const output = await openOutput(out(), true);
    await output.writeArtifact('0.s', Buffer.from('novo'));
    await output.writeReport(report);
    expect((await readdir(artifacts())).sort()).toEqual(['0.s', 'notas.txt']);
  });

  it('não aceita nome de artefato fora do padrão', async () => {
    const output = await openOutput(out(), true);
    for (const name of ['../x.s', 'x.s', '0.exe', '0.s:x']) await expect(output.writeArtifact(name, Buffer.from(''))).rejects.toThrow(OutputError);
    expect(await readdir(dir)).toEqual([]);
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

  /** Compilador de mentira (Node com preload), para exercitar o executor sem toolchain. O "programa" é um Node que executa o próprio stdin. */
  const scripted = async (behaviour: string): Promise<LocalToolchain> => {
    const preload = join(dir, 'compilador.cjs');
    await writeFile(
      preload,
      `const fs = require('fs');
      const args = process.argv.slice(1);
      const value = (flag) => args.find((a) => a.startsWith(flag))?.slice(flag.length);
      const hang = () => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60000);
      const source = args.find((a) => a.endsWith('.cpp')) ?? '';
      const assembly = args.includes('/FA');
      ${behaviour}
      if (value('/Fa')) fs.writeFileSync(value('/Fa'), 'asm');
      if (value('/Fo')) fs.writeFileSync(value('/Fo'), '');
      if (value('/OUT:')) fs.copyFileSync(process.execPath, value('/OUT:'));
      process.exit(0);`,
    );
    return fake({ sanitizers: ['address'], env: { ...baseEnv(), NODE_OPTIONS: `--require "${preload.replace(/\\/g, '/')}"` } });
  };
  const execute = async (toolchain: LocalToolchain, change: Partial<ExecutionRequest>) => {
    const notices: string[] = [];
    const begun = performance.now();
    const tmpRoot = await mkdtemp(join(dir, 'raiz-'));
    const report = await createLocalExecutor({ toolchain, tmpRoot, onNotice: (m) => notices.push(m), onArtifact: async () => {} }).run(subject, { ...request, ...change });
    expect(parseReport(JSON.stringify(report))).toEqual(report);
    return { report, notices, ms: performance.now() - begun };
  };
  const many = Array.from({ length: 8 }, (_, i) => ({ path: `${i}.cpp`, content: '' }));
  const echo = [{ label: 'A', stdin: 'console.log(1)', expectedStdout: '1' }];

  it('o prazo do build é um só, qualquer que seja o número de unidades', async () => {
    const { report, ms } = await execute(await scripted('Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 900);'), { files: many, cases: echo, limits: { ...DEFAULT_LIMITS, buildTimeoutMs: 2_000 } });
    expect(report).toMatchObject({ status: 'build-failed', build: { status: 'timeout' }, cases: [{ outcome: 'not-run' }] });
    expect(ms).toBeLessThan(6_000);
  }, 20_000);

  it('os controles de sanitizer usam o mesmo prazo; sem confirmação, o exercício nem é compilado', async () => {
    const marker = join(dir, 'compilou').replace(/\\/g, '/');
    const toolchain = await scripted(`if (source === 'control.cpp') hang(); fs.writeFileSync(${JSON.stringify(marker)}, '');`);
    const { report, ms } = await execute(toolchain, { cases: echo, build: { ...DEFAULT_BUILD, sanitizers: ['address'] }, limits: { ...DEFAULT_LIMITS, buildTimeoutMs: 1_500 } });
    expect(report).toMatchObject({ status: 'build-failed', build: { status: 'timeout' }, cases: [{ outcome: 'not-run' }] });
    expect(ms).toBeLessThan(6_000);
    expect(await readdir(dir)).not.toContain('compilou');
  }, 20_000);

  it('o Assembly usa o que resta do prazo e não invalida a execução', async () => {
    const { report, notices, ms } = await execute(await scripted("if (assembly && source !== '0.cpp') hang();"), { files: many.slice(0, 4), cases: echo, build: { ...DEFAULT_BUILD, assembly: true }, limits: { ...DEFAULT_LIMITS, buildTimeoutMs: 8_000 } });
    expect(report).toMatchObject({ status: 'passed', artifacts: [{ source: '0.cpp', bytes: 3 }] });
    expect(notices).toEqual([expect.stringContaining('o tempo de build esgotou')]);
    expect(ms).toBeLessThan(15_000);
  }, 30_000);

  it('Assembly que o compilador não produz é avisado, não derruba o relatório', async () => {
    const { report, notices } = await execute(await scripted('if (assembly) process.exit(0);'), { cases: echo, build: { ...DEFAULT_BUILD, assembly: true } });
    expect(report).toMatchObject({ status: 'passed', artifacts: [] });
    expect(notices).toEqual([expect.stringContaining('não o produziu')]);
  }, 20_000);

  it('cancelar durante o Assembly não executa os casos', async () => {
    const controller = new AbortController();
    const marker = join(dir, 'assembly').replace(/\\/g, '/');
    const toolchain = await scripted(`if (assembly) { fs.writeFileSync(${JSON.stringify(marker)}, ''); hang(); }`);
    const poll = setInterval(() => existsSync(marker) && controller.abort(), 50);
    const report = await createLocalExecutor({ toolchain, tmpRoot: dir }).run(subject, { ...request, cases: echo, build: { ...DEFAULT_BUILD, assembly: true } }, controller.signal);
    clearInterval(poll);
    expect(report).toMatchObject({ status: 'cancelled', artifacts: [], cases: [{ outcome: 'cancelled', durationMs: 0 }] });
  }, 20_000);

  it.each(['inherit', 'ignore'])('encerra processos que o programa deixou (stdio %s), sem mudar o resultado', async (stdio) => {
    const orphan = join(dir, 'orfao').replace(/\\/g, '/');
    const stdin = `const c = require('child_process').spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: '${stdio}', windowsHide: true, detached: ${process.platform === 'win32'} }); require('fs').writeFileSync(${JSON.stringify(orphan)}, String(c.pid)); console.log(1); process.exit(0);`;
    const { report, notices } = await execute(await scripted(''), { cases: [{ label: 'A', stdin, expectedStdout: '1' }] });
    expect(report.status).toBe('passed');
    expect(await gone(Number(await readFile(orphan, 'utf8')))).toBe(true);
    if (process.platform === 'win32') expect(notices).toEqual([expect.stringContaining('deixou 1 processo')]);
  }, 20_000);

  it('as flags derivam só da configuração enumerada', () => {
    const build = { ...DEFAULT_BUILD, optimization: 'O2' as const, sanitizers: ['address' as const] };
    expect(flagsFor(fake(), build).compile).toEqual(expect.arrayContaining(['/std:c++20', '/O2', '/W4', '/fsanitize=address']));
    expect(flagsFor(fake({ family: 'gcc' }), build).compile).toEqual(expect.arrayContaining(['-std=c++20', '-O2', '-Wall', '-Wextra', '-fsanitize=address']));
    expect(compileArgs(fake(), ['/W4'], 'a.cpp', 'o')).toEqual(['/W4', '/c', 'a.cpp', '/Foo']);
    expect(linkArgs(fake({ family: 'gcc' }), ['-g'], ['0.o', '1.o'], 'x')).toEqual(['0.o', '1.o', '-o', 'x', '-g']);
  });

  it('O3 é a flag do próprio compilador onde existe, e recusa onde não existe: o MSVC não recebe outro nível no lugar', () => {
    const build = { ...DEFAULT_BUILD, optimization: 'O3' as const };
    for (const family of ['gcc', 'clang'] as const) expect(flagsFor(fake({ family }), build).compile).toContain('-O3');
    expect(() => flagsFor(fake(), build)).toThrow(/MSVC não tem o nível O3/);
  });
});
