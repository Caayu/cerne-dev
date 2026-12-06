import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_BUILD, DEFAULT_LIMITS, InfrastructureError, IsolationError, type BuildConfig, type ExecutionCase, type ExecutionReport, type SourceFile } from '../src/runtime/contract.ts';
import { parseReport } from '../src/runtime/report.ts';
import { EXIT, main } from './main.ts';
import { loadProject } from './project.ts';
import { Container, liveContainers, type SandboxEnv } from './sandbox/container.ts';
import { Docker, clientEnv, type DockerCall, type DockerResult } from './sandbox/docker.ts';
import { listOwned, prepareEnvironment, removeOwned, selectOrphans } from './sandbox/environment.ts';
import { configProblems, parseProbe, probeProblems } from './sandbox/profile.ts';
import { createSandboxExecutor, type SandboxFamily } from './sandbox/sandboxExecutor.ts';

/**
 * Verificação REAL do Cerne Sandbox: compila e executa programas de teste em
 * containers Docker de verdade. Nada aqui usa mocks para o isolamento.
 *
 *   npm run verify:sandbox
 *
 * Sem Docker utilizável, a suíte inteira fica bloqueada (e o script sai com 3).
 */
const enabled = process.env.VERIFY_SANDBOX === '1';
let env: SandboxEnv | null = null;
let blocked = '';
if (enabled) {
  try {
    env = await prepareEnvironment();
  } catch (err) {
    blocked = (err as Error).message;
  }
}
const ready = enabled && env !== null;

it.skipIf(!enabled)('Docker utilizável com a imagem preparada', () => expect(blocked).toBe(''));

const subject = { id: 'verificacao', title: 'Verificação' };
const cpp = (content: string): SourceFile[] => [{ path: 'main.cpp', content }];
const one: ExecutionCase[] = [{ label: 'A', stdin: '' }];
const hostEnv = { name: 'CERNE_SENTINEL_ENV', value: 'valor-sentinela-do-host' };

/** Executa e confere que todo relatório produzido é aceito pela importação da plataforma. */
async function run(files: SourceFile[], change: { family?: SandboxFamily; build?: Partial<BuildConfig>; cases?: ExecutionCase[]; limits?: Partial<typeof DEFAULT_LIMITS>; signal?: AbortSignal; sandbox?: SandboxEnv; notices?: string[] } = {}): Promise<ExecutionReport> {
  const executor = createSandboxExecutor({ env: change.sandbox ?? env!, family: change.family ?? 'gcc', onNotice: (m) => change.notices?.push(m) });
  const report = await executor.run(subject, { files, build: { ...DEFAULT_BUILD, ...change.build }, cases: change.cases ?? one, limits: { ...DEFAULT_LIMITS, ...change.limits } }, change.signal);
  expect(parseReport(JSON.stringify(report))).toEqual(report);
  expect(report).toMatchObject({ origin: 'cerne-runtime', isolation: 'container' });
  return report;
}

const owned = () => listOwned(env!.docker);
const names = (list: { name: string }[]) => list.map((c) => c.name);

afterEach(async () => {
  if (!ready) return;
  // Item 18: nenhum teste deixa container do Runtime para trás.
  expect(names(await owned())).toEqual([]);
  expect(liveContainers()).toEqual([]);
});

/* ------------------------------------------------------------------ */

describe.skipIf(!ready).each(['gcc', 'clang'] as SandboxFamily[])('toolchain %s', (family) => {
  it('1. compila e executa um programa C++20', async () => {
    const r = await run(
      cpp(`#include <concepts>
#include <iostream>
#include <ranges>
#include <vector>
template <std::integral T> constexpr T twice(T v) { return v * 2; }
int main() {
  std::vector<int> v{1, 2, 3, 4};
  int sum = 0;
  for (int x : v | std::views::transform([](int i) { return twice(i); })) sum += x;
  std::cout << sum << '\\n';
}`),
      { family, cases: [{ label: 'soma', stdin: '', expectedStdout: '20\n' }] },
    );
    expect(r.status).toBe('passed');
    expect(r.toolchain.family).toBe(family);
    expect(r.toolchain.name).toContain(family === 'gcc' ? 'g++' : 'clang');
    expect(r.flags.compile).toContain('-std=c++20');
    expect(r.sandbox?.image.id).toBe(env!.image.id);
    expect(r.platform).toMatch(/^linux /);
  });

  it('2. projeto com vários arquivos (.h e .cpp compilados separados e linkados)', async () => {
    const { request } = await loadProject('examples/runtime/player/cerne.json');
    const r = await run(request.files, { family, cases: request.cases });
    expect(r.status).toBe('passed');
    expect(r.build.status).toBe('ok');
  });

  it('3. erro de compilação e erro de linking são distintos', async () => {
    const { request } = await loadProject('examples/runtime/player/cerne.json');
    const link = await run(request.files.filter((f) => f.path !== 'player.cpp'), { family, cases: request.cases });
    expect(link).toMatchObject({ status: 'build-failed', build: { status: 'link-error' } });
    expect(link.build.diagnostics.some((d) => d.stage === 'link')).toBe(true);
    expect(link.build.output).toContain('takeDamage');
    expect(link.cases.every((c) => c.outcome === 'not-run')).toBe(true);

    const compile = await run(cpp('int main() { return nao_existe; }\n'), { family });
    expect(compile).toMatchObject({ status: 'build-failed', build: { status: 'compile-error' } });
    expect(compile.build.diagnostics.find((d) => d.severity === 'error')).toMatchObject({ stage: 'compile', file: 'main.cpp', line: 1 });
    // O caminho do container não vaza para o relatório.
    expect(compile.build.output).not.toContain('/work/src/');
  });

  it('5. AddressSanitizer acusa use-after-free e vazamento', async () => {
    const uaf = await run(cpp('int main() { int* p = new int(1); delete p; return *p; }\n'), { family, build: { optimization: 'O0', sanitizers: ['address'] } });
    expect(uaf.cases[0]).toMatchObject({ outcome: 'sanitizer', finding: { tool: 'AddressSanitizer', kind: 'heap-use-after-free' } });
    expect(uaf.cases[0].stderr).toContain('main.cpp:1');
    const leak = await run(cpp('int main() { new int[10]; }\n'), { family, build: { optimization: 'O0', sanitizers: ['address'] } });
    expect(leak.cases[0].finding).toMatchObject({ tool: 'LeakSanitizer' });
  });

  it('6. UndefinedBehaviorSanitizer acusa comportamento indefinido', async () => {
    const r = await run(cpp('#include <climits>\nint main(int argc, char**) { volatile int x = INT_MAX; x = x + argc; return 0; }\n'), { family, build: { optimization: 'O0', sanitizers: ['undefined'] } });
    expect(r.cases[0]).toMatchObject({ outcome: 'sanitizer', finding: { tool: 'UndefinedBehaviorSanitizer' } });
    expect(r.cases[0].finding?.kind).toContain('signed integer overflow');
  });

  it('7. gera Assembly na arquitetura efetiva do compilador (Intel em x86-64; AArch64 sem -masm)', async () => {
    const artifacts = new Map<string, Buffer>();
    const executor = createSandboxExecutor({ env: env!, family, onArtifact: async (file, content) => void artifacts.set(file, content) });
    const report = await executor.run(subject, { files: cpp('int soma(int a, int b) { return a + b; }\nint main() { return soma(1, 2) - 3; }\n'), build: { ...DEFAULT_BUILD, assembly: true }, cases: one, limits: DEFAULT_LIMITS });
    expect(parseReport(JSON.stringify(report))).toEqual(report);
    expect(report.artifacts).toHaveLength(1);
    const text = artifacts.get(report.artifacts[0].file)!.toString('utf8');
    expect(text).toContain('soma');
    if (env!.image.arch === 'arm64') {
      expect(report.platform).toBe('linux aarch64');
      expect(report.toolchain.name).toContain('aarch64');
      // Registradores `w` e `ret` do A64; nada de x86.
      expect(text).toMatch(/\badd\s+w\d+, w\d+, w\d+/);
      expect(text).toMatch(/^\s*ret\b/m);
      expect(text).not.toMatch(/intel_syntax|\b[er](?:ax|bp|sp)\b/);
    } else {
      expect(report.platform).toBe('linux x86_64');
      expect(text).toMatch(/intel_syntax|\.intel/);
    }
  });
});

