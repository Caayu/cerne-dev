/**
 * Ciclo de vida de objetos C++ — simulação pura (sem React).
 *
 * Cada cenário descreve um programa pequeno: suas classes (bases, membros na
 * ordem de declaração, funções virtuais) e o roteiro de `main`. A ORDEM de
 * construção e destruição, o conteúdo das vtables e o alvo de cada chamada NÃO
 * são escritos à mão: são derivados das regras da linguagem por esta máquina.
 * Cada passo guarda uma fotografia completa do estado, então retroceder é exato.
 */

export type PartState = 'raw' | 'constructing' | 'alive' | 'destroying' | 'destroyed' | 'leaked';
export type Tone = 'neutral' | 'info' | 'ok' | 'warn' | 'danger';

type Dyn = string | ((instance: string) => string);

export interface MemberDef {
  name: string;
  /** Nome de uma classe do cenário, ou um tipo fundamental (`int`, `const char*`). */
  type: string;
  value?: Dyn;
}

export interface MethodDef {
  name: string;
  virtual: boolean;
  /** Trecho único da linha onde a função é definida. */
  marker: string;
  /** O que aparece na saída quando ESTA implementação roda. */
  out?: string;
}

export interface ClassDef {
  name: string;
  base?: string;
  /** Membros na ordem de DECLARAÇÃO — a única ordem que importa. */
  members: MemberDef[];
  methods?: MethodDef[];
  virtualDtor?: boolean;
  /** Construtor/destrutor escritos pelo programador (os implícitos não têm linha própria). */
  ctor?: { marker: string; prints: Dyn };
  dtor?: { marker: string; prints: Dyn };
}

export type ClassTable = Record<string, ClassDef>;

/* ------------------------------------------------------------------ */
/* Regras da linguagem                                                 */
/* ------------------------------------------------------------------ */

/** Da base mais distante até a própria classe. */
export function chain(classes: ClassTable, name: string): ClassDef[] {
  const out: ClassDef[] = [];
  let current: ClassDef | undefined = classes[name];
  while (current) {
    out.unshift(current);
    current = current.base ? classes[current.base] : undefined;
  }
  return out;
}

export function isPolymorphic(classes: ClassTable, name: string): boolean {
  return chain(classes, name).some((c) => c.virtualDtor || c.methods?.some((m) => m.virtual));
}

export interface VSlot {
  /** Como o slot é mostrado: `attack()` ou `~Weapon()`. */
  fn: string;
  /** Implementação para a qual o slot aponta: `Bow::attack`. */
  impl: string;
  /** Classe dona da implementação. */
  owner: string;
}

/**
 * Vtable de uma classe: um slot por função virtual, na ordem em que cada uma
 * foi declarada pela primeira vez na hierarquia; cada slot aponta para a
 * implementação mais derivada disponível.
 */
export function vtableOf(classes: ClassTable, name: string): VSlot[] {
  const line = chain(classes, name);
  const slots: VSlot[] = [];
  if (line.some((c) => c.virtualDtor)) {
    slots.push({ fn: `~${line[0].name}()`, impl: `${name}::~${name}`, owner: name });
  }
  for (const cls of line) {
    for (const method of cls.methods ?? []) {
      if (!method.virtual) continue;
      const fn = `${method.name}()`;
      const existing = slots.find((s) => s.fn === fn);
      if (existing) {
        existing.impl = `${cls.name}::${method.name}`;
        existing.owner = cls.name;
      } else {
        slots.push({ fn, impl: `${cls.name}::${method.name}`, owner: cls.name });
      }
    }
  }
  return slots;
}

export interface Resolved {
  virtual: boolean;
  /** `Bow::attack` */
  target: string;
  owner: string;
  /** Índice do slot na vtable (apenas chamadas virtuais). */
  slot: number;
}

/**
 * Para onde vai `expr.fn()`. Se `fn` é virtual no tipo ESTÁTICO, decide a
 * vtable do tipo DINÂMICO; caso contrário, decide o tipo estático sozinho.
 */
export function resolveCall(classes: ClassTable, staticType: string, dynamicType: string, fn: string): Resolved {
  const isVirtual = chain(classes, staticType).some((c) => c.methods?.some((m) => m.name === fn && m.virtual));
  if (isVirtual) {
    const table = vtableOf(classes, dynamicType);
    const slot = table.findIndex((s) => s.fn === `${fn}()`);
    return { virtual: true, target: table[slot].impl, owner: table[slot].owner, slot };
  }
  const owner = [...chain(classes, staticType)].reverse().find((c) => c.methods?.some((m) => m.name === fn));
  if (!owner) throw new Error(`${staticType} não tem a função ${fn}`);
  return { virtual: false, target: `${owner.name}::${fn}`, owner: owner.name, slot: -1 };
}

/* ------------------------------------------------------------------ */
/* Estado                                                              */
/* ------------------------------------------------------------------ */

export interface Part {
  id: string;
  /** Nome do membro, da variável ou da classe base. */
  label: string;
  role: 'object' | 'base' | 'member' | 'field';
  type: string;
  state: PartState;
  value?: string;
  children: Part[];
}

