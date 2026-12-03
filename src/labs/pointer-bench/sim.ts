/**
 * Bancada de ponteiros e referências — lógica pura (sem React).
 *
 * Dois modelos independentes:
 *  1. BANCADA: um pequeno programa com `int a`, `int b`, um bloco interno com
 *     `int temp`, um ponteiro `int* p` e uma referência `int& r = a`. O estado
 *     é sempre derivado da lista de operações aplicadas (replay), o que torna
 *     o desfazer exato.
 *  2. CHAMADA: o mesmo argumento passado por valor, referência, const
 *     referência e ponteiro, como uma sequência de passos.
 *
 * Endereços são fictícios e estáveis. Nada aqui executa C++: as regras da
 * linguagem estão codificadas à mão, inclusive os casos de comportamento
 * indefinido, que são REPORTADOS em vez de simulados.
 */

/* ------------------------------------------------------------------ */
/* Bancada                                                             */
/* ------------------------------------------------------------------ */

export type VarName = 'a' | 'b' | 'temp';
export type CellStatus = 'alive' | 'unborn' | 'dead';

export interface Cell {
  name: VarName;
  addr: number;
  value: number;
  status: CellStatus;
  /** Quantas vezes um objeto já foi criado neste endereço. */
  generation: number;
}

export interface PointerCell {
  addr: number;
  target: VarName | null;
  /** Geração do objeto para o qual `p` foi apontado. */
  generation: number;
}

export interface BenchState {
  cells: Record<VarName, Cell>;
  p: PointerCell;
}

export type Op =
  | { t: 'point'; to: VarName | 'r' } // p = &a;
  | { t: 'null' } // p = nullptr;
  | { t: 'write-through' } // *p = 42;
  | { t: 'read-through' } // std::cout << *p;
  | { t: 'ref-assign' } // r = b;
  | { t: 'ref-write' } // r = 7;
  | { t: 'inc'; name: 'a' | 'b' } // a += 1;
  | { t: 'open' } // { int temp = 99;
  | { t: 'close' }; // }

export const WRITE_VALUE = 42;
export const REF_VALUE = 7;
export const TEMP_VALUE = 99;

export const INT_SIZE = 4;
export const POINTER_SIZE = 8;

export function initialState(): BenchState {
  return {
    cells: {
      a: { name: 'a', addr: 0x1000, value: 10, status: 'alive', generation: 1 },
      b: { name: 'b', addr: 0x1004, value: 20, status: 'alive', generation: 1 },
      temp: { name: 'temp', addr: 0x1010, value: 0, status: 'unborn', generation: 0 },
    },
    p: { addr: 0x1008, target: null, generation: 0 },
  };
}

export function hex(addr: number): string {
  return `0x${addr.toString(16)}`;
}

export type PointerStatus = 'null' | 'valid' | 'dangling';

/**
 * `p` está dangling quando o objeto para o qual foi apontado terminou seu
 * lifetime — mesmo que outro objeto já ocupe o mesmo endereço.
 */
export function pointerStatus(state: BenchState): PointerStatus {
  const { target, generation } = state.p;
  if (target === null) return 'null';
  const cell = state.cells[target];
  return cell.status === 'alive' && cell.generation === generation ? 'valid' : 'dangling';
}

/** O endereço foi reutilizado por um objeto mais novo que o apontado por `p`? */
export function addressReused(state: BenchState): boolean {
  const { target, generation } = state.p;
  if (target === null) return false;
  const cell = state.cells[target];
  return cell.status === 'alive' && cell.generation !== generation;
}

export function opCode(op: Op): string {
  switch (op.t) {
    case 'point':
      return `p = &${op.to};`;
    case 'null':
      return 'p = nullptr;';
    case 'write-through':
      return `*p = ${WRITE_VALUE};`;
    case 'read-through':
      return "std::cout << *p << '\\n';";
    case 'ref-assign':
      return 'r = b;';
    case 'ref-write':
      return `r = ${REF_VALUE};`;
    case 'inc':
      return `${op.name} += 1;`;
    case 'open':
      return `{ int temp = ${TEMP_VALUE};`;
    case 'close':
      return '}';
  }
}

