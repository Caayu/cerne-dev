/**
 * Máquina de memória didática.
 *
 * Lógica pura (sem React). Cada cenário é um roteiro que dirige uma `Machine`:
 * empilhar frame, iniciar o lifetime de um local, alocar e liberar no heap,
 * ler e escrever através de ponteiros. A máquina mantém stack pointer, um
 * allocator first-fit e os bytes deixados por frames que já retornaram, e
 * tira uma fotografia imutável do estado a cada passo. Por isso:
 *
 *  - endereços, reuso de memória e validade de ponteiros são CALCULADOS, não
 *    escritos à mão nos cenários;
 *  - retroceder é exato: a interface só escolhe qual fotografia mostrar.
 */

/* ------------------------------------------------------------------ */
/* Valores                                                             */
/* ------------------------------------------------------------------ */

export type Val =
  | { t: 'int'; v: number }
  /** Ponteiro: guarda um endereço e (só para a simulação) a identidade do objeto para o qual foi criado. */
  | { t: 'ptr'; addr: number | null; objId: number | null }
  /** Valor indeterminado. `stale` são os bytes antigos que estavam naquele endereço. */
  | { t: 'uninit'; stale?: number }
  /** Endereço de retorno (aponta para código, não para dados). */
  | { t: 'code'; label: string };

export const int = (v: number): Val => ({ t: 'int', v });
export const nullPtr: Val = { t: 'ptr', addr: null, objId: null };

export function hex(addr: number): string {
  return `0x${addr.toString(16).toUpperCase().padStart(4, '0')}`;
}

export function formatVal(val: Val): string {
  switch (val.t) {
    case 'int':
      return String(val.v);
    case 'ptr':
      return val.addr === null ? 'nullptr' : hex(val.addr);
    case 'uninit':
      return val.stale === undefined ? '?' : `? (${val.stale})`;
    case 'code':
      return val.label;
  }
}

/* ------------------------------------------------------------------ */
/* Estado fotografado                                                  */
/* ------------------------------------------------------------------ */

export type SlotRole = 'return' | 'param' | 'local';

export interface Slot {
  id: number;
  name: string;
  type: string;
  addr: number;
  size: number;
  value: Val;
  role: SlotRole;
  /** O lifetime do objeto já começou? (O storage existe desde a entrada no frame.) */
  alive: boolean;
  /** Alterado neste passo. */
  changed: boolean;
  /** Para variáveis estáticas: onde o nome é visível. */
  scopeNote?: string;
}

export interface Frame {
  id: number;
  fn: string;
  /** Valor do stack pointer antes de o frame ser empilhado (endereço mais alto). */
  base: number;
  slots: Slot[];
}

export interface HeapBlock {
  id: number;
  addr: number;
  /** Bytes pedidos pelo programa. */
  requested: number;
  /** Bytes reservados pelo allocator (múltiplo de 16 neste modelo). */
  size: number;
  type: string;
  value: Val;
  state: 'live' | 'freed';
  /** Algum ponteiro vivo ainda guarda o endereço deste bloco? */
  reachable: boolean;
  changed: boolean;
}

/** Bytes deixados para trás por um frame que já retornou. */
export interface Residue {
  addr: number;
  size: number;
  value: Val;
  from: string;
}

export type FaultKind =
  | 'dangling-read'
  | 'dangling-write'
  | 'use-after-free'
  | 'corruption'
  | 'double-free'
  | 'dangling-free'
  | 'invalid-free'
  | 'null-deref'
  | 'leak';

export interface Fault {
  kind: FaultKind;
  text: string;
}

export type Tone = 'neutral' | 'info' | 'ok' | 'warn' | 'danger';

export interface Snapshot {
  /** Linha (1-based) do código em execução. */
  line: number;
  title: string;
  /** Narração do passo (marcação Inline). */
  text: string;
  tone: Tone;
  frames: Frame[];
  heap: HeapBlock[];
  statics: Slot[];
  residue: Residue[];
  /** Stack pointer: menor endereço em uso na stack. */
  sp: number;
  /** Erros de memória ocorridos NESTE passo. */
  faults: Fault[];
  stats: { stackBytes: number; heapLiveBytes: number; allocations: number; frees: number; leakedBlocks: number };
  /** O programa terminou. */
  ended: boolean;
}

export const STACK_TOP = 0x7ff0;
export const HEAP_BASE = 0x2000;
export const STATIC_BASE = 0x0400;
const HEAP_GRANULARITY = 16;

const SIZES: Record<string, number> = { int: 4, 'int*': 8 };

function sizeOf(type: string): number {
  const size = SIZES[type];
  if (!size) throw new Error(`Tipo sem tamanho definido na simulação: ${type}`);
  return size;
}

/* ------------------------------------------------------------------ */
/* Consultas sobre uma fotografia                                      */
/* ------------------------------------------------------------------ */