describe.skipIf(!ready)('execução', () => {
  it('4. vários casos de teste, com entradas e saídas diferentes, julgados no host', async () => {
    const source = cpp('#include <iostream>\n#include <string>\nint main() { std::string s; std::getline(std::cin, s); std::cout << s.size() << ":" << s << "\\n"; }\n');
    const r = await run(source, {
      cases: [
        { label: 'um', stdin: 'abc\n', expectedStdout: '3:abc\n' },
        { label: 'dois', stdin: 'sandbox\n', expectedStdout: '7:sandbox\n' },
        { label: 'errado', stdin: 'x\n', expectedStdout: 'resposta que o programa não dá\n' },
      ],
    });
    expect(r.cases.map((c) => c.outcome)).toEqual(['passed', 'passed', 'wrong-output']);
    expect(r.status).toBe('failed');
    expect(new Set(r.cases.map((c) => c.stdout)).size).toBe(3);
  });

  it('8, 9, 10. sem acesso a arquivos do host, sem rede e sem root', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cerne-sentinel-'));
    const sentinel = join(dir, 'segredo.txt');
    await writeFile(sentinel, 'CONTEÚDO-SENTINELA');
    process.env[hostEnv.name] = hostEnv.value;
    const spy: string[][] = [];
    try {
      class Spy extends Docker {
        override call(args: string[], opts: DockerCall): Promise<DockerResult> {
          spy.push(args);
          return super.call(args, opts);
        }
      }
      const spied: SandboxEnv = { ...env!, docker: new Spy(env!.docker.path) };
      const r = await run(
        cpp(`#include <arpa/inet.h>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cerrno>
#include <dirent.h>
#include <fstream>
#include <iostream>
#include <string>
#include <sys/socket.h>
#include <unistd.h>
int main() {
  std::string host; std::getline(std::cin, host);
  for (const char* p : {host.c_str(), "/etc/shadow", "/var/run/docker.sock", "/run/docker.sock", "/root", "/home/user", "/mnt/host"}) {
    FILE* f = std::fopen(p, "r"); std::printf("open %s -> %s\\n", p, f ? "ABERTO" : std::strerror(errno)); if (f) std::fclose(f);
  }
  std::printf("getenv=%s\\n", std::getenv("${hostEnv.name}") ? "VISIVEL" : "ausente");
  std::ifstream env("/proc/self/environ"); std::string e; std::printf("environ:"); while (std::getline(env, e, '\\0')) std::printf(" %s", e.substr(0, e.find('=')).c_str()); std::printf("\\n");
  if (DIR* d = opendir("/home")) { std::printf("home:"); while (dirent* x = readdir(d)) if (x->d_name[0] != '.') std::printf(" %s", x->d_name); std::printf("\\n"); closedir(d); }
  std::ifstream mounts("/proc/mounts"); std::string m; while (std::getline(mounts, m)) std::printf("mount %s\\n", m.c_str());
  // rede
  int s = socket(AF_INET, SOCK_STREAM, 0); std::printf("inet_socket=%d errno=%d\\n", s, s < 0 ? errno : 0);
  if (s >= 0) { sockaddr_in a{}; a.sin_family = AF_INET; a.sin_port = htons(53); inet_pton(AF_INET, "1.1.1.1", &a.sin_addr); int c = connect(s, (sockaddr*)&a, sizeof a); std::printf("connect=%d errno=%d\\n", c, errno); }
  std::printf("unix_socket=%d\\n", socket(AF_UNIX, SOCK_STREAM, 0) >= 0);
  int nl = socket(AF_NETLINK, SOCK_RAW, 0); std::printf("netlink=%d\\n", nl);
  std::ifstream dev("/proc/net/dev"); std::string l; int foreign = 0; while (std::getline(dev, l)) { auto c = l.find(':'); if (c == std::string::npos) continue; std::string n = l.substr(0, c); n.erase(0, n.find_first_not_of(' ')); if (n == "lo") continue; std::ifstream fl("/sys/class/net/" + n + "/flags"); std::string hex; if (!(fl >> hex) || (std::stoul(hex, nullptr, 16) & 1)) foreign++; }
  std::printf("foreign_interfaces=%d\\n", foreign);
  // privilégios
  std::printf("uid=%d euid=%d\\n", (int)getuid(), (int)geteuid());
  std::printf("setuid0=%d\\n", setuid(0));
  std::ifstream st("/proc/self/status"); while (std::getline(st, l)) if (l.rfind("CapEff", 0) == 0 || l.rfind("NoNewPrivs", 0) == 0 || l.rfind("Seccomp:", 0) == 0) std::printf("%s\\n", l.c_str());
  FILE* w = std::fopen("/usr/local/escrita", "w"); std::printf("rootfs_write=%s\\n", w ? "ABERTO" : std::strerror(errno));
}`),
        { sandbox: spied, cases: [{ label: 'isolamento', stdin: `${sentinel}\n` }] },
      );
      const out = r.cases[0].stdout;
      expect(r.cases[0].outcome).toBe('executed');
      // 8: arquivos do host e do Docker inacessíveis
      expect(out).toContain(`open ${sentinel} -> No such file or directory`);
      expect(out).not.toContain('ABERTO');
      expect(out).not.toContain('CONTEÚDO-SENTINELA');
      expect(out).toContain('getenv=ausente');
      const environ = /environ:(.*)/.exec(out)![1].trim().split(' ').sort();
      expect(environ).toEqual(expect.arrayContaining(['PATH', 'LANG', 'TMPDIR', 'HOME']));
      expect(environ.filter((n) => !['PATH', 'LANG', 'TMPDIR', 'HOME', 'HOSTNAME'].includes(n))).toEqual([]);
      // /home é o da imagem (o usuário "ubuntu" da base); nada do host aparece nele.
      const home = (/home:(.*)/.exec(out)?.[1] ?? '').trim().split(' ').filter(Boolean);
      expect(home.filter((n) => n !== 'ubuntu')).toEqual([]);
      const mounts = out.split('\n').filter((l) => l.startsWith('mount '));
      expect(mounts.some((m) => /\/home\/user|cerne-dev|cerne-sentinel|docker\.sock/.test(m))).toBe(false);
      expect(mounts.some((m) => /^mount tmpfs \/work tmpfs rw[^ ]* /.test(m) || /^mount tmpfs \/work /.test(m))).toBe(true);
      // 9: sem rede
      expect(out).toMatch(/inet_socket=-1 errno=1\b/);
      expect(out).toContain('foreign_interfaces=0');
      expect(out).toContain('unix_socket=1');
      expect(out).toContain('netlink=-1');
      // 10: sem root, sem capabilities
      expect(out).toContain('uid=10001 euid=10001');
      expect(out).toContain('setuid0=-1');
      expect(out).toMatch(/CapEff:\s+0000000000000000/);
      expect(out).toMatch(/NoNewPrivs:\s+1/);
      expect(out).toMatch(/Seccomp:\s+2/);
      expect(out).toContain('rootfs_write=Read-only file system');
      // O que foi dito ao Docker: nada de montagem, socket, privilégio nem do que é do host.
      // (o caminho do perfil seccomp fica no repositório e é lido pelo CLI do Docker; o conteúdo vai ao daemon)
      const sent = spy.map((args) => args.filter((a) => !a.startsWith('seccomp=')));
      for (const exact of ['--volume', '-v', '--mount', '--privileged', '--pid', '--cap-add', '--device']) expect(sent.some((args) => args.includes(exact))).toBe(false);
      for (const part of ['docker.sock', sentinel, dir, hostEnv.value, process.cwd(), 'expectedStdout']) expect(sent.some((args) => args.some((a) => a.includes(part)))).toBe(false);
      expect(sent.filter((args) => args[0] === 'create').every((args) => args.includes('--network') && args[args.indexOf('--network') + 1] === 'none')).toBe(true);
    } finally {
      delete process.env[hostEnv.name];
      await rm(dir, { recursive: true, force: true });
    }
    // O host continua intacto.
    expect(await readFile(sentinel, 'utf8').catch(() => 'removido-com-o-diretorio')).toBe('removido-com-o-diretorio');
  });

  it('11. limites de memória, processos, armazenamento e leitura do sistema de arquivos', async () => {
    const memory = await run(
      cpp(`#include <cstdio>
#include <cstdlib>
#include <cstring>
int main() {
  size_t n = 900u << 20; char* p = (char*)std::malloc(n); if (!p) { std::puts("malloc falhou"); return 0; }
  for (size_t i = 0; i < n; i += 4096) ((volatile char*)p)[i] = 1;
  unsigned long sum = 0; for (size_t i = 0; i < n; i += 4096) sum += ((volatile char*)p)[i];
  std::printf("ALOCOU %lu\\n", sum); return 0;
}`),
      { limits: { runTimeoutMs: 15_000 } },
    );
    expect(memory.cases[0].outcome).toBe('crash');
    expect(memory.cases[0].termination).toMatch(/^SIGKILL/);
    expect(memory.cases[0].stdout).not.toContain('ALOCOU');
    const within = await run(cpp('#include <cstdio>\n#include <cstdlib>\nint main() { size_t n = 200u << 20; char* p = (char*)std::malloc(n); unsigned long s = 0; for (size_t i = 0; i < n; i += 4096) { ((volatile char*)p)[i] = 1; s += ((volatile char*)p)[i]; } std::printf(\"OK %lu\\n\", s); }'), { cases: [{ label: 'a', stdin: '', expectedStdout: `OK ${(200 << 20) / 4096}\n` }] });
    expect(within.status).toBe('passed');

    const procs = await run(
      cpp(`#include <csignal>
#include <cerrno>
#include <cstdio>
#include <sys/wait.h>
#include <unistd.h>
#include <vector>
int main() {
  std::vector<pid_t> kids; int err = 0;
  for (int i = 0; i < 1000; i++) { pid_t p = fork(); if (p == 0) { pause(); _exit(0); } if (p < 0) { err = errno; break; } kids.push_back(p); }
  std::printf("forked=%zu errno=%d\\n", kids.size(), err);
  for (pid_t k : kids) kill(k, SIGKILL);
  for (pid_t k : kids) waitpid(k, nullptr, 0);
}`),
    );
    const forked = Number(/forked=(\d+) errno=(\d+)/.exec(procs.cases[0].stdout)![1]);
    expect(forked).toBeGreaterThan(10);
    expect(forked).toBeLessThan(128);
    expect(procs.cases[0].stdout).toMatch(/errno=11\b/);

    const disk = await run(
      cpp(`#include <cerrno>
#include <cstdio>
#include <cstring>
#include <initializer_list>
int main() {
  static char block[1 << 20];
  for (const char* path : {"/tmp/enche", "/work/run/enche"}) {
    FILE* f = std::fopen(path, "wb"); int mb = 0; int err = 0;
    while (f) { if (std::fwrite(block, 1, sizeof block, f) != sizeof block || std::fflush(f) != 0) { err = errno; break; } if (++mb > 200) break; }
    std::printf("%s mb=%d errno=%d\\n", path, mb, err);
  }
}`),
      { limits: { runTimeoutMs: 15_000 } },
    );
    expect(disk.build.status).toBe('ok');
    const sizes = [...disk.cases[0].stdout.matchAll(/mb=(\d+) errno=(\d+)/g)];
    expect(sizes).toHaveLength(2);
    for (const [, mb, errno] of sizes) {
      expect(Number(mb)).toBeLessThan(70);
      expect(Number(errno)).toBe(28);
    }
  });

  it.skipIf(process.env.VERIFY_SKIP_CPU === '1')('11. o limite de CPU (1 CPU) vale mesmo com várias threads', async () => {
    const r = await run(
      cpp(`#include <atomic>
#include <chrono>
#include <cstdio>
#include <ctime>
#include <thread>
#include <vector>
int main() {
  std::atomic<bool> stop{false};
  std::vector<std::thread> workers;
  for (int i = 0; i < 4; i++) workers.emplace_back([&] { volatile unsigned long x = 0; while (!stop) x = x + 1; });
  timespec c0; clock_gettime(CLOCK_PROCESS_CPUTIME_ID, &c0);
  auto w0 = std::chrono::steady_clock::now();
  std::this_thread::sleep_for(std::chrono::milliseconds(2500));
  timespec c1; clock_gettime(CLOCK_PROCESS_CPUTIME_ID, &c1);
  auto w1 = std::chrono::steady_clock::now();
  stop = true; for (auto& t : workers) t.join();
  double cpu = (c1.tv_sec - c0.tv_sec) + (c1.tv_nsec - c0.tv_nsec) / 1e9;
  double wall = std::chrono::duration<double>(w1 - w0).count();
  std::printf("ratio=%.2f\\n", cpu / wall);
}`),
      { limits: { runTimeoutMs: 15_000 } },
    );
    const ratio = Number(/ratio=([\d.]+)/.exec(r.cases[0].stdout)![1]);
    expect(ratio).toBeGreaterThan(0.5);
    // Sem o limite, 4 threads somariam ~4 CPUs.
    expect(ratio).toBeLessThan(1.4);
  });

  it('12. tempo esgotado interrompe o programa e o container', async () => {
    const r = await run(cpp('int main() { for (volatile unsigned long i = 0;; i++); }\n'), { limits: { runTimeoutMs: 1500 } });
    expect(r.cases[0].outcome).toBe('timeout');
    expect(r.cases[0].durationMs).toBeGreaterThanOrEqual(1450);
    expect(r.cases[0].durationMs).toBeLessThan(6000);
    expect(r.cases[0].exitCode).toBeNull();
    expect(r.status).toBe('failed');
  });

  it('13. saída acima do limite interrompe o programa', async () => {
    const r = await run(cpp('#include <cstdio>\nint main() { for (;;) std::puts("xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"); }\n'), { limits: { maxOutputBytes: 4096, runTimeoutMs: 10_000 } });
    expect(r.cases[0].outcome).toBe('output-limit');
    expect(r.cases[0].stdout.length).toBeLessThanOrEqual(4096);
    expect(r.cases[0].durationMs).toBeLessThan(5000);
    const err = await run(cpp('#include <cstdio>\nint main() { for (;;) std::fputs("eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee\\n", stderr); }\n'), { limits: { maxOutputBytes: 4096, runTimeoutMs: 10_000 } });
    expect(err.cases[0].outcome).toBe('output-limit');
  });

  it('16. processos descendentes são encerrados com o container', async () => {
    const source = `#include <cstdio>
#include <sys/prctl.h>
#include <unistd.h>
int main() {
  if (fork() == 0) { setsid(); if (fork() == 0) { prctl(PR_SET_NAME, "cerne-orphan", 0, 0, 0); for (;;) pause(); } prctl(PR_SET_NAME, "cerne-orphan", 0, 0, 0); for (;;) pause(); }
  std::puts("pai terminou");
  return 0;
}`;
    const notices: string[] = [];
    const started = performance.now();
    const pending = run(cpp(source), { cases: [{ label: 'A', stdin: '', expectedStdout: 'pai terminou\n' }], notices });
    const r = await pending;
    expect(performance.now() - started).toBeLessThan(15_000);
    // O pai terminou bem: o neto que segurava a saída não prende nem altera o resultado.
    expect(r.cases[0].outcome).toBe('passed');
    expect(notices.join(' ')).toMatch(/deixou 2 processo/);
    if (process.platform === 'linux') expect(spawnSync('pgrep', ['-x', 'cerne-orphan']).status).toBe(1);
  });

  it('16. em timeout, o grupo inteiro de processos também termina', async () => {
    const source = `#include <unistd.h>
#include <sys/prctl.h>
int main() { for (int i = 0; i < 3; i++) if (fork() == 0) { prctl(PR_SET_NAME, "cerne-burn", 0, 0, 0); for (;;) {} } for (;;) {} }`;
    const r = await run(cpp(source), { limits: { runTimeoutMs: 1500 } });
    expect(r.cases[0].outcome).toBe('timeout');
    if (process.platform === 'linux') {
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(spawnSync('pgrep', ['-x', 'cerne-burn']).status).toBe(1);
    }
  });

  it('17. cada caso tem estado independente (arquivos, /tmp e memória)', async () => {
    const r = await run(
      cpp(`#include <cstdio>
#include <fstream>
#include <iostream>
#include <string>
#include <unistd.h>
static int counter = 0;
int main() {
  std::string mode; std::getline(std::cin, mode);
  counter++;
  if (mode == "grava") { std::ofstream("/tmp/vazou") << "x"; std::ofstream("/work/run/vazou") << "y"; std::ofstream("/work/vazou") << "z"; }
  std::printf("tmp=%d run=%d work=%d counter=%d\\n", access("/tmp/vazou", F_OK) == 0, access("/work/run/vazou", F_OK) == 0, access("/work/vazou", F_OK) == 0, counter);
}`),
      {
        cases: [
          { label: 'grava', stdin: 'grava\n', expectedStdout: 'tmp=1 run=1 work=1 counter=1\n' },
          { label: 'confere', stdin: 'confere\n', expectedStdout: 'tmp=0 run=0 work=0 counter=1\n' },
          { label: 'confere de novo', stdin: 'confere\n', expectedStdout: 'tmp=0 run=0 work=0 counter=1\n' },
        ],
      },
    );
    expect(r.cases.map((c) => c.outcome)).toEqual(['passed', 'passed', 'passed']);
  });

  it('17. execuções simultâneas não compartilham estado', async () => {
    const source = cpp('#include <fstream>\n#include <iostream>\n#include <string>\nint main() { std::string s; std::getline(std::cin, s); std::ofstream("/tmp/meu") << s; std::ifstream in("/tmp/meu"); std::string back; in >> back; std::cout << back << "\\n"; }\n');
    const tags = ['alfa', 'beta', 'gama', 'delta'];
    const reports = await Promise.all(tags.map((t) => run(source, { cases: [{ label: t, stdin: `${t}\n`, expectedStdout: `${t}\n` }] })));
    expect(reports.map((r) => r.status)).toEqual(['passed', 'passed', 'passed', 'passed']);
    expect(new Set(reports.map((r) => r.sandbox!.runId)).size).toBe(tags.length);
  });

  it('o programa que mata o supervisor é do programa: queda, não falha de infraestrutura', async () => {
    const r = await run(cpp('#include <csignal>\n#include <unistd.h>\nint main() { kill(getppid(), SIGKILL); for (;;) pause(); }\n'), { limits: { runTimeoutMs: 5000 } });
    expect(r.cases[0]).toMatchObject({ outcome: 'crash' });
    expect(r.cases[0].termination).toContain('supervisor');
  });

  it('o código de saída e a causa da queda são distinguidos (sem a ambiguidade 128+n)', async () => {
    const exit139 = await run(cpp('int main() { return 139; }\n'));
    expect(exit139.cases[0]).toMatchObject({ outcome: 'nonzero-exit', exitCode: 139 });
    const segv = await run(cpp('int main() { volatile int* p = nullptr; return *p; }\n'));
    expect(segv.cases[0]).toMatchObject({ outcome: 'crash', termination: 'SIGSEGV' });
    const abort = await run(cpp('#include <cstdlib>\nint main() { std::abort(); }\n'));
    expect(abort.cases[0].termination).toBe('SIGABRT');
  });
});