/** Motivo pelo qual a operação não pode ser escrita neste ponto do programa, ou null. */
export function unavailable(state: BenchState, op: Op): string | null {
  const blockOpen = state.cells.temp.status === 'alive';
  if (op.t === 'point' && op.to === 'temp' && !blockOpen) return 'temp só existe dentro do bloco: fora dele, o nome nem compila.';
  if (op.t === 'open' && blockOpen) return 'O bloco já está aberto.';
  if (op.t === 'close' && !blockOpen) return 'Não há bloco aberto.';
  return null;
}

export type Tone = 'neutral' | 'info' | 'ok' | 'warn' | 'danger';
export type Touched = VarName | 'p';

export interface BenchEvent {
  op: Op;
  code: string;
  tone: Tone;
  title: string;
  text: string;
  /** Células cujo conteúdo ou estado mudou neste passo. */
  changed: Touched[];
  /** A operação tem comportamento indefinido; o estado não foi alterado. */
  ub: boolean;
  /** Valor lido por `*p`, quando a leitura é válida. */
  read?: number;
}

function clone(state: BenchState): BenchState {
  return {
    cells: { a: { ...state.cells.a }, b: { ...state.cells.b }, temp: { ...state.cells.temp } },
    p: { ...state.p },
  };
}

function aliasNote(target: VarName): string {
  return target === 'a' ? ' Como r é outro nome de a, r também passa a ler esse valor.' : '';
}

function ubThrough(state: BenchState, op: Op, action: 'escrever' | 'ler'): BenchEvent {
  const status = pointerStatus(state);
  const code = opCode(op);
  if (status === 'null') {
    return {
      op,
      code,
      tone: 'danger',
      title: 'Comportamento indefinido: desreferência de ponteiro nulo',
      text: `p vale nullptr: não há objeto para ${action}. O padrão não define o que acontece; em PCs e consoles o sistema operacional costuma encerrar o programa com um access violation no endereço 0x0. O laboratório não executou a linha.`,
      changed: [],
      ub: true,
    };
  }
  const reused = addressReused(state);
  return {
    op,
    code,
    tone: 'danger',
    title: 'Comportamento indefinido: ponteiro dangling',
    text: reused
      ? `p guarda ${hex(state.cells.temp.addr)}, o endereço do temp ANTIGO, que já foi destruído. Um temp novo ocupa o mesmo endereço, então na prática a linha iria ${action} o objeto novo e “funcionar” — por acaso. É o pior tipo de bug: passa nos testes e quebra quando o layout da memória muda.`
      : `p ainda guarda ${hex(state.cells.temp.addr)}, mas o objeto que vivia ali foi destruído quando o bloco fechou. O ponteiro não foi avisado. ${action === 'escrever' ? 'Escrever' : 'Ler'} através dele pode corromper outra variável, devolver lixo ou parecer funcionar. O laboratório não executou a linha.`,
    changed: [],
    ub: true,
  };
}