export type PointerStatus =
  | { status: 'null' }
  | { status: 'valid'; region: 'stack' | 'heap' | 'static'; target: string }
  | { status: 'dangling'; reason: 'dead-frame' | 'freed-block' | 'reused'; detail: string };

function liveSlots(snap: Pick<Snapshot, 'frames' | 'statics'>): { slot: Slot; owner: string; region: 'stack' | 'static' }[] {
  const out: { slot: Slot; owner: string; region: 'stack' | 'static' }[] = [];
  for (const frame of snap.frames) for (const slot of frame.slots) out.push({ slot, owner: frame.fn, region: 'stack' });
  for (const slot of snap.statics) out.push({ slot, owner: 'static', region: 'static' });
  return out;
}

/**
 * Um ponteiro não sabe se o alvo ainda existe. A simulação sabe — e é isso que
 * esta função calcula: o objeto para o qual o ponteiro foi criado ainda vive?
 */
export function pointerStatus(snap: Snapshot, val: Val): PointerStatus | null {
  if (val.t !== 'ptr') return null;
  if (val.addr === null) return { status: 'null' };
  const addr = val.addr;

  for (const { slot, owner, region } of liveSlots(snap)) {
    if (slot.addr !== addr) continue;
    if (slot.id === val.objId) return { status: 'valid', region, target: region === 'static' ? slot.name : `${slot.name} de ${owner}()` };
    return { status: 'dangling', reason: 'reused', detail: `o endereço agora pertence a ${slot.name}, de ${owner}()` };
  }
  for (const block of snap.heap) {
    if (block.addr !== addr) continue;
    if (block.state === 'live' && block.id === val.objId) return { status: 'valid', region: 'heap', target: `bloco em ${hex(addr)}` };
    if (block.state === 'live') return { status: 'dangling', reason: 'reused', detail: 'o bloco foi liberado e o endereço já foi entregue a outro objeto' };
    return { status: 'dangling', reason: 'freed-block', detail: 'o bloco apontado já foi liberado' };
  }
  const dead = snap.residue.find((r) => r.addr === addr);
  return {
    status: 'dangling',
    reason: 'dead-frame',
    detail: dead ? `aponta para onde vivia ${dead.from}, cujo frame já retornou` : 'aponta para um frame que já retornou',
  };
}

/** Nomes dos ponteiros (vivos) cujo valor é este endereço. */
export function pointedBy(snap: Snapshot, addr: number): string[] {
  const names: string[] = [];
  for (const { slot } of liveSlots(snap)) {
    if (slot.alive && slot.value.t === 'ptr' && slot.value.addr === addr) names.push(slot.name);
  }
  return names;
}

/* ------------------------------------------------------------------ */
/* A máquina                                                           */
/* ------------------------------------------------------------------ */

export class Machine {
  private uid = 1;
  private frames: Frame[] = [];
  private heap: HeapBlock[] = [];
  private statics: Slot[] = [];
  private residue: Residue[] = [];
  private sp = STACK_TOP;
  private heapTop = HEAP_BASE;
  private staticTop = STATIC_BASE;
  private allocations = 0;
  private frees = 0;
  private pendingFaults: Fault[] = [];
  private touched = new Set<number>();
  private ended = false;
  private hadFault = false;
  readonly snapshots: Snapshot[] = [];

  private get top(): Frame {
    const frame = this.frames[this.frames.length - 1];
    if (!frame) throw new Error('Nenhum frame na stack');
    return frame;
  }

  private fault(kind: FaultKind, text: string) {
    if (kind !== 'leak') this.hadFault = true;
    this.pendingFaults.push({ kind, text });
  }

  /* ---------- stack ---------- */

  private reserve(frame: Frame, name: string, type: string, size: number, role: SlotRole, value: Val, alive: boolean): Slot {
    this.sp -= size;
    this.sp -= this.sp % size; // alinhamento: o endereço é múltiplo do tamanho
    const addr = this.sp;
    const old = this.residue.find((r) => r.addr === addr && r.size === size);
    this.residue = this.residue.filter((r) => r.addr + r.size <= addr || r.addr >= addr + size);
    const initial: Val = value.t === 'uninit' && old?.value.t === 'int' ? { t: 'uninit', stale: old.value.v } : value;
    const slot: Slot = { id: this.uid++, name, type, addr, size, value: initial, role, alive, changed: false };
    frame.slots.push(slot);
    this.touched.add(slot.id);
    return slot;
  }

  /**
   * Chama uma função: empilha um frame com endereço de retorno, parâmetros e
   * TODO o espaço dos locais de uma vez — como um compilador real faz ao
   * ajustar o stack pointer na entrada da função.
   */
  call(fn: string, opts: { params?: [name: string, type: string, value: Val][]; locals?: [name: string, type: string][]; returnTo?: string } = {}) {
    const frame: Frame = { id: this.uid++, fn, base: this.sp, slots: [] };
    this.frames.push(frame);
    if (opts.returnTo) this.reserve(frame, 'retorno', 'endereço', 8, 'return', { t: 'code', label: opts.returnTo }, true);
    for (const [name, type, value] of opts.params ?? []) this.reserve(frame, name, type, sizeOf(type), 'param', value, true);
    for (const [name, type] of opts.locals ?? []) this.reserve(frame, name, type, sizeOf(type), 'local', { t: 'uninit' }, false);
  }