export interface MemObject {
  id: string;
  name: string;
  type: string;
  storage: 'stack' | 'heap';
  /** Profundidade do escopo em que a variável foi declarada (0 = corpo de main). */
  scope: number;
  root: Part;
  hasVptr: boolean;
  /** Classe cuja vtable o vptr referencia NESTE instante (muda durante construção e destruição). */
  vptr: string | null;
  /** A memória já foi devolvida. */
  released: boolean;
}

export interface PointerVar {
  name: string;
  kind: 'pointer' | 'reference';
  staticType: string;
  target: string | null;
}

export interface LogEntry {
  kind: 'ctor' | 'dtor' | 'call';
  text: string;
}

export interface Dispatch {
  expr: string;
  fn: string;
  objectId: string;
  staticType: string;
  dynamicType: string;
  virtual: boolean;
  phase: 'static' | 'vptr' | 'slot' | 'call';
  table: VSlot[];
  slot: number;
  target: string;
}

export interface Step {
  line: number;
  title: string;
  text: string;
  tone: Tone;
  objects: MemObject[];
  pointers: PointerVar[];
  log: LogEntry[];
  output: string[];
  /** Ids das partes que mudaram neste passo. */
  focus: string[];
  dispatch?: Dispatch;
  /** A partir daqui o programa está em comportamento indefinido. */
  ub?: boolean;
}

type Annotate = (part: Part, cls: ClassDef, phase: 'ctor' | 'dtor') => string | undefined;

function resolveDyn(value: Dyn | undefined, instance: string): string | undefined {
  return typeof value === 'function' ? value(instance) : value;
}

const ORDINAL = ['primeiro', 'segundo', 'terceiro', 'quarto', 'quinto'];

/* ------------------------------------------------------------------ */
/* Máquina                                                             */
/* ------------------------------------------------------------------ */

export class Machine {
  readonly steps: Step[] = [];
  private objects: MemObject[] = [];
  private pointers: PointerVar[] = [];
  private log: LogEntry[] = [];
  private output: string[] = [];
  private touched = new Set<string>();
  /** Substitui a narração do próximo destrutor (usado quando o contexto muda o significado do passo). */
  private nextDtorText: string | null = null;
  private readonly lines: string[];

  constructor(
    readonly code: string,
    readonly classes: ClassTable,
  ) {
    this.lines = code.split('\n');
  }

  /** Número (1-based) da primeira linha que contém `marker`. */
  L(marker: string): number {
    const index = this.lines.findIndex((l) => l.includes(marker));
    if (index === -1) throw new Error(`marcador não encontrado no código: ${marker}`);
    return index + 1;
  }

  get lastLine(): number {
    return this.lines.length;
  }

  step(line: number, title: string, text: string, tone: Tone = 'neutral', extra: { dispatch?: Dispatch; ub?: boolean } = {}): void {
    this.steps.push({
      line,
      title,
      text,
      tone,
      objects: structuredClone(this.objects),
      pointers: structuredClone(this.pointers),
      log: [...this.log],
      output: [...this.output],
      focus: [...this.touched],
      ...extra,
    });
    this.touched.clear();
  }

  private buildPart(id: string, label: string, role: Part['role'], type: string, instance: string): Part {
    const cls = this.classes[type];
    const children: Part[] = [];
    if (cls) {
      if (cls.base) children.push(this.buildPart(`${id}/${cls.base}`, cls.base, 'base', cls.base, instance));
      for (const member of cls.members) {
        if (this.classes[member.type]) {
          children.push(this.buildPart(`${id}/${member.name}`, member.name, 'member', member.type, instance));
        } else {
          children.push({
            id: `${id}/${member.name}`,
            label: member.name,
            role: 'field',
            type: member.type,
            state: 'raw',
            value: resolveDyn(member.value, instance),
            children: [],
          });
        }
      }
    }
    return { id, label, role, type, state: 'raw', children };
  }

  /** Reserva memória para um objeto. Ainda não há objeto: nenhum construtor rodou. */
  allocate(name: string, type: string, storage: 'stack' | 'heap', scope = 0): MemObject {
    const obj: MemObject = {
      id: name,
      name,
      type,
      storage,
      scope,
      root: this.buildPart(name, name, 'object', type, name),
      hasVptr: isPolymorphic(this.classes, type),
      vptr: null,
      released: false,
    };
    this.objects.push(obj);
    this.touched.add(obj.root.id);
    return obj;
  }

  private ownerOf(obj: MemObject, part: Part): Part | undefined {
    const find = (node: Part): Part | undefined => {
      if (node.children.includes(part)) return node;
      for (const child of node.children) {
        const hit = find(child);
        if (hit) return hit;
      }
      return undefined;
    };
    return find(obj.root);
  }