export function applyOp(prev: BenchState, op: Op): { state: BenchState; event: BenchEvent } {
  const blocked = unavailable(prev, op);
  if (blocked) throw new Error(`Operação indisponível: ${blocked}`);
  const state = clone(prev);
  const code = opCode(op);
  const { cells, p } = state;

  switch (op.t) {
    case 'point': {
      const target: VarName = op.to === 'r' ? 'a' : op.to;
      p.target = target;
      p.generation = cells[target].generation;
      const viaRef = op.to === 'r';
      return {
        state,
        event: {
          op,
          code,
          tone: 'info',
          title: viaRef ? 'O endereço de uma referência é o endereço do objeto' : `p passa a guardar o endereço de ${target}`,
          text: viaRef
            ? `r não tem endereço próprio que você consiga observar: &r é exatamente &a (${hex(cells.a.addr)}). p agora aponta para a.`
            : `&${target} produz ${hex(cells[target].addr)}. Esse número foi copiado para dentro de p. Nenhuma variável int mudou: reapontar um ponteiro altera apenas o próprio ponteiro.`,
          changed: ['p'],
          ub: false,
        },
      };
    }
    case 'null':
      p.target = null;
      p.generation = 0;
      return {
        state,
        event: {
          op,
          code,
          tone: 'info',
          title: 'p deixa de apontar',
          text: 'nullptr é o valor “não aponta para nada”. É o único estado inválido que o seu código consegue testar: if (p != nullptr). a e b continuam intactos.',
          changed: ['p'],
          ub: false,
        },
      };
    case 'write-through': {
      if (pointerStatus(prev) !== 'valid') return { state: prev, event: ubThrough(prev, op, 'escrever') };
      const target = p.target as VarName;
      cells[target].value = WRITE_VALUE;
      return {
        state,
        event: {
          op,
          code,
          tone: 'ok',
          title: `Escrita em ${target} através de p`,
          text: `*p segue o endereço guardado em p (${hex(cells[target].addr)}) e escreve ${WRITE_VALUE} lá. A linha não menciona ${target}, mas é ${target} que muda.${aliasNote(target)}`,
          changed: [target],
          ub: false,
        },
      };
    }
    case 'read-through': {
      if (pointerStatus(prev) !== 'valid') return { state: prev, event: ubThrough(prev, op, 'ler') };
      const target = p.target as VarName;
      return {
        state,
        event: {
          op,
          code,
          tone: 'ok',
          title: `Leitura de ${target} através de p: ${cells[target].value}`,
          text: `*p carrega o valor que está no endereço ${hex(cells[target].addr)}. Se ${target} mudar depois, a próxima leitura de *p verá o valor novo: p guarda ONDE, não O QUÊ.`,
          changed: [],
          ub: false,
          read: cells[target].value,
        },
      };
    }
    case 'ref-assign':
      cells.a.value = cells.b.value;
      return {
        state,
        event: {
          op,
          code,
          tone: 'warn',
          title: 'r = b não reaponta r: copia o valor de b para a',
          text: `Uma referência não pode ser reassentada. r continua sendo outro nome de a; a atribuição escreveu ${cells.b.value} em a. b não foi tocado e não ganhou nenhum vínculo com r — altere b e veja que a não acompanha.`,
          changed: ['a'],
          ub: false,
        },
      };
    case 'ref-write':
      cells.a.value = REF_VALUE;
      return {
        state,
        event: {
          op,
          code,
          tone: 'ok',
          title: 'Escrita em a através de r',
          text: `r é a. Escrever em r é escrever em a, sem nenhuma sintaxe de indireção: nem *, nem ->.${pointerStatus(state) === 'valid' && p.target === 'a' ? ' Como p aponta para a, *p também lê o valor novo.' : ''}`,
          changed: ['a'],
          ub: false,
        },
      };
    case 'inc': {
      cells[op.name].value += 1;
      const seenBy: string[] = [];
      if (op.name === 'a') seenBy.push('r');
      if (pointerStatus(state) === 'valid' && p.target === op.name) seenBy.push('*p');
      return {
        state,
        event: {
          op,
          code,
          tone: 'neutral',
          title: `${op.name} vale ${cells[op.name].value}`,
          text: seenBy.length
            ? `A variável mudou diretamente. ${seenBy.join(' e ')} ${seenBy.length > 1 ? 'enxergam' : 'enxerga'} o valor novo, porque ${seenBy.length > 1 ? 'são caminhos' : 'é um caminho'} para o mesmo objeto, não ${seenBy.length > 1 ? 'cópias' : 'uma cópia'}.`
            : `A variável mudou diretamente. Nem p nem r dão acesso a ${op.name} agora.`,
          changed: [op.name],
          ub: false,
        },
      };
    }
    case 'open': {
      const reusing = cells.temp.generation > 0;
      cells.temp.status = 'alive';
      cells.temp.value = TEMP_VALUE;
      cells.temp.generation += 1;
      const stale = p.target === 'temp';
      return {
        state,
        event: {
          op,
          code,
          tone: stale ? 'warn' : 'neutral',
          title: reusing ? 'Um temp novo nasce no mesmo endereço' : 'temp passa a existir',
          text: stale
            ? `O bloco reabriu e o novo temp ocupa ${hex(cells.temp.addr)} — o mesmo endereço que p ainda guarda. p NÃO voltou a ser válido: ele apontava para o objeto anterior, que morreu. O número coincide; o objeto, não.`
            : `Uma variável automática começa a viver quando a execução passa pela sua declaração. temp está em ${hex(cells.temp.addr)} e só pode ser nomeada dentro do bloco.`,
          changed: ['temp'],
          ub: false,
        },
      };
    }
    case 'close': {
      cells.temp.status = 'dead';
      const dangling = p.target === 'temp';
      return {
        state,
        event: {
          op,
          code,
          tone: dangling ? 'danger' : 'neutral',
          title: dangling ? 'temp foi destruída — e p ficou dangling' : 'temp foi destruída',
          text: dangling
            ? `O lifetime de temp terminou no fim do bloco. p continua guardando ${hex(cells.temp.addr)}: nada no ponteiro mudou, nada o avisou, e nenhum teste (p != nullptr) distingue este estado de um ponteiro válido.`
            : 'O lifetime de temp terminou no fim do bloco. Nenhum ponteiro apontava para ela, então nada ficou pendurado.',
          changed: ['temp'],
          ub: false,
        },
      };
    }
  }
}