  /** Retorna da função atual: o stack pointer volta; os bytes ficam onde estavam. */
  ret() {
    const frame = this.frames.pop();
    if (!frame) throw new Error('ret() sem frame');
    for (const slot of frame.slots) {
      if (slot.role === 'return') continue;
      this.residue.push({ addr: slot.addr, size: slot.size, value: slot.value, from: `${slot.name} de ${frame.fn}()` });
    }
    this.sp = frame.base;
  }

  private find(name: string): Slot {
    const slot = this.top.slots.find((s) => s.name === name) ?? this.statics.find((s) => s.name === name);
    if (!slot) throw new Error(`Variável desconhecida: ${name}`);
    return slot;
  }

  /** A execução chegou à declaração: o lifetime do local começa. Sem valor, ele fica indeterminado. */
  declare(name: string, value?: Val) {
    const slot = this.find(name);
    slot.alive = true;
    if (value) slot.value = value;
    this.touched.add(slot.id);
  }

  set(name: string, value: Val) {
    const slot = this.find(name);
    slot.value = value;
    this.touched.add(slot.id);
  }

  get(name: string): Val {
    return this.find(name).value;
  }

  /** `&nome`: o endereço de uma variável. */
  addressOf(name: string): Val {
    const slot = this.find(name);
    return { t: 'ptr', addr: slot.addr, objId: slot.id };
  }

  /* ---------- região estática ---------- */

  static(name: string, value: Val, scopeNote: string) {
    const size = 4;
    const slot: Slot = { id: this.uid++, name, type: 'int', addr: this.staticTop, size, value, role: 'local', alive: true, changed: false, scopeNote };
    this.staticTop += size;
    this.statics.push(slot);
    this.touched.add(slot.id);
  }

  /* ---------- heap ---------- */

  /** `new T(valor)`: first-fit sobre os blocos liberados; senão, cresce o heap. */
  alloc(type: string, value: Val): Val {
    const requested = sizeOf(type);
    const size = Math.ceil(requested / HEAP_GRANULARITY) * HEAP_GRANULARITY;
    this.allocations += 1;
    const reusable = this.heap
      .filter((b) => b.state === 'freed' && b.size >= size)
      .sort((a, b) => a.addr - b.addr)[0];
    let addr: number;
    if (reusable) {
      addr = reusable.addr;
      this.heap = this.heap.filter((b) => b !== reusable);
    } else {
      addr = this.heapTop;
      this.heapTop += size;
    }
    const block: HeapBlock = { id: this.uid++, addr, requested, size, type, value, state: 'live', reachable: true, changed: false };
    this.heap.push(block);
    this.heap.sort((a, b) => a.addr - b.addr);
    this.touched.add(block.id);
    return { t: 'ptr', addr, objId: block.id };
  }

  /** `delete p`: o allocator só conhece o ENDEREÇO — não sabe para qual objeto o ponteiro foi criado. */
  free(ptrName: string) {
    const ptr = this.get(ptrName);
    if (ptr.t !== 'ptr') throw new Error(`${ptrName} não é ponteiro`);
    if (ptr.addr === null) return; // delete de nullptr é permitido e não faz nada
    const block = this.heap.find((b) => b.addr === ptr.addr);
    if (!block) {
      this.fault('invalid-free', `\`delete ${ptrName}\`: o endereço ${hex(ptr.addr)} não veio de \`new\`. Comportamento indefinido.`);
      return;
    }
    this.touched.add(block.id);
    if (block.state === 'freed') {
      this.fault('double-free', `\`delete ${ptrName}\`: o bloco em ${hex(block.addr)} já tinha sido liberado. Double free: comportamento indefinido — na prática, corrompe as estruturas internas do allocator ou aborta o programa.`);
      return;
    }
    if (block.id !== ptr.objId) {
      this.fault('dangling-free', `\`delete ${ptrName}\`: \`${ptrName}\` é dangling, mas o endereço ${hex(block.addr)} hoje pertence a outro objeto vivo — que acaba de ser destruído por engano.`);
    }
    block.state = 'freed';
    this.frees += 1;
  }

  /* ---------- acesso por ponteiro ---------- */