  private constructPart(obj: MemObject, part: Part, line: number, quiet: boolean, annotate?: Annotate): void {
    const cls = this.classes[part.type];
    part.state = 'constructing';
    this.touched.add(part.id);

    // 1. Subobjeto de base.
    const basePart = part.children.find((c) => c.role === 'base');
    if (basePart) this.constructPart(obj, basePart, line, quiet, annotate);

    // 2. O vptr passa a referenciar a vtable da classe cujo construtor está rodando.
    const poly = isPolymorphic(this.classes, cls.name);
    if (poly) obj.vptr = cls.name;

    // 3. Membros, na ordem de declaração.
    for (const member of cls.members) {
      const child = part.children.find((c) => c.label === member.name && c.role !== 'base');
      if (!child) continue;
      if (child.role === 'field') {
        child.state = 'alive';
        this.touched.add(child.id);
      } else {
        this.constructPart(obj, child, line, quiet, annotate);
      }
    }

    // 4. Corpo do construtor.
    const instance = obj.name;
    this.log.push({ kind: 'ctor', text: cls.ctor ? `${cls.name}::${cls.name}()` : `${cls.name}() implícito` });
    const printed = resolveDyn(cls.ctor?.prints, instance);
    if (printed !== undefined) this.output.push(printed);

    if (!quiet) {
      const owner = this.ownerOf(obj, part);
      let text: string;
      if (part.role === 'base') {
        text = `Antes de qualquer membro de ${owner?.type}, o subobjeto de base ${cls.name} é construído por inteiro.`;
      } else if (part.role === 'member') {
        const ownerCls = owner ? this.classes[owner.type] : undefined;
        const index = ownerCls ? ownerCls.members.findIndex((m) => m.name === part.label) : -1;
        text = `Membro ${part.label}: ${ORDINAL[index] ?? `${index + 1}º`} na ordem de declaração de ${owner?.type}.`;
      } else {
        const before = [basePart ? 'a base' : '', cls.members.length ? 'todos os membros' : ''].filter(Boolean).join(' e ');
        text = before
          ? `Corpo do construtor de ${cls.name}. Quando ele começa, ${before} já ${basePart && !cls.members.length ? 'está construída' : 'estão construídos'}.`
          : `Construtor de ${cls.name}.`;
      }
      if (poly) {
        text += ` O vptr do objeto agora referencia a vtable de ${cls.name}.`;
        if (part.role === 'base') text += ` Uma chamada virtual feita neste instante despacharia para ${cls.name}: a parte derivada ainda não existe.`;
      }
      const extra = annotate?.(part, cls, 'ctor');
      if (extra) text += ` ${extra}`;
      this.step(cls.ctor ? this.L(cls.ctor.marker) : line, cls.ctor ? `${cls.name}::${cls.name}()` : `${cls.name}: construtor implícito`, text, 'info');
    }
    part.state = 'alive';
    this.touched.add(part.id);
  }

  /** Constrói o objeto inteiro, um passo por construtor. */
  construct(obj: MemObject, line: number, annotate?: Annotate): void {
    this.constructPart(obj, obj.root, line, false, annotate);
  }

  /** Constrói o objeto inteiro em um único passo (quando a ordem não é o assunto do cenário). */
  constructQuiet(obj: MemObject, line: number, title: string, text: string, tone: Tone = 'info'): void {
    this.constructPart(obj, obj.root, line, true);
    this.step(line, title, text, tone);
  }

  private destroyPart(obj: MemObject, part: Part, line: number, quiet: boolean, annotate?: Annotate): void {
    const cls = this.classes[part.type];
    part.state = 'destroying';
    this.touched.add(part.id);
    const poly = isPolymorphic(this.classes, cls.name);
    if (poly) obj.vptr = cls.name;

    // 1. Corpo do destrutor.
    this.log.push({ kind: 'dtor', text: cls.dtor ? `${cls.name}::~${cls.name}()` : `~${cls.name}() implícito` });
    const printed = resolveDyn(cls.dtor?.prints, obj.name);
    if (printed !== undefined) this.output.push(printed);

    if (!quiet) {
      const owner = this.ownerOf(obj, part);
      let text: string;
      if (part.role === 'base') {
        text = `Por último, o subobjeto de base ${cls.name}.`;
        if (poly) text += ` O vptr volta a referenciar a vtable de ${cls.name}.`;
      } else if (part.role === 'member') {
        text = `Membro ${part.label} de ${owner?.type}: destruído na ordem inversa da declaração.`;
      } else {
        const after = [cls.members.length ? 'os membros' : '', cls.base ? 'a base' : ''].filter(Boolean).join(' e ');
        text = after
          ? `Corpo do destrutor de ${cls.name}. Enquanto ele roda, ${after} ainda ${cls.members.length ? 'estão vivos' : 'está viva'}; ${cls.members.length ? 'são destruídos' : 'é destruída'} em seguida, na ordem inversa da construção.`
          : `Destrutor de ${cls.name}.`;
      }
      const extra = annotate?.(part, cls, 'dtor');
      if (extra) text += ` ${extra}`;
      if (this.nextDtorText) {
        text = this.nextDtorText;
        this.nextDtorText = null;
      }
      this.step(cls.dtor ? this.L(cls.dtor.marker) : line, cls.dtor ? `${cls.name}::~${cls.name}()` : `${cls.name}: destrutor implícito`, text, 'warn');
    }

    // 2. Membros, na ordem inversa da declaração.
    for (const member of [...cls.members].reverse()) {
      const child = part.children.find((c) => c.label === member.name && c.role !== 'base');
      if (!child) continue;
      if (child.role === 'field') {
        child.state = 'destroyed';
        this.touched.add(child.id);
      } else {
        this.destroyPart(obj, child, line, quiet, annotate);
      }
    }

    // 3. Subobjeto de base.
    const basePart = part.children.find((c) => c.role === 'base');
    if (basePart) this.destroyPart(obj, basePart, line, quiet, annotate);

    part.state = 'destroyed';
    this.touched.add(part.id);
  }

