import { existsSync, readdirSync } from 'node:fs';
import { delimiter, dirname, isAbsolute, join } from 'node:path';
import { UnsupportedError, type BuildConfig, type Optimization, type Sanitizer, type Toolchain } from '../src/runtime/contract.ts';
import { runProcess } from './process.ts';

export interface LocalToolchain extends Toolchain {
  compiler: string;
  linker: string;
  /** Triplo do alvo informado pelo compilador (`-dumpmachine`); ausente no MSVC ou sem resposta. */
  target?: string;
  /** Ambiente das ferramentas, montado aqui; não vem do terminal do usuário. */
  env: Record<string, string>;
  /** Pasta da DLL de runtime dos sanitizers (Windows). */
  sanitizerRuntime?: string;
  /** O que a família declara suportar. Antes do uso, é confirmado com um defeito proposital. */
  sanitizers: Sanitizer[];
}

const WINDOWS = process.platform === 'win32';

/**
 * Ambiente mínimo: o programa não recebe tokens nem variáveis do terminal. No
 * Windows, o libuv sempre acrescenta as que o sistema exige (USERPROFILE,
 * SYSTEMDRIVE, TEMP…); isto reduz exposição acidental, não é isolamento.
 */
export function baseEnv(extraPath: string[] = []): Record<string, string> {
  if (!WINDOWS) return { PATH: [...extraPath, '/usr/bin', '/bin'].join(delimiter), LANG: 'C.UTF-8' };
  const root = process.env.SystemRoot ?? 'C:\\Windows';
  return { SystemRoot: root, PATH: [...extraPath, join(root, 'System32')].join(delimiter), VSLANG: '1033' };
}

const subdirs = (dir: string): string[] => {
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
  } catch {
    return [];
  }
};

/** Maior versão primeiro, comparada número a número. */
const newestFirst = (names: string[]): string[] => names.sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));

interface VisualStudio {
  vc: string;
  tools: string;
}

/** Instalações do Visual Studio com o toolset x64 completo, da mais nova para a mais antiga. */
function visualStudios(): VisualStudio[] {
  const found: (VisualStudio & { toolset: string })[] = [];
  for (const root of [process.env.ProgramFiles, process.env['ProgramFiles(x86)']]) {
    if (!root) continue;
    const base = join(root, 'Microsoft Visual Studio');
    for (const version of subdirs(base)) {
      for (const edition of subdirs(join(base, version))) {
        const vc = join(base, version, edition, 'VC');
        for (const toolset of subdirs(join(vc, 'Tools', 'MSVC'))) {
          const tools = join(vc, 'Tools', 'MSVC', toolset);
          const complete = ['bin/Hostx64/x64/cl.exe', 'bin/Hostx64/x64/link.exe', 'include/vector', 'lib/x64/msvcrt.lib'].every((f) => existsSync(join(tools, f)));
          if (complete) found.push({ vc, tools, toolset });
        }
      }
    }
  }
  const order = newestFirst(found.map((f) => f.toolset));
  return found.sort((a, b) => order.indexOf(a.toolset) - order.indexOf(b.toolset));
}

function windowsSdk(): { include: string[]; lib: string[]; bin: string } | null {
  const root = process.env['ProgramFiles(x86)'];
  if (!root) return null;
  const kits = join(root, 'Windows Kits', '10');
  const version = newestFirst(subdirs(join(kits, 'Include'))).find((v) => existsSync(join(kits, 'Include', v, 'ucrt', 'stdio.h')) && existsSync(join(kits, 'Lib', v, 'um', 'x64', 'kernel32.lib')));
  if (!version) return null;
  return {
    include: ['ucrt', 'um', 'shared', 'winrt'].map((d) => join(kits, 'Include', version, d)),
    lib: ['ucrt', 'um'].map((d) => join(kits, 'Lib', version, d, 'x64')),
    bin: join(kits, 'bin', version, 'x64'),
  };
}

function onPath(names: string[]): string | null {
  for (const dir of (process.env.PATH ?? process.env.Path ?? '').split(delimiter)) {
    if (!isAbsolute(dir)) continue;
    for (const name of names) {
      const file = join(dir, WINDOWS ? `${name}.exe` : name);
      if (existsSync(file)) return file;
    }
  }
  return null;
}