export interface BenchRun {
  state: BenchState;
  events: BenchEvent[];
}

/** Estado e eventos resultantes de aplicar `ops` ao programa inicial. */
export function replay(ops: Op[]): BenchRun {
  let state = initialState();
  const events: BenchEvent[] = [];
  for (const op of ops) {
    const next = applyOp(state, op);
    state = next.state;
    events.push(next.event);
  }
  return { state, events };
}

export const PREAMBLE = ['int a = 10;', 'int b = 20;', 'int* p = nullptr;', 'int& r = a;', ''];

export interface Listing {
  code: string;
  /** Linha (1-based) da última operação, ou null. */
  lastLine: number | null;
  /** Linhas com comportamento indefinido. */
  ubLines: number[];
}

/** O programa C++ equivalente às operações aplicadas até agora. */
export function listing(events: BenchEvent[]): Listing {
  const lines = [...PREAMBLE];
  const ubLines: number[] = [];
  let depth = 0;
  for (const event of events) {
    if (event.op.t === 'close') depth = Math.max(0, depth - 1);
    const indent = '    '.repeat(depth);
    let text = `${indent}${event.code}`;
    if (event.ub) text += '   // comportamento indefinido';
    else if (event.read !== undefined) text += `   // imprime ${event.read}`;
    lines.push(text);
    if (event.ub) ubLines.push(lines.length);
    if (event.op.t === 'open') depth += 1;
  }
  return { code: lines.join('\n'), lastLine: events.length ? lines.length : null, ubLines };
}

/* ------------------------------------------------------------------ */
/* Chamada de função                                                   */
/* ------------------------------------------------------------------ */

export type PassMode = 'value' | 'reference' | 'const-reference' | 'pointer';

export interface CallConfig {
  mode: PassMode;
  /** Só no modo ponteiro: o chamador passa nullptr. */
  passNull: boolean;
}

export const HERO_HEALTH = 100;
export const POISON = 10;
/** sizeof(Character): quatro int de 4 bytes, sem padding. */
export const CHARACTER_SIZE = 16;
export const HERO_ADDR = 0x2000;
export const PARAM_ADDR = 0x1fc0;

export type Frame =
  | { kind: 'copy'; health: number; bytes: number }
  | { kind: 'alias'; readonly: boolean; bytes: number }
  | { kind: 'pointer'; target: 'hero' | null; bytes: number };

export interface CallStep {
  /** Linha (1-based) de `callCode` em foco. */
  line: number;
  title: string;
  text: string;
  tone: Tone;
  /** hero.health neste passo. */
  hero: number;
  /** Frame de applyPoison, se existir neste passo. */
  frame: Frame | null;
  error?: { kind: 'compile' | 'runtime'; message: string };
}

const STRUCT_LINE = 'struct Character { int health; int stamina; int mana; int level; };';