  /** Destrói o objeto inteiro, um passo por destrutor. */
  destroy(obj: MemObject, line: number, annotate?: Annotate): void {
    this.destroyPart(obj, obj.root, line, false, annotate);
    obj.vptr = null;
    obj.released = true;
  }

  destroyQuiet(obj: MemObject, line: number, title: string, text: string, tone: Tone = 'warn'): void {
    this.destroyPart(obj, obj.root, line, true);
    obj.vptr = null;
    obj.released = true;
    this.step(line, title, text, tone);
  }

  /**
   * `delete` por ponteiro de base SEM destrutor virtual: comportamento
   * indefinido. Modela o que os compiladores correntes tipicamente geram —
   * apenas o destrutor do tipo estático roda.
   */
  destroyAs(obj: MemObject, staticType: string, line: number): void {
    const find = (node: Part): Part | undefined => (node.type === staticType ? node : node.children.filter((c) => c.role === 'base').map(find).find(Boolean));
    const target = find(obj.root);
    if (!target) throw new Error(`${obj.type} não tem subobjeto ${staticType}`);
    this.nextDtorText = `O único destrutor chamado é o de ${staticType}, escolhido em tempo de compilação pelo tipo do ponteiro. Ele destrói apenas o subobjeto ${staticType}; o restante do ${obj.type} fica intocado.`;
    this.destroyPart(obj, target, line, false);
    const mark = (node: Part) => {
      if (node.state !== 'destroyed') {
        node.state = 'leaked';
        this.touched.add(node.id);
      }
      node.children.forEach(mark);
    };
    mark(obj.root);
    obj.vptr = null;
    obj.released = true;
  }

  /** Cópia por valor de um objeto derivado para uma variável do tipo base: só o subobjeto de base é copiado. */
  sliceCopy(name: string, from: MemObject, type: string, scope: number): MemObject {
    const copy = this.allocate(name, type, 'stack', scope);
    const find = (node: Part): Part | undefined => (node.type === type ? node : node.children.map(find).find(Boolean));
    const source = find(from.root);
    const paint = (node: Part, src: Part | undefined) => {
      node.state = 'alive';
      if (node.role === 'field') node.value = src?.value ?? node.value;
      node.children.forEach((child) => paint(child, src?.children.find((c) => c.label === child.label)));
    };
    paint(copy.root, source);
    copy.vptr = copy.hasVptr ? type : null;
    this.log.push({ kind: 'ctor', text: `${type}(const ${type}&) implícito` });
    return copy;
  }

  bind(name: string, kind: PointerVar['kind'], staticType: string, target: MemObject | null): void {
    this.pointers = this.pointers.filter((p) => p.name !== name);
    this.pointers.push({ name, kind, staticType, target: target?.id ?? null });
  }

  unbind(name: string): void {
    this.pointers = this.pointers.filter((p) => p.name !== name);
  }

  print(text: string): void {
    this.output.push(text);
  }

  private method(owner: string, fn: string): MethodDef | undefined {
    return this.classes[owner]?.methods?.find((m) => m.name === fn);
  }

  /** Chamada de função-membro: mostra a decisão estática ou o caminho pela vtable. */
  call(opts: { obj: MemObject; expr: string; staticType: string; fn: string; line: number; note?: string }): Resolved {
    const { obj, expr, staticType, fn, line } = opts;
    const dynamicType = obj.vptr ?? obj.type;
    const resolved = resolveCall(this.classes, staticType, dynamicType, fn);
    const def = this.method(resolved.owner, fn);
    const base: Omit<Dispatch, 'phase'> = {
      expr,
      fn: `${fn}()`,
      objectId: obj.id,
      staticType,
      dynamicType,
      virtual: resolved.virtual,
      table: resolved.virtual ? vtableOf(this.classes, dynamicType) : [],
      slot: resolved.slot,
      target: resolved.target,
    };
    const finish = () => {
      this.log.push({ kind: 'call', text: `${resolved.target}()` });
      if (def?.out !== undefined) this.output.push(def.out);
    };

    if (!resolved.virtual) {
      finish();
      this.step(
        line,
        `${expr}: chamada direta`,
        `${fn} não é virtual. O compilador resolve a chamada sozinho, pelo tipo estático da expressão (${staticType}), e emite um call direto para ${resolved.target}. O objeto real nem é consultado.${opts.note ? ` ${opts.note}` : ''}`,
        dynamicType !== staticType && resolved.owner !== dynamicType ? 'warn' : 'neutral',
        { dispatch: { ...base, phase: 'static' } },
      );
      return resolved;
    }

    this.step(
      line,
      `${expr}: 1. ler o vptr`,
      `O compilador só conhece o tipo estático (${staticType}) e vê que ${fn} é virtual: não pode decidir em tempo de compilação. O código gerado lê o vptr guardado no início do objeto.`,
      'info',
      { dispatch: { ...base, phase: 'vptr' } },
    );
    this.step(
      line,
      `${expr}: 2. indexar a vtable`,
      `O vptr deste objeto referencia a vtable de ${dynamicType}. O slot ${resolved.slot} — o de ${fn}() em toda a hierarquia — contém o endereço de ${resolved.target}.`,
      'info',
      { dispatch: { ...base, phase: 'slot' } },
    );
    finish();
    this.step(
      line,
      `${expr}: 3. chamada indireta`,
      `Call indireto para o endereço lido: roda ${resolved.target}.${opts.note ? ` ${opts.note}` : ''}`,
      'ok',
      { dispatch: { ...base, phase: 'call' } },
    );
    return resolved;
  }