/** Prazo de toda a procura por compiladores, não de cada tentativa. */
const DISCOVERY_MS = 20_000;

/** Prazo e cancelamento comuns às tentativas de uma procura. */
interface Discovery {
  deadline: number;
  signal?: AbortSignal;
}

async function probe(compiler: string, args: string[], env: Record<string, string>, { deadline, signal }: Discovery): Promise<string> {
  try {
    const r = await runProcess({ command: compiler, args, cwd: dirname(compiler), env, timeoutMs: Math.floor(deadline - performance.now()), maxOutputBytes: 65_536, signal });
    if (r.timedOut || r.cancelled) return '';
    return `${r.stdout}\n${r.stderr}`;
  } catch {
    return '';
  }
}

const firstLine = (text: string): string => text.split(/\r?\n/).find((l) => l.trim())?.trim() ?? '';

async function gnuToolchain(family: 'gcc' | 'clang', compiler: string, env: Record<string, string>, discovery: Discovery): Promise<LocalToolchain | null> {
  const version = await probe(compiler, ['--version'], env, discovery);
  const name = firstLine(version);
  if (!name) return null;
  // O `--version` do g++ não informa o alvo; `-dumpmachine` vale para GCC e Clang.
  const target = firstLine(await probe(compiler, ['-dumpmachine'], env, discovery)) || undefined;
  // No macOS, `g++` costuma ser o Clang.
  const actual = /clang/i.test(name) ? 'clang' : family;
  let sanitizerRuntime: string | undefined;
  if (WINDOWS && actual === 'clang') {
    const dir = join(firstLine(await probe(compiler, ['-print-resource-dir'], env, discovery)), 'lib', 'windows');
    if (existsSync(join(dir, 'clang_rt.asan_dynamic-x86_64.dll'))) sanitizerRuntime = dir;
  }
  const sanitizers: Sanitizer[] = WINDOWS ? (sanitizerRuntime ? ['address', 'undefined'] : []) : ['address', 'undefined'];
  return { family: actual, name: target ? `${name} (${target})` : name, compiler, linker: compiler, env, sanitizers, ...(target ? { target } : {}), ...(sanitizerRuntime ? { sanitizerRuntime } : {}) };
}

/** Procura compiladores já instalados. Não instala nada. Ordem: preferência de uso. */
export async function findToolchains(signal?: AbortSignal): Promise<LocalToolchain[]> {
  const discovery: Discovery = { deadline: performance.now() + DISCOVERY_MS, signal };
  const found: LocalToolchain[] = [];
  const seen = new Set<string>();
  const add = (t: LocalToolchain | null) => {
    if (t && !seen.has(t.compiler)) {
      seen.add(t.compiler);
      found.push(t);
    }
  };

  if (WINDOWS) {
    const sdk = windowsSdk();
    const studios = visualStudios();
    const vs = studios[0];
    if (vs && sdk) {
      const bin = join(vs.tools, 'bin', 'Hostx64', 'x64');
      const libs = { INCLUDE: [join(vs.tools, 'include'), ...sdk.include].join(';'), LIB: [join(vs.tools, 'lib', 'x64'), ...sdk.lib].join(';') };
      const env = { ...baseEnv([bin, sdk.bin]), ...libs };
      const cl = join(bin, 'cl.exe');
      // Sem argumentos, o cl.exe imprime a versão em stderr e o uso em stdout.
      const name = firstLine((await probe(cl, [], env, discovery)).match(/^.*Microsoft.*$/m)?.[0] ?? '');
      if (name) {
        const asan = existsSync(join(bin, 'clang_rt.asan_dynamic-x86_64.dll'));
        add({ family: 'msvc', name, compiler: cl, linker: join(bin, 'link.exe'), env, sanitizers: asan ? ['address'] : [], ...(asan ? { sanitizerRuntime: bin } : {}) });
      }
      const candidates = [...studios.map((s) => join(s.vc, 'Tools', 'Llvm', 'x64', 'bin', 'clang++.exe')), join(process.env.ProgramFiles ?? 'C:\\Program Files', 'LLVM', 'bin', 'clang++.exe')];
      const clang = candidates.find((f) => existsSync(f));
      // Sem a pasta do MSVC no PATH: a DLL de ASan dele tem o mesmo nome da do Clang e não é compatível.
      if (clang) add(await gnuToolchain('clang', clang, { ...baseEnv([dirname(clang)]), ...libs }, discovery));
    }
  }

  const gcc = onPath(['g++']);
  const clang = onPath(['clang++']);
  const generic = WINDOWS ? [gcc] : [gcc, clang];
  for (const compiler of generic) {
    if (compiler) add(await gnuToolchain(compiler === gcc ? 'gcc' : 'clang', compiler, baseEnv([dirname(compiler)]), discovery));
  }
  return found;
}