  private resolve(ptrName: string, write: boolean): { read: () => Val; write: (v: Val) => void } | null {
    const ptr = this.get(ptrName);
    if (ptr.t !== 'ptr') throw new Error(`${ptrName} não é ponteiro`);
    if (ptr.addr === null) {
      this.fault('null-deref', `\`*${ptrName}\`: desreferenciar nullptr é comportamento indefinido; em um sistema desktop, quase sempre um crash imediato.`);
      return null;
    }
    const addr = ptr.addr;
    const verb = write ? 'escreveu em' : 'leu de';

    for (const frame of this.frames) {
      const slot = frame.slots.find((s) => s.addr === addr);
      if (!slot) continue;
      if (slot.id !== ptr.objId) {
        this.fault(
          write ? 'corruption' : 'dangling-read',
          `\`*${ptrName}\` ${verb} ${hex(addr)}, que agora é \`${slot.name}\` de ${frame.fn}(). O objeto original morreu quando seu frame retornou.`,
        );
      }
      return { read: () => slot.value, write: (v) => ((slot.value = v), void this.touched.add(slot.id)) };
    }
    const stat = this.statics.find((s) => s.addr === addr);
    if (stat) return { read: () => stat.value, write: (v) => ((stat.value = v), void this.touched.add(stat.id)) };

    const block = this.heap.find((b) => b.addr === addr);
    if (block) {
      if (block.state === 'freed') {
        this.fault('use-after-free', `\`*${ptrName}\` ${verb} ${hex(addr)}, um bloco já liberado. Use-after-free: comportamento indefinido.`);
      } else if (block.id !== ptr.objId) {
        this.fault(
          write ? 'corruption' : 'use-after-free',
          `\`*${ptrName}\` ${verb} ${hex(addr)}. O bloco original foi liberado e o allocator entregou o mesmo endereço a outro objeto${write ? ' — que acaba de ser corrompido' : ''}.`,
        );
      }
      return { read: () => block.value, write: (v) => ((block.value = v), void this.touched.add(block.id)) };
    }

    const dead = this.residue.find((r) => r.addr === addr);
    this.fault(
      write ? 'dangling-write' : 'dangling-read',
      `\`*${ptrName}\` ${verb} ${hex(addr)}, memória de um frame que já retornou${dead ? ` (onde vivia ${dead.from})` : ''}. Comportamento indefinido — os bytes antigos ainda estão lá, por isso “parece funcionar”.`,
    );
    return {
      read: () => dead?.value ?? { t: 'uninit' },
      write: (v) => {
        if (dead) dead.value = v;
      },
    };
  }

  /** `*p` (leitura). */
  load(ptrName: string): Val {
    return this.resolve(ptrName, false)?.read() ?? { t: 'uninit' };
  }

  /** `*p = valor`. */
  store(ptrName: string, value: Val) {
    this.resolve(ptrName, true)?.write(value);
  }

  /* ---------- fotografia ---------- */

  private isReachable(block: HeapBlock): boolean {
    const holds = (v: Val) => v.t === 'ptr' && v.addr === block.addr && v.objId === block.id;
    return (
      this.frames.some((f) => f.slots.some((s) => s.alive && holds(s.value))) ||
      this.statics.some((s) => holds(s.value)) ||
      this.heap.some((b) => b.state === 'live' && b !== block && holds(b.value))
    );
  }

  step(line: number, title: string, text: string, tone?: Tone) {
    const heap = this.heap.map((b) => ({ ...b, reachable: b.state === 'live' ? this.isReachable(b) : false, changed: this.touched.has(b.id) }));
    const faults = this.pendingFaults;
    const snapshot: Snapshot = {
      line,
      title,
      text,
      tone: tone ?? (faults.length ? 'danger' : 'neutral'),
      frames: this.frames.map((f) => ({ ...f, slots: f.slots.map((s) => ({ ...s, changed: this.touched.has(s.id) })) })),
      heap,
      statics: this.statics.map((s) => ({ ...s, changed: this.touched.has(s.id) })),
      residue: this.residue.map((r) => ({ ...r })),
      sp: this.sp,
      faults,
      stats: {
        stackBytes: STACK_TOP - this.sp,
        heapLiveBytes: heap.filter((b) => b.state === 'live').reduce((sum, b) => sum + b.size, 0),
        allocations: this.allocations,
        frees: this.frees,
        leakedBlocks: heap.filter((b) => b.state === 'live' && !b.reachable).length,
      },
      ended: this.ended,
    };
    this.snapshots.push(snapshot);
    this.pendingFaults = [];
    this.touched = new Set();
  }

  /** `main` retorna: o processo termina. Todo bloco ainda vivo é um leak. */
  exit(line: number, okText: string) {
    this.ret();
    this.ended = true;
    const leaked = this.heap.filter((b) => b.state === 'live');
    if (leaked.length) {
      const bytes = leaked.reduce((sum, b) => sum + b.requested, 0);
      this.fault('leak', `${leaked.length} bloco${leaked.length > 1 ? 's' : ''} (${bytes} bytes pedidos) nunca ${leaked.length > 1 ? 'foram liberados' : 'foi liberado'}. Memory leak.`);
      this.step(line, 'Fim do programa — com vazamento', `${okText} O sistema operacional recupera a memória do processo ao encerrar, mas em um jogo que roda por horas cada vazamento se acumula até faltar memória.`, 'danger');
    } else if (this.hadFault) {
      this.step(line, 'Fim do programa — depois de comportamento indefinido', `${okText} Nesta simulação o programa chegou ao fim; em uma execução real, a partir do primeiro erro nada mais é garantido.`, 'warn');
    } else {
      this.step(line, 'Fim do programa', `${okText} Stack vazia, nenhum bloco vivo no heap.`, 'ok');
    }
  }
}