  /** `delete p` com destrutor virtual: o destrutor também é escolhido pela vtable. */
  virtualDelete(obj: MemObject, expr: string, staticType: string, line: number): void {
    const dynamicType = obj.vptr ?? obj.type;
    const table = vtableOf(this.classes, dynamicType);
    this.step(
      line,
      `${expr}: destrutor pela vtable`,
      `O destrutor de ${staticType} é virtual, então delete o procura na vtable do objeto. O slot 0 da vtable de ${dynamicType} leva a ${table[0].impl}: a destruição começa pela classe certa.`,
      'info',
      {
        dispatch: {
          expr,
          fn: table[0].fn,
          objectId: obj.id,
          staticType,
          dynamicType,
          virtual: true,
          phase: 'slot',
          table,
          slot: 0,
          target: table[0].impl,
        },
      },
    );
    this.destroy(obj, line);
  }
}

/* ------------------------------------------------------------------ */
/* Cenários                                                            */
/* ------------------------------------------------------------------ */

export type ScenarioId = 'members' | 'scopes' | 'inheritance' | 'virtual-call' | 'delete-base' | 'slicing';

export interface ScenarioOptions {
  /** Só usado em `delete-base`: o destrutor de Weapon é virtual. */
  virtualDtor: boolean;
}

export interface Scenario {
  id: ScenarioId;
  label: string;
  title: string;
  /** Pergunta para o aluno responder antes de avançar. */
  predict: string;
  hasToggle?: boolean;
  code: (opts: ScenarioOptions) => string;
  classes: (opts: ScenarioOptions) => ClassTable;
  run: (m: Machine, opts: ScenarioOptions) => void;
}

function trim(source: string): string {
  const lines = source.replace(/^\n/, '').replace(/\s+$/, '').split('\n');
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)![0].length));
  return lines.map((l) => l.slice(indent)).join('\n');
}

const printer = (text: string) => ({ marker: `"${text}"`, prints: text });

/* ---- (a) membros ---- */

const membersCode = trim(`
  #include <cstdio>

  struct Health {
      Health()  { std::puts("Health()"); }
      ~Health() { std::puts("~Health()"); }
  };

  struct Stamina {
      Stamina()  { std::puts("Stamina()"); }
      ~Stamina() { std::puts("~Stamina()"); }
  };

  class Character {
  public:
      Character() : m_stamina(), m_health() {
          std::puts("Character()");
      }
      ~Character() { std::puts("~Character()"); }

  private:
      Health  m_health;   // declarado primeiro
      Stamina m_stamina;  // declarado depois
  };

  int main() {
      Character hero;
      std::puts("-- em jogo --");
  }
`);

const membersScenario: Scenario = {
  id: 'members',
  label: 'Membros',
  title: 'Membros: a ordem que vale é a da declaração',
  predict: 'A lista de inicialização diz `m_stamina(), m_health()`. Qual construtor roda primeiro?',
  code: () => membersCode,
  classes: () => ({
    Health: { name: 'Health', members: [], ctor: printer('Health()'), dtor: printer('~Health()') },
    Stamina: { name: 'Stamina', members: [], ctor: printer('Stamina()'), dtor: printer('~Stamina()') },
    Character: {
      name: 'Character',
      members: [
        { name: 'm_health', type: 'Health' },
        { name: 'm_stamina', type: 'Stamina' },
      ],
      ctor: printer('Character()'),
      dtor: printer('~Character()'),
    },
  }),
  run: (m) => {
    const decl = m.L('Character hero;');
    const hero = m.allocate('hero', 'Character', 'stack');
    m.step(
      decl,
      'Character hero; — memória reservada',
      'A stack reserva sizeof(Character) bytes. Ainda não existe um Character ali: o lifetime de um objeto só começa quando seu construtor termina.',
    );
    m.construct(hero, decl, (part, _cls, phase) => {
      if (phase === 'ctor' && part.label === 'm_health') {
        return 'A lista de inicialização menciona m_stamina antes — e é ignorada: quem manda é a ordem em que os membros foram DECLARADOS na classe. GCC e Clang avisam disso com -Wreorder.';
      }
      return undefined;
    });
    m.print('-- em jogo --');
    m.step(m.L('-- em jogo --'), 'hero está vivo', 'Construção concluída: a partir daqui o objeto existe e seus invariantes valem. Nada mais acontece com ele até o fim do escopo.', 'ok');
    m.destroy(hero, m.lastLine);
    m.step(
      m.lastLine,
      'Fim de main',
      'A destruição percorreu exatamente o caminho inverso da construção: ~Character, ~Stamina, ~Health. Só agora a stack devolve os bytes.',
    );
  },
};

/* ---- (b) escopos ---- */

const scopesCode = trim(`
  #include <cstdio>

  struct Buff {
      const char* name;

      explicit Buff(const char* n) : name(n) {
          std::printf("+ %s\\n", name);
      }
      ~Buff() { std::printf("- %s\\n", name); }
  };

  int main() {
      Buff shield{"shield"};
      {
          Buff haste{"haste"};
          Buff rage{"rage"};
      }
      Buff regen{"regen"};
  }
`);