/* ------------------------------------------------------------------ */
/* Linhas de comando                                                   */
/* ------------------------------------------------------------------ */

const MSVC_OPT = { O0: '/Od', O1: '/O1', O2: '/O2', O3: null } as const;

/** Níveis que a família realmente oferece. `/O1` do MSVC minimiza tamanho: o nome é parecido, o significado não é o do `-O1`. */
export const supportsOptimization = (family: Toolchain['family'], level: Optimization): boolean => family !== 'msvc' || MSVC_OPT[level] !== null;
export const noSuchOptimization = (name: string, level: Optimization): UnsupportedError => new UnsupportedError(`${name} não tem o nível ${level}: no MSVC os níveis são /Od, /O1 e /O2, sem equivalente exato ao -O3 de GCC e Clang. Nada foi executado.`);

/** As únicas flags usadas. Derivam só dos campos enumerados de `BuildConfig`. */
export function flagsFor(t: Pick<LocalToolchain, 'family'>, build: BuildConfig, windows = WINDOWS): { compile: string[]; link: string[] } {
  const instrumented = build.sanitizers.length > 0;
  if (t.family === 'msvc') {
    const level = MSVC_OPT[build.optimization];
    if (level === null) throw noSuchOptimization('O MSVC', build.optimization);
    return {
      compile: ['/nologo', '/std:c++20', level, '/W4', '/permissive-', '/EHsc', '/MD', '/utf-8', '/Zc:__cplusplus', '/diagnostics:column', ...(instrumented ? ['/Z7', '/fsanitize=address'] : [])],
      link: ['/NOLOGO', '/INCREMENTAL:NO', ...(instrumented ? ['/DEBUG'] : [])],
    };
  }
  const windowsMsvcAbi = windows && t.family === 'clang';
  const common = [
    ...(windows ? [] : ['-pthread']),
    ...(windowsMsvcAbi ? ['-fms-runtime-lib=dll'] : []),
    ...(instrumented ? ['-g', `-fsanitize=${build.sanitizers.join(',')}`] : []),
    ...(build.sanitizers.includes('undefined') ? ['-fno-sanitize-recover=undefined'] : []),
  ];
  return { compile: [`-std=${build.standard}`, `-${build.optimization}`, '-Wall', '-Wextra', '-fdiagnostics-color=never', ...common], link: common };
}

export const objectName = (t: Pick<LocalToolchain, 'family'>, index: number): string => `${index}.${t.family === 'msvc' ? 'obj' : 'o'}`;
export const assemblyName = (t: Pick<LocalToolchain, 'family'>, index: number): string => `${index}.${t.family === 'msvc' ? 'asm' : 's'}`;

export function compileArgs(t: Pick<LocalToolchain, 'family'>, flags: string[], source: string, object: string): string[] {
  return t.family === 'msvc' ? [...flags, '/c', source, `/Fo${object}`] : [...flags, '-c', source, '-o', object];
}

/** Só os alvos x86 têm as sintaxes AT&T e Intel; no AArch64 `-masm=intel` não existe. */
export const isX86Target = (target: string | undefined): boolean => /^(?:x86_64|amd64|i[3-6]86)/.test(target ?? '');

export function assemblyArgs(t: Pick<LocalToolchain, 'family' | 'target'>, flags: string[], source: string, output: string, object: string): string[] {
  if (t.family === 'msvc') return [...flags, '/c', source, '/FA', `/Fa${output}`, `/Fo${object}`];
  return [...flags, '-S', ...(isX86Target(t.target) ? ['-masm=intel'] : []), source, '-o', output];
}

export function linkArgs(t: Pick<LocalToolchain, 'family'>, flags: string[], objects: string[], exe: string): string[] {
  return t.family === 'msvc' ? [...flags, ...objects, `/OUT:${exe}`] : [...objects, '-o', exe, ...flags];
}
