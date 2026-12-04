import { describe, expect, it } from 'vitest';
import { InvalidDocument } from '@/runtime/validate';
import { ALLOWED, canRun, DEBUG_LIMITS, DEBUG_PROTOCOL, isLive, OPERATIONS, SESSION_STATES, STATE_LABEL, type Frame, type Snapshot, type StopInfo, type VariableNode } from './contract';
import { baselineFor, diffMemory, diffRegisters, diffSnapshots, diffVariables, frameIdentity, HISTORY_LIMIT, remember } from './diff';
import { leftText, regionText, STATE_TEXT, stopText } from './explain';
import { interpret, interpretationFor, statusFlags } from './interpret';
import { parseCommand, parseLaunch } from './validate';

const launch = (change: Record<string, unknown> = {}) => ({ protocol: DEBUG_PROTOCOL, subject: { id: 'x', title: 'X' }, files: [{ path: 'main.cpp', content: 'int main(){}' }], toolchain: 'gcc', optimization: 'O0', stdin: '', breakpoints: [], ...change });

describe('estados e operações', () => {
  it('há um rótulo para cada um dos nove estados', () => {
    expect(SESSION_STATES.map((s) => STATE_LABEL[s])).toEqual(['Desconectado', 'Preparando', 'Compilando', 'Pronto', 'Executando', 'Pausado', 'Finalizado', 'Cancelado', 'Erro']);
  });

  it('só se inspeciona com o programa parado', () => {
    for (const op of ['selectFrame', 'expand', 'readMemory', 'stepInto', 'stepOver', 'stepOut', 'stepInstruction', 'continue'] as const) {
      expect(SESSION_STATES.filter((s) => canRun(s, op))).toEqual(['paused']);
    }
    expect(SESSION_STATES.filter((s) => canRun(s, 'pause'))).toEqual(['running']);
    expect(SESSION_STATES.filter((s) => canRun(s, 'start'))).toEqual(['ready']);
  });

  it('toda sessão viva pode ser encerrada, e as terminadas não aceitam nada', () => {
    for (const state of SESSION_STATES) expect(canRun(state, 'stop')).toBe(isLive(state));
    for (const state of ['disconnected', 'cancelled', 'error'] as const) expect(ALLOWED[state]).toEqual([]);
  });
});

describe('validação dos pedidos', () => {
  it('aceita um pedido completo e o devolve igual', () => {
    const request = launch({ files: [{ path: 'main.cpp', content: 'int main(){}' }, { path: 'a/b.h', content: '' }], toolchain: 'clang', optimization: 'O2', stdin: '1 2\n', breakpoints: [{ file: 'a/b.h', line: 3 }] });
    expect(parseLaunch(request)).toEqual(request);
  });

  it.each([
    ['campo desconhecido', launch({ args: ['x'] })],
    ['outra versão do protocolo', launch({ protocol: 99 })],
    ['caminho para fora', launch({ files: [{ path: '../x.cpp', content: '' }] })],
    ['caminho absoluto', launch({ files: [{ path: '/etc/x.cpp', content: '' }] })],
    ['arquivo repetido', launch({ files: [{ path: 'main.cpp', content: '' }, { path: 'MAIN.cpp', content: '' }] })],
    ['sem unidade de tradução', launch({ files: [{ path: 'a.h', content: '' }] })],
    ['compilador desconhecido', launch({ toolchain: 'msvc' })],
    ['otimização desconhecida', launch({ optimization: '-O0 -fplugin=x' })],
    ['stdin grande', launch({ stdin: 'x'.repeat(DEBUG_LIMITS.stdinBytes + 1) })],
    ['breakpoint em outro arquivo', launch({ breakpoints: [{ file: 'outro.cpp', line: 1 }] })],
    ['breakpoint com condição', launch({ breakpoints: [{ file: 'main.cpp', line: 1, condition: 'system("id")' }] })],
    ['breakpoint repetido', launch({ breakpoints: [{ file: 'main.cpp', line: 1 }, { file: 'main.cpp', line: 1 }] })],
    ['linha zero', launch({ breakpoints: [{ file: 'main.cpp', line: 0 }] })],
    ['não é objeto', 'x'],
    ['null', null],
  ])('recusa: %s', (_what, value) => expect(() => parseLaunch(value)).toThrow(InvalidDocument));

  it('aceita cada operação do contrato', () => {
    const extra: Record<string, unknown> = { setBreakpoints: { breakpoints: [{ file: 'main.cpp', line: 2 }] }, selectFrame: { level: 1 }, expand: { keys: ['x@3.1/0/12', 'ação@1.0'] }, readMemory: { range: { address: '0xffffc8c11350', count: 64 } } };
    for (const op of OPERATIONS) expect(parseCommand({ op, ...(extra[op] as object) })).toEqual({ op, ...(extra[op] as object) });
    expect(parseCommand({ op: 'readMemory', range: null })).toEqual({ op: 'readMemory', range: null });
  });

  it.each([
    { op: 'shell', command: 'id' },
    { op: 'continue', args: 'x' },
    { op: 'evaluate', expression: 'system("id")' },
    { op: '-interpreter-exec console "shell id"' },
    { op: 'setBreakpoints', breakpoints: [{ file: '../x.cpp', line: 1 }] },
    { op: 'setBreakpoints', breakpoints: [{ file: 'main.cpp\n-exec-run', line: 1 }] },
    { op: 'selectFrame', level: -1 },
    { op: 'selectFrame', level: 1.5 },
    { op: 'expand', keys: ['$_shell("id")'] },
    { op: 'expand', keys: ['x@1.0; shell id'] },
    { op: 'expand', keys: Array(65).fill('x@1.0') },
    { op: 'readMemory', range: { address: '$sp', count: 8 } },
    { op: 'readMemory', range: { address: '0x10 64 -- x', count: 8 } },
    { op: 'readMemory', range: { address: '0x10', count: DEBUG_LIMITS.memoryBytes + 1 } },
    { op: 'readMemory', range: { address: '0x10', count: 0 } },
    { op: 'writeMemory', range: { address: '0x10', count: 1 } },
    {},
    null,
    'continue',
  ])('recusa %j', (value) => expect(() => parseCommand(value)).toThrow(InvalidDocument));
});