const scopesScenario: Scenario = {
  id: 'scopes',
  label: 'Escopos',
  title: 'Escopos: o destrutor roda na chave que fecha',
  predict: 'Em que ordem as quatro linhas `- nome` aparecem na saída?',
  code: () => scopesCode,
  classes: () => ({
    Buff: {
      name: 'Buff',
      members: [{ name: 'name', type: 'const char*', value: (n) => `"${n}"` }],
      ctor: { marker: '"+ %s', prints: (n) => `+ ${n}` },
      dtor: { marker: '"- %s', prints: (n) => `- ${n}` },
    },
  }),
  run: (m) => {
    const make = (name: string, scope: number) => {
      const obj = m.allocate(name, 'Buff', 'stack', scope);
      m.construct(obj, m.L(`Buff ${name}{`), () => `O objeto ${name} passa a existir no escopo de profundidade ${scope}.`);
      return obj;
    };
    const shield = make('shield', 0);
    m.step(m.L('    {') , 'Abre um bloco', 'Uma chave abre um escopo novo. Tudo que for declarado aqui dentro morre na chave que o fecha — não no fim da função.');
    const haste = make('haste', 1);
    const rage = make('rage', 1);
    const close = m.L('Buff rage{') + 1;
    m.destroy(rage, close, () => 'rage foi o último a ser construído neste bloco, então é o primeiro a ser destruído.');
    m.destroy(haste, close, () => 'haste vem depois: a ordem é a inversa da construção.');
    m.step(close, 'Fim do bloco interno', 'Os dois destrutores rodaram exatamente aqui, de forma determinística. shield, declarado no escopo de fora, continua vivo.');
    const regen = make('regen', 0);
    m.destroy(regen, m.lastLine, () => 'Fim de main: regen foi construído depois de shield, então morre antes.');
    m.destroy(shield, m.lastLine, () => 'shield é o primeiro objeto construído e o último destruído.');
    m.step(m.lastLine, 'Fim de main', 'Saída completa. Nenhuma chamada a destrutor foi escrita: o compilador as inseriu em cada chave de fechamento.');
  },
};

/* ---- (c) herança ---- */

const inheritanceCode = trim(`
  #include <cstdio>

  struct Grip {
      Grip()  { std::puts("Grip()"); }
      ~Grip() { std::puts("~Grip()"); }
  };

  class Weapon {
  public:
      Weapon()  { std::puts("Weapon()"); }
      ~Weapon() { std::puts("~Weapon()"); }

  private:
      int m_damage = 10;
  };

  class Sword : public Weapon {
  public:
      Sword()  { std::puts("Sword()"); }
      ~Sword() { std::puts("~Sword()"); }

  private:
      Grip m_grip;
  };

  int main() {
      Sword blade;
  }
`);

const inheritanceScenario: Scenario = {
  id: 'inheritance',
  label: 'Herança',
  title: 'Herança: a base é um subobjeto, construído primeiro',
  predict: 'Sword herda de Weapon e tem um membro Grip. Em que ordem saem as três linhas de construção?',
  code: () => inheritanceCode,
  classes: () => ({
    Grip: { name: 'Grip', members: [], ctor: printer('Grip()'), dtor: printer('~Grip()') },
    Weapon: { name: 'Weapon', members: [{ name: 'm_damage', type: 'int', value: '10' }], ctor: printer('Weapon()'), dtor: printer('~Weapon()') },
    Sword: { name: 'Sword', base: 'Weapon', members: [{ name: 'm_grip', type: 'Grip' }], ctor: printer('Sword()'), dtor: printer('~Sword()') },
  }),
  run: (m) => {
    const decl = m.L('Sword blade;');
    const blade = m.allocate('blade', 'Sword', 'stack');
    m.step(
      decl,
      'Sword blade; — memória reservada',
      'Um Sword contém, fisicamente, um Weapon inteiro no início (o subobjeto de base) seguido dos membros próprios. Herdar é embutir.',
    );
    m.construct(blade, decl, (part, _cls, phase) => {
      if (phase === 'ctor' && part.role === 'base') return 'O inicializador padrão do membro (m_damage = 10) é aplicado antes de o corpo do construtor rodar.';
      return undefined;
    });
    m.destroy(blade, m.lastLine);
    m.step(m.lastLine, 'Fim de main', 'Construção: base, membros, corpo. Destruição: corpo, membros, base. Sempre o espelho exato.');
  },
};

/* ---- (d) chamada virtual ---- */

const virtualCode = trim(`
  #include <cstdio>

  class Weapon {
  public:
      virtual ~Weapon() = default;
      virtual void attack() const { std::puts("golpe"); }
      void describe() const { std::puts("uma arma"); }
  };

  class Bow : public Weapon {
  public:
      void attack() const override { std::puts("flecha"); }
      void describe() const { std::puts("um arco"); }
  };

  int main() {
      Bow bow;
      Weapon* weapon = &bow;
      weapon->attack();
      weapon->describe();
      bow.describe();
  }
`);

