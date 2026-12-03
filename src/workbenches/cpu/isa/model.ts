/**
 * Máquina didática de 8 registradores inteiros e memória de palavras de 4 bytes. NÃO é AArch64 nem
 * x86-64: existe para tornar visíveis carga, escrita, aritmética, dependência e desvio.
 */
export type Op = 'li' | 'mov' | 'ld' | 'st' | 'add' | 'addi' | 'sub' | 'mul' | 'max' | 'beq' | 'bne' | 'blt' | 'jmp' | 'halt';
export interface Instr {
  op: Op;
  /** Registrador de destino, quando há. */
  dst: number | null;
  /** Registradores lidos. */
  src: number[];
  imm: number;
  target: number | null;
  /** Linha no texto (1-based) e texto original. */
  line: number;
  text: string;
}
export interface ParseError {
  line: number;
  message: string;
}
export const REGISTERS = 8;
export const WORDS = 32;
export const LIMIT = 400;

const SHAPES: Record<Op, string[]> = {
  li: ['d', 'i'],
  mov: ['d', 's'],
  ld: ['d', 'm'],
  st: ['s', 'm'],
  add: ['d', 's', 's'],
  addi: ['d', 's', 'i'],
  sub: ['d', 's', 's'],
  mul: ['d', 's', 's'],
  max: ['d', 's', 's'],
  beq: ['s', 's', 'l'],
  bne: ['s', 's', 'l'],
  blt: ['s', 's', 'l'],
  jmp: ['l'],
  halt: [],
};
export const FORMS: { op: Op; form: string; meaning: string }[] = [
  { op: 'li', form: 'li r1, 5', meaning: 'r1 recebe a constante' },
  { op: 'mov', form: 'mov r1, r2', meaning: 'r1 recebe r2' },
  { op: 'ld', form: 'ld r1, [r2+4]', meaning: 'carrega a palavra no endereço r2 + 4' },
  { op: 'st', form: 'st r1, [r2+4]', meaning: 'escreve r1 no endereço r2 + 4' },
  { op: 'add', form: 'add r1, r2, r3', meaning: 'r1 = r2 + r3 (também sub, mul, max)' },
  { op: 'addi', form: 'addi r1, r2, 4', meaning: 'r1 = r2 + constante' },
  { op: 'blt', form: 'blt r1, r2, laco', meaning: 'desvia se r1 < r2 (também beq, bne)' },
  { op: 'jmp', form: 'jmp laco', meaning: 'desvia sempre' },
  { op: 'halt', form: 'halt', meaning: 'termina' },
];
export const isBranch = (i: Instr): boolean => i.op === 'beq' || i.op === 'bne' || i.op === 'blt' || i.op === 'jmp';