export function callCode(cfg: CallConfig): string {
  const main = (arg: string) => ['int main() {', '    Character hero{ 100, 50, 30, 1 };', `    applyPoison(${arg});`, '    // hero.health == ?', '}'];
  switch (cfg.mode) {
    case 'value':
      return [STRUCT_LINE, '', 'void applyPoison(Character c) {', '    c.health -= 10;', '}', '', ...main('hero')].join('\n');
    case 'reference':
      return [STRUCT_LINE, '', 'void applyPoison(Character& c) {', '    c.health -= 10;', '}', '', ...main('hero')].join('\n');
    case 'const-reference':
      return [
        STRUCT_LINE,
        '',
        'void applyPoison(const Character& c) {',
        '    int after = c.health - 10;   // ler: permitido',
        '    c.health = after;            // escrever: recusado',
        '}',
        '',
        ...main('hero'),
      ].join('\n');
    case 'pointer':
      return [STRUCT_LINE, '', 'void applyPoison(Character* c) {', '    c->health -= 10;', '}', '', ...main(cfg.passNull ? 'nullptr' : '&hero')].join('\n');
  }
}

export function callTrace(cfg: CallConfig): CallStep[] {
  if (cfg.mode === 'const-reference') {
    return [
      {
        line: 4,
        title: 'Ler através de const& é permitido',
        text: 'c é outro nome para o hero do chamador, visto como somente leitura. Ler c.health não copia o objeto: custa o mesmo que acessar hero diretamente por um endereço.',
        tone: 'info',
        hero: HERO_HEALTH,
        frame: null,
      },
      {
        line: 5,
        title: 'O compilador recusa a escrita — o programa nem chega a existir',
        text: 'const Character& é uma promessa verificada em tempo de compilação: por este caminho, o objeto não muda. É a forma padrão de receber um objeto grande que a função só vai ler. Note que a promessa é sobre o CAMINHO c, não sobre hero: o chamador ainda pode alterá-lo.',
        tone: 'danger',
        hero: HERO_HEALTH,
        frame: null,
        error: { kind: 'compile', message: "error: assignment of member 'Character::health' in read-only object" },
      },
    ];
  }

  const before: CallStep = {
    line: 8,
    title: 'Antes da chamada',
    text: `hero vive no frame de main, em ${hex(HERO_ADDR)}, e ocupa ${CHARACTER_SIZE} bytes. A pergunta: depois de applyPoison, quanto vale hero.health?`,
    tone: 'neutral',
    hero: HERO_HEALTH,
    frame: null,
  };

  if (cfg.mode === 'value') {
    return [
      before,
      {
        line: 3,
        title: 'A chamada copia o objeto inteiro',
        text: `O parâmetro c é um Character novo, construído como cópia de hero dentro do frame de applyPoison: ${CHARACTER_SIZE} bytes copiados. A partir daqui existem dois objetos, sem vínculo entre si.`,
        tone: 'info',
        hero: HERO_HEALTH,
        frame: { kind: 'copy', health: HERO_HEALTH, bytes: CHARACTER_SIZE },
      },
      {
        line: 4,
        title: 'A função altera a cópia',
        text: 'c.health cai para 90. hero, no frame de main, continua com 100: a função nunca teve como alcançá-lo.',
        tone: 'warn',
        hero: HERO_HEALTH,
        frame: { kind: 'copy', health: HERO_HEALTH - POISON, bytes: CHARACTER_SIZE },
      },
      {
        line: 10,
        title: 'O frame some — e a alteração some com ele',
        text: 'Ao retornar, c é destruído junto com o frame. O chamador vê hero.health == 100. Em TypeScript, o mesmo código teria alterado o objeto; em C++, passar por valor é pedir uma cópia.',
        tone: 'warn',
        hero: HERO_HEALTH,
        frame: null,
      },
    ];
  }

  if (cfg.mode === 'reference') {
    return [
      before,
      {
        line: 3,
        title: 'A chamada liga c ao objeto do chamador',
        text: `Nenhum Character é criado. c passa a ser outro nome para hero. Na prática, o que viaja para a função é o endereço de hero (${POINTER_SIZE} bytes em x86-64) — mas a linguagem não expõe esse endereço: você usa c como se fosse o objeto.`,
        tone: 'info',
        hero: HERO_HEALTH,
        frame: { kind: 'alias', readonly: false, bytes: POINTER_SIZE },
      },
      {
        line: 4,
        title: 'A função altera o objeto do chamador',
        text: 'c.health -= 10 escreve diretamente em hero, no frame de main. Repare que a sintaxe dentro da função é a mesma do caso por valor: o que mudou foi um & na assinatura.',
        tone: 'ok',
        hero: HERO_HEALTH - POISON,
        frame: { kind: 'alias', readonly: false, bytes: POINTER_SIZE },
      },
      {
        line: 10,
        title: 'O chamador vê a alteração',
        text: 'hero.health == 90. O custo: no ponto de chamada, applyPoison(hero) não dá nenhuma pista de que hero pode mudar — é preciso ler a assinatura.',
        tone: 'ok',
        hero: HERO_HEALTH - POISON,
        frame: null,
      },
    ];
  }

  // pointer
  if (cfg.passNull) {
    return [
      before,
      {
        line: 3,
        title: 'A chamada copia um ponteiro nulo',
        text: 'O parâmetro c é um ponteiro de 8 bytes dentro do frame, e recebeu nullptr. Isso compila: um ponteiro PODE não apontar para nada — é exatamente o que o tipo Character* comunica.',
        tone: 'warn',
        hero: HERO_HEALTH,
        frame: { kind: 'pointer', target: null, bytes: POINTER_SIZE },
      },
      {
        line: 4,
        title: 'Desreferência de ponteiro nulo',
        text: 'c->health tenta ler o membro health no endereço 0x0 + offset 0. Comportamento indefinido; na prática, access violation. A função aceitou um ponteiro e o usou sem verificar: ou ela testa (if (c != nullptr)), ou deveria receber uma referência, que não admite “nenhum objeto”.',
        tone: 'danger',
        hero: HERO_HEALTH,
        frame: { kind: 'pointer', target: null, bytes: POINTER_SIZE },
        error: { kind: 'runtime', message: 'Exception thrown: read access violation. c was nullptr.' },
      },
    ];
  }
  return [
    before,
    {
      line: 3,
      title: 'A chamada copia um endereço',
      text: `&hero produz ${hex(HERO_ADDR)}. Esse número é copiado para o parâmetro c, um ponteiro de ${POINTER_SIZE} bytes que vive no frame de applyPoison. O ponteiro é passado por valor — o que ele permite alcançar, não.`,
      tone: 'info',
      hero: HERO_HEALTH,
      frame: { kind: 'pointer', target: 'hero', bytes: POINTER_SIZE },
    },
    {
      line: 4,
      title: 'A função altera o objeto apontado',
      text: 'c->health é (*c).health: segue o endereço até hero e acessa o membro. hero.health cai para 90.',
      tone: 'ok',
      hero: HERO_HEALTH - POISON,
      frame: { kind: 'pointer', target: 'hero', bytes: POINTER_SIZE },
    },
    {
      line: 10,
      title: 'O chamador vê a alteração',
      text: 'hero.health == 90. Diferente da referência, o & em applyPoison(&hero) avisa no ponto de chamada que a função recebe o endereço — e o tipo admite nullptr, que a função precisa tratar.',
      tone: 'ok',
      hero: HERO_HEALTH - POISON,
      frame: null,
    },
  ];
}

export interface CallOutcome {
  /** Bytes copiados para o frame na chamada; null se o programa não compila. */
  bytesCopied: number | null;
  /** hero.health visto pelo chamador ao final; null se o programa não termina. */
  heroAfter: number | null;
  ending: 'returns' | 'compile-error' | 'crash';
}

export function callOutcome(cfg: CallConfig): CallOutcome {
  const steps = callTrace(cfg);
  const last = steps[steps.length - 1];
  if (last.error?.kind === 'compile') return { bytesCopied: null, heroAfter: null, ending: 'compile-error' };
  const bytes = steps.find((s) => s.frame)?.frame?.bytes ?? null;
  if (last.error?.kind === 'runtime') return { bytesCopied: bytes, heroAfter: null, ending: 'crash' };
  return { bytesCopied: bytes, heroAfter: last.hero, ending: 'returns' };
}