const virtualScenario: Scenario = {
  id: 'virtual-call',
  label: 'Chamada virtual',
  title: 'Chamada virtual: quem decide é o objeto, em tempo de execução',
  predict: '`weapon` é um `Weapon*` que aponta para um `Bow`. O que `weapon->attack()` e `weapon->describe()` imprimem?',
  code: () => virtualCode,
  classes: () => ({
    Weapon: {
      name: 'Weapon',
      members: [],
      virtualDtor: true,
      methods: [
        { name: 'attack', virtual: true, marker: '"golpe"', out: 'golpe' },
        { name: 'describe', virtual: false, marker: '"uma arma"', out: 'uma arma' },
      ],
    },
    Bow: {
      name: 'Bow',
      base: 'Weapon',
      members: [],
      methods: [
        { name: 'attack', virtual: true, marker: '"flecha"', out: 'flecha' },
        { name: 'describe', virtual: false, marker: '"um arco"', out: 'um arco' },
      ],
    },
  }),
  run: (m) => {
    const bow = m.allocate('bow', 'Bow', 'stack');
    m.construct(bow, m.L('Bow bow;'));
    m.bind('weapon', 'pointer', 'Weapon', bow);
    m.step(
      m.L('Weapon* weapon'),
      'Weapon* weapon = &bow;',
      'O ponteiro tem tipo estático Weapon*; o objeto apontado é um Bow. A conversão é implícita porque todo Bow começa com um Weapon. A partir daqui o compilador só sabe "é algum Weapon".',
    );
    m.call({ obj: bow, expr: 'weapon->attack()', staticType: 'Weapon', fn: 'attack', line: m.L('weapon->attack()') });
    m.call({
      obj: bow,
      expr: 'weapon->describe()',
      staticType: 'Weapon',
      fn: 'describe',
      line: m.L('weapon->describe()'),
      note: 'Bow::describe existe, mas apenas ESCONDE a da base: sem virtual, não há slot na vtable.',
    });
    m.call({ obj: bow, expr: 'bow.describe()', staticType: 'Bow', fn: 'describe', line: m.L('bow.describe()'), note: 'Mesmo objeto, outro tipo estático, outra função.' });
    m.unbind('weapon');
    m.destroyQuiet(bow, m.lastLine, 'Fim de main', 'bow é destruído (~Bow, depois ~Weapon). O custo extra de attack() em relação a describe() foi uma leitura do vptr, uma leitura do slot e um call indireto.', 'neutral');
  },
};

/* ---- (e) delete por ponteiro de base ---- */

const deleteCode = (virtualDtor: boolean) =>
  trim(`
  #include <cstdio>

  struct Quiver {
      ~Quiver() { std::puts("~Quiver(): flechas devolvidas"); }
  };

  class Weapon {
  public:
      ${virtualDtor ? 'virtual ' : ''}~Weapon() { std::puts("~Weapon()"); }
  };

  class Bow : public Weapon {
  public:
      ~Bow() { std::puts("~Bow()"); }

  private:
      Quiver m_quiver;
  };

  int main() {
      Weapon* weapon = new Bow;
      delete weapon;
  }
`);

const deleteScenario: Scenario = {
  id: 'delete-base',
  label: 'delete pela base',
  title: 'delete por ponteiro de base: o destrutor precisa ser virtual',
  predict: 'O Bow possui um Quiver. Ao executar `delete weapon`, o destrutor do Quiver roda?',
  hasToggle: true,
  code: (opts) => deleteCode(opts.virtualDtor),
  classes: (opts) => ({
    Quiver: { name: 'Quiver', members: [], dtor: { marker: '~Quiver() {', prints: '~Quiver(): flechas devolvidas' } },
    Weapon: { name: 'Weapon', members: [], virtualDtor: opts.virtualDtor, dtor: { marker: '~Weapon() {', prints: '~Weapon()' } },
    Bow: { name: 'Bow', base: 'Weapon', members: [{ name: 'm_quiver', type: 'Quiver' }], dtor: { marker: '~Bow() {', prints: '~Bow()' } },
  }),
  run: (m, opts) => {
    const line = m.L('new Bow');
    const bow = m.allocate('new Bow', 'Bow', 'heap');
    m.constructQuiet(
      bow,
      line,
      'new Bow',
      'new aloca sizeof(Bow) bytes no heap e constrói o objeto ali: subobjeto Weapon, depois m_quiver, depois o corpo de Bow (aqui, todos implícitos).',
    );
    m.bind('weapon', 'pointer', 'Weapon', bow);
    m.step(line, 'Weapon* weapon = …', 'O único nome para o objeto é um ponteiro para a BASE. O tipo estático Weapon* não registra que ali vive um Bow.');
    const del = m.L('delete weapon');
    if (opts.virtualDtor) {
      m.virtualDelete(bow, 'delete weapon', 'Weapon', del);
      m.unbind('weapon');
      m.step(del, 'Memória devolvida ao heap', 'Depois de ~Bow, ~Quiver e ~Weapon, operator delete libera o bloco. O Quiver devolveu as flechas: nada vazou.', 'ok');
    } else {
      m.step(
        del,
        'delete weapon: comportamento indefinido',
        'O destrutor de Weapon NÃO é virtual, então delete o escolhe pelo tipo estático: Weapon. Destruir um Bow por esse caminho é comportamento indefinido — o padrão não garante nada. Os próximos passos mostram o que MSVC, GCC e Clang tipicamente fazem.',
        'danger',
        { ub: true },
      );
      m.destroyAs(bow, 'Weapon', del);
      m.unbind('weapon');
      m.step(
        del,
        '~Bow() e ~Quiver() nunca rodaram',
        'Só a parte Weapon foi destruída. O Quiver jamais devolve as flechas; qualquer recurso que Bow ou seus membros possuíssem está perdido. Nenhum erro, nenhum aviso em tempo de execução.',
        'danger',
        { ub: true },
      );
    }
    m.step(
      m.lastLine,
      'Fim de main',
      opts.virtualDtor
        ? 'Regra: se uma classe tem alguma função virtual, ou pode ser destruída por um ponteiro para ela, seu destrutor deve ser virtual.'
        : 'Ative o destrutor virtual e percorra de novo: uma palavra muda qual código roda.',
      opts.virtualDtor ? 'ok' : 'danger',
      opts.virtualDtor ? {} : { ub: true },
    );
  },
};

