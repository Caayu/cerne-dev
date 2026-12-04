import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { debugDemos, suggestedLine } from '../src/content/debugDemos';
import { lessons } from '../src/content/lessons';
import { DEBUG_LIMITS, DEBUG_PROTOCOL, type LaunchRequest, type Snapshot, type VariableNode } from '../src/debug/contract.ts';
import { baselineFor, diffMemory, diffRegisters, diffSnapshots, remember } from '../src/debug/diff.ts';
import { interpret } from '../src/debug/interpret.ts';
import { casesFor } from '../src/features/editor/exerciseCases';
import { DEFAULT_BUILD, DEFAULT_LIMITS } from '../src/runtime/contract.ts';
import { Client, call, child, lineOf, ORIGIN, variable, type Target } from './debugger/testClient.ts';
import { locateDebugImage } from './debugger/image.ts';
import { startService, type DebugService, type ServiceOptions } from './debugger/server.ts';
import { liveContainers, type SandboxEnv } from './sandbox/container.ts';
import { listOwned, prepareEnvironment, removeOwned } from './sandbox/environment.ts';
import { createSandboxExecutor } from './sandbox/sandboxExecutor.ts';

/**
 * Verificação REAL do Debugger Workbench: serviço HTTP, Docker, compilador e GDB de
 * verdade, com valores conhecidos. Nada aqui usa mocks.
 *
 *   npm run verify:debugger
 */
const enabled = process.env.VERIFY_DEBUGGER === '1';
let env: SandboxEnv | null = null;
let blocked = '';
if (enabled) {
  try {
    env = await prepareEnvironment(undefined, locateDebugImage);
  } catch (err) {
    blocked = (err as Error).message;
  }
}
const ready = enabled && env !== null;
const native = env?.image.arch === 'arm64' ? 'aarch64' : 'x86-64';

it.skipIf(!enabled)('Docker utilizável com a imagem do debugger preparada', () => expect(blocked).toBe(''));

/** Containers de debugging criados por um processo (por este, salvo indicação). */
const owned = async (pid = process.pid) => (await listOwned(env!.docker)).filter((c) => c.name.includes('-debug-') && c.pid === pid).map((c) => c.name);

const services: DebugService[] = [];
const clients: Client[] = [];
async function serve(limits?: ServiceOptions['limits']): Promise<DebugService> {
  const service = await startService({ port: 0, origins: [ORIGIN], limits });
  services.push(service);
  return service;
}
const launchOf = (files: LaunchRequest['files'] | string, change: Partial<LaunchRequest> = {}): LaunchRequest => ({
  protocol: DEBUG_PROTOCOL,
  subject: { id: 'verificacao', title: 'Verificação' },
  files: typeof files === 'string' ? [{ path: 'main.cpp', content: files }] : files,
  toolchain: 'gcc',
  optimization: 'O0',
  stdin: '',
  breakpoints: [],
  ...change,
});
async function create(target: Target, launch: LaunchRequest): Promise<Client> {
  const c = await Client.create(target, launch);
  clients.push(c);
  return c;
}
/** Sessão compilada e pronta, com breakpoints pelas linhas que contêm cada trecho. */
async function open(target: Target, source: string, marks: string[] = [], change: Partial<LaunchRequest> = {}): Promise<Client> {
  const c = await create(target, launchOf(source, { breakpoints: marks.map((m) => ({ file: 'main.cpp', line: lineOf(source, m) })), ...change }));
  await c.reach('ready', 'error');
  if (c.state !== 'ready') throw new Error(`${c.message}\n${JSON.stringify(c.events.filter((e) => e.type === 'build'))}`);
  return c;
}
const here = (s: Snapshot) => `${s.stop.location.func.replace(/\(.*/, '')}:${s.stop.location.line}`;
const register = (s: Snapshot, name: string) => s.registers.find((r) => r.name === name)!.value!;
const expand = async (c: Client, keys: string[]) => ({ view: (await c.ok({ op: 'expand', keys })).view! });
const read = async (c: Client, address: string, count: number) => (await c.ok({ op: 'readMemory', range: { address, count } })).memory!;

afterEach(async () => {
  if (!ready) return;
  await Promise.all(clients.splice(0).map((c) => c.close()));
  await Promise.all(services.splice(0).map((s) => s.close()));
  // Nenhum teste deixa container para trás.
  expect(await owned()).toEqual([]);
  expect(liveContainers()).toEqual([]);
});
afterAll(async () => {
  if (ready) await removeOwned(env!.docker, (await listOwned(env!.docker)).filter((c) => c.name.includes('-debug-') && c.pid === process.pid));
});

const CORE = `#include <iostream>
#include <memory>
#include <string>
#include <vector>

struct Item {
    int weight;
    std::string name;
};

int add(int a, int b) {
    int sum = a + b;
    return sum;
}

int outer(int value) {
    int doubled = add(value, value);
    return doubled + 1;
}

int main() {
    int x = 41;
    x += 1;
    double d = 2.5;
    bool flag = true;
    char c = 'A';
    int arr[3] = {1, 256, -1};
    int* p = &x;
    int* empty = nullptr;
    int* bad = reinterpret_cast<int*>(0x10);
    int& ref = x;
    Item item{7, "espada"};
    std::vector<int> list{10, 20, 30};
    auto owner = std::make_unique<int>(99);
    int r = outer(5);
    *p = 1000;
    for (int i = 0; i < 2; ++i) {
        int twice = i * 2;
        std::cout << "volta " << twice << std::endl;
    }
    std::cerr << "fim " << d << flag << c << arr[0] << (empty == bad) << ref << item.weight << list[0] << *owner << r << std::endl;
    return 3;
}
`;

/* ------------------------------------------------------------------ */

