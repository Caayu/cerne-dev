/**
 * Pilha de chamadas conceitual. Um gravador executa o "programa" e fotografia o estado a cada evento.
 *
 * Regras do modelo (declaradas na interface):
 *  - cada frame = 16 bytes de controle + variáveis (4 bytes cada; ponteiro 8), arredondado a múltiplo de 16;
 *  - posições são deslocamentos a partir do início da pilha do modelo, não endereços de processo;
 *  - a pilha tem capacidade fixa; passar dela encerra a simulação.
 */

export type Scenario = 'calls' | 'recursion' | 'fib' | 'scope' | 'local-address';

export interface Slot {
  name: string;
  type: string;
  size: number;
  /** Deslocamento do início da pilha do modelo. */
  offset: number;
  value: string | null;
  role: 'argument' | 'local';
  alive: boolean;
}
export interface Frame {
  id: number;
  fn: string;
  offset: number;
  size: number;
  slots: Slot[];
}
export interface Step {
  line: number;
  event: 'start' | 'call' | 'local' | 'write' | 'end-scope' | 'return' | 'overflow' | 'undefined' | 'end';
  text: string;
  frames: Frame[];
  used: number;
  /** Bytes de frames que já retornaram e ainda não foram reaproveitados. */
  residue: { offset: number; size: number; from: string } | null;
}
export interface Trace {
  steps: Step[];
  framesCreated: number;
  maxDepth: number;
  peak: number;
  result: number | null;
  overflow: boolean;
  undefinedBehavior: boolean;
  lifetimes: number;
}

export const CONTROL_BYTES = 16;
export const frameSize = (varBytes: number): number => Math.ceil((CONTROL_BYTES + varBytes) / 16) * 16;

class Stop extends Error {}

class Recorder {
  steps: Step[] = [];
  frames: Frame[] = [];
  created = 0;
  maxDepth = 0;
  peak = 0;
  lifetimes = 0;
  overflow = false;
  ub = false;
  residue: Step['residue'] = null;
  private capacity: number;
  constructor(capacity: number) {
    this.capacity = capacity;
  }
  get used(): number {
    return this.frames.reduce((s, f) => s + f.size, 0);
  }
  shot(line: number, event: Step['event'], text: string): void {
    this.steps.push({ line, event, text, used: this.used, residue: this.residue, frames: this.frames.map((f) => ({ ...f, slots: f.slots.map((s) => ({ ...s })) })) });
  }
  call(line: number, fn: string, vars: { name: string; type?: string; arg?: number }[], text: string): Frame {
    const sized = vars.map((v) => ({ ...v, type: v.type ?? 'int', size: v.type?.endsWith('*') ? 8 : 4 }));
    const size = frameSize(sized.reduce((s, v) => s + v.size, 0));
    const offset = this.used;
    if (offset + size > this.capacity) {
      this.overflow = true;
      this.shot(line, 'overflow', `Chamar \`${fn}\` pediria mais ${size} bytes, e restam ${this.capacity - offset} dos ${this.capacity} da pilha do modelo: **estouro de pilha** (stack overflow).`);
      throw new Stop();
    }
    let at = offset + CONTROL_BYTES;
    const slots = sized.map((v): Slot => {
      const s: Slot = { name: v.name, type: v.type, size: v.size, offset: at, value: v.arg === undefined ? null : String(v.arg), role: v.arg === undefined ? 'local' : 'argument', alive: v.arg !== undefined };
      at += v.size;
      return s;
    });
    this.lifetimes += slots.filter((s) => s.alive).length;
    const frame: Frame = { id: this.created++, fn, offset, size, slots };
    this.frames.push(frame);
    this.maxDepth = Math.max(this.maxDepth, this.frames.length);
    this.peak = Math.max(this.peak, this.used);
    if (this.residue && this.residue.offset < this.used) this.residue = null;
    this.shot(line, 'call', text);
    return frame;
  }
  set(frame: Frame, line: number, name: string, value: string | number, text: string): void {
    const s = frame.slots.find((x) => x.name === name)!;
    const born = !s.alive;
    s.alive = true;
    s.value = String(value);
    if (born) this.lifetimes++;
    this.shot(line, born ? 'local' : 'write', text);
  }
  end(frame: Frame, line: number, name: string, text: string): void {
    const s = frame.slots.find((x) => x.name === name)!;
    s.alive = false;
    this.shot(line, 'end-scope', text);
  }
  ret(line: number, text: string): void {
    const f = this.frames.pop()!;
    this.residue = { offset: f.offset, size: f.size, from: f.fn };
    this.shot(line, 'return', text);
  }
}

