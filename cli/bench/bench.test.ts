import { describe, expect, it } from 'vitest';
import { BENCH_PROTOCOL, type Machine } from '../../src/performance/contract.ts';
import { testConfig } from '../../src/performance/fixtures.ts';
import { UnsupportedError } from '../../src/runtime/contract.ts';
import { capabilitiesFrom, type Observed } from './capabilities.ts';
import { hashFiles } from './engine.ts';
import { benchFlags, canDisableVectorizer, inspectArgs, levelsOf, type Compiler } from './flags.ts';
import { groupsFromSysctl, parseSysctl } from './machine.ts';
import { codeBytes } from './objectSize.ts';
import { checkTrust, pickToolchain, trustDigest } from './open.ts';
import { parseSample } from './profiler.ts';

const apple: Compiler = { family: 'clang', name: 'Apple clang', target: 'arm64-apple-darwin27' };
const gccX86: Compiler = { family: 'gcc', name: 'GCC', target: 'x86_64-linux-gnu' };
const msvc: Compiler = { family: 'msvc', name: 'MSVC', target: 'x64' };
const build = { optimization: 'O2', isa: 'baseline', vectorize: true } as const;

describe('flags por compilador', () => {
  it('níveis reais de cada família: o MSVC não tem O3', () => {
    expect(levelsOf('clang').map((l) => l.flag)).toEqual(['-O0', '-O1', '-O2', '-O3']);
    expect(levelsOf('msvc').map((l) => l.flag)).toEqual(['/Od', '/O1', '/O2']);
    expect(() => benchFlags(msvc, { ...build, optimization: 'O3' }, true)).toThrow(UnsupportedError);
  });
  it('nada de sanitizers, LTO ou -ffast-math', () => {
    for (const c of [apple, gccX86]) expect(benchFlags(c, build, false).compile.join(' ')).not.toMatch(/sanitize|flto|fast-math|march=native/);
    expect(benchFlags(msvc, build, true).compile.join(' ')).not.toMatch(/fsanitize|GL|fp:fast/);
  });
  it('AVX2 só em x86-64', () => {
    expect(benchFlags(gccX86, { ...build, isa: 'avx2' }, false).compile).toContain('-mavx2');
    expect(benchFlags(msvc, { ...build, isa: 'avx2' }, true).compile).toContain('/arch:AVX2');
    expect(() => benchFlags(apple, { ...build, isa: 'avx2' }, false)).toThrow(/x86-64/);
  });
  it('desligar a vetorização só onde há flag documentada', () => {
    expect(benchFlags(apple, { ...build, vectorize: false }, false).compile).toContain('-fno-vectorize');
    expect(benchFlags(gccX86, { ...build, vectorize: false }, false).compile).toContain('-fno-tree-vectorize');
    expect(canDisableVectorizer('msvc')).toBe(false);
    expect(() => benchFlags(msvc, { ...build, vectorize: false }, true)).toThrow(/MSVC/);
  });
  it('a inspeção usa as flags da variante, e sintaxe Intel só em x86-64', () => {
    expect(inspectArgs(apple, ['-O2'], 'variant.cpp', 'a.s', 'a.o').args).not.toContain('-masm=intel');
    expect(inspectArgs(gccX86, ['-O2'], 'variant.cpp', 'a.s', 'a.o').args).toEqual(expect.arrayContaining(['-O2', '-masm=intel', '-fopt-info-optimized-missed']));
    expect(inspectArgs(msvc, ['/O2'], 'variant.cpp', 'a.asm', 'a.obj').args).toEqual(expect.arrayContaining(['/FAs', '/Faa.asm', '/Qvec-report:2']));
  });
});

describe('autorização do Cerne Native', () => {
  const request = { protocol: BENCH_PROTOCOL, trust: null, ...testConfig() } as const;
  it('exige as duas: o serviço iniciado para isso e as fontes exatas', () => {
    expect(() => checkTrust(request, false)).toThrow(/desligado/);
    expect(() => checkTrust(request, true)).toThrow(/autorização/);
    const trusted = { ...request, trust: trustDigest(request) };
    expect(() => checkTrust(trusted, true)).not.toThrow();
    expect(() => checkTrust(trusted, false)).toThrow(/desligado/);
    expect(() => checkTrust({ ...trusted, shared: [{ path: 'world.hpp', content: 'outro' }] }, true)).toThrow(/autorização/);
    expect(() => checkTrust({ ...request, modality: 'sandbox' }, false)).not.toThrow();
  });
  it('um compilador ausente é recusa, não troca', () => {
    expect(() => pickToolchain([], 'msvc')).toThrow(/Nenhum MSVC/);
  });
  it('o hash das fontes não muda com a quebra de linha do sistema', () => {
    expect(hashFiles([{ path: 'a.cpp', content: 'x\r\ny\r\n' }])).toBe(hashFiles([{ path: 'a.cpp', content: 'x\ny\n' }]));
    expect(hashFiles([{ path: 'a.cpp', content: 'x' }])).not.toBe(hashFiles([{ path: 'b.cpp', content: 'x' }]));
  });
});

const machine: Machine = { cpu: 'x', arch: 'arm64', physicalCores: 10, logicalCores: 10, groups: [], memoryBytes: 1, cacheLineBytes: 128, fingerprint: '' };
const observed = (o: Partial<Observed>): Observed => ({ platform: 'darwin', machine, sample: true, xctrace: '27.2', dtrace: true, powermetrics: true, windows: null, perf: false, docker: true, ...o });
const status = (o: Observed) => Object.fromEntries(capabilitiesFrom(o).map((c) => [c.id, c.status]));