/* ------------------------------------------------------------------ */
/* Cenários                                                            */
/* ------------------------------------------------------------------ */

export type ScenarioId = 'frames' | 'new-delete' | 'leak' | 'dangling-stack' | 'use-after-free' | 'static';

export interface Scenario {
  id: ScenarioId;
  title: string;
  /** O que o aluno deve tentar prever antes de avançar. */
  question: string;
  code: string[];
  snapshots: Snapshot[];
}

function build(id: ScenarioId, title: string, question: string, source: string, script: (m: Machine) => void): Scenario {
  const machine = new Machine();
  script(machine);
  return { id, title, question, code: source.split('\n'), snapshots: machine.snapshots };
}

/* ---------- (a) frames ---------- */

const framesSource = `int armor(int raw) {
    int reduced = raw - 5;
    return reduced;
}

int strike(int base) {
    int doubled = base * 2;
    int result = armor(doubled);
    return result;
}

int main() {
    int a = strike(10);
    int b = strike(20);
    return a + b;
}`;

function strikeCall(m: Machine, base: number, target: 'a' | 'b', callLine: number, second: boolean) {
  m.step(callLine, `main chama strike(${base})`, `Para inicializar \`${target}\`, é preciso primeiro executar \`strike(${base})\`. O storage de \`${target}\` já existe no frame de main; seu lifetime ainda não começou.`);
  m.call('strike', { returnTo: `main, linha ${callLine}`, params: [['base', 'int', int(base)]], locals: [['doubled', 'int'], ['result', 'int']] });
  m.step(
    6,
    second ? 'Novo frame de strike — nos mesmos endereços' : 'Um frame novo é empilhado',
    second
      ? 'Compare os endereços com os da primeira chamada: são os mesmos. E os locais ainda não inicializados mostram, entre parênteses, os bytes que a chamada anterior deixou. Ler um deles agora seria ler lixo.'
      : 'Chamar uma função custa pouco: guardar o endereço de retorno e subtrair do stack pointer o tamanho do frame. Parâmetros e locais ganham storage de uma vez — mas `doubled` e `result` ainda não têm valor.',
    'info',
  );
  m.declare('doubled', int(base * 2));
  m.step(7, 'O lifetime de doubled começa', `A execução chegou à declaração: \`doubled\` passa a valer ${base * 2}.`);
  m.call('armor', { returnTo: 'strike, linha 8', params: [['raw', 'int', int(base * 2)]], locals: [['reduced', 'int']] });
  m.step(1, 'Terceiro frame: armor', 'A stack cresceu de novo, para endereços menores. Os frames de main e strike continuam intactos embaixo, esperando.', 'info');
  m.declare('reduced', int(base * 2 - 5));
  m.step(2, 'reduced é calculado', `\`reduced\` = ${base * 2} − 5 = ${base * 2 - 5}.`);
  m.step(3, 'return reduced', `O valor ${base * 2 - 5} é copiado para o registrador de retorno (em x86-64, \`eax\`). É uma cópia do valor — não um endereço.`);
  m.ret();
  m.step(4, 'armor retorna: o frame some, os bytes ficam', 'Retornar é somar ao stack pointer. Nada é apagado: os bytes de `raw` e `reduced` continuam abaixo do stack pointer, em memória que já não pertence a ninguém.', 'warn');
  m.declare('result', int(base * 2 - 5));
  m.step(8, 'result recebe o valor retornado', `O valor que viajou no registrador é guardado em \`result\`.`);
  m.step(9, 'return result', 'Mesma coisa, um nível acima.');
  m.ret();
  m.step(10, 'strike retorna', 'O stack pointer volta para onde estava antes da chamada. O frame de main é de novo o topo.');
  m.declare(target, int(base * 2 - 5));
  m.step(callLine, `O lifetime de ${target} começa`, `O valor retornado é copiado para \`${target}\`, que passa a valer ${base * 2 - 5}. O frame de strike já não existe; o valor sobreviveu porque foi copiado.`);
}