export const CODE: Record<Scenario, string> = {
  calls: `int applyArmor(int damage, int armor) {
    int result = damage - armor;
    return result;
}

int attack(int base, int bonus) {
    int total = base + bonus;
    int dealt = applyArmor(total, 4);
    return dealt;
}

int main() {
    int hp = 100;
    int dealt = attack(N, 5);
    hp = hp - dealt;
    return hp;
}`,
  recursion: `int countNodes(int depth) {
    if (depth == 0) {
        return 1;
    }
    int below = countNodes(depth - 1);
    return below + 1;
}

int main() {
    int nodes = countNodes(N);
    return nodes;
}`,
  fib: `int fib(int n) {
    if (n < 2) {
        return n;
    }
    int left = fib(n - 1);
    int right = fib(n - 2);
    return left + right;
}

int main() {
    int value = fib(N);
    return value;
}`,
  scope: `int main() {
    int total = 0;
    for (int wave = 0; wave < N; ++wave) {
        int damage = wave * 10;
        total = total + damage;
    }
    return total;
}`,
  'local-address': `int* spawn(int hp) {
    int enemyHp = hp;
    return &enemyHp;
}

int scan(int range) {
    int seen = range * 2;
    return seen;
}

int main() {
    int* target = spawn(N);
    int seen = scan(3);
    return *target;
}`,
};

export function run(scenario: Scenario, n: number, capacity: number): Trace {
  const r = new Recorder(capacity);
  let result: number | null = null;
  r.shot(0, 'start', 'Nada foi chamado: a pilha do modelo está vazia.');
  try {
    if (scenario === 'calls') result = calls(r, n);
    else if (scenario === 'recursion') result = recursion(r, n);
    else if (scenario === 'fib') result = fibonacci(r, n);
    else if (scenario === 'scope') result = scope(r, n);
    else result = localAddress(r, n);
    if (result !== null) r.shot(0, 'end', `\`main\` terminou devolvendo ${result}. A pilha do modelo voltou a 0 byte.`);
  } catch (err) {
    if (!(err instanceof Stop)) throw err;
  }
  return { steps: r.steps, framesCreated: r.created, maxDepth: r.maxDepth, peak: r.peak, result, overflow: r.overflow, undefinedBehavior: r.ub, lifetimes: r.lifetimes };
}

function calls(r: Recorder, n: number): number {
  const main = r.call(12, 'main', [{ name: 'hp' }, { name: 'dealt' }], '`main` é chamada: um frame nasce com espaço para as suas variáveis, que ainda não começaram a viver.');
  r.set(main, 13, 'hp', 100, 'A declaração executa: começa o **lifetime** (tempo de vida) de `hp`.');
  const attack = r.call(6, 'attack', [{ name: 'base', arg: n }, { name: 'bonus', arg: 5 }, { name: 'total' }, { name: 'dealt' }], `\`attack(${n}, 5)\`: os parâmetros são objetos novos, no frame de \`attack\`, iniciados com os argumentos.`);
  const total = n + 5;
  r.set(attack, 7, 'total', total, '`total` nasce no frame de `attack`.');
  const armor = r.call(1, 'applyArmor', [{ name: 'damage', arg: total }, { name: 'armor', arg: 4 }, { name: 'result' }], 'Três frames empilhados: quem chamou espera, com as suas variáveis intactas.');
  const out = total - 4;
  r.set(armor, 2, 'result', out, '`result` nasce.');
  r.ret(3, `\`applyArmor\` devolve **${out}** e o frame some. Os bytes não são apagados, mas os objetos que viviam ali deixaram de existir.`);
  r.set(attack, 8, 'dealt', out, 'O valor devolvido inicia `dealt` de `attack` — um objeto diferente do `dealt` de `main`.');
  r.ret(9, `\`attack\` devolve **${out}**.`);
  r.set(main, 14, 'dealt', out, 'O valor chega ao `dealt` de `main`.');
  r.set(main, 15, 'hp', 100 - out, 'Escrita em um objeto que já vivia.');
  r.ret(16, `\`main\` devolve ${100 - out}.`);
  return 100 - out;
}