describe('capacidades', () => {
  it('Apple Silicon', () => {
    expect(status(observed({}))).toMatchObject({ wall: 'available', instructions: 'available', cycles: 'available', cache: 'not-measured', branches: 'not-measured', energy: 'unavailable', stacks: 'available', 'time-profiler': 'available', dtrace: 'unavailable', 'sandbox-counters': 'unsupported', gpu: 'not-measured' });
    expect(status(observed({ sample: false, xctrace: null }))).toMatchObject({ stacks: 'unavailable', 'time-profiler': 'unavailable' });
    expect(status(observed({ machine: { ...machine, arch: 'x64' } }))).toMatchObject({ instructions: 'unavailable', cycles: 'unavailable' });
  });
  it('Windows: nada que peça elevação aparece como disponível sem ela', () => {
    const windows = { wpr: true, wpa: true, xperf: false, vsdiagnostics: true, elevated: false };
    const win = observed({ platform: 'win32', machine: { ...machine, arch: 'x64' }, sample: false, xctrace: null, dtrace: false, powermetrics: false, windows });
    expect(status(win)).toMatchObject({ wall: 'available', 'cpu-time': 'unavailable', instructions: 'unavailable', cycles: 'unavailable', stacks: 'unsupported', etw: 'unavailable', wpa: 'available', xperf: 'unavailable', 'vs-profiler': 'available' });
    expect(status({ ...win, windows: { ...windows, elevated: true } }).etw).toBe('available');
    expect(status(win)).not.toHaveProperty('time-profiler');
  });
  it('toda capacidade explica o estado, e nenhuma promete o que não é medido', () => {
    for (const o of [observed({}), observed({ platform: 'win32', windows: null }), observed({ platform: 'linux', sample: false })]) {
      const list = capabilitiesFrom(o);
      expect(new Set(list.map((c) => c.id)).size).toBe(list.length);
      for (const c of list) expect(c.detail.length).toBeGreaterThan(10);
      for (const id of ['cache', 'branches', 'bandwidth', 'ports', 'gpu']) expect(list.find((c) => c.id === id)!.status).toBe('not-measured');
    }
  });
});

describe('leitores', () => {
  it('núcleos do Apple Silicon, com os nomes do sistema', () => {
    const v = parseSysctl('hw.perflevel0.physicalcpu: 4\nhw.perflevel0.logicalcpu: 4\nhw.perflevel0.name: Super\nhw.perflevel0.l2cachesize: 16777216\nhw.perflevel1.physicalcpu: 6\nhw.perflevel1.logicalcpu: 6\nhw.perflevel1.name: Efficiency\n');
    expect(groupsFromSysctl(v)).toEqual([{ name: 'Super', physical: 4, logical: 4, l2Bytes: 16777216 }, { name: 'Efficiency', physical: 6, logical: 6 }]);
    expect(groupsFromSysctl({})).toEqual([]);
  });
  it('tamanho de código: só formatos reconhecidos', () => {
    expect(codeBytes(new Uint8Array(0))).toBeNull();
    expect(codeBytes(new TextEncoder().encode('isto não é um objeto, é só um texto comprido o bastante'))).toBeNull();
    // COFF x64 mínimo: uma seção .text executável de 48 bytes e uma .data de 16.
    const coff = new Uint8Array(20 + 80);
    const v = new DataView(coff.buffer);
    v.setUint16(0, 0x8664, true);
    v.setUint16(2, 2, true);
    v.setUint32(20 + 16, 48, true);
    v.setUint32(20 + 36, 0x60000020, true);
    v.setUint32(60 + 16, 16, true);
    v.setUint32(60 + 36, 0xc0000040, true);
    expect(codeBytes(coff)).toBe(48);
  });
  it('a saída de `sample`: topo da pilha, totais sem contar recursão duas vezes, e nenhum caminho da máquina', () => {
    const text = `Analysis of sampling program (pid 123) every 1 millisecond
Process:         program [123]
Path:            /Users/alguem/segredo/program

Call graph:
    100 Thread_77   DispatchQueue_1: com.apple.main-thread  (serial)
    + 100 start  (in dyld) + 1  [0x1]
    +   100 main  (in program) + 12  [0x2]  bench_main.cpp:200
    +     80 kernel(World&)  (in program) + 44,48  [0x3]  variant.cpp:7
    +     ! 30 visit(int)  (in program) + 4  [0x4]  variant.cpp:3
    +     !   10 visit(int)  (in program) + 8  [0x5]  variant.cpp:3
    +     20 steady  (in libsystem) + 4  [0x6]

Total number in stack (recursive counted multiple, when >=5):

Sort by top of stack, same collapsed (when >= 5):
        kernel(World&)  (in program)        50
        visit(int)  (in program)        30
        steady  (in libsystem)        20

Binary Images:
       0x1 - 0x2 program (0) <UUID> /Users/alguem/segredo/program
`;
    const p = parseSample(text)!;
    expect(p.samples).toBe(100);
    expect(p.functions.slice(0, 3)).toEqual([
      { name: 'kernel(World&)', self: 50, total: 80, location: 'variant.cpp:7' },
      { name: 'visit(int)', self: 30, total: 30, location: 'variant.cpp:3' },
      { name: 'steady', self: 20, total: 20, location: null },
    ]);
    expect(p.raw).not.toContain('/Users');
    expect(parseSample('outra coisa')).toBeNull();
  });
});