/* ---- (f) slicing ---- */

const slicingCode = trim(`
  #include <cstdio>

  class Weapon {
  public:
      virtual ~Weapon() = default;
      virtual int damage() const { return m_base; }

  protected:
      int m_base = 10;
  };

  class Bow : public Weapon {
  public:
      int damage() const override { return m_base + m_arrows; }

  private:
      int m_arrows = 5;
  };

  void byValue(Weapon w) { std::printf("%d\\n", w.damage()); }
  void byRef(const Weapon& w) { std::printf("%d\\n", w.damage()); }

  int main() {
      Bow bow;
      byValue(bow);
      byRef(bow);
  }
`);

const slicingScenario: Scenario = {
  id: 'slicing',
  label: 'Slicing',
  title: 'Object slicing: copiar por valor corta a parte derivada',
  predict: '`byValue` e `byRef` chamam a mesma função virtual sobre "o mesmo" arco. As duas imprimem 15?',
  code: () => slicingCode,
  classes: () => ({
    Weapon: {
      name: 'Weapon',
      members: [{ name: 'm_base', type: 'int', value: '10' }],
      virtualDtor: true,
      methods: [{ name: 'damage', virtual: true, marker: 'return m_base; }', out: '10' }],
    },
    Bow: {
      name: 'Bow',
      base: 'Weapon',
      members: [{ name: 'm_arrows', type: 'int', value: '5' }],
      methods: [{ name: 'damage', virtual: true, marker: 'return m_base + m_arrows;', out: '15' }],
    },
  }),
  run: (m) => {
    const bow = m.allocate('bow', 'Bow', 'stack');
    m.constructQuiet(bow, m.L('Bow bow;'), 'Bow bow;', 'bow é um Bow completo: subobjeto Weapon (m_base = 10) mais m_arrows = 5. Seu vptr referencia a vtable de Bow.');
    const byValue = m.L('void byValue');
    const w = m.sliceCopy('w', bow, 'Weapon', 1);
    m.step(
      byValue,
      'byValue(bow): o parâmetro é uma CÓPIA',
      'w é um objeto novo, do tipo Weapon, com sizeof(Weapon) bytes. O construtor de cópia de Weapon copia apenas o subobjeto Weapon de bow: m_arrows não tem para onde ir. E o vptr de w referencia a vtable de Weapon — w não é um Bow em sentido nenhum.',
      'warn',
    );
    m.call({ obj: w, expr: 'w.damage()', staticType: 'Weapon', fn: 'damage', line: byValue, note: 'A função é virtual e o despacho funcionou — sobre um objeto que é realmente um Weapon.' });
    m.destroyQuiet(w, byValue, 'byValue retorna', 'O parâmetro w é destruído. bow nunca foi alterado; ele apenas não participou da chamada.', 'neutral');
    const byRef = m.L('void byRef');
    m.bind('w', 'reference', 'Weapon', bow);
    m.step(byRef, 'byRef(bow): o parâmetro é outro NOME', 'Uma referência não cria objeto: w agora é um segundo nome para bow, visto pelo tipo estático Weapon. Nenhum byte foi copiado.', 'info');
    m.call({ obj: bow, expr: 'w.damage()', staticType: 'Weapon', fn: 'damage', line: byRef, note: 'Polimorfismo exige indireção: ponteiro ou referência. Por valor, não existe.' });
    m.unbind('w');
    m.destroyQuiet(bow, m.lastLine, 'Fim de main', 'Mesma função, mesma chamada, resultados diferentes — porque em um caso o objeto era um Weapon recém-copiado e no outro era o Bow original.', 'neutral');
  },
};

export const scenarios: Scenario[] = [membersScenario, scopesScenario, inheritanceScenario, virtualScenario, deleteScenario, slicingScenario];

export interface Trace {
  scenario: Scenario;
  code: string;
  classes: ClassTable;
  steps: Step[];
}

export const defaultOptions: ScenarioOptions = { virtualDtor: false };

export function buildTrace(id: ScenarioId, opts: ScenarioOptions = defaultOptions): Trace {
  const scenario = scenarios.find((s) => s.id === id);
  if (!scenario) throw new Error(`cenário desconhecido: ${id}`);
  const code = scenario.code(opts);
  const classes = scenario.classes(opts);
  const machine = new Machine(code, classes);
  scenario.run(machine, opts);
  return { scenario, code, classes, steps: machine.steps };
}

/** Todas as partes de um objeto, em profundidade. */
export function flattenParts(part: Part): Part[] {
  return [part, ...part.children.flatMap(flattenParts)];
}