const frames = build(
  'frames',
  'Chamadas e frames',
  'strike é chamada duas vezes. Os locais da segunda chamada ocupam endereços novos ou os mesmos da primeira?',
  framesSource,
  (m) => {
    m.call('main', { locals: [['a', 'int'], ['b', 'int']] });
    m.step(12, 'main recebe seu frame', 'A stack da thread já foi reservada pelo sistema operacional. Ao entrar em `main`, o stack pointer desce o suficiente para os dois locais. Eles têm storage, mas ainda não têm valor.', 'info');
    strikeCall(m, 10, 'a', 13, false);
    strikeCall(m, 20, 'b', 14, true);
    m.step(15, 'return a + b', 'main devolve 15 + 35 = 50 ao sistema operacional.');
    m.exit(16, 'Três funções, cinco chamadas, zero alocações: toda a memória foi gerenciada só com o stack pointer.');
  },
);

/* ---------- (b) new / delete ---------- */

const newDeleteSource = `int main() {
    int local = 7;
    int* hp = new int(100);
    *hp = *hp - 30;
    delete hp;
    hp = nullptr;
    return local;
}`;

const newDelete = build(
  'new-delete',
  'new e delete',
  'Depois de `delete hp`, o que a variável `hp` guarda?',
  newDeleteSource,
  (m) => {
    m.call('main', { locals: [['local', 'int'], ['hp', 'int*']] });
    m.step(1, 'main começa', 'Dois locais: um `int` (4 bytes) e um ponteiro para `int` (8 bytes em 64 bits). Ambos vivem na stack.', 'info');
    m.declare('local', int(7));
    m.step(2, 'local = 7', 'Storage automático: vive no frame de main.');
    m.declare('hp', m.alloc('int', int(100)));
    m.step(3, 'new int(100)', '`new` pede ao allocator um bloco para um `int`, constrói o valor 100 nele e devolve o **endereço**. O `int` vive no heap; o ponteiro `hp`, que guarda o endereço, vive na stack. São dois objetos, em dois lugares.', 'info');
    const current = m.load('hp');
    m.store('hp', int((current.t === 'int' ? current.v : 0) - 30));
    m.step(4, '*hp = *hp - 30', '`*hp` significa “o objeto no endereço guardado em hp”. O valor no heap passa de 100 para 70; `hp` em si não muda.');
    m.free('hp');
    m.step(5, 'delete hp', 'O lifetime do `int` termina e o bloco volta para o allocator. Mas `delete` não altera a variável `hp`: ela continua guardando o mesmo endereço, agora de memória que não é mais sua. `hp` é um dangling pointer.', 'warn');
    m.set('hp', nullPtr);
    m.step(6, 'hp = nullptr', 'Anular o ponteiro não é exigido pela linguagem; é uma defesa. Um acesso acidental a `nullptr` falha de forma imediata e reconhecível, em vez de corromper memória em silêncio.', 'ok');
    m.step(7, 'return local', 'Cada `new` teve exatamente um `delete`.');
    m.exit(8, 'Uma alocação, uma liberação.');
  },
);

/* ---------- (c) leak ---------- */

const leakSource = `void spawnWave(int count) {
    int* enemies = new int(count);
    *enemies = count * 2;
}

int main() {
    spawnWave(3);
    spawnWave(4);
    int* score = new int(0);
    score = new int(50);
    delete score;
    return 0;
}`;

function spawnWave(m: Machine, count: number, callLine: number, first: boolean) {
  m.call('spawnWave', { returnTo: `main, linha ${callLine}`, params: [['count', 'int', int(count)]], locals: [['enemies', 'int*']] });
  m.step(1, `spawnWave(${count})`, 'Frame novo, com o parâmetro e storage para o ponteiro `enemies`.', 'info');
  m.declare('enemies', m.alloc('int', int(count)));
  m.step(2, 'new int(count)', 'Um bloco no heap; o único lugar do programa que conhece seu endereço é o local `enemies`.');
  m.store('enemies', int(count * 2));
  m.step(3, '*enemies = count * 2', 'Escrita no heap através do ponteiro.');
  m.ret();
  m.step(
    4,
    first ? 'spawnWave retorna — e o bloco fica órfão' : 'Segundo vazamento',
    first
      ? 'O ponteiro `enemies` tinha storage automático e morreu com o frame. O bloco no heap tem storage dinâmico: ninguém o liberou, então continua vivo. Mas nenhuma variável guarda mais o seu endereço — é impossível liberá-lo. Isso é um memory leak.'
      : 'Cada chamada deixa um bloco inalcançável. Em um jogo, uma função assim chamada a cada frame consome memória sem parar.',
    'danger',
  );
}