export function parse(text: string): { program: Instr[]; errors: ParseError[] } {
  const errors: ParseError[] = [];
  const labels = new Map<string, number>();
  const pending: { instr: Instr; label: string }[] = [];
  const program: Instr[] = [];
  text.split('\n').forEach((raw, i) => {
    const line = i + 1;
    let rest = raw.replace(/[;#].*$/, '').trim();
    const label = /^([a-zA-Z_]\w*):/.exec(rest);
    if (label) {
      if (labels.has(label[1])) errors.push({ line, message: `rótulo repetido: ${label[1]}` });
      labels.set(label[1], program.length);
      rest = rest.slice(label[0].length).trim();
    }
    if (!rest) return;
    const [, name, args = ''] = /^(\S+)\s*(.*)$/.exec(rest)!;
    const shape = Object.hasOwn(SHAPES, name) ? SHAPES[name as Op] : undefined;
    if (!shape) return void errors.push({ line, message: `instrução desconhecida: ${name}` });
    const parts = args ? args.split(',').map((p) => p.trim()) : [];
    if (parts.length !== shape.length) return void errors.push({ line, message: `${name} espera ${shape.length} operando(s)` });
    const instr: Instr = { op: name as Op, dst: null, src: [], imm: 0, target: null, line, text: rest };
    const reg = (t: string): number => {
      const m = /^r([0-7])$/.exec(t);
      if (!m) errors.push({ line, message: `registrador inválido: ${t || '(vazio)'} (use r0 a r7)` });
      return m ? Number(m[1]) : 0;
    };
    shape.forEach((kind, k) => {
      const t = parts[k];
      if (kind === 'd') instr.dst = reg(t);
      else if (kind === 's') instr.src.push(reg(t));
      else if (kind === 'i') {
        if (/^-?\d{1,6}$/.test(t)) instr.imm = Number(t);
        else errors.push({ line, message: `constante inválida: ${t}` });
      } else if (kind === 'm') {
        const m = /^\[\s*(r\d)\s*(?:([+-])\s*(\d{1,4}))?\s*\]$/.exec(t);
        if (!m) errors.push({ line, message: `endereço inválido: ${t} (use [r1] ou [r1+4])` });
        else {
          instr.src.push(reg(m[1]));
          instr.imm = m[3] ? Number(m[3]) * (m[2] === '-' ? -1 : 1) : 0;
        }
      } else pending.push({ instr, label: t });
    });
    program.push(instr);
  });
  for (const p of pending) {
    const to = labels.get(p.label);
    if (to === undefined) errors.push({ line: p.instr.line, message: `rótulo inexistente: ${p.label}` });
    else p.instr.target = to;
  }
  return { program, errors };
}

export interface Exec {
  index: number;
  instr: Instr;
  /** Registradores e memória depois da instrução. */
  regs: number[];
  memory: number[];
  address: number | null;
  taken: boolean;
  effect: string;
}
export interface Run {
  trace: Exec[];
  regs: number[];
  memory: number[];
  end: 'halt' | 'fault' | 'limit' | 'empty';
  fault: string | null;
}

export function execute(program: readonly Instr[], initial: readonly number[]): Run {
  const regs = Array<number>(REGISTERS).fill(0);
  const memory = Array.from({ length: WORDS }, (_, i) => initial[i] ?? 0);
  const trace: Exec[] = [];
  let pc = 0;
  const done = (end: Run['end'], fault: string | null = null): Run => ({ trace, regs: [...regs], memory: [...memory], end, fault });
  if (!program.length) return done('empty');
  while (trace.length < LIMIT) {
    const instr = program[pc];
    if (!instr) return done('fault', 'a execução passou do fim do programa sem `halt`');
    const [a, b] = instr.src;
    let next = pc + 1;
    let address: number | null = null;
    let taken = false;
    let effect = '';
    const put = (v: number) => {
      regs[instr.dst!] = v | 0;
      effect = `r${instr.dst} = ${v | 0}`;
    };
    const jump = (cond: boolean) => {
      taken = cond;
      effect = cond ? 'desvia' : 'não desvia';
      if (cond) next = instr.target!;
    };
    switch (instr.op) {
      case 'li': put(instr.imm); break;
      case 'mov': put(regs[a]); break;
      case 'add': put(regs[a] + regs[b]); break;
      case 'addi': put(regs[a] + instr.imm); break;
      case 'sub': put(regs[a] - regs[b]); break;
      case 'mul': put(Math.imul(regs[a], regs[b])); break;
      case 'max': put(Math.max(regs[a], regs[b])); break;
      case 'beq': jump(regs[a] === regs[b]); break;
      case 'bne': jump(regs[a] !== regs[b]); break;
      case 'blt': jump(regs[a] < regs[b]); break;
      case 'jmp': jump(true); break;
      case 'ld':
      case 'st': {
        address = regs[instr.op === 'ld' ? a : b] + instr.imm;
        if (address < 0 || address >= WORDS * 4 || address % 4 !== 0) return done('fault', `linha ${instr.line}: endereço ${address} ${address % 4 ? 'desalinhado' : 'fora da memória do modelo'}`);
        if (instr.op === 'ld') put(memory[address / 4]);
        else {
          memory[address / 4] = regs[a];
          effect = `[${address}] = ${regs[a]}`;
        }
        break;
      }
      case 'halt':
        effect = 'fim';
    }
    trace.push({ index: pc, instr, regs: [...regs], memory: [...memory], address, taken, effect });
    if (instr.op === 'halt') return done('halt');
    pc = next;
  }
  return done('limit', `parado em ${LIMIT} instruções`);
}

export interface Counts {
  executed: number;
  loads: number;
  stores: number;
  alu: number;
  branches: number;
  taken: number;
  /** Pares vizinhos no traço em que a segunda lê o que a primeira escreveu. */
  adjacent: number;
}
export function counts(trace: readonly Exec[]): Counts {
  const n = (f: (e: Exec) => boolean) => trace.filter(f).length;
  return {
    executed: trace.length,
    loads: n((e) => e.instr.op === 'ld'),
    stores: n((e) => e.instr.op === 'st'),
    alu: n((e) => ['li', 'mov', 'add', 'addi', 'sub', 'mul', 'max'].includes(e.instr.op)),
    branches: n((e) => isBranch(e.instr)),
    taken: n((e) => e.taken),
    adjacent: trace.filter((e, i) => i > 0 && trace[i - 1].instr.dst !== null && e.instr.src.includes(trace[i - 1].instr.dst!)).length,
  };
}

export interface Preset {
  id: string;
  title: string;
  memory: number[];
  text: string;
}
const damage = [12, 7, 30, 5, 18, 9, 4, 15];
const text = (s: string) => s.replace(/^\n/, '').split('\n').map((l) => l.trimEnd()).join('\n');
export const PRESETS: Preset[] = [
  {
    id: 'registrador',
    title: 'Soma com acumulador em registrador',
    memory: damage,
    text: text(`
      li r1, 0        ; endereço do elemento
      li r2, 32       ; fim do array (8 x 4 bytes)
      li r3, 0        ; total
laco: ld r4, [r1]
      add r3, r3, r4
      addi r1, r1, 4
      blt r1, r2, laco
      li r5, 64       ; onde guardar o total
      st r3, [r5]
      halt`),
  },
  {
    id: 'memoria',
    title: 'Soma com acumulador em memória',
    memory: damage,
    text: text(`
      li r1, 0
      li r2, 32
      li r5, 64
laco: ld r4, [r1]
      ld r3, [r5]     ; relê o total a cada volta
      add r3, r3, r4
      st r3, [r5]     ; e o grava de novo
      addi r1, r1, 4
      blt r1, r2, laco
      halt`),
  },
  {
    id: 'maximo-desvio',
    title: 'Maior dano com desvio',
    memory: damage,
    text: text(`
      li r1, 0
      li r2, 32
      li r3, 0        ; maior até aqui
laco: ld r4, [r1]
      blt r4, r3, pula
      mov r3, r4
pula: addi r1, r1, 4
      blt r1, r2, laco
      li r5, 64
      st r3, [r5]
      halt`),
  },
  {
    id: 'maximo-sem-desvio',
    title: 'Maior dano sem desvio interno',
    memory: damage,
    text: text(`
      li r1, 0
      li r2, 32
      li r3, 0
laco: ld r4, [r1]
      max r3, r3, r4  ; escolhe sem desviar
      addi r1, r1, 4
      blt r1, r2, laco
      li r5, 64
      st r3, [r5]
      halt`),
  },
  {
    id: 'load-use',
    title: 'Dois danos somados a uma base',
    memory: [40, 12, 7],
    text: text(`
      li r1, 0
      ld r2, [r1]     ; base
      ld r3, [r1+4]   ; dano A
      add r4, r2, r3
      st r4, [r1+64]
      ld r5, [r1+8]   ; dano B
      add r6, r2, r5
      st r6, [r1+68]
      halt`),
  },
  {
    id: 'sem-dependencia',
    title: 'Instruções independentes',
    memory: [],
    text: text(`
      li r1, 1
      li r2, 2
      li r3, 3
      li r4, 4
      li r5, 5
      halt`),
  },
];
export const preset = (id: string): Preset => PRESETS.find((p) => p.id === id)!;
/** O programa termina com a mesma memória que o preset produziria? */
export function sameResult(source: string, id: string): boolean {
  const p = preset(id);
  const { program, errors } = parse(source);
  if (errors.length) return false;
  const run = execute(program, p.memory);
  const want = execute(parse(p.text).program, p.memory);
  return run.end === 'halt' && run.memory.every((v, i) => v === want.memory[i]);
}