/* ------------------------------------------------------------------ */

const node = (change: Partial<VariableNode> & { name: string }): VariableNode => ({ key: `${change.name}@1.0`, role: 'local', type: 'int', size: 4, address: '0x100', kind: 'int', state: 'ok', value: '0', expandable: false, ...change });
const frame = (level: number, func: string, address = '0x1'): Frame => ({ level, func, address, file: 'main.cpp', line: 1, args: [] });
const stop = (n: number, change: Partial<StopInfo> = {}): StopInfo => ({ n, run: 1, reason: 'step', thread: 1, location: { func: 'main', file: 'main.cpp', line: n, address: '0x1' }, ...change });
const snap = (n: number, change: Partial<Snapshot> = {}): Snapshot => ({ stop: stop(n), depth: 1, frames: [frame(0, 'main')], view: { level: 0, variables: { available: true, variables: [], truncated: false }, disassembly: null }, registers: [], memory: null, tookMs: 1, ...change });

describe('comparação entre paradas', () => {
  it('o histórico é limitado e substitui a mesma parada', () => {
    let history: Snapshot[] = [];
    for (let n = 1; n <= HISTORY_LIMIT + 5; n++) history = remember(history, snap(n));
    expect(history).toHaveLength(HISTORY_LIMIT);
    expect(history[0].stop.n).toBe(6);
    const again = remember(history, snap(HISTORY_LIMIT + 5, { tookMs: 9 }));
    expect(again).toHaveLength(HISTORY_LIMIT);
    expect(again.at(-1)!.tookMs).toBe(9);
  });

  it('mudança exige dois valores lidos; sair de "ainda não declarada" é inicialização', () => {
    const d = diffVariables([node({ name: 'a', value: '1' }), node({ name: 'b', state: 'pending', value: null }), node({ name: 'c' })], [node({ name: 'a', value: '2' }), node({ name: 'b', value: '7' }), node({ name: 'd' })]);
    expect([...d.changed]).toEqual([['a@1.0', { before: '1' }]]);
    expect([...d.initialized]).toEqual(['b@1.0']);
    expect(d.left.map((n) => n.name)).toEqual(['c']);
  });

  it('listagem incompleta não vira saída de escopo: não se sabe o que ficou de fora', () => {
    const before = [node({ name: 'a', value: '1' }), node({ name: 'tail' })];
    const d = diffVariables(before, [node({ name: 'a', value: '2' })], true);
    expect(d.left).toEqual([]);
    expect(d.leftUnknown).toBe(true);
    expect([...d.changed.keys()]).toEqual(['a@1.0']);
    expect(diffVariables(before, [node({ name: 'a', value: '2' })]).leftUnknown).toBe(false);
  });

  it('frame sem informação de debug ou lista cortada não declara nada fora de escopo', () => {
    const view = (variables: VariableNode[], extra: object = {}) => ({ level: 0, variables: { available: true, variables, truncated: false, ...extra }, disassembly: null });
    const full = snap(1, { view: view([node({ name: 'a' })]) });
    expect(diffSnapshots(full, snap(2, { view: view([], { truncated: true, omitted: true }) })).variables!.left).toEqual([]);
    expect(diffSnapshots(full, snap(2, { view: view([], { available: false }) })).variables!.left).toEqual([]);
    // Só filhos cortados: a lista de variáveis está completa.
    expect(diffSnapshots(full, snap(2, { view: view([], { truncated: true }) })).variables!.left.map((v) => v.name)).toEqual(['a']);
  });

  it('não compara duas chamadas quando o frame foi visto sair da pilha entre elas', () => {
    const inF = (n: number) => snap(n, { depth: 2, frames: [frame(0, 'f', '0x9'), frame(1, 'main', '0x5')] });
    const inMain = snap(2, { depth: 1, frames: [frame(0, 'main', '0x6')] });
    const inG = snap(2, { depth: 2, frames: [frame(0, 'g', '0x2'), frame(1, 'main', '0x6')] });
    expect(baselineFor([inF(1), inMain, inF(3)], inF(3), 0)).toBeNull();
    expect(baselineFor([inF(1), inG, inF(3)], inF(3), 0)).toBeNull();
    // Mais fundo na mesma chamada, o frame continua na pilha: a comparação vale.
    const deeper = snap(2, { depth: 3, frames: [frame(0, 'g', '0x2'), frame(1, 'f', '0x8'), frame(2, 'main', '0x5')] });
    expect(baselineFor([inF(1), deeper, inF(3)], inF(3), 0)?.stop.n).toBe(1);
  });

  it('sair do escopo não é o mesmo que deixar de existir', () => {
    expect(leftText(node({ name: 'a' }))).toMatch(/não existe mais/);
    expect(leftText(node({ name: 'k', role: 'static' }))).toMatch(/continua existindo/);
    expect(leftText(node({ name: 'k', role: 'static' }))).not.toMatch(/não existe mais/);
    expect(leftText(node({ name: 'r', kind: 'reference' }))).toMatch(/pode continuar existindo/);
  });

  it('aceita a chave que identifica o bloco de declaração', () => {
    expect(parseCommand({ op: 'expand', keys: ['hp@4.0.0', 'damage@10.2.23/0/1'] })).toEqual({ op: 'expand', keys: ['hp@4.0.0', 'damage@10.2.23/0/1'] });
  });

  it('nota mudança de bytes mesmo com o texto igual, e em filhos expandidos', () => {
    const parent = (bytes: string, value: string) => node({ name: 'p', bytes, children: [node({ name: 'x', key: 'p@1.0/0', role: 'member', value })] });
    expect([...diffVariables([parent('00', '1')], [parent('01', '2')]).changed.keys()]).toEqual(['p@1.0', 'p@1.0/0']);
  });

  it('registradores indisponíveis não contam como mudança', () => {
    const r = (name: string, value: string | null) => ({ name, value, group: 'general' as const });
    expect([...diffRegisters([r('x0', '0x1'), r('x1', null), r('x2', '0x3')], [r('x0', '0x2'), r('x1', '0x5'), r('x2', null)])]).toEqual([['x0', '0x1']]);
  });

  it('memória só é comparada na mesma região', () => {
    const m = (address: string, bytes: (number | null)[]) => ({ address, count: bytes.length, bytes, region: null });
    expect([...diffMemory(m('0x10', [1, 2, null]), m('0x10', [1, 3, 4]))]).toEqual([[1, 2]]);
    expect(diffMemory(m('0x10', [1]), m('0x20', [2])).size).toBe(0);
    expect(diffMemory(null, m('0x10', [1])).size).toBe(0);
  });

  it('identifica frames pela distância até a base, função e ponto de retorno', () => {
    const deep = snap(1, { depth: 3, frames: [frame(0, 'f', '0x9'), frame(1, 'f', '0x5'), frame(2, 'main', '0x1')] });
    const shallow = snap(2, { depth: 2, frames: [frame(0, 'f', '0x7'), frame(1, 'main', '0x1')] });
    expect(frameIdentity(deep, 1)).toBe(frameIdentity(shallow, 0));
    expect(frameIdentity(deep, 9)).toBeNull();
    const d = diffSnapshots(deep, shallow);
    expect(d.removed.map((f) => f.level)).toEqual([0]);
    expect(d.created).toEqual([]);
    expect(d.variables).toBeNull();
  });

  it('paradas de inícios diferentes do programa não são comparadas', () => {
    const a = snap(1, { registers: [{ name: 'x0', value: '0x1', group: 'general' }] });
    const b = snap(2, { stop: stop(2, { run: 2 }), registers: [{ name: 'x0', value: '0x2', group: 'general' }] });
    expect(diffSnapshots(a, b)).toMatchObject({ comparable: false, created: [], removed: [], variables: null });
    expect(baselineFor([a, b], b, 0)).toBeNull();
  });

  it('a referência é a parada anterior mais recente do mesmo frame', () => {
    const inner = snap(2, { depth: 2, frames: [frame(0, 'f'), frame(1, 'main')] });
    const history = [snap(1), inner, snap(3)];
    expect(baselineFor(history, history[2], 0)?.stop.n).toBe(1);
    expect(baselineFor(history, inner, 1)?.stop.n).toBe(1);
  });
});