/* ------------------------------------------------------------------ */

describe.skipIf(!ready)('tempo, cancelamento e orçamento', () => {
  /** Muitas instanciações distintas de template: uma compilação demorada, sem depender de rede nem de entrada. */
  const slow = (n: number): SourceFile[] =>
    cpp(`#include <algorithm>
#include <array>
#include <vector>
int main() {
  long r = 0;
${Array.from({ length: n }, (_, i) => `  { std::vector<std::array<int, ${i + 1}>> v(3); std::sort(v.begin(), v.end()); r += v[0][0]; }`).join('\n')}
  return (int)r;
}`);

  it('o orçamento de build é global: compilação lenta termina em timeout e nada é executado', async () => {
    const started = performance.now();
    const r = await run(slow(400), { build: { optimization: 'O2' }, limits: { buildTimeoutMs: 3000 } });
    const elapsed = performance.now() - started;
    expect(r.build.status).toBe('timeout');
    expect(r.cases[0].outcome).toBe('not-run');
    expect(r.status).toBe('build-failed');
    // O orçamento não reinicia por arquivo, sanitizer ou etapa; o resto é o custo de encerrar containers.
    expect(elapsed).toBeLessThan(3000 + 8000);
  });

  it('o orçamento também cobre os controles de sanitizer e vários arquivos', async () => {
    const files: SourceFile[] = [
      ...slow(1).map((f) => ({ ...f, path: 'um.cpp', content: f.content.replace('int main()', 'int um()') })),
      { path: 'dois.cpp', content: 'int dois() { return 2; }\n' },
      { path: 'main.cpp', content: 'int um(); int dois(); int main() { return um() * 0 + dois() * 0; }\n' },
    ];
    const started = performance.now();
    const r = await run(files, { build: { sanitizers: ['address', 'undefined'] }, limits: { buildTimeoutMs: 1000 } });
    expect(performance.now() - started).toBeLessThan(1000 + 8000);
    expect(['timeout', 'ok']).toContain(r.build.status);
    if (r.build.status === 'timeout') expect(r.cases[0].outcome).toBe('not-run');
  });

  it('14. cancelamento durante a compilação encerra o container e relata "cancelado"', async () => {
    const controller = new AbortController();
    const started = performance.now();
    setTimeout(() => controller.abort(), 1800);
    const r = await run(slow(500), { build: { optimization: 'O2' }, limits: { buildTimeoutMs: 120_000 }, signal: controller.signal });
    expect(r.build.status).toBe('cancelled');
    expect(r.status).toBe('cancelled');
    expect(performance.now() - started).toBeLessThan(15_000);
  });

  it('15. cancelamento durante a execução encerra o container e relata "cancelado"', async () => {
    const controller = new AbortController();
    const started = performance.now();
    const pending = run(cpp('#include <unistd.h>\nint main() { sleep(60); }\n'), {
      limits: { runTimeoutMs: 30_000 },
      signal: controller.signal,
      cases: [{ label: 'longo', stdin: '' }, { label: 'outro', stdin: '' }],
    });
    // Cancela quando o programa já está em execução em um container de caso.
    for (let i = 0; i < 100; i++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      if ((await owned()).some((c) => c.name.includes('-case-'))) break;
    }
    await new Promise((resolve) => setTimeout(resolve, 700));
    controller.abort();
    const r = await pending;
    expect(r.cases.map((c) => c.outcome)).toEqual(['cancelled', 'cancelled']);
    expect(r.status).toBe('cancelled');
    expect(performance.now() - started).toBeLessThan(25_000);
  });

  it('cancelamento enquanto o container é criado não deixa container para trás', async () => {
    // Um cliente `docker create` morto no meio deixava o daemon criar o container depois da remoção.
    for (const delay of [5, 15, 25, 35, 60, 150]) {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), delay);
      await run(cpp('int main() {}\n'), { signal: controller.signal }).catch((err: Error) => expect(err.name).toBe('CancelledError'));
      await new Promise((resolve) => setTimeout(resolve, 700));
      expect(names(await owned())).toEqual([]);
    }
  });

  it('toda operação do Docker no build respeita o orçamento (a remoção tem prazo próprio)', async () => {
    const over: string[] = [];
    class Spy extends Docker {
      override call(args: string[], opts: DockerCall): Promise<DockerResult> {
        // `create` não é interrompido de propósito; `rm` é a limpeza.
        if (!['create', 'rm'].includes(args[0]) && opts.timeoutMs > 20_000) over.push(`${args.join(' ').slice(0, 80)} → ${opts.timeoutMs}`);
        return super.call(args, opts);
      }
    }
    await run(cpp('int main() {}\n'), { sandbox: { ...env!, docker: new Spy(env!.docker.path) }, build: { assembly: true }, cases: [], limits: { buildTimeoutMs: 20_000 } }).catch(() => {});
    expect(over).toEqual([]);
  });

  it('uma etapa de infraestrutura lenta não ultrapassa o orçamento', async () => {
    class Hung extends Docker {
      override call(args: string[], opts: DockerCall): Promise<DockerResult> {
        // O envio das fontes não responde: o `sleep` dentro do container ocupa o lugar do `tar`.
        return super.call(args[0] === 'exec' && args.includes('-x') ? [...args.slice(0, args.indexOf('tar')), 'sleep', '60'] : args, opts);
      }
    }
    const started = performance.now();
    const r = await run(cpp('int main() {}\n'), { sandbox: { ...env!, docker: new Hung(env!.docker.path) }, limits: { buildTimeoutMs: 4000 } });
    expect(r.build.status).toBe('timeout');
    expect(r.cases[0].outcome).toBe('not-run');
    expect(performance.now() - started).toBeLessThan(4000 + 8000);
  });

  it('um orçamento que não cobre nem a preparação é falha de ambiente, sem relatório', async () => {
    await expect(run(cpp('int main() {}\n'), { limits: { buildTimeoutMs: 1 } })).rejects.toThrow(InfrastructureError);
    await new Promise((resolve) => setTimeout(resolve, 1500));
  });

  it('um container de caso ainda iniciando sobrevive à limpeza padrão', async () => {
    const c = await Container.create(env!, { runId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', role: 'case', index: 0, maxOutputBytes: 65_536, lifetimeMs: 30_000 });
    try {
      expect(names(selectOrphans(await owned(), Date.now(), false).keep)).toEqual([c.name]);
    } finally {
      await c.remove();
    }
  });

  it('remove() só devolve o controle com o container já inexistente no daemon, também em chamadas simultâneas', async () => {
    // O container nasce com --rm: ao matar o processo principal o próprio daemon começa a removê-lo, e o `rm -f` do
    // Runtime costuma responder "already in progress" com o container ainda listado. A listagem logo depois de
    // `remove()` (a mesma da limpeza dos testes) não pode ver o container.
    for (let i = 0; i < 8; i++) {
      const c = await Container.create(env!, { runId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', role: 'case', index: i, maxOutputBytes: 65_536, lifetimeMs: 30_000 });
      await c.start();
      await Promise.all([c.remove(), c.remove()]);
      expect(names(await owned())).toEqual([]);
      expect(liveContainers()).not.toContain(c.name);
    }
  });

  it('cancelamento antes de o alvo do compilador ser conhecido não produz relatório incompleto', async () => {
    const controller = new AbortController();
    class AbortAtTarget extends Docker {
      override call(args: string[], opts: DockerCall): Promise<DockerResult> {
        if (args.includes('-dumpmachine')) controller.abort();
        return super.call(args, args.includes('-dumpmachine') ? { ...opts, signal: controller.signal } : opts);
      }
    }
    await expect(run(cpp('int main() {}\n'), { sandbox: { ...env!, docker: new AbortAtTarget(env!.docker.path) }, signal: controller.signal })).rejects.toMatchObject({ name: 'CancelledError' });
  });

  it('cancelar antes de existir qualquer container não produz relatório', async () => {
    await expect(run(cpp('int main() {}\n'), { signal: AbortSignal.abort() })).rejects.toMatchObject({ name: 'CancelledError' });
  });
});

/* ------------------------------------------------------------------ */

describe.skipIf(!ready)('ciclo de vida, propriedade e recusa', () => {
  const foreign: string[] = [];
  const docker = () => env!.docker;
  const sh = async (...args: string[]) => (await docker().call(args, { timeoutMs: 60_000 })).stdout.toString('utf8').trim();

  afterAll(async () => {
    if (ready && foreign.length) await docker().call(['rm', '-f', ...foreign], { timeoutMs: 60_000 });
  });

  it('19. containers de outros projetos nunca são removidos', async () => {
    const tag = `${Date.now().toString(36)}`;
    const base = env!.image.id;
    // Três imitações parciais e um container comum: nenhum tem todos os sinais de propriedade.
    const specs: [string, string[]][] = [
      [`outro-projeto-${tag}`, []],
      [`cerne-sbx-aaaaaaaa-build-bbbb`, []], // nome parecido, sem rótulos
      [`rotulado-${tag}`, ['--label', 'dev.cerne.runtime=sandbox']], // rótulo, mas nome e rótulos de execução ausentes
      [`cerne-sbx-cccccccc-case-0-dddd`, ['--label', 'dev.cerne.runtime=sandbox', '--label', 'dev.cerne.runtime.run=nao-e-uuid', '--label', 'dev.cerne.runtime.expires=1', '--label', 'dev.cerne.runtime.pid=1']],
    ];
    for (const [name, extra] of specs) {
      foreign.push(name);
      await sh('run', '-d', '--name', name, ...extra, '--entrypoint', '/usr/bin/tini', base, '--', 'sleep', '300');
    }
    // Uma execução real em paralelo com a limpeza padrão: o que está em uso não é tocado.
    const [report, cleaned] = await Promise.all([
      run(cpp('#include <cstdio>\nint main() { std::puts("ok"); }\n'), { cases: [{ label: 'a', stdin: '', expectedStdout: 'ok\n' }] }),
      (async () => {
        await new Promise((resolve) => setTimeout(resolve, 500));
        const all = await owned();
        return removeOwned(docker(), selectOrphans(all, Date.now(), false).remove);
      })(),
    ]);
    expect(report.status).toBe('passed');
    expect(cleaned.failed).toEqual([]);
    expect(cleaned.removed).toBe(0);
    // Mesmo a limpeza mais agressiva só alcança o que é do Runtime.
    await removeOwned(docker(), selectOrphans(await owned(), Date.now(), true).remove);
    for (const [name] of specs) expect(await sh('inspect', '--format', '{{.State.Running}}', name)).toBe('true');
    await docker().call(['rm', '-f', ...foreign], { timeoutMs: 60_000 });
    foreign.length = 0;
  });

  it('18. kill -9 no CLI no meio da execução deixa um órfão que `sandbox clean` encontra', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cerne-crash-'));
    const manifest = join(dir, 'm.json');
    await writeFile(manifest, JSON.stringify({ format: 'cerne-runtime-manifest', version: 1, id: 'crash-test', title: 'Crash', files: [{ path: 'main.cpp', content: '#include <unistd.h>\nint main() { sleep(120); }\n' }], cases: [{ label: 'a', stdin: '' }], limits: { runTimeoutMs: 30000 } }));
    const child = spawn(process.execPath, ['cli/cerne.mjs', 'run', manifest, '--sandbox', '--out', join(dir, 'r.json')], { stdio: 'ignore' });
    let seen = false;
    for (let i = 0; i < 150 && !seen; i++) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      seen = (await owned()).some((c) => c.state === 'running' && c.name.includes('-case-'));
    }
    child.kill('SIGKILL');
    await new Promise((resolve) => child.on('close', resolve));
    try {
      expect(seen).toBe(true);
      const after = await owned();
      expect(after.length).toBeGreaterThan(0);
      // Rodando e dentro do prazo: a limpeza padrão não o toca (pode ser de outra execução em andamento).
      expect(selectOrphans(after, Date.now(), false).remove.filter((c) => c.state === 'running')).toEqual([]);
      // Com o prazo vencido, ou com --all, ele é órfão.
      expect(selectOrphans(after, Date.now() + 3_600_000, false).remove.length).toBe(after.length);
      const lines: string[] = [];
      const code = await main(['sandbox', 'clean', '--all'], { out: (l) => lines.push(l), err: (l) => lines.push(l) }, new AbortController().signal);
      expect(code).toBe(EXIT.ok);
      expect(lines.join('\n')).toMatch(/removido/);
    } finally {
      await removeOwned(docker(), await owned());
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('SIGINT no CLI cancela, grava o relatório e não deixa container', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cerne-sigint-'));
    const manifest = join(dir, 'm.json');
    const out = join(dir, 'r.json');
    await writeFile(manifest, JSON.stringify({ format: 'cerne-runtime-manifest', version: 1, id: 'sigint-test', title: 'SIGINT', files: [{ path: 'main.cpp', content: '#include <unistd.h>\nint main() { sleep(120); }\n' }], cases: [{ label: 'a', stdin: '' }], limits: { runTimeoutMs: 30000 } }));
    const cli = join(process.cwd(), 'cli', 'cerne.mjs');
    const waitContainer = async () => {
      let seen = false;
      for (let i = 0; i < 150 && !seen; i++) {
        await new Promise((resolve) => setTimeout(resolve, 200));
        seen = (await owned()).some((c) => c.state === 'running' && c.name.includes('-case-'));
      }
      return seen;
    };
    // Tudo dentro do try: se o cancelamento falhar em qualquer ponto, pasta e container saem no finally.
    try {
      let code: number | null;
      if (process.platform !== 'win32') {
        const child = spawn(process.execPath, [cli, 'run', manifest, '--sandbox', '--out', out], { stdio: 'ignore' });
        expect(await waitContainer()).toBe(true);
        child.kill('SIGINT');
        code = await new Promise<number | null>((resolve) => child.on('close', resolve));
      } else {
        // No Windows, `kill('SIGINT')` encerra o processo sem avisá-lo (TerminateProcess): não é um Ctrl+C. Para
        // exercitar o mesmo caminho do terminal, um PowerShell cria o CLI em um console próprio e oculto, anexa-se a
        // ele e gera um CTRL_C_EVENT real (GenerateConsoleCtrlEvent), que chega ao CLI e aos processos do Docker que
        // ele criou, como num terminal; o Node o entrega como SIGINT. `detached` não serve: o processo nasce sem console.
        // O atributo "ignorar Ctrl+C" é herdado; o processo que roda os testes pode tê-lo, e um terminal não o tem:
        // ele é limpo antes de criar o CLI.
        const ready = join(dir, 'ready');
        const result = join(dir, 'code');
        const script = join(dir, 'ctrl-c.ps1');
        await writeFile(
          script,
          [
            'param([string]$Node, [string]$Cli, [string]$Manifest, [string]$Out, [string]$Ready, [string]$Result)',
            "$ErrorActionPreference = 'Stop'",
            "Add-Type -Namespace Cerne -Name Console -MemberDefinition '[DllImport(\"kernel32.dll\")] public static extern bool GenerateConsoleCtrlEvent(uint e, uint g); [DllImport(\"kernel32.dll\")] public static extern bool SetConsoleCtrlHandler(System.IntPtr h, bool add); [DllImport(\"kernel32.dll\")] public static extern bool FreeConsole(); [DllImport(\"kernel32.dll\")] public static extern bool AttachConsole(uint id);'",
            '[Cerne.Console]::SetConsoleCtrlHandler([IntPtr]::Zero, $false) | Out-Null',
            "$q = { param($s) '\"' + $s + '\"' }",
            "$p = Start-Process -FilePath $Node -ArgumentList @((& $q $Cli), 'run', (& $q $Manifest), '--sandbox', '--out', (& $q $Out)) -WindowStyle Hidden -PassThru",
            '$null = $p.Handle',
            'while (-not (Test-Path $Ready) -and -not $p.HasExited) { Start-Sleep -Milliseconds 100 }',
            // Deixa o próprio console, entra no do CLI e passa a ignorar o Ctrl+C que vai gerar ali.
            '[Cerne.Console]::FreeConsole() | Out-Null',
            "if (-not [Cerne.Console]::AttachConsole([uint32]$p.Id)) { Set-Content -Path $Result -Value 'sem-console'; exit 1 }",
            '[Cerne.Console]::SetConsoleCtrlHandler([IntPtr]::Zero, $true) | Out-Null',
            "if (-not [Cerne.Console]::GenerateConsoleCtrlEvent(0, 0)) { Set-Content -Path $Result -Value 'sem-evento'; exit 1 }",
            '$p.WaitForExit()',
            'Set-Content -Path $Result -Value $p.ExitCode',
          ].join('\r\n'),
        );
        const shell = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, process.execPath, cli, manifest, out, ready, result], { windowsHide: true, stdio: 'ignore' });
        const closed = new Promise<void>((resolve) => shell.on('close', () => resolve()));
        expect(await waitContainer()).toBe(true);
        await writeFile(ready, '');
        await closed;
        code = Number((await readFile(result, 'utf8')).trim());
      }
      expect(code).toBe(EXIT.cancelled);
      const report = parseReport(await readFile(out, 'utf8'));
      expect(report.status).toBe('cancelled');
      expect((await owned()).map((c) => c.name)).toEqual([]);
    } finally {
      // Se o cancelamento falhar, o container que sobrou não pode reprovar os testes seguintes em cascata.
      await removeOwned(env!.docker, await owned());
      await rm(dir, { recursive: true, force: true });
    }
  });

  /** Daemon que "aplica" outra configuração que a pedida: o Runtime tem de recusar e não deixar nada. */
  class Tampered extends Docker {
    mutate: (args: string[]) => string[] = (a) => a;
    override call(args: string[], opts: DockerCall): Promise<DockerResult> {
      return super.call(args[0] === 'create' ? this.mutate(args) : args, opts);
    }
  }
  const drop = (flag: string, count = 2) => (args: string[]) => {
    const i = args.indexOf(flag);
    return i < 0 ? args : [...args.slice(0, i), ...args.slice(i + count)];
  };
  const withFlag = (...extra: string[]) => (args: string[]) => [args[0], ...extra, ...args.slice(1)];
  /** Troca o valor que acompanha uma opção. */
  const setFlag = (flag: string, value: string) => (args: string[]) => args.map((a, i) => (args[i - 1] === flag ? value : a));
  /** Remove cada `--security-opt <valor>` cujo valor satisfaz o teste. */
  const dropSecurity = (test: (value: string) => boolean) => (args: string[]) => args.filter((a, i) => !(a === '--security-opt' && test(args[i + 1])) && !(args[i - 1] === '--security-opt' && test(a)));

  it.each([
    ['sistema de arquivos raiz gravável', drop('--read-only', 1), /sistema de arquivos raiz gravável/],
    ['capabilities mantidas', drop('--cap-drop'), /capabilities não foram todas removidas/],
    ['capabilities adicionadas', withFlag('--cap-add', 'SYS_ADMIN'), /capabilities/],
    ['rede habilitada', setFlag('--network', 'bridge'), /rede habilitada/],
    ['sem no-new-privileges', dropSecurity((v) => v.startsWith('no-new-privileges')), /no-new-privileges ausente/],
    ['sem perfil seccomp', dropSecurity((v) => v.startsWith('seccomp=')), /perfil seccomp ausente/],
    ['seccomp desligado', (a: string[]) => a.map((x) => (x.startsWith('seccomp=') ? 'seccomp=unconfined' : x)), /unconfined/],
    ['privileged', withFlag('--privileged'), /privileged/],
    ['diretório do host montado', withFlag('-v', `${tmpdir()}:/host`), /(diretórios do host montados|montagem que não é tmpfs)/],
    ['namespace de processos do host', withFlag('--pid', 'host'), /namespace de processos do host/],
    ['namespace de IPC do host', setFlag('--ipc', 'host'), /IPC/],
    ['namespace de cgroup do host', setFlag('--cgroupns', 'host'), /cgroup/],
    ['usuário root', setFlag('--user', '0:0'), /usuário/],
    ['dispositivo exposto', withFlag('--device', '/dev/null'), /dispositivos/],
    ['variável de ambiente extra', withFlag('--env', 'SEGREDO=1'), /variáveis de ambiente/],
    ['sem limite de processos', drop('--pids-limit'), /limite de processos/],
    ['sem limite de memória', (a: string[]) => drop('--memory-swap')(drop('--memory')(a)), /limite de memória/],
    ['swap ilimitado', drop('--memory-swap'), /memória ou de swap/],
    ['sem limite de CPU', drop('--cpus'), /limite de CPU/],
  ] as const)('20. recusa a configuração insegura: %s', async (_name, mutate, expected) => {
    const tampered = new Tampered(env!.docker.path);
    tampered.mutate = mutate;
    await expect(Container.create({ ...env!, docker: tampered }, { runId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', role: 'case', index: 0, maxOutputBytes: 65_536, lifetimeMs: 10_000 })).rejects.toThrow(IsolationError);
    await expect(Container.create({ ...env!, docker: tampered }, { runId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', role: 'case', index: 0, maxOutputBytes: 65_536, lifetimeMs: 10_000 })).rejects.toThrow(expected);
    // A recusa também remove o que o Docker chegou a criar.
    expect(names(await owned())).toEqual([]);
  });

  it('20. configurações inseguras reais (criadas à parte no Docker) reprovam na verificação', async () => {
    const spec = { name: 'x', role: 'case' as const, runId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', imageId: env!.image.id, maxOutputBytes: 65_536, lifetimeSeconds: 10, expiresAt: 0 };
    const make = async (name: string, ...flags: string[]) => {
      foreign.push(name);
      await sh('create', '--name', name, ...flags, '--entrypoint', '/usr/bin/tini', spec.imageId, '--', 'sleep', '5');
      return JSON.parse(await sh('inspect', '--format', '{{json .}}', name));
    };
    for (const [n, flags] of [
      ['cerne-v-privileged', ['--privileged']],
      ['cerne-v-host', ['--network', 'host', '--pid', 'host']],
      ['cerne-v-bind', ['-v', `${process.cwd()}:/repo`]],
      ['cerne-v-sock', ['-v', '/var/run/docker.sock:/var/run/docker.sock']],
      ['cerne-v-root', ['--cap-add', 'ALL', '--security-opt', 'seccomp=unconfined']],
    ] as [string, string[]][]) {
      expect(configProblems(await make(n, ...flags), spec).length).toBeGreaterThan(0);
    }
    await docker().call(['rm', '-f', ...foreign], { timeoutMs: 60_000 });
    foreign.length = 0;
  });

  it('20. o isolamento observado de dentro de um container sem proteção é reprovado', async () => {
    const out = await sh('run', '--rm', '--entrypoint', '/opt/cerne/bin/cerne-launch', '--user', 'root', env!.image.id, 'probe');
    const probe = parseProbe(out)!;
    expect(probe).not.toBeNull();
    expect(probeProblems(probe).length).toBeGreaterThanOrEqual(3);
  });

  it('o ambiente do CLI do Docker não carrega segredos do host', () => {
    process.env.GH_TOKEN ??= 'x';
    expect(Object.keys(clientEnv()).filter((k) => /TOKEN|SECRET|KEY|PASSWORD/i.test(k))).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */

describe.skipIf(!enabled)('21. sem fallback nativo silencioso', () => {
  const io = () => {
    const lines: string[] = [];
    return { lines, io: { out: (l: string) => lines.push(l), err: (l: string) => lines.push(l) } };
  };

  async function manifestWithMarker(): Promise<{ manifest: string; marker: string; dir: string }> {
    const dir = await mkdtemp(join(tmpdir(), 'cerne-fallback-'));
    const marker = join(dir, 'executou-no-host');
    // JSON.stringify escreve um literal válido também em C++: no Windows o caminho tem barras invertidas, que sem
    // escape virariam sequências como `\U` e reprovariam a compilação.
    const source = `#include <cstdio>\nint main() { if (FILE* f = std::fopen(${JSON.stringify(marker)}, "w")) { std::fputs("x", f); std::fclose(f); } std::puts("ok"); }\n`;
    const manifest = join(dir, 'm.json');
    await writeFile(manifest, JSON.stringify({ format: 'cerne-runtime-manifest', version: 1, id: 'fallback-test', title: 'Fallback', files: [{ path: 'main.cpp', content: source }], cases: [{ label: 'a', stdin: '' }] }));
    return { manifest, marker, dir };
  }

  it.each([
    ['sem o comando docker no PATH', { PATH: '/nonexistent-dir-cerne' }],
    ['daemon inalcançável', { DOCKER_HOST: 'unix:///nonexistent/cerne-docker.sock' }],
    ['daemon remoto', { DOCKER_HOST: 'tcp://127.0.0.1:1' }],
  ] as const)('recusa (%s) em vez de compilar no host', async (_name, change) => {
    const { manifest, marker, dir } = await manifestWithMarker();
    const saved = { ...process.env };
    Object.assign(process.env, change);
    try {
      const { lines, io: sink } = io();
      const code = await main(['run', manifest, '--sandbox', '--out', join(dir, 'r.json')], sink, new AbortController().signal);
      expect(code).toBe(EXIT.unsupported);
      expect(lines.join('\n')).not.toContain('sem isolamento');
      expect(existsSync(marker)).toBe(false);
      expect(existsSync(join(dir, 'r.json'))).toBe(false);
    } finally {
      for (const k of Object.keys(change)) delete process.env[k];
      Object.assign(process.env, saved);
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('sem escolher modalidade, ou escolhendo as duas, nada é executado', async () => {
    const { manifest, marker, dir } = await manifestWithMarker();
    try {
      expect((await main(['run', manifest], io().io, new AbortController().signal))).toBe(EXIT.untrusted);
      expect((await main(['run', manifest, '--sandbox', '--trust-host-code'], io().io, new AbortController().signal))).toBe(EXIT.invalid);
      expect(existsSync(marker)).toBe(false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('o programa com --sandbox roda no container: o marcador não aparece no host', async () => {
    if (!ready) return;
    const { manifest, marker, dir } = await manifestWithMarker();
    try {
      const { lines, io: sink } = io();
      const code = await main(['run', manifest, '--sandbox', '--out', join(dir, 'r.json')], sink, new AbortController().signal);
      expect(code).toBe(EXIT.ok);
      expect(existsSync(marker)).toBe(false);
      const report = parseReport(await readFile(join(dir, 'r.json'), 'utf8'));
      expect(report).toMatchObject({ isolation: 'container', status: 'executed' });
      expect(lines.join('\n')).toContain('container Docker restrito');
      expect((await stat(join(dir, 'r.json'))).size).toBeGreaterThan(0);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe.skipIf(!ready)('infraestrutura não é erro do aluno', () => {
  it('um container que desaparece durante a compilação é InfrastructureError, não compile-error', async () => {
    class Vanishes extends Docker {
      override call(args: string[], opts: DockerCall): Promise<DockerResult> {
        if (args[0] === 'exec' && args.includes('-c')) {
          // Remove o container logo depois de a compilação começar.
          const name = args[args.indexOf('--workdir') + 2];
          setTimeout(() => void super.call(['rm', '-f', name], { timeoutMs: 30_000 }), 40);
        }
        return super.call(args, opts);
      }
    }
    await expect(run(cpp('#include <regex>\nint main() { std::regex r("a+b*"); return 0; }\n'), { sandbox: { ...env!, docker: new Vanishes(env!.docker.path) }, build: { optimization: 'O2' } })).rejects.toThrow(InfrastructureError);
  });

  it('uma falha do Docker no meio da execução é InfrastructureError, não um build-error', async () => {
    class Flaky extends Docker {
      override call(args: string[], opts: DockerCall): Promise<DockerResult> {
        // Falha ao enviar as fontes ao container, como um daemon que morreu.
        return args[0] === 'exec' && args.includes('tar') && args.includes('-x') ? Promise.resolve({ stdout: Buffer.alloc(0), stderr: Buffer.from('Error response from daemon: container is not running\n'), exitCode: 1, timedOut: false, cancelled: false, overflow: false, durationMs: 1 }) : super.call(args, opts);
      }
    }
    await expect(run(cpp('int main() {}\n'), { sandbox: { ...env!, docker: new Flaky(env!.docker.path) } })).rejects.toThrow(InfrastructureError);
    expect(names(await owned())).toEqual([]);
  });
});

afterAll(() => {
  if (enabled && !ready) console.warn(`\nFASE 1B BLOQUEADA: ${blocked}`);
});