const leak = build(
  'leak',
  'Leak',
  'Quantos blocos do heap continuam vivos quando main termina?',
  leakSource,
  (m) => {
    m.call('main', { locals: [['score', 'int*']] });
    m.step(6, 'main começa', 'Um único local: o ponteiro `score`, ainda sem valor.', 'info');
    spawnWave(m, 3, 7, true);
    spawnWave(m, 4, 8, false);
    m.declare('score', m.alloc('int', int(0)));
    m.step(9, 'score = new int(0)', 'Terceiro bloco. Por enquanto alcançável: `score` guarda seu endereço.');
    m.set('score', m.alloc('int', int(50)));
    m.step(10, 'score = new int(50)', 'A atribuição sobrescreveu o **único** ponteiro para o bloco anterior. Não foi preciso sair de escopo nenhum: bastou perder o endereço.', 'danger');
    m.free('score');
    m.step(11, 'delete score', 'Libera o bloco para o qual `score` aponta agora — o de valor 50. Os outros três continuam vivos.');
    m.step(12, 'return 0', 'Quatro `new`, um `delete`.');
    m.exit(13, 'O programa “funcionou”: nenhum crash, resultado correto.');
  },
);

/* ---------- (d) endereço de local ---------- */

const danglingSource = `int* findWeakest() {
    int weakest = 12;
    return &weakest;
}

int rollDice() {
    int roll = 6;
    return roll;
}

int main() {
    int* target = findWeakest();
    int before = *target;
    int dice = rollDice();
    int after = *target;
    return after;
}`;

const danglingStack = build(
  'dangling-stack',
  'Endereço de um local',
  '`before` e `after` leem o mesmo ponteiro, sem que ninguém escreva nele. Terão o mesmo valor?',
  danglingSource,
  (m) => {
    m.call('main', { locals: [['target', 'int*'], ['before', 'int'], ['dice', 'int'], ['after', 'int']] });
    m.step(11, 'main começa', 'Quatro locais com storage reservado.', 'info');
    m.call('findWeakest', { returnTo: 'main, linha 12', locals: [['weakest', 'int']] });
    m.step(1, 'findWeakest()', 'Frame novo, com um local.', 'info');
    m.declare('weakest', int(12));
    m.step(2, 'weakest = 12', 'Anote o endereço de `weakest`: ele vai reaparecer.');
    const address = m.addressOf('weakest');
    m.step(3, 'return &weakest', '`&weakest` é o **endereço** de `weakest`. A função devolve um endereço dentro do próprio frame — que deixa de existir no instante seguinte. Compiladores avisam (GCC: `-Wreturn-local-addr`; MSVC: `C4172`).', 'warn');
    m.ret();
    m.declare('target', address);
    m.step(12, 'target já nasce dangling', 'O frame de findWeakest retornou: o lifetime de `weakest` acabou. `target` guarda o endereço de memória livre da stack, onde os bytes do 12 ainda estão por acaso.', 'danger');
    m.declare('before', m.load('target'));
    m.step(13, 'before = *target → 12', 'A leitura “deu certo”: ninguém passou por aquele endereço desde então. É exatamente esse acaso que faz o bug sobreviver aos testes.');
    m.call('rollDice', { returnTo: 'main, linha 14', locals: [['roll', 'int']] });
    m.step(6, 'rollDice() ocupa o mesmo lugar', 'Outra função, outro frame — empilhado sobre os mesmos endereços que findWeakest usou.', 'info');
    m.declare('roll', int(6));
    m.step(7, 'roll = 6', 'Confira o endereço de `roll`: é o mesmo que `target` guarda. O 12 foi sobrescrito por uma função que não tem nada a ver com inimigos.', 'warn');
    m.ret();
    m.declare('dice', int(6));
    m.step(14, 'rollDice retorna', '`dice` = 6. O frame saiu; o 6 ficou para trás.');
    m.declare('after', m.load('target'));
    m.step(15, 'after = *target → 6', 'Mesmo ponteiro, nenhuma escrita através dele, outro valor. O conteúdo depende de **qual função rodou por último** — por isso o sintoma muda entre builds, plataformas e níveis de otimização.');
    m.step(16, 'return after', 'O programa devolve 6, não 12.');
    m.exit(17, 'Este é só um desfecho possível de comportamento indefinido. O GCC, por exemplo, faz findWeakest devolver `nullptr`, e o programa cai na primeira leitura de `*target`.');
  },
);

/* ---------- (e) use-after-free ---------- */

const uafSource = `int main() {
    int* potion = new int(50);
    int* alias = potion;
    delete potion;
    int* arrow = new int(9);
    *alias = 0;
    int shots = *arrow;
    delete alias;
    delete arrow;
    return shots;
}`;