function recursion(r: Recorder, n: number): number {
  const count = (depth: number): number => {
    const f = r.call(1, 'countNodes', [{ name: 'depth', arg: depth }, { name: 'below' }], `\`countNodes(${depth})\`: outro frame, com o **seu** \`depth\`.`);
    if (depth === 0) {
      r.ret(3, 'Caso base: devolve 1 sem chamar ninguém.');
      return 1;
    }
    const below = count(depth - 1);
    r.set(f, 5, 'below', below, `De volta ao frame em que \`depth\` é ${depth}: \`below\` nasce com ${below}.`);
    r.ret(6, `Devolve ${below} + 1.`);
    return below + 1;
  };
  const main = r.call(9, 'main', [{ name: 'nodes' }], '`main` é chamada.');
  const v = count(n);
  r.set(main, 10, 'nodes', v, `O resultado, ${v}, chega a \`main\`.`);
  r.ret(11, `\`main\` devolve ${v}.`);
  return v;
}

function fibonacci(r: Recorder, n: number): number {
  const fib = (k: number): number => {
    const f = r.call(1, 'fib', [{ name: 'n', arg: k }, { name: 'left' }, { name: 'right' }], `\`fib(${k})\` é chamada.`);
    if (k < 2) {
      r.ret(3, `Caso base: devolve ${k}.`);
      return k;
    }
    const a = fib(k - 1);
    r.set(f, 5, 'left', a, `\`left\` de \`fib(${k})\` recebe ${a}.`);
    const b = fib(k - 2);
    r.set(f, 6, 'right', b, `\`right\` de \`fib(${k})\` recebe ${b}.`);
    r.ret(7, `\`fib(${k})\` devolve ${a + b}.`);
    return a + b;
  };
  const main = r.call(10, 'main', [{ name: 'value' }], '`main` é chamada.');
  const v = fib(n);
  r.set(main, 11, 'value', v, `O resultado, ${v}, chega a \`main\`.`);
  r.ret(12, `\`main\` devolve ${v}.`);
  return v;
}

function scope(r: Recorder, n: number): number {
  const main = r.call(1, 'main', [{ name: 'total' }, { name: 'wave' }, { name: 'damage' }], 'O frame reserva espaço para todas as variáveis da função, inclusive as de blocos internos. Espaço reservado não é objeto vivo.');
  let total = 0;
  r.set(main, 2, 'total', 0, '`total` nasce.');
  r.set(main, 3, 'wave', 0, '`wave` nasce uma vez, antes da primeira volta.');
  for (let wave = 0; wave < n; wave++) {
    r.set(main, 4, 'damage', wave * 10, `Volta ${wave}: um objeto \`damage\` **novo** nasce, no mesmo lugar.`);
    total += wave * 10;
    r.set(main, 5, 'total', total, `\`total\` vira ${total}.`);
    r.end(main, 6, 'damage', 'Fim do bloco: termina o lifetime de `damage`. O frame não mudou de tamanho.');
    r.set(main, 3, 'wave', wave + 1, '`++wave`: o mesmo objeto, com outro valor.');
  }
  r.end(main, 6, 'wave', 'O `for` terminou: `wave` deixa de existir.');
  r.ret(7, `\`main\` devolve ${total}.`);
  return total;
}

function localAddress(r: Recorder, n: number): null {
  const main = r.call(11, 'main', [{ name: 'target', type: 'int*' }, { name: 'seen' }], '`main` é chamada.');
  const spawn = r.call(1, 'spawn', [{ name: 'hp', arg: n }, { name: 'enemyHp' }], '`spawn` ganha um frame.');
  r.set(spawn, 2, 'enemyHp', n, '`enemyHp` nasce no frame de `spawn`.');
  const at = spawn.slots.find((s) => s.name === 'enemyHp')!.offset;
  r.ret(3, 'A função devolve o endereço de `enemyHp` — e, no mesmo ato, `enemyHp` deixa de existir.');
  r.set(main, 12, 'target', `posição ${at}`, `\`target\` guarda a posição ${at}. É um **dangling pointer**: um ponteiro para onde houve um objeto. (A rigor, depois do fim do objeto o próprio valor do ponteiro é inválido.)`);
  const scan = r.call(6, 'scan', [{ name: 'range', arg: 3 }, { name: 'seen' }], 'Outra chamada ocupa os mesmos bytes: não há nada que os reserve para `target`.');
  r.set(scan, 7, 'seen', 6, `Um objeto de \`scan\` agora vive na posição ${scan.slots.find((s) => s.name === 'seen')!.offset}.`);
  r.ret(8, '`scan` devolve 6.');
  r.set(main, 13, 'seen', 6, '`seen` de `main` recebe 6.');
  r.ub = true;
  r.shot(14, 'undefined', 'Ler `*target` é **comportamento indefinido**: não há objeto ali. O modelo para aqui e não atribui valor — um programa real poderia devolver qualquer coisa, inclusive o número “certo”.');
  return null;
}