describe.skipIf(!ready).each(['gcc', 'clang'] as const)('execução e inspeção (%s)', (toolchain) => {
  let service: DebugService;
  const session = async (marks: string[], source = CORE, change: Partial<LaunchRequest> = {}) => {
    service = await serve();
    return open(service, source, marks, { toolchain, ...change });
  };

  it('compila com símbolos, abre a sessão e informa o ambiente real', async () => {
    const c = await session(['int x = 41;']);
    const build = c.events.find((e) => e.type === 'build')!.build;
    expect(build).toMatchObject({ status: 'ok', warnings: 0, output: '' });
    const { target, startup } = c.events.find((e) => e.type === 'target')!;
    expect(target.gdb).toMatch(/^\d+\.\d+/);
    expect(target).toMatchObject({ machine: native, bits: 64, byteOrder: 'little' });
    expect(target.flags).toEqual(expect.arrayContaining(['-std=c++20', '-O0', '-g', '-fno-omit-frame-pointer']));
    expect(target.compiler).toMatch(toolchain === 'gcc' ? /g\+\+/ : /clang/);
    expect(startup.totalMs).toBeGreaterThan(0);
    // A ordem dos estados é a do contrato.
    expect(c.events.flatMap((e) => (e.type === 'status' ? [e.status.state] : []))).toEqual(expect.arrayContaining(['ready']));
    // O debugger está em execução; o programa ainda não existe.
    const s = service.sessions()[0].status;
    expect(s.processes.debugger).toBeGreaterThan(0);
    expect(s.processes.program).toBeNull();
    await c.step('start');
    const running = service.sessions()[0].status.processes;
    expect(running.program).toBeGreaterThan(0);
    expect(running.program).not.toBe(running.debugger);
  });

  it('para em breakpoints, continua, e separa saída, erro e código de saída', async () => {
    const c = await session(['int x = 41;', 'int twice = i * 2;']);
    const first = await c.step('start');
    expect(first.stop.reason).toBe('breakpoint');
    expect(here(first)).toBe(`main:${lineOf(CORE, 'int x = 41;')}`);
    const loop0 = await c.step('continue');
    expect(variable(loop0, 'i').value).toBe('0');
    const loop1 = await c.step('continue');
    expect(variable(loop1, 'i').value).toBe('1');
    expect(c.events.findLast((e) => e.type === 'breakpoints')!.breakpoints.map((b) => b.hits)).toEqual([1, 2]);
    await c.finish();
    expect(c).toMatchObject({ state: 'finished', stdout: 'volta 0\nvolta 2\n', stderr: expect.stringMatching(/^fim 2\.51A/) });
    expect(service.sessions()[0].status.exit).toEqual({ code: 3, signal: null });
  });

  it('Step Over, Into e Out, com o valor devolvido', async () => {
    const c = await session(['int r = outer(5);']);
    const at = await c.step('start');
    expect(variable(at, 'r').state).toBe('pending');
    const inOuter = await c.step('stepInto');
    expect(here(inOuter)).toBe(`outer:${lineOf(CORE, 'int doubled = add')}`);
    expect(variable(inOuter, 'value')).toMatchObject({ role: 'argument', value: '5' });
    const inAdd = await c.step('stepInto');
    expect(here(inAdd)).toBe(`add:${lineOf(CORE, 'int sum = a + b;')}`);
    expect(inAdd.depth).toBe(3);
    const over = await c.step('stepOver');
    expect(here(over)).toBe(`add:${lineOf(CORE, 'return sum;')}`);
    expect(variable(over, 'sum').value).toBe('10');
    const out = await c.step('stepOut');
    expect(out.stop).toMatchObject({ reason: 'function-finished', returnValue: '10' });
    expect(out.stop.location.func).toMatch(/^outer/);
    const back = await c.step('stepOut');
    expect(back.stop.returnValue).toBe('11');
    const next = await c.step('stepOver');
    expect(variable(next, 'r').value).toBe('11');
    // Step Over atravessa a chamada sem entrar.
    expect(here(await c.step('restart'))).toBe(here(at));
    const across = await c.step('stepOver');
    expect(variable(across, 'r').value).toBe('11');
    expect(across.depth).toBe(1);
  });

  it('Step Into não entra na biblioteca padrão', async () => {
    const c = await session(['std::cout << "volta "']);
    await c.step('start');
    const next = await c.step('stepInto');
    expect(next.stop.location.file).toBe('main.cpp');
  });

  it('lê variáveis locais com tipo, tamanho, endereço, bytes e estado', async () => {
    const c = await session(['int r = outer(5);']);
    const s = await c.step('start');
    const x = variable(s, 'x');
    expect(x).toMatchObject({ type: 'int', size: 4, value: '42', state: 'ok', bytes: '2a000000', kind: 'int', expandable: false });
    expect(variable(s, 'd')).toMatchObject({ type: 'double', size: 8, value: '2.5', bytes: '0000000000000440' });
    expect(variable(s, 'flag')).toMatchObject({ type: 'bool', size: 1, value: 'true' });
    expect(variable(s, 'c')).toMatchObject({ type: 'char', kind: 'char', bytes: '41' });
    expect(variable(s, 'p')).toMatchObject({ kind: 'pointer', state: 'ok', target: x.address });
    expect(variable(s, 'empty')).toMatchObject({ state: 'null', expandable: false });
    expect(variable(s, 'bad')).toMatchObject({ state: 'bad-pointer', target: '0x10' });
    // A referência não é outro objeto: o endereço é o de x.
    expect(variable(s, 'ref')).toMatchObject({ kind: 'reference', target: x.address, value: '42' });
    expect(variable(s, 'arr').bytes).toBe('0100000000010000ffffffff');
    expect(s.view.variables.variables.every((v) => v.address === null || /^0x[0-9a-f]+$/.test(v.address))).toBe(true);
  });

  it('não mostra valor de variável ainda não declarada', async () => {
    const c = await session(['int x = 41;']);
    const s = await c.step('start');
    for (const name of ['x', 'd', 'arr', 'p', 'r']) expect(variable(s, name)).toMatchObject({ state: 'pending', value: null });
    const after = await c.step('stepOver');
    expect(variable(after, 'x')).toMatchObject({ state: 'ok', value: '41' });
    expect(variable(after, 'd').state).toBe('pending');
  });

  it('expande objetos, arrays, ponteiros e contêineres', async () => {
    const c = await session(['int r = outer(5);']);
    const s = await c.step('start');
    const keys = ['arr', 'p', 'item', 'list', 'owner'].map((n) => variable(s, n).key);
    const open = await expand(c, keys);
    expect(variable(open, 'arr').children!.map((v) => v.value)).toEqual(['1', '256', '-1']);
    expect(variable(open, 'p').children![0]).toMatchObject({ role: 'pointee', value: '42', address: variable(s, 'x').address });
    const item = variable(open, 'item');
    expect(child(item, 'weight')).toMatchObject({ value: '7', role: 'member', address: item.address });
    expect(child(item, 'name').value).toContain('espada');
    expect(variable(open, 'list').children!.map((v) => v.value)).toEqual(['10', '20', '30']);
    // Elementos vizinhos: 4 bytes de distância.
    const [a, b] = variable(open, 'list').children!;
    expect(BigInt(b.address!) - BigInt(a.address!)).toBe(4n);
    const flat = (n: VariableNode): VariableNode[] => [n, ...(n.children ?? []).flatMap(flat)];
    const inner = variable(open, 'owner').children![0];
    const deeper = await expand(c, [variable(s, 'owner').key, inner.key]);
    expect(flat(variable(deeper, 'owner')).some((n) => n.value === '99')).toBe(true);
    // Fechar devolve os nós sem filhos.
    expect(variable(await expand(c, []), 'arr').children).toBeUndefined();
  });

  it('seleciona frames, com os parâmetros e as variáveis de cada um', async () => {
    const c = await session(['int sum = a + b;']);
    const s = await c.step('start');
    expect(s.frames.map((f) => f.func.replace(/\(.*/, ''))).toEqual(['add', 'outer', 'main']);
    expect(s.frames[0].args).toEqual([{ name: 'a', value: '5' }, { name: 'b', value: '5' }]);
    const caller = (await c.ok({ op: 'selectFrame', level: 1 })).view!;
    expect(caller.level).toBe(1);
    expect(variable({ view: caller }, 'value').value).toBe('5');
    expect(variable({ view: caller }, 'doubled').state).toBe('pending');
    const main = (await c.ok({ op: 'selectFrame', level: 2 })).view!;
    expect(variable({ view: main }, 'x').value).toBe('42');
    expect(main.disassembly!.current).toBe(s.frames[2].address);
    expect((await c.command({ op: 'selectFrame', level: 3 })).ok).toBe(false);
    expect((await c.ok({ op: 'selectFrame', level: 0 })).view!.variables.variables.map((v) => v.name)).toEqual(expect.arrayContaining(['a', 'b', 'sum']));
  });

  it('recursão: um frame por chamada, cada um com seu n', async () => {
    const source = `int fact(int n) {
    if (n <= 1) {
        return 1;
    }
    int smaller = fact(n - 1);
    return n * smaller;
}
int main() {
    return fact(5);
}
`;
    const c = await session(['return 1;', 'return n * smaller;'], source);
    const s = await c.step('start');
    expect(s.depth).toBe(6);
    const addresses: bigint[] = [];
    for (let level = 0; level < 5; level++) {
      const view = (await c.ok({ op: 'selectFrame', level })).view!;
      expect(variable({ view }, 'n').value).toBe(String(level + 1));
      if (level > 0) expect(variable({ view }, 'smaller').state).toBe('pending');
      addresses.push(BigInt(variable({ view }, 'n').address!));
    }
    // A pilha cresce para endereços menores, e os frames têm o mesmo tamanho.
    const gaps = addresses.slice(1).map((a, i) => a - addresses[i]);
    expect(gaps.every((g) => g > 0n && g === gaps[0])).toBe(true);
    let before = s;
    for (const [depth, result] of [[5, '2'], [4, '6'], [3, '24'], [2, '120']] as const) {
      const back = await c.step('continue');
      expect(back.depth).toBe(depth);
      expect(Number(variable(back, 'n').value) * Number(variable(back, 'smaller').value)).toBe(Number(result));
      expect(diffSnapshots(before, back).removed.length).toBe(1);
      before = back;
    }
    await c.finish();
    expect(service.sessions()[0].status.exit?.code).toBe(120);
  });

  it('memória: bytes reais, região do processo e mudança observada entre paradas', async () => {
    const c = await session(['int r = outer(5);']);
    const s = await c.step('start');
    const x = variable(s, 'x').address!;
    const memory = await read(c, x, 8);
    expect(memory.bytes.slice(0, 4)).toEqual([42, 0, 0, 0]);
    expect(memory.region?.name).toBe('[stack]');
    expect(interpret(memory.bytes, 0, 'int32')).toBe('42');
    const heap = await read(c, variable(await expand(c, [variable(s, 'list').key]), 'list').children![0].address!, 12);
    expect([0, 4, 8].map((i) => interpret(heap.bytes, i, 'int32'))).toEqual(['10', '20', '30']);
    expect(heap.region?.name).toBe('[heap]');
    // A região acompanhada é relida a cada parada, e a escrita por ponteiro aparece nela.
    await read(c, x, 8);
    const before = await c.step('stepOver');
    const after = await c.step('stepOver');
    expect(here(after)).toBe(`main:${lineOf(CORE, 'for (int i')}`);
    expect([...diffMemory(before.memory, after.memory)]).toEqual([[0, 42], [1, 0]]);
    expect(interpret(after.memory!.bytes, 0, 'int32')).toBe('1000');
    // Ilegível é ilegível: nenhum byte inventado.
    const bad = await read(c, '0x10', 16);
    expect(bad.bytes.every((b) => b === null)).toBe(true);
    expect(bad).toMatchObject({ region: null, message: expect.stringMatching(/memory/i) });
    expect((await c.ok({ op: 'readMemory', range: null })).memory).toBeNull();
  });

  it('registradores e Assembly reais da arquitetura nativa, conferidos com o objdump', async () => {
    const c = await session(['int sum = a + b;']);
    const s = await c.step('start');
    const names = s.registers.map((r) => r.name);
    if (native === 'aarch64') {
      expect(names).toEqual(expect.arrayContaining(['x0', 'x29', 'x30', 'sp', 'pc', 'cpsr']));
      expect(names.some((n) => /^(rax|rip|eflags)$/.test(n))).toBe(false);
      // x30 guarda o endereço de retorno desta função-folha: o do frame de quem chamou.
      expect(register(s, 'x30')).toBe(s.frames[1].address);
      expect(Number(BigInt(register(s, 'sp')) % 16n)).toBe(0);
    } else expect(names).toEqual(expect.arrayContaining(['rax', 'rsp', 'rip', 'eflags']));
    const pc = native === 'aarch64' ? 'pc' : 'rip';
    expect(register(s, pc)).toBe(s.stop.location.address);
    expect(s.registers.filter((r) => r.value === null)).toEqual([]);

    const asm = s.view.disassembly!;
    expect(asm.current).toBe(register(s, pc));
    const current = asm.instructions.find((i) => i.address === asm.current)!;
    expect(current).toMatchObject({ file: 'main.cpp', line: lineOf(CORE, 'int sum = a + b;') });
    // Todas as linhas de add, e nenhuma de fora (o GCC atribui o epílogo à chave final; o Clang, ao return).
    const lines = new Set(asm.instructions.map((i) => i.line));
    const [first, last] = [lineOf(CORE, 'int add(int a'), lineOf(CORE, 'return sum;') + 1];
    for (let line = first; line < last; line++) expect(lines).toContain(line);
    for (const line of lines) expect(line! >= first && line! <= last).toBe(true);

    // Fonte independente: objdump sobre o mesmo binário, dentro do container.
    const [name] = await owned();
    const dump = await env!.docker.call(['exec', name, 'objdump', '-d', '--disassemble=_Z3addii', '/work/build/program'], { timeoutMs: 30_000 });
    const rows = dump.stdout.toString('utf8').split('\n').flatMap((l) => {
      const m = /^\s*([0-9a-f]+):\t([0-9a-f ]+)\t(\S+)/.exec(l);
      return m ? [{ offset: parseInt(m[1], 16), opcode: m[2].trim(), mnemonic: m[3] }] : [];
    });
    expect(rows.length).toBe(asm.instructions.length);
    asm.instructions.forEach((instruction, i) => {
      const expected = native === 'aarch64' ? rows[i].opcode.match(/../g)!.reverse().join('') : rows[i].opcode.replaceAll(' ', '');
      expect(instruction.bytes).toBe(expected);
      expect(BigInt(instruction.address) - BigInt(asm.instructions[0].address)).toBe(BigInt(rows[i].offset - rows[0].offset));
      if (native === 'aarch64') expect(instruction.mnemonic).toBe(rows[i].mnemonic);
    });
    // Os bytes das instruções são os que estão na memória do processo.
    const memory = await read(c, asm.current, 4);
    if (native === 'aarch64') expect(memory.bytes.map((b) => b!.toString(16).padStart(2, '0')).join('')).toBe(current.bytes);
  });

  it('Step Instruction avança uma instrução e só muda o que ela muda', async () => {
    const c = await session(['int sum = a + b;']);
    let s = await c.step('start');
    const asm = s.view.disassembly!.instructions;
    const index = asm.findIndex((i) => i.address === s.view.disassembly!.current);
    const line = lineOf(CORE, 'int sum = a + b;');
    let steps = 0;
    while (s.stop.location.line === line) {
      const before = s;
      s = await c.step('stepInstruction');
      steps++;
      expect(s.stop.reason).toBe('step');
      expect(s.view.disassembly!.current).toBe(asm[index + steps].address);
      const changed = diffRegisters(before.registers, s.registers);
      expect(changed.has(native === 'aarch64' ? 'pc' : 'rip')).toBe(true);
      const executed = asm[index + steps - 1];
      // Uma instrução de gravação não altera registradores gerais; uma de leitura ou soma altera o destino.
      if (native === 'aarch64') {
        const general = [...changed.keys()].filter((n) => /^x\d+$/.test(n));
        if (/^st/.test(executed.mnemonic)) expect(general).toEqual([]);
        else if (general.length) expect(general).toEqual([executed.operands.split(',')[0].replace(/^w/, 'x')]);
      }
    }
    // Uma linha, várias instruções: exatamente as que o disassembly atribui a ela.
    expect(steps).toBe(asm.filter((i) => i.line === line).length);
    expect(steps).toBeGreaterThan(1);
    expect(variable(s, 'sum').value).toBe('10');
  });

  it('vários arquivos: entra em outro .cpp, e header inline conta como fonte do projeto', async () => {
    const files = [
      { path: 'main.cpp', content: '#include "lib/math.h"\n\nint main() {\n    int a = twice(4);\n    int b = triple(a);\n    return b;\n}\n' },
      { path: 'lib/math.h', content: '#pragma once\nint triple(int v);\ninline int twice(int v) {\n    return v * 2;\n}\n' },
      { path: 'lib/math.cpp', content: '#include "math.h"\nint triple(int v) {\n    int r = v * 3;\n    return r;\n}\n' },
    ];
    service = await serve();
    const c = await create(service, launchOf(files, { toolchain, breakpoints: [{ file: 'lib/math.cpp', line: 3 }, { file: 'lib/math.h', line: 4 }] }));
    expect(await c.reach('ready', 'error')).toBe('ready');
    const a = await c.step('start');
    expect(a.stop.location).toMatchObject({ file: 'lib/math.h', line: 4 });
    const b = await c.step('continue');
    expect(b.stop.location).toMatchObject({ file: 'lib/math.cpp', line: 3 });
    expect(variable(b, 'v').value).toBe('8');
    expect(b.frames[1]).toMatchObject({ file: 'main.cpp', line: 5 });
    await c.finish();
    expect(service.sessions()[0].status.exit?.code).toBe(24);
  });

  it('entrada predefinida chega ao programa, com acentos e até o fim do arquivo', async () => {
    const source = '#include <iostream>\n#include <string>\nint main() {\n    std::string line;\n    int n = 0;\n    while (std::getline(std::cin, line)) {\n        ++n;\n        std::cout << n << ":" << line << \'\\n\';\n    }\n    return n;\n}\n';
    const c = await session(['++n;'], source, { stdin: 'olá mundo\n\n42 "x" $HOME `id`\n' });
    await c.step('start');
    await c.drain();
    expect(c.stdout).toBe('1:olá mundo\n2:\n3:42 "x" $HOME `id`\n');
    expect(service.sessions()[0].status.exit?.code).toBe(3);
  });

  it('breakpoint sem instrução é marcado: deslocado ou não resolvido', async () => {
    service = await serve();
    // Linha em branco antes de add: o GDB leva à função seguinte, depois do prólogo.
    const blank = lineOf(CORE, 'int add(int a') - 1;
    const c = await create(service, launchOf(CORE, { toolchain, breakpoints: [{ file: 'main.cpp', line: blank }, { file: 'main.cpp', line: 900 }] }));
    await c.reach('ready');
    const [moved, missing] = c.events.findLast((e) => e.type === 'breakpoints')!.breakpoints;
    expect(moved).toMatchObject({ line: blank, resolved: true, actualLine: lineOf(CORE, 'int sum = a + b;') });
    expect(missing).toMatchObject({ line: 900, resolved: false, locations: 0 });
  });

  it('sem breakpoints, para na entrada de main', async () => {
    const c = await session([]);
    const s = await c.step('start');
    expect(s.stop.reason).toBe('entry');
    expect(s.stop.location.func).toMatch(/^main/);
    await c.finish();
    expect(c.state).toBe('finished');
  });

  it('breakpoints mudam no meio da sessão: entram, saem e recusam arquivo de fora', async () => {
    const c = await session(['int r = outer(5);']);
    await c.step('start');
    await c.ok({ op: 'setBreakpoints', breakpoints: [{ file: 'main.cpp', line: lineOf(CORE, 'return sum;') }] });
    expect(here(await c.step('continue'))).toBe(`add:${lineOf(CORE, 'return sum;')}`);
    const refused = await c.command({ op: 'setBreakpoints', breakpoints: [{ file: 'outro.cpp', line: 1 }] });
    expect(refused).toMatchObject({ ok: false, error: { code: 'debugger' } });
    await c.ok({ op: 'setBreakpoints', breakpoints: [] });
    await c.finish();
    expect(c.state).toBe('finished');
  });

  it('com -O2, o que o compilador não guardou aparece como otimizado, sem valor', async () => {
    const source = 'volatile int input = 5;\n[[gnu::noinline]] void sink(int v) {\n    input = v;\n}\nint main() {\n    int lost = input * 3;\n    sink(lost);\n    sink(1);\n    return 0;\n}\n';
    const c = await session(['input = v;'], source, { optimization: 'O2' });
    await c.step('start');
    const second = await c.step('continue');
    expect(variable(second, 'v').value).toBe('1');
    // Depois da última leitura, o compilador não tem por que guardar lost.
    const caller = { view: (await c.ok({ op: 'selectFrame', level: 1 })).view! };
    expect(variable(caller, 'lost')).toMatchObject({ state: 'optimized-out', value: null });
  });

  it('erro de compilação e de linking: diagnósticos com arquivo e linha, e nenhuma sessão aberta', async () => {
    service = await serve();
    const c = await create(service, launchOf('int main() {\n    int x = "texto";\n    return y;\n}\n', { toolchain }));
    expect(await c.reach('error')).toBe('error');
    const build = c.events.find((e) => e.type === 'build')!.build;
    expect(build.status).toBe('compile-error');
    expect(build.diagnostics.filter((d) => d.severity === 'error').map((d) => `${d.file}:${d.line}`)).toEqual(['main.cpp:2', 'main.cpp:3']);
    expect(build.output).not.toContain('/work');
    await c.gone();
    const l = await create(service, launchOf('int missing();\nint main() { return missing(); }\n', { toolchain }));
    await l.reach('error');
    expect(l.events.find((e) => e.type === 'build')!.build).toMatchObject({ status: 'link-error', output: expect.stringContaining('missing') });
    await l.gone();
  });

  it('falha: o sinal para o programa no ponto do erro, com a pilha e as variáveis', async () => {
    const source = 'int read(int* p) {\n    return *p;\n}\nint main() {\n    int* broken = nullptr;\n    return read(broken);\n}\n';
    const c = await session(['int* broken = nullptr;'], source);
    await c.step('start');
    const s = await c.step('continue');
    expect(s.stop).toMatchObject({ reason: 'signal', signal: { name: 'SIGSEGV' } });
    expect(here(s)).toBe('read:2');
    expect(variable(s, 'p').state).toBe('null');
    expect(s.frames[1]).toMatchObject({ file: 'main.cpp', line: 6 });
    await c.finish();
    expect(service.sessions()[0].status).toMatchObject({ state: 'finished', exit: { code: null, signal: 'SIGSEGV' } });
    // E a sessão continua utilizável.
    expect(here(await c.step('restart'))).toBe('main:5');
  });

  it('pausa um laço infinito, mostra onde está, e reinicia', async () => {
    const source = '#include <cstdint>\nvolatile std::uint64_t counter = 0;\nint main() {\n    counter = 1;\n    for (;;) {\n        counter = counter + 1;\n    }\n}\n';
    const c = await session(['counter = 1;'], source);
    await c.step('start');
    await c.ok({ op: 'continue' });
    await new Promise((r) => setTimeout(r, 300));
    expect(c.state).toBe('running');
    expect((await c.command({ op: 'readMemory', range: { address: '0x10', count: 1 } })).ok).toBe(false);
    const s = await c.step('pause');
    expect(s.stop.reason).toBe('paused');
    expect(s.stop.location).toMatchObject({ file: 'main.cpp', func: expect.stringMatching(/^main/) });
    // Reiniciar com o programa executando também funciona.
    await c.ok({ op: 'continue' });
    const again = await c.step('restart');
    expect(again.stop).toMatchObject({ run: 2, reason: 'breakpoint', location: { line: 4 } });
  });

  it('reinicia do começo, com saída limpa e endereços novos (ASLR ligado)', async () => {
    const c = await session(['int x = 41;', 'std::cerr << "fim "']);
    const first = await c.step('start');
    await c.step('continue');
    expect(c.stdout).toContain('volta 0');
    const again = await c.step('restart');
    expect(here(again)).toBe(here(first));
    expect(again.stop.run).toBe(2);
    expect(c.stdout).toBe('');
    expect(variable(again, 'x').state).toBe('pending');
    const seen = new Set([variable(first, 'x').address, variable(again, 'x').address]);
    for (let i = 0; i < 3; i++) seen.add(variable(await c.step('restart'), 'x').address);
    expect(seen.size).toBeGreaterThan(1);
  });

  it('para (stop) e remove o container', async () => {
    const c = await session(['int x = 41;']);
    await c.step('start');
    expect(await owned()).toHaveLength(1);
    await c.ok({ op: 'stop' });
    await c.gone();
    expect(c.state).toBe('cancelled');
    expect(await owned()).toEqual([]);
    expect(await c.command({ op: 'continue' })).toMatchObject({ ok: false, error: { code: 'gone' } });
  });
});

/* ------------------------------------------------------------------ */

describe.skipIf(!ready)('robustez e ciclo de vida', () => {
  const LOOP = 'volatile int v = 0;\nint main() {\n    v = 1;\n    for (;;) {\n        v = v + 1;\n    }\n}\n';

  it('recusa operações fora de hora e desconhecidas sem afetar a sessão', async () => {
    const service = await serve();
    const c = await open(service, CORE, ['int x = 41;']);
    for (const op of ['continue', 'pause', 'stepOver', 'restart'] as const) expect(await c.command({ op })).toMatchObject({ ok: false, error: { code: 'state' } });
    await c.step('start');
    expect(await c.command({ op: 'start' })).toMatchObject({ ok: false, error: { code: 'state' } });
    expect(await c.command({ op: 'pause' })).toMatchObject({ ok: false, error: { code: 'state' } });
    const path = `/v1/sessions/${c.id}/commands`;
    for (const body of [{ op: 'shell', command: 'id' }, { op: 'evaluate', expression: 'system("id")' }, { op: 'continue', extra: 1 }, { op: 'expand', keys: ['$_shell("id")'] }, { op: 'readMemory', range: { address: '$pc', count: 4 } }, { op: 'setBreakpoints', breakpoints: [{ file: 'main.cpp", -exec-run', line: 1 }] }, '[]', 'x']) {
      expect((await call(service, 'POST', path, body)).status).toBe(400);
    }
    expect(here(await c.step('stepOver'))).toBe(`main:${lineOf(CORE, 'x += 1;')}`);
  });

  it('cliques repetidos: um passo por vez, nenhum perdido no meio', async () => {
    const service = await serve();
    const c = await open(service, CORE, ['int x = 41;']);
    const first = await c.step('start');
    const done = c.next((e) => e.type === 'snapshot');
    const results = await Promise.all(Array.from({ length: 12 }, () => c.command({ op: 'stepOver' })));
    await done;
    const accepted = results.filter((r) => r.ok).length;
    expect(accepted).toBeGreaterThanOrEqual(1);
    for (const r of results) if (!r.ok) expect(r.error.code).toBe('state');
    await c.reach('paused');
    await new Promise((r) => setTimeout(r, 300));
    // Cada passo aceito virou exatamente uma parada.
    expect(c.snapshot!.stop.n).toBe(first.stop.n + accepted);
  });

  it('rajada de reinícios e de paradas termina em um estado coerente', async () => {
    const service = await serve();
    const c = await open(service, LOOP, ['v = 1;']);
    await c.step('start');
    await Promise.all([c.command({ op: 'continue' }), c.command({ op: 'restart' }), c.command({ op: 'pause' }), c.command({ op: 'restart' }), c.command({ op: 'continue' })]);
    await new Promise((r) => setTimeout(r, 1500));
    if (c.state === 'running') await c.step('pause');
    expect(c.state).toBe('paused');
    const s = await c.step('restart');
    expect(s.stop).toMatchObject({ reason: 'breakpoint', location: { line: 3 } });
  });

  it('executar sem parar por tempo demais pausa, não encerra', async () => {
    const service = await serve({ runTimeoutMs: 700 });
    const c = await open(service, LOOP, ['v = 1;']);
    await c.step('start');
    const s = await c.step('continue');
    expect(s.stop.reason).toBe('run-limit');
    expect(service.sessions()[0].status.processes.program).toBeGreaterThan(0);
    expect((await c.step('stepInstruction')).stop.reason).toBe('step');
  });

  it('interrompe um programa que está esperando', async () => {
    const source = '#include <chrono>\n#include <thread>\nint main() {\n    int n = 1;\n    std::this_thread::sleep_for(std::chrono::hours(1));\n    return n;\n}\n';
    const service = await serve();
    const c = await open(service, source, ['int n = 1;']);
    await c.step('start');
    await c.ok({ op: 'continue' });
    await new Promise((r) => setTimeout(r, 200));
    const s = await c.step('pause');
    expect(s.stop.reason).toBe('paused');
    expect(s.frames.some((f) => f.file === 'main.cpp' && f.line === 5)).toBe(true);
    await c.ok({ op: 'continue' });
    await c.ok({ op: 'stop' });
    await c.gone();
  });

  it('cancela durante a compilação', async () => {
    const service = await serve();
    const heavy = '#include <utility>\ntemplate <int N> struct F { static constexpr long value = F<N - 1>::value + F<N - 2>::value + sizeof(std::make_index_sequence<N>); };\ntemplate <> struct F<0> { static constexpr long value = 0; };\ntemplate <> struct F<1> { static constexpr long value = 1; };\nconstexpr int spin() { int s = 0; for (int i = 0; i < 200000; ++i) for (int j = 0; j < 200000; ++j) s ^= i + j; return s; }\nstatic_assert(spin() >= 0 || true);\nint main() { return F<800>::value > 0 ? spin() : 1; }\n';
    const c = await create(service, launchOf(heavy));
    await c.reach('compiling');
    const started = performance.now();
    await c.ok({ op: 'stop' });
    await c.gone();
    expect(c.state).toBe('cancelled');
    expect(performance.now() - started).toBeLessThan(15_000);
    expect(await owned()).toEqual([]);
  });

  it('cancela durante a preparação, antes de o container existir', async () => {
    const service = await serve();
    const r = await call(service, 'POST', '/v1/sessions', launchOf(CORE));
    await call(service, 'DELETE', `/v1/sessions/${String(r.data.id)}`);
    expect(await owned()).toEqual([]);
  });

  it('inatividade e duração máxima encerram a sessão', async () => {
    // A inatividade só conta depois de a sessão ficar pronta: a preparação (container, compilação, GDB) pode levar
    // mais que o prazo curto deste teste, como no Docker Desktop do Windows, e não é inatividade.
    const idle = await open(await serve({ idleMs: 1200 }), CORE, ['int x = 41;']);
    await idle.step('start');
    await idle.gone();
    expect(idle).toMatchObject({ state: 'cancelled', message: expect.stringContaining('inativa') });
    // A duração máxima conta desde o pedido, preparação incluída: o prazo é a preparação medida nesta máquina mais
    // uma folga, para a sessão chegar a pronta e ser encerrada depois.
    const target = idle.events.find((e) => e.type === 'target');
    const preparation = target?.type === 'target' ? target.startup.totalMs : 0;
    expect(preparation).toBeGreaterThan(0);
    const long = await open(await serve({ sessionMs: preparation * 2 + 4000 }), CORE, ['int x = 41;']);
    await long.step('start');
    await long.gone();
    expect(long.message).toContain('duração máxima');
  });

  it('desconexão: retoma dentro do prazo com o mesmo estado; depois dele, encerra', async () => {
    const service = await serve({ disconnectedMs: 1500 });
    const c = await open(service, CORE, ['int r = outer(5);']);
    const s = await c.step('start');
    c.disconnect();
    await new Promise((r) => setTimeout(r, 600));
    const sync = await c.listen();
    expect(sync.status.state).toBe('paused');
    expect(sync.snapshot).toEqual(s);
    expect(sync.breakpoints).toHaveLength(1);
    c.disconnect();
    await expect.poll(() => owned(), { timeout: 15_000, interval: 250 }).toEqual([]);
    expect(service.sessions()).toEqual([]);
  });

  it('sessões são independentes, e há um teto', async () => {
    const service = await serve();
    const [a, b] = await Promise.all([open(service, CORE, ['int x = 41;']), open(service, CORE, ['int sum = a + b;'], { toolchain: 'clang' })]);
    const [sa, sb] = await Promise.all([a.step('start'), b.step('start')]);
    expect([here(sa), here(sb)]).toEqual([`main:${lineOf(CORE, 'int x = 41;')}`, `add:${lineOf(CORE, 'int sum = a + b;')}`]);
    expect(await owned()).toHaveLength(2);
    const third = await create(service, launchOf(LOOP));
    expect((await call(service, 'POST', '/v1/sessions', launchOf(LOOP))).status).toBe(429);
    await third.reach('ready');
    await a.ok({ op: 'stop' });
    await a.gone();
    expect(variable(await b.step('stepOver'), 'sum').value).toBe('10');
    expect(await owned()).toHaveLength(2);
  });

  it('saída em excesso é cortada e o debugger continua respondendo', async () => {
    const service = await serve();
    const c = await open(service, '#include <iostream>\nint main() {\n    std::cout << "inicio" << std::endl;\n    for (;;) {\n        std::cout << "0123456789012345678901234567890123456789\\n";\n    }\n}\n', ['std::cout << "inicio"']);
    await c.step('start');
    await c.ok({ op: 'continue' });
    await expect.poll(() => c.system, { timeout: 30_000 }).toContain('Limite de saída');
    expect((await c.step('pause')).stop.reason).toBe('paused');
    expect(c.stdout.length).toBeLessThanOrEqual(DEBUG_LIMITS.outputBytes);
  });

  it('memória e processos são limitados: o abuso derruba o programa, não o serviço', async () => {
    const service = await serve();
    const c = await open(service, '#include <cstring>\n#include <new>\nint main() {\n    int start = 1;\n    for (;;) {\n        char* p = new (std::nothrow) char[64 << 20];\n        if (p == nullptr) return start;\n        std::memset(p, 1, 64 << 20);\n    }\n}\n', ['int start = 1;']);
    await c.step('start');
    const end = c.next((e) => e.type === 'status' && ['finished', 'error', 'paused'].includes(e.status.state), 120_000);
    await c.ok({ op: 'continue' });
    await end;
    expect(service.sessions()[0].status.processes.program === null || c.state === 'paused').toBe(true);
    await c.close();
    const next = await open(service, CORE, ['int x = 41;']);
    expect((await next.step('start')).stop.reason).toBe('breakpoint');
  });

  it('o container de debugging tem as proteções do Sandbox, e o programa depurado as sente', async () => {
    const service = await serve();
    const source = `#include <cerrno>
#include <cstdio>
#include <cstdlib>
#include <fcntl.h>
#include <sys/socket.h>
#include <unistd.h>
int main() {
    int net = socket(AF_INET, SOCK_STREAM, 0);
    int root = open("/etc/teste", O_CREAT | O_WRONLY, 0600);
    int readOnly = open("/opt/cerne/teste", O_CREAT | O_WRONLY, 0600);
    int escalated = setuid(0);
    std::printf("%d %d %d %d %d\\n", net, root, readOnly, escalated, static_cast<int>(getuid()));
    return 0;
}
`;
    const c = await open(service, source, ['return 0;']);
    await c.step('start');
    expect(c.stdout).toBe('-1 -1 -1 -1 10001\n');
    const [name] = await owned();
    const inspect = JSON.parse((await env!.docker.call(['inspect', name], { timeoutMs: 20_000 })).stdout.toString('utf8')) as { HostConfig: Record<string, unknown>; Config: { User: string } }[];
    const host = inspect[0].HostConfig;
    expect(host).toMatchObject({ NetworkMode: 'none', ReadonlyRootfs: true, Privileged: false, CapDrop: ['ALL'], CapAdd: null, Binds: null, PidMode: '', AutoRemove: true });
    expect((host.SecurityOpt as string[]).some((o) => o.startsWith('no-new-privileges'))).toBe(true);
    expect((host.SecurityOpt as string[]).find((o) => o.startsWith('seccomp='))).not.toContain('unconfined');
    expect(inspect[0].Config.User).toBe('10001:10001');
  });

  it('encerrar o serviço encerra todas as sessões', async () => {
    const service = await serve();
    const a = await open(service, CORE, ['int x = 41;']);
    await a.step('start');
    const b = await create(service, launchOf(CORE));
    await b.reach('compiling', 'ready');
    const started = performance.now();
    await service.close();
    services.length = 0;
    expect(await owned()).toEqual([]);
    expect(performance.now() - started).toBeLessThan(20_000);
    await expect(call(service, 'GET', '/v1/status')).rejects.toThrow();
  });

  it('o Sandbox (Fase 1B) continua executando com uma sessão de debugging aberta', async () => {
    const service = await serve();
    const c = await open(service, CORE, ['int x = 41;']);
    await c.step('start');
    const sandbox = await prepareEnvironment();
    expect(sandbox.image.id).not.toBe(env!.image.id);
    const report = await createSandboxExecutor({ env: sandbox, family: 'gcc', onNotice: () => {} }).run({ id: 'verificacao', title: 'V' }, { files: [{ path: 'main.cpp', content: '#include <iostream>\nint main() { std::cout << 42; }\n' }], build: DEFAULT_BUILD, cases: [{ label: 'A', stdin: '' }], limits: DEFAULT_LIMITS });
    expect(report.cases[0]).toMatchObject({ outcome: 'executed', stdout: '42' });
    expect((await c.step('stepOver')).stop.reason).toBe('step');
  });
});

/* ------------------------------------------------------------------ */

describe.skipIf(!ready)('processo do serviço (cerne debug serve)', () => {
  let child: ChildProcess | null = null;
  afterEach(() => child?.kill('SIGKILL'));

  const freePort = () =>
    new Promise<number>((resolve) => {
      const s = createServer().listen(0, '127.0.0.1', () => {
        const { port } = s.address() as { port: number };
        s.close(() => resolve(port));
      });
    });
  const start = async (): Promise<Target & { pid: number }> => {
    const port = await freePort();
    const proc = spawn(process.execPath, ['cli/cerne.mjs', 'debug', 'serve', '--port', String(port), '--origin', ORIGIN], { stdio: ['ignore', 'pipe', 'pipe'] });
    child = proc;
    const token = await new Promise<string>((resolve, reject) => {
      let text = '';
      proc.stdout!.on('data', (d: Buffer) => {
        text += d.toString('utf8');
        const m = /#cerne-debug=\d+\.([A-Za-z0-9_-]{32})/.exec(text);
        if (m) resolve(m[1]);
      });
      proc.on('exit', (code) => reject(new Error(`serviço saiu com ${code}`)));
    });
    return { port, token, pid: proc.pid! };
  };
  const exited = (p: ChildProcess) => new Promise((resolve) => (p.exitCode !== null || p.signalCode !== null ? resolve(p.exitCode) : p.once('exit', resolve)));

  // No Windows, `kill('SIGINT')` e `kill('SIGTERM')` são TerminateProcess: o serviço morre sem rodar o encerramento, e o
  // container só some quando percebe sozinho (o caso do SIGKILL, abaixo). Testá-los assim seria uma corrida, não o sinal.
  // O SIGINT do Windows é o Ctrl+C, testado de verdade no caso seguinte; SIGTERM não chega a um processo no Windows.
  it.skipIf(process.platform === 'win32').each(['SIGINT', 'SIGTERM'] as const)('%s encerra o serviço e suas sessões', async (signal) => {
    const target = await start();
    const c = await open(target, CORE, ['int x = 41;']);
    await c.step('start');
    expect(await owned(target.pid)).toHaveLength(1);
    child!.kill(signal);
    await exited(child!);
    expect(await owned(target.pid)).toEqual([]);
    clients.length = 0;
  });

  it.runIf(process.platform === 'win32')('Ctrl+C real (Windows) encerra o serviço e suas sessões', async () => {
    // O mesmo caminho do terminal, como no teste de SIGINT do Sandbox: um PowerShell cria o serviço em um console próprio e
    // oculto (cmd, que também grava a saída num arquivo, de onde sai a chave), anexa-se a ele e gera um CTRL_C_EVENT real,
    // que o Node entrega como SIGINT. O atributo "ignorar Ctrl+C" é herdado e é limpo antes de criar o serviço.
    const dir = await mkdtemp(join(tmpdir(), 'cerne-debug-ctrlc-'));
    const port = await freePort();
    const files = { out: join(dir, 'out.txt'), pid: join(dir, 'pid'), ready: join(dir, 'ready'), result: join(dir, 'result'), script: join(dir, 'ctrl-c.ps1') };
    await writeFile(
      files.script,
      [
        'param([string]$Node, [string]$Cli, [string]$Port, [string]$Origin, [string]$Out, [string]$PidFile, [string]$Ready, [string]$Result)',
        "$ErrorActionPreference = 'Stop'",
        "Add-Type -Namespace Cerne -Name Console -MemberDefinition '[DllImport(\"kernel32.dll\")] public static extern bool GenerateConsoleCtrlEvent(uint e, uint g); [DllImport(\"kernel32.dll\")] public static extern bool SetConsoleCtrlHandler(System.IntPtr h, bool add); [DllImport(\"kernel32.dll\")] public static extern bool FreeConsole(); [DllImport(\"kernel32.dll\")] public static extern bool AttachConsole(uint id);'",
        '[Cerne.Console]::SetConsoleCtrlHandler([IntPtr]::Zero, $false) | Out-Null',
        // cmd /c com a linha inteira entre aspas: ele tira só a primeira e a última.
        "$line = '\"\"' + $Node + '\" \"' + $Cli + '\" debug serve --port ' + $Port + ' --origin ' + $Origin + ' > \"' + $Out + '\" 2>&1\"'",
        "$p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/d', '/c', $line) -WindowStyle Hidden -PassThru",
        '$null = $p.Handle',
        // O pid do serviço (filho do cmd) identifica os containers dele.
        '$svc = $null',
        "while (-not $svc -and -not $p.HasExited) { Start-Sleep -Milliseconds 100; $svc = Get-CimInstance Win32_Process -Filter \"ParentProcessId=$($p.Id) AND Name='node.exe'\" }",
        "if (-not $svc) { Set-Content -Path $Result -Value 'sem-servico'; exit 1 }",
        'Set-Content -Path $PidFile -Value $svc.ProcessId',
        'while (-not (Test-Path $Ready) -and -not $p.HasExited) { Start-Sleep -Milliseconds 100 }',
        // Deixa o próprio console, entra no do serviço e passa a ignorar o Ctrl+C que vai gerar ali.
        '[Cerne.Console]::FreeConsole() | Out-Null',
        "if (-not [Cerne.Console]::AttachConsole([uint32]$p.Id)) { Set-Content -Path $Result -Value 'sem-console'; exit 1 }",
        '[Cerne.Console]::SetConsoleCtrlHandler([IntPtr]::Zero, $true) | Out-Null',
        "if (-not [Cerne.Console]::GenerateConsoleCtrlEvent(0, 0)) { Set-Content -Path $Result -Value 'sem-evento'; exit 1 }",
        '$p.WaitForExit()',
        'Set-Content -Path $Result -Value $p.ExitCode',
      ].join('\r\n'),
    );
    const cli = join(process.cwd(), 'cli', 'cerne.mjs');
    const shell = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', files.script, process.execPath, cli, String(port), ORIGIN, files.out, files.pid, files.ready, files.result], { windowsHide: true, stdio: 'ignore' });
    const closed = new Promise<void>((resolve) => shell.on('close', () => resolve()));
    let pid = 0;
    let ended = false;
    try {
      let token = '';
      for (let i = 0; i < 300 && !token; i++) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        const m = /#cerne-debug=\d+\.([A-Za-z0-9_-]{32})/.exec(await readFile(files.out, 'utf8').catch(() => ''));
        if (m) token = m[1];
      }
      expect(token).not.toBe('');
      pid = Number((await readFile(files.pid, 'utf8')).trim());
      const c = await open({ port, token }, CORE, ['int x = 41;']);
      await c.step('start');
      expect(await owned(pid)).toHaveLength(1);
      await writeFile(files.ready, '');
      await closed;
      ended = true;
      expect((await readFile(files.result, 'utf8')).trim()).toMatch(/^\d+$/);
      // O encerramento rodou: as sessões saíram antes de o processo terminar, sem esperar o container perceber.
      expect(await owned(pid)).toEqual([]);
    } finally {
      clients.length = 0;
      if (pid) await removeOwned(env!.docker, (await listOwned(env!.docker)).filter((c) => c.pid === pid));
      // Se o Ctrl+C não chegou, o serviço oculto continua vivo: encerra-o (e só ele) para não afetar os testes seguintes.
      if (!ended) {
        shell.kill('SIGKILL');
        if (pid) spawn('taskkill', ['/PID', String(pid), '/F'], { stdio: 'ignore' });
      }
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('SIGKILL no serviço: o container percebe e termina sozinho', async () => {
    const target = await start();
    const c = await open(target, CORE, ['int x = 41;']);
    await c.step('start');
    child!.kill('SIGKILL');
    await exited(child!);
    await expect.poll(() => owned(target.pid), { timeout: 30_000, interval: 300 }).toEqual([]);
    clients.length = 0;
  });

  it('SIGKILL durante a compilação: o próximo serviço remove o abandonado', async () => {
    const target = await start();
    const c = await create(target, launchOf('constexpr int spin() { int s = 0; for (int i = 0; i < 30000000; ++i) s ^= i; return s; }\nint main() { return spin(); }\n'));
    await c.reach('compiling');
    child!.kill('SIGKILL');
    await exited(child!);
    clients.length = 0;
    const other = await start();
    await expect.poll(() => owned(target.pid), { timeout: 30_000, interval: 300 }).toEqual([]);
    expect((await call(other, 'GET', '/v1/status')).data).toMatchObject({ ready: true, sessions: 0 });
    child!.kill('SIGTERM');
    await exited(child!);
  });
});

/* ------------------------------------------------------------------ */

describe.skipIf(!ready)('catálogo de demonstrações', () => {
  let service: DebugService;
  const demo = (id: string) => debugDemos.find((d) => d.id === id)!;
  const launchDemo = async (id: string, toolchain: LaunchRequest['toolchain'] = 'gcc') => {
    const d = demo(id);
    service = await serve();
    const c = await create(service, launchOf(d.files, { toolchain, stdin: d.stdin ?? '', breakpoints: d.breakpoints.map((b) => ({ file: b.file, line: suggestedLine(d, b) })) }));
    if ((await c.reach('ready', 'error')) !== 'ready') throw new Error(JSON.stringify(c.events.find((e) => e.type === 'build')));
    return c;
  };

  const OUTPUT: Record<string, string> = {
    variaveis: 'metade 8 resto 1\nexato 8.5 total 18\n',
    'condicoes-loops': 'turnos 4 hp 0\n',
    funcoes: 'depois da copia 30\ndepois da referencia 21\n',
    recursao: '5! = 120\n',
    'ponteiros-referencias': '300 300 1\n',
    'arrays-memoria': '2 2500 8\n',
    'construcao-destruicao': 'Entity criada\nWeapon criada\nHero criado\ndentro do bloco\nHero destruido\nWeapon destruida\nEntity destruida\ndepois do bloco\n',
    'raii-smart-pointers': 'carrega grama\ncarrega pedra\nusa grama\nlibera grama\ngrass vazio: 1\ncarrega agua\ndonos 2\ndonos 1\nlibera agua\nlibera pedra\n',
    'alocacao-dinamica': '50 60\n',
    'cpp-assembly': '42\n',
  };

  it.each(debugDemos.flatMap((d) => (['gcc', 'clang'] as const).map((t) => [d.id, t] as const)))('%s (%s): compila sem warnings, resolve e atinge os breakpoints, termina com a saída esperada', async (id, toolchain) => {
    const c = await launchDemo(id, toolchain);
    expect(c.events.find((e) => e.type === 'build')!.build).toMatchObject({ status: 'ok', warnings: 0, output: '' });
    await c.step('start');
    await c.drain();
    for (const b of c.events.findLast((e) => e.type === 'breakpoints')!.breakpoints) {
      expect(b).toMatchObject({ resolved: true, actualLine: b.line });
      expect(b.hits).toBeGreaterThan(0);
    }
    expect(c.stdout).toBe(OUTPUT[id]);
    expect(service.sessions()[0].status.exit).toEqual({ code: 0, signal: null });
  });

  it('variáveis: nada existe na primeira parada, e os bytes de total mudam na atribuição', async () => {
    const c = await launchDemo('variaveis');
    const s = await c.step('start');
    for (const v of s.view.variables.variables) expect(v.state).toBe('pending');
    const t = await c.step('continue');
    expect(variable(t, 'total').value).toBe('22');
    expect(variable(await c.step('stepOver'), 'total').value).toBe('18');
  });

  it('condições e loops: o if é atingido em duas das quatro voltas, e damage renasce sem valor', async () => {
    const c = await launchDemo('condicoes-loops');
    let s = await c.step('start');
    const seen = [];
    for (;;) {
      seen.push(`${s.stop.location.line}:${variable(s, 'i').value}:${variable(s, 'damage').state}`);
      const next = c.next((e) => e.type === 'snapshot' || (e.type === 'status' && e.status.state === 'finished'));
      await c.ok({ op: 'continue' });
      const e = await next;
      if (e.type !== 'snapshot') break;
      s = e.snapshot;
    }
    const source = demo('condicoes-loops').files[0].content;
    const body = lineOf(source, 'int damage = i * 2;');
    const inner = lineOf(source, 'damage = damage - 3;');
    expect(seen).toEqual([`${body}:1:pending`, `${body}:2:pending`, `${body}:3:pending`, `${inner}:3:ok`, `${body}:4:pending`, `${inner}:4:ok`]);
  });

  it('funções: três frames, damage de main sem valor, e health por referência no endereço de main', async () => {
    const c = await launchDemo('funcoes');
    await c.step('start');
    const s = await c.step('continue');
    expect(s.frames.map((f) => f.func.replace(/\(.*/, ''))).toEqual(['clampToZero', 'calculateDamage', 'main']);
    const main = { view: (await c.ok({ op: 'selectFrame', level: 2 })).view! };
    expect(variable(main, 'damage').state).toBe('pending');
    const health = variable(main, 'health').address;
    const copy = await c.step('continue').then(() => c.step('stepInto'));
    expect(copy.stop.location).toMatchObject({ file: 'combat.cpp', func: expect.stringMatching(/^applyByValue/) });
    expect(variable(copy, 'health').address).not.toBe(health);
    let ref = await c.step('stepOut');
    while (!ref.stop.location.func.startsWith('applyByReference')) ref = await c.step('stepInto');
    expect(variable(ref, 'health').target).toBe(health);
  });

  it('ponteiros e referências: reapontar muda o ponteiro; a referência continua em gold', async () => {
    const c = await launchDemo('ponteiros-referencias');
    const a = await c.step('start');
    const gold = variable(a, 'gold').address;
    expect(variable(a, 'purse').target).toBe(gold);
    expect(variable(a, 'alias').target).toBe(gold);
    const stored = await read(c, variable(a, 'purse').address!, 8);
    expect(interpret(stored.bytes, 0, 'pointer')).toBe(gold);
    await c.step('continue');
    const last = await c.step('continue');
    expect(variable(last, 'purse').target).toBe(variable(a, 'silver').address);
    const after = await c.step('stepOver');
    expect(variable(after, 'alias')).toMatchObject({ target: gold, value: '300' });
    const nulled = await c.step('stepOver').then(() => c.step('stepOver'));
    expect(variable(nulled, 'purse')).toMatchObject({ state: 'null', expandable: false });
  });

  it('arrays: little-endian, distância entre elementos e padding de Slot', async () => {
    const c = await launchDemo('arrays-memoria');
    const s = await c.step('start');
    const m = await read(c, variable(s, 'scores').address!, 16);
    expect(m.bytes).toEqual([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 255, 255, 255, 255]);
    let last = await c.step('continue');
    while (!variable(last, 'second') || variable(last, 'bag').state === 'pending') last = await c.step('continue');
    const bag = variable(last, 'bag');
    expect(bag.size).toBe(16);
    const bytes = await read(c, bag.address!, 16);
    expect([bytes.bytes[0], interpret(bytes.bytes, 4, 'int32'), bytes.bytes[8], interpret(bytes.bytes, 12, 'int32')]).toEqual([7, '1000', 9, '2500']);
    const done = await c.step('stepOver');
    expect(BigInt(variable(done, 'second').target!) - BigInt(bag.address!)).toBe(8n);
  });

  it('construção: no construtor da base, o Hero está em dúvida; this coincide', async () => {
    const c = await launchDemo('construcao-destruicao');
    await c.step('start');
    const s = await c.step('continue');
    expect(s.stop.location.func).toMatch(/^Entity::Entity/);
    expect(s.frames[1].func).toMatch(/^Hero::Hero/);
    const base = variable(s, 'this').target;
    const hero = { view: (await c.ok({ op: 'selectFrame', level: 1 })).view! };
    expect(variable(hero, 'this').target).toBe(base);
    const opened = await expand(c, [variable(hero, 'this').key, `${variable(hero, 'this').key}/0`]);
    const flat = (n: VariableNode): VariableNode[] => [n, ...(n.children ?? []).flatMap(flat)];
    expect(flat(variable(opened, 'this')).some((n) => n.doubt === 'constructing')).toBe(true);
  });

  it('RAII: mover esvazia o dono, o contador vai a dois, e o destrutor é chamado no fim de consume', async () => {
    const c = await launchDemo('raii-smart-pointers');
    const s = await c.step('start');
    const stored = (n: VariableNode): VariableNode[] => [n, ...(n.children ?? []).flatMap(stored)];
    const before = await expand(c, [variable(s, 'grass').key]);
    const pointer = stored(variable(before, 'grass')).find((n) => n.kind === 'pointer')!;
    expect(pointer.target).toMatch(/^0x/);
    const destructor = await c.step('continue');
    expect(destructor.stop.location.func).toMatch(/^Texture::~Texture/);
    expect(destructor.frames.some((f) => f.func.startsWith('consume'))).toBe(true);
    expect(destructor.frames.some((f) => f.func.startsWith('std::'))).toBe(true);
    let shared = await c.step('continue');
    while (!shared.stop.location.func.startsWith('main')) shared = await c.step('continue');
    expect(variable(shared, 'water').value ?? '').toMatch(/use count 2/);
    const emptied = await expand(c, [variable(shared, 'grass').key]);
    expect(stored(variable(emptied, 'grass')).find((n) => n.kind === 'pointer')).toMatchObject({ state: 'null' });
  });

  it('alocação dinâmica: [stack] e [heap] com evidência; depois do delete o endereço ainda é legível', async () => {
    const c = await launchDemo('alocacao-dinamica');
    const s = await c.step('start');
    expect((await read(c, variable(s, 'local').address!, 8)).region?.name).toBe('[stack]');
    const spawned = variable(s, 'spawned').target!;
    const live = await read(c, spawned, 8);
    expect(live.region?.name).toBe('[heap]');
    expect([interpret(live.bytes, 0, 'int32'), interpret(live.bytes, 4, 'int32')]).toEqual(['80', '3']);
    const beforeDelete = await c.step('continue');
    const after = await c.step('continue');
    expect(variable(after, 'spawned').target).toBe(spawned);
    expect(after.memory!.bytes.every((b) => b !== null)).toBe(true);
    expect(diffMemory(beforeDelete.memory, after.memory).size).toBeGreaterThan(0);
    expect(variable(await c.step('stepOver'), 'spawned').state).toBe('null');
  });

  it('C++ e Assembly: a chamada desvia para scale e grava o retorno; a comparação altera as flags', async () => {
    const c = await launchDemo('cpp-assembly');
    let s = await c.step('start');
    let call: Snapshot | null = null;
    for (let i = 0; i < 12 && !s.stop.location.func.startsWith('scale'); i++) {
      call = s;
      s = await c.step('stepInstruction');
    }
    expect(s.stop.location.func).toMatch(/^scale/);
    const from = call!.view.disassembly!;
    const at = from.instructions.findIndex((i) => i.address === from.current);
    expect(s.frames[1].address).toBe(from.instructions[at + 1].address);
    expect(s.view.disassembly!.instructions[0].address).toBe(register(s, native === 'aarch64' ? 'pc' : 'rip'));
    if (native === 'aarch64') {
      expect(from.instructions[at].mnemonic).toBe('bl');
      expect(register(s, 'x30')).toBe(from.instructions[at + 1].address);
      expect([register(s, 'x0'), register(s, 'x1')]).toEqual(['0x6', '0x7']);
    }
    // No prólogo, o parâmetro ainda está no registrador.
    expect(variable(s, 'value').doubt).toBe('prologue');
    await c.step('continue');
    const compare = await c.step('continue');
    expect(variable(compare, 'output').value).toBe('43');
    const status = native === 'aarch64' ? 'cpsr' : 'eflags';
    let flags = compare;
    for (let i = 0; i < 2; i++) flags = await c.step('stepInstruction');
    expect(register(flags, status)).not.toBe(undefined);
    expect(flags.registers.find((r) => r.name === status)!.description).toMatch(/^\[/);
  });
});

/* ------------------------------------------------------------------ */

const SCOPES = `#include <iostream>

struct Point { int x; int y; };

int probe(int seed) {
    if (seed > 0) {
        int inner = seed;
        seed = inner + 1;
    }
    return seed;
}

int main() {
    int value = 1;
    Point point{2, 3};
    {
        int value = 10;
        point.x = value;
    }
    { int twin = 4; point.y = twin; } { int twin = 5; point.x = twin; }
    {
        static int kept = 7;
        kept += 1;
        value = kept;
    }
    {
        int later = value;
        value = later + probe(value);
    }
    std::cout << value << point.x << point.y << std::endl;
    return 0;
}
`;

const CALLS = `#include <iostream>

int twice(int n) {
    int result = n * 2;
    return result;
}

int down(int n) {
    int mine = n;
    if (n == 0) return mine;
    int below = down(n - 1);
    return mine + below;
}

int main() {
    int total = 0;
    for (int k = 1; k <= 2; ++k) total += twice(k);
    total += down(2);
    std::cout << total << std::endl;
    return 0;
}
`;

const CROWD = `#include <iostream>

int main() {
    int a[100] = {}, b[100] = {}, c[100] = {}, d[100] = {}, e[100] = {}, f[100] = {};
    int tail = 1;
    tail += a[0] + b[0] + c[0] + d[0] + e[0] + f[0];
    std::cout << tail << std::endl;
    return 0;
}
`;

const vars = (s: Snapshot) => s.view.variables.variables;
const named = (s: Snapshot, name: string) => vars(s).filter((v) => v.name === name);
const keyOf = (s: Snapshot, name: string) => variable(s, name).key;
const leftNames = (a: Snapshot, b: Snapshot) => diffSnapshots(a, b).variables!.left.map((v) => v.name).sort();
const unique = (s: Snapshot) => expect(new Set(vars(s).map((v) => v.key)).size).toBe(vars(s).length);

describe.skipIf(!ready).each(['gcc', 'clang'] as const)('identidade e escopo das variáveis (%s)', (toolchain) => {
  let service: DebugService;
  const begin = async (source: string, marks: string[] = []) => {
    service = await serve();
    return open(service, source, marks, { toolchain });
  };

  it('condições e loops: hp e turn atravessam o for com a mesma chave; só i e damage saem de escopo', async () => {
    const d = debugDemos.find((x) => x.id === 'condicoes-loops')!;
    const source = d.files[0].content;
    const after = lineOf(source, 'while (hp < 0)');
    const c = await begin(source);
    const stops = [await c.step('start')];
    while (stops.at(-1)!.stop.location.line !== after) {
      stops.push(await c.step('stepOver'));
      expect(stops.length).toBeLessThan(60);
    }
    const keys = { hp: keyOf(stops[0], 'hp'), turn: keyOf(stops[0], 'turn') };
    const gone: string[] = [];
    let initialized = 0;
    let changedHp = 0;
    stops.forEach((s, i) => {
      unique(s);
      expect([keyOf(s, 'hp'), keyOf(s, 'turn')]).toEqual([keys.hp, keys.turn]);
      expect(new Set(vars(s).map((v) => v.name)).size).toBe(vars(s).length);
      if (!i) return;
      const diff = diffSnapshots(stops[i - 1], s).variables!;
      expect(diff.leftUnknown).toBe(false);
      gone.push(...diff.left.map((v) => v.name));
      initialized += diff.initialized.size;
      if (diff.changed.has(keys.hp)) changedHp++;
    });
    expect(new Set(gone)).toEqual(new Set(['i', 'damage']));
    // damage sai ao fim de cada uma das quatro voltas; i, uma vez, ao sair do laço.
    expect(gone.filter((n) => n === 'damage')).toHaveLength(4);
    expect(gone.filter((n) => n === 'i')).toHaveLength(1);
    expect(leftNames(stops.at(-2)!, stops.at(-1)!)).toEqual(['i']);
    expect(changedHp).toBe(4);
    expect(initialized).toBeGreaterThan(4);
  });

  it('shadowing, irmãos na mesma linha, static, parâmetro, expansão e saída de cada bloco', async () => {
    const c = await begin(SCOPES);
    let s = await c.step('start');
    const outer = keyOf(s, 'value');
    const point = keyOf(s, 'point');
    await expand(c, [point]);
    const history = [s];
    const to = async (text: string) => {
      const line = lineOf(SCOPES, text);
      for (let i = 0; s.stop.location.line !== line; i++) {
        expect(i).toBeLessThan(30);
        s = await c.step('stepOver');
        history.push(s);
      }
      unique(s);
      // A variável externa e o objeto expandido atravessam todos os blocos.
      expect(vars(s).some((v) => v.key === outer)).toBe(true);
      expect(vars(s).find((v) => v.key === point)!.children!.map((m) => m.name)).toEqual(['x', 'y']);
      return s;
    };
    const exits = () => leftNames(history.at(-2)!, history.at(-1)!);

    await to('point.x = value;');
    const both = named(s, 'value');
    expect(both).toHaveLength(2);
    expect(both.filter((v) => v.shadowed).map((v) => v.key)).toEqual([outer]);
    const inner = both.find((v) => !v.shadowed)!;
    expect(inner.value).toBe('10');
    for (let i = 1; i < history.length; i++) expect(leftNames(history[i - 1], history[i])).toEqual([]);

    // A linha com dois blocos irmãos é percorrida instrução a instrução.
    await to('int twin = 4;');
    expect(diffSnapshots(history.at(-2)!, s).variables!.left.map((v) => v.key)).toEqual([inner.key]);
    expect(named(s, 'value').map((v) => [v.key, v.shadowed ?? false])).toEqual([[outer, false]]);
    const line = s.stop.location.line;
    const twins = new Set<string>();
    const dropped: string[] = [];
    for (let i = 0; s.stop.location.line === line; i++) {
      expect(i).toBeLessThan(80);
      for (const t of named(s, 'twin')) twins.add(t.key);
      const next = await c.step('stepInstruction');
      dropped.push(...diffSnapshots(s, next).variables!.left.filter((v) => v.name === 'twin').map((v) => v.key));
      s = next;
      history.push(s);
      unique(s);
    }
    expect(twins.size).toBe(2);
    expect(new Set(dropped)).toEqual(twins);

    await to('kept += 1;');
    const kept = variable(s, 'kept');
    expect(kept.role).toBe('static');
    await to('int later = value;');
    const afterStatic = history.findIndex((h, i) => i > 0 && diffSnapshots(history[i - 1], h).variables!.left.some((v) => v.key === kept.key));
    if (toolchain === 'gcc') {
      expect(afterStatic).toBeGreaterThan(0);
      expect(diffSnapshots(history[afterStatic - 1], history[afterStatic]).variables!.left.find((v) => v.key === kept.key)!.role).toBe('static');
    } else {
      // O clang registra a static de bloco no escopo da função: o GDB a vê em main inteira.
      expect(afterStatic).toBe(-1);
      expect(variable(s, 'kept')).toMatchObject({ key: kept.key, role: 'static', value: '8' });
    }

    // later ainda não declarada; depois, inicializada (não "mudou", não "saiu").
    expect(variable(s, 'later').state).toBe('pending');
    const later = keyOf(s, 'later');
    await to('value = later + probe(value);');
    expect([...diffSnapshots(history.at(-2)!, s).variables!.initialized]).toContain(later);
    expect(exits()).toEqual([]);

    s = await c.step('stepInto');
    expect(s.stop.location.func).toMatch(/^probe/);
    const seed = keyOf(s, 'seed');
    for (let i = 0; s.stop.location.line !== lineOf(SCOPES, 'return seed;'); i++) {
      expect(i).toBeLessThan(10);
      const next = await c.step('stepOver');
      expect(keyOf(next, 'seed')).toBe(seed);
      expect(leftNames(s, next).filter((n) => n !== 'inner')).toEqual([]);
      s = next;
    }
  });

  it('chamadas e recursão: cada frame é comparado só consigo mesmo', async () => {
    const c = await begin(CALLS, ['int result = n * 2;', 'if (n == 0) return mine;']);
    let history: Snapshot[] = [];
    const see = (s: Snapshot) => {
      history = remember(history, s);
      return s;
    };
    see(await c.step('start'));
    const first = see(await c.step('stepOver'));
    see(await c.step('stepOut'));
    const second = see(await c.step('continue'));
    expect(second.stop.location.line).toBe(lineOf(CALLS, 'int result = n * 2;'));
    expect(keyOf(second, 'result')).toBe(keyOf(first, 'result'));
    // A primeira chamada foi vista terminar: a segunda não herda a comparação dela.
    expect(baselineFor(history, second, 0)).toBeNull();

    const top = see(await c.step('continue'));
    const below = see(await c.step('continue'));
    expect(below.depth).toBe(top.depth + 1);
    expect(keyOf(below, 'mine')).toBe(keyOf(top, 'mine'));
    expect(baselineFor(history, below, 0)).toBeNull();
    expect(diffSnapshots(top, below).variables).toBeNull();
  });

  it('lista cortada: o que ficou de fora não é dado como fora de escopo', async () => {
    const c = await begin(CROWD, ['tail += a[0]']);
    const s = await c.step('start');
    expect(named(s, 'tail')).toHaveLength(1);
    const view = (await expand(c, ['a', 'b', 'c', 'd', 'e', 'f'].map((n) => keyOf(s, n)))).view;
    expect(view.variables.truncated).toBe(true);
    expect(view.variables.omitted).toBe(true);
    expect(view.variables.variables.some((v) => v.name === 'tail')).toBe(false);
    const next = { ...s, view };
    expect(diffSnapshots(s, next).variables!.left).toEqual([]);
    expect(diffSnapshots(s, next).variables!.leftUnknown).toBe(true);
  });
});

/* ------------------------------------------------------------------ */

describe.skipIf(!ready)('exercícios existentes', () => {
  const exercises = lessons.flatMap((l) => l.exercises.filter((e) => e.target === 'cpp' && e.expectedStdout !== undefined).map((e) => ({ id: `${l.id}/${e.id}`, code: e.solution.code, test: casesFor(e)[0] })));
  let service: DebugService;
  beforeAll(async () => {
    service = await startService({ port: 0, origins: [ORIGIN] });
  });
  afterAll(() => service.close());

  it('há exercícios de C++ a depurar', () => expect(exercises.length).toBeGreaterThan(30));

  it.each(exercises.map((e) => [e.id, e] as const))('%s: depura sem modificação e termina com a saída esperada', async (_id, e) => {
    const c = await create(service, launchOf([{ path: 'main.cpp', content: e.code }], { stdin: e.test.stdin }));
    if ((await c.reach('ready', 'error')) !== 'ready') throw new Error(c.message);
    const s = await c.step('start');
    expect(s.stop).toMatchObject({ reason: 'entry', location: { file: 'main.cpp' } });
    await c.drain();
    await expect.poll(() => c.stdout.replace(/\s+$/, ''), { timeout: 3000 }).toBe(e.test.expectedStdout.replace(/\s+$/, ''));
  });
});