const useAfterFree = build(
  'use-after-free',
  'Use-after-free',
  'Quanto vale `shots` no final: 9 ou outra coisa?',
  uafSource,
  (m) => {
    m.call('main', { locals: [['potion', 'int*'], ['alias', 'int*'], ['arrow', 'int*'], ['shots', 'int']] });
    m.step(1, 'main começa', 'Três ponteiros e um inteiro, todos na stack.', 'info');
    m.declare('potion', m.alloc('int', int(50)));
    m.step(2, 'potion = new int(50)', 'Um bloco no heap com o valor 50. `potion`, na stack, guarda seu endereço.');
    m.declare('alias', m.get('potion'));
    m.step(3, 'alias = potion', 'Copiar um ponteiro copia o **endereço**, não o objeto. Agora dois ponteiros conhecem o mesmo bloco.');
    m.free('potion');
    m.step(4, 'delete potion', 'O bloco é liberado. Os dois ponteiros ficam dangling ao mesmo tempo — e `alias` não tem como saber.', 'warn');
    m.declare('arrow', m.alloc('int', int(9)));
    m.step(5, 'arrow = new int(9)', 'O allocator procura um bloco livre que sirva e encontra o que acabou de ser devolvido. `arrow` recebe o **mesmo endereço** que `alias` ainda guarda. Reuso imediato é comum em allocators reais (não garantido).', 'warn');
    m.store('alias', int(0));
    m.step(6, '*alias = 0', 'Quem escreveu pensava estar zerando a poção. Escreveu, na verdade, dentro do objeto de `arrow`.');
    m.declare('shots', m.load('arrow'));
    m.step(7, 'shots = *arrow → 0', 'A flecha tinha 9 e agora tem 0. Nenhuma linha que menciona `arrow` alterou esse valor: o defeito está longe do sintoma.');
    m.free('alias');
    m.step(8, 'delete alias', 'O allocator recebe um endereço e libera o que estiver lá.');
    m.free('arrow');
    m.step(9, 'delete arrow', 'O mesmo endereço é liberado de novo.');
    m.step(10, 'return shots', 'O programa devolve 0.');
    m.exit(11, 'Dois `new`, três `delete`.');
  },
);

/* ---------- (f) static ---------- */

const staticSource = `int nextId() {
    static int counter = 0;
    int local = 0;
    counter = counter + 1;
    local = local + 1;
    return counter * 10 + local;
}

int g_wave = 1;

int main() {
    int a = nextId();
    int b = nextId();
    g_wave = g_wave + 1;
    return a + b;
}`;

function nextIdCall(m: Machine, callLine: number, target: 'a' | 'b', call: number) {
  m.call('nextId', { returnTo: `main, linha ${callLine}`, locals: [['local', 'int']] });
  m.step(
    1,
    `nextId() — ${call}ª chamada`,
    call === 1
      ? 'O frame só tem `local`. `counter` é declarada dentro da função, mas **não** vive no frame.'
      : 'Frame novo. `local` volta a ser um objeto novo, sem valor. `counter` continua na região estática, com o valor da chamada anterior.',
    'info',
  );
  m.step(
    2,
    'static int counter = 0',
    call === 1
      ? '`static` em um local troca a storage duration de automática para estática. Com um inicializador constante, o valor 0 já estava lá antes de `main` começar.'
      : 'A inicialização de uma variável estática acontece uma única vez. Esta linha não zera `counter` de novo.',
  );
  m.declare('local', int(0));
  m.step(3, 'local = 0', 'Storage automático: inicializado a cada chamada.');
  m.set('counter', int(call));
  m.step(4, 'counter = counter + 1', `\`counter\` passa a valer ${call}.`);
  m.set('local', int(1));
  m.step(5, 'local = local + 1', '`local` vale 1 — em toda chamada.');
  m.step(6, 'return counter * 10 + local', `A função devolve ${call} × 10 + 1 = ${call * 10 + 1}: uma cópia do valor, não um endereço.`);
  m.ret();
  m.declare(target, int(call * 10 + 1));
  m.step(callLine, `${target} = ${call * 10 + 1}`, 'O frame de nextId foi desempilhado e `local` morreu. `counter` segue viva na região estática.');
}

const staticScenario = build(
  'static',
  'static e globais',
  'nextId() é chamada duas vezes. Quanto valem `a` e `b`?',
  staticSource,
  (m) => {
    m.static('counter', int(0), 'local static de nextId()');
    m.static('g_wave', int(1), 'global');
    m.step(9, 'Antes de main', 'Objetos com storage estático não estão na stack nem no heap: ocupam uma região fixa, reservada quando o executável é carregado. `g_wave` (global) e `counter` (local `static` de nextId) já existem e já têm valor.', 'info');
    m.call('main', { locals: [['a', 'int'], ['b', 'int']] });
    m.step(11, 'main começa', 'Frame de main, com `a` e `b`.', 'info');
    nextIdCall(m, 12, 'a', 1);
    nextIdCall(m, 13, 'b', 2);
    m.set('g_wave', int(2));
    m.step(14, 'g_wave = g_wave + 1', 'Qualquer função pode ler e escrever uma global. Conveniente — e é por isso que estado global dificulta raciocinar sobre o programa.');
    m.step(15, 'return a + b', 'main devolve 11 + 21 = 32.');
    m.exit(16, 'As variáveis estáticas só são destruídas agora, depois de main.');
  },
);

export const scenarios: Scenario[] = [frames, newDelete, leak, danglingStack, useAfterFree, staticScenario];

export const scenarioById = new Map(scenarios.map((s) => [s.id, s]));