describe('leitura de bytes', () => {
  const bytes = [0xff, 0xff, 0xff, 0xff, 0, 0, 0x80, 0x3f];
  it('respeita a ordem dos bytes e o sinal', () => {
    expect(interpret(bytes, 0, 'int32')).toBe('-1');
    expect(interpret(bytes, 0, 'uint32')).toBe('4294967295');
    expect(interpret(bytes, 4, 'float')).toBe('1');
    expect(interpret([0, 1, 0, 0], 0, 'int32', 'little')).toBe('256');
    expect(interpret([0, 1, 0, 0], 0, 'int32', 'big')).toBe('65536');
    expect(interpret([0, 0, 0, 0, 0, 0, 0, 0], 0, 'pointer')).toBe('nullptr');
    expect(interpret([0x50, 0x13, 0xc1, 0xc8, 0xff, 0xff, 0, 0], 0, 'pointer')).toBe('0xffffc8c11350');
    expect(interpret([0x41], 0, 'char')).toBe("'A'");
    expect(interpret([2], 0, 'bool')).toContain('nenhum bool válido');
    expect(interpret([0x9a, 0x99, 0x99, 0x99, 0x99, 0x99, 0xb9, 0x3f], 0, 'double')).toBe('0.1');
  });

  it('não interpreta bytes que faltam', () => {
    expect(interpret([1, 2], 0, 'int32')).toBeNull();
    expect(interpret([1, null, 3, 4], 0, 'int32')).toBeNull();
  });

  it('escolhe a leitura pelo tipo e não adivinha tipos de classe', () => {
    expect(interpretationFor('const int', 4)).toBe('int32');
    expect(interpretationFor('unsigned long', 8)).toBe('uint64');
    expect(interpretationFor('Enemy *', 8)).toBe('pointer');
    expect(interpretationFor('std::uint8_t', 1)).toBe('uint8');
    expect(interpretationFor('Enemy', 8)).toBeNull();
    expect(interpretationFor('long double', 16)).toBeNull();
  });

  it('as flags saem dos bits documentados de cada arquitetura, sem misturá-las', () => {
    expect(statusFlags('aarch64', 'cpsr', '0x60001000').filter((f) => f.set).map((f) => f.name)).toEqual(['Z', 'C']);
    expect(statusFlags('x86-64', 'eflags', '0x246').filter((f) => f.set).map((f) => f.name)).toEqual(['ZF']);
    expect(statusFlags('aarch64', 'eflags', '0x246')).toEqual([]);
    expect(statusFlags('riscv', 'cpsr', '0x1')).toEqual([]);
  });
});

describe('textos', () => {
  it('só afirma pilha ou heap quando o kernel nomeou a região', () => {
    const region = (name: string) => ({ start: '0x1', end: '0x2', permissions: 'rw-p', name });
    expect(regionText(region('[stack]')).label).toBe('[stack]');
    expect(regionText(region('[heap]')).label).toBe('[heap]');
    expect(regionText(region('')).label).toBe('mapeamento anônimo');
    expect(regionText(region('')).label).not.toMatch(/heap|stack|pilha/i);
    expect(regionText(region('/usr/lib/libc.so.6')).label).toBe('libc.so.6');
    expect(regionText(null).label).toContain('fora');
  });

  it('toda situação de variável e toda parada têm explicação', () => {
    for (const t of Object.values(STATE_TEXT)) expect(t.explain.length).toBeGreaterThan(30);
    expect(stopText(stop(1, { reason: 'function-finished', returnValue: '9' }))).toBe('Função retornou 9');
    expect(stopText(stop(1, { reason: 'signal', signal: { name: 'SIGSEGV', meaning: 'Segmentation fault' } }))).toContain('SIGSEGV');
  });
});
