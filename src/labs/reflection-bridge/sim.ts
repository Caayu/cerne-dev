/**
 * Modelo das regras de exposição de uma classe C++ ao editor e ao Blueprint.
 *
 * Lógica pura (sem React). Dado um conjunto de specifiers escolhidos para cada
 * membro de `ADoor`, calcula:
 *   - o texto do header;
 *   - o que cada consumidor dos metadados passa a enxergar (Details, grafo do
 *     Blueprint, serialização, garbage collector);
 *   - quem escreve o corpo de cada função em C++;
 *   - os diagnósticos, cada um com a origem da regra.
 *
 * NÃO é o Unreal Header Tool: é um modelo das regras documentadas na referência
 * de specifiers da 5.8, mais algumas regras observadas no UHT (marcadas como tal).
 */

/* ------------------------------------------------------------------ */
/* Membros da classe                                                   */
/* ------------------------------------------------------------------ */

export type PinKind = 'float' | 'bool' | 'object';

export type PropId = 'openAngle' | 'isOpen' | 'lastOpener';
export type FnId = 'open' | 'isOpenFn' | 'onOpened' | 'canOpen';
export type MemberId = PropId | FnId;

export interface PropDef {
  id: PropId;
  /** Nome em C++. */
  name: string;
  /** Nome como o editor o exibe. */
  display: string;
  /** Tipo quando o membro é um UPROPERTY. */
  type: string;
  /** Tipo quando o membro NÃO é refletido (ponteiro cru no lugar de TObjectPtr). */
  rawType: string;
  init: string;
  pin: PinKind;
  /** Valor mostrado no painel Details. */
  sample: string;
  isObjectRef: boolean;
  role: string;
}

export interface FnDef {
  id: FnId;
  name: string;
  display: string;
  returns: 'void' | 'bool';
  params: { type: string; name: string; display: string; pin: PinKind }[];
  /** `const` só é oferecido para funções com valor de retorno. */
  constAllowed: boolean;
  role: string;
}

export const props: PropDef[] = [
  {
    id: 'openAngle',
    name: 'OpenAngle',
    display: 'Open Angle',
    type: 'float',
    rawType: 'float',
    init: '90.0f',
    pin: 'float',
    sample: '90.0',
    isObjectRef: false,
    role: 'Dado de tuning: o designer quer ajustar por tipo de porta.',
  },
  {
    id: 'isOpen',
    name: 'bIsOpen',
    display: 'Is Open',
    type: 'bool',
    rawType: 'bool',
    init: 'false',
    pin: 'bool',
    sample: 'false',
    isObjectRef: false,
    role: 'Estado de runtime: muda durante o jogo e só `Open()` deveria alterá-lo.',
  },
  {
    id: 'lastOpener',
    name: 'LastOpener',
    display: 'Last Opener',
    type: 'TObjectPtr<AActor>',
    rawType: 'AActor*',
    init: 'nullptr',
    pin: 'object',
    sample: 'None',
    isObjectRef: true,
    role: 'Referência a outro Actor, que pode ser destruído a qualquer momento.',
  },
];

export const fns: FnDef[] = [
  { id: 'open', name: 'Open', display: 'Open', returns: 'void', params: [], constAllowed: false, role: 'Ação: muda o estado da porta.' },
  { id: 'isOpenFn', name: 'IsOpen', display: 'Is Open', returns: 'bool', params: [], constAllowed: true, role: 'Consulta: lê o estado sem alterá-lo.' },
  { id: 'onOpened', name: 'OnOpened', display: 'On Opened', returns: 'void', params: [], constAllowed: false, role: 'Notificação: momento em que som e efeitos deveriam tocar.' },
  {
    id: 'canOpen',
    name: 'CanOpen',
    display: 'Can Open',
    returns: 'bool',
    params: [{ type: 'const AActor*', name: 'Opener', display: 'Opener', pin: 'object' }],
    constAllowed: true,
    role: 'Regra: decide se a porta pode abrir. Tem um padrão razoável, mas designers podem querer mudar.',
  },
];

export const propById = new Map(props.map((p) => [p.id, p]));
export const fnById = new Map(fns.map((f) => [f.id, f]));

export function isPropId(id: MemberId): id is PropId {
  return propById.has(id as PropId);
}

/* ------------------------------------------------------------------ */
/* Configuração escolhida pelo aluno                                   */
/* ------------------------------------------------------------------ */

export type EditKind = 'none' | 'visible' | 'edit';
export type Scope = 'anywhere' | 'defaults' | 'instance';
export type BpAccess = 'none' | 'readonly' | 'readwrite';
export type Access = 'public' | 'private';

export interface PropConfig {
  /** O membro tem a macro UPROPERTY. Sem ela, os demais campos não têm efeito. */
  reflected: boolean;
  edit: EditKind;
  scope: Scope;
  bp: BpAccess;
  access: Access;
  /** meta = (AllowPrivateAccess = "true") */
  allowPrivate: boolean;
}

export type FnSpec = 'none' | 'callable' | 'pure' | 'implementable' | 'native';

export interface FnConfig {
  spec: FnSpec;
  isConst: boolean;
}

export interface ClassConfig {
  props: Record<PropId, PropConfig>;
  fns: Record<FnId, FnConfig>;
}

const bare: PropConfig = { reflected: false, edit: 'none', scope: 'anywhere', bp: 'none', access: 'public', allowPrivate: false };

/** O header do início da aula: C++ válido, invisível para a engine. */
export const nothingExposed: ClassConfig = {
  props: { openAngle: { ...bare }, isOpen: { ...bare }, lastOpener: { ...bare } },
  fns: {
    open: { spec: 'none', isConst: false },
    isOpenFn: { spec: 'none', isConst: true },
    onOpened: { spec: 'none', isConst: false },
    canOpen: { spec: 'none', isConst: true },
  },
};

const wideOpen: PropConfig = { reflected: true, edit: 'edit', scope: 'anywhere', bp: 'readwrite', access: 'public', allowPrivate: false };

/** O extremo oposto: tudo editável em todo lugar e gravável por qualquer grafo. */
export const everythingExposed: ClassConfig = {
  props: { openAngle: { ...wideOpen }, isOpen: { ...wideOpen }, lastOpener: { ...wideOpen } },
  fns: {
    open: { spec: 'callable', isConst: false },
    isOpenFn: { spec: 'callable', isConst: false },
    onOpened: { spec: 'callable', isConst: false },
    canOpen: { spec: 'callable', isConst: false },
  },
};

/** Uma fronteira projetada: cada membro exposto apenas a quem precisa dele. */
export const designedBoundary: ClassConfig = {
  props: {
    openAngle: { reflected: true, edit: 'edit', scope: 'defaults', bp: 'readonly', access: 'public', allowPrivate: false },
    isOpen: { reflected: true, edit: 'visible', scope: 'instance', bp: 'none', access: 'private', allowPrivate: false },
    lastOpener: { reflected: true, edit: 'none', scope: 'anywhere', bp: 'none', access: 'private', allowPrivate: false },
  },
  fns: {
    open: { spec: 'callable', isConst: false },
    isOpenFn: { spec: 'pure', isConst: true },
    onOpened: { spec: 'implementable', isConst: false },
    canOpen: { spec: 'native', isConst: true },
  },
};

export const presets = {
  nothing: nothingExposed,
  everything: everythingExposed,
  designed: designedBoundary,
} as const;
export type PresetId = keyof typeof presets;

export function matchPreset(cfg: ClassConfig): PresetId | null {
  const key = JSON.stringify(cfg);
  for (const id of Object.keys(presets) as PresetId[]) if (JSON.stringify(presets[id]) === key) return id;
  return null;
}

/* ------------------------------------------------------------------ */
/* Texto do header                                                     */
/* ------------------------------------------------------------------ */

const EDIT_SPEC: Record<Exclude<EditKind, 'none'>, Record<Scope, string>> = {
  visible: { anywhere: 'VisibleAnywhere', defaults: 'VisibleDefaultsOnly', instance: 'VisibleInstanceOnly' },
  edit: { anywhere: 'EditAnywhere', defaults: 'EditDefaultsOnly', instance: 'EditInstanceOnly' },
};

const BP_SPEC: Record<Exclude<BpAccess, 'none'>, string> = { readonly: 'BlueprintReadOnly', readwrite: 'BlueprintReadWrite' };

const FN_SPEC: Record<Exclude<FnSpec, 'none'>, string> = {
  callable: 'BlueprintCallable',
  pure: 'BlueprintPure',
  implementable: 'BlueprintImplementableEvent',
  native: 'BlueprintNativeEvent',
};

export function propSpecifiers(cfg: PropConfig): string[] {
  if (!cfg.reflected) return [];
  const list: string[] = [];
  if (cfg.edit !== 'none') list.push(EDIT_SPEC[cfg.edit][cfg.scope]);
  if (cfg.bp !== 'none') list.push(BP_SPEC[cfg.bp]);
  if (list.length) list.push('Category = "Door"');
  if (cfg.access === 'private' && cfg.bp !== 'none' && cfg.allowPrivate) list.push('meta = (AllowPrivateAccess = "true")');
  return list;
}

export interface HeaderLine {
  text: string;
  member?: MemberId;
}

function propLines(def: PropDef, cfg: PropConfig): HeaderLine[] {
  const lines: HeaderLine[] = [];
  if (cfg.reflected) lines.push({ text: `    UPROPERTY(${propSpecifiers(cfg).join(', ')})`, member: def.id });
  lines.push({ text: `    ${cfg.reflected ? def.type : def.rawType} ${def.name} = ${def.init};`, member: def.id });
  return lines;
}

function signature(def: FnDef, cfg: FnConfig, suffix = ''): string {
  const params = def.params.map((p) => `${p.type} ${p.name}`).join(', ');
  return `${def.returns} ${def.name}${suffix}(${params})${cfg.isConst ? ' const' : ''};`;
}

function fnLines(def: FnDef, cfg: FnConfig): HeaderLine[] {
  const lines: HeaderLine[] = [];
  if (cfg.spec !== 'none') lines.push({ text: `    UFUNCTION(${FN_SPEC[cfg.spec]}, Category = "Door")`, member: def.id });
  lines.push({ text: `    ${signature(def, cfg)}`, member: def.id });
  if (cfg.spec === 'native') lines.push({ text: `    virtual ${signature(def, cfg, '_Implementation')}`, member: def.id });
  return lines;
}

/** Gera o header de ADoor para a configuração dada. */
export function headerLines(cfg: ClassConfig): HeaderLine[] {
  const out: HeaderLine[] = [
    { text: 'UCLASS()' },
    { text: 'class MYGAME_API ADoor : public AActor' },
    { text: '{' },
    { text: '    GENERATED_BODY()' },
    { text: '' },
    { text: 'public:' },
  ];
  const section = (members: HeaderLine[][]) => {
    members.forEach((lines, i) => {
      if (i > 0) out.push({ text: '' });
      out.push(...lines);
    });
  };
  const publicMembers = [
    ...fns.map((f) => fnLines(f, cfg.fns[f.id])),
    ...props.filter((p) => cfg.props[p.id].access === 'public').map((p) => propLines(p, cfg.props[p.id])),
  ];
  section(publicMembers);
  const privateMembers = props.filter((p) => cfg.props[p.id].access === 'private').map((p) => propLines(p, cfg.props[p.id]));
  if (privateMembers.length) {
    out.push({ text: '' }, { text: 'private:' });
    section(privateMembers);
  }
  out.push({ text: '};' });
  return out;
}

/* ------------------------------------------------------------------ */
/* Avaliação                                                           */
/* ------------------------------------------------------------------ */

/** Presença de uma propriedade em um painel Details. */
export type Visibility = 'absent' | 'readonly' | 'editable';

/**
 * De onde vem a regra:
 *  - doc:      está na referência de specifiers / object handling da documentação 5.8;
 *  - observed: comportamento do UHT ou do editor observado em projetos, não
 *              descrito na referência — confira no seu projeto;
 *  - design:   critério de engenharia, não uma regra da engine.
 */
export type RuleSource = 'doc' | 'observed' | 'design';

export interface Diagnostic {
  member: MemberId;
  severity: 'error' | 'warning' | 'info';
  source: RuleSource;
  title: string;
  detail: string;
}

export interface PropOutcome {
  reflected: boolean;
  /** No painel Details da classe (Class Defaults de um Blueprint derivado). */
  defaults: Visibility;
  /** No painel Details de uma instância colocada no level. */
  instance: Visibility;
  /** Nó Get disponível no grafo. */
  get: boolean;
  /** Nó Set disponível no grafo. */
  set: boolean;
  /** O valor é salvo e carregado com o asset ou o level. */
  serialized: boolean;
  /** Só para referências a objetos: o que o garbage collector sabe sobre este ponteiro. */
  gc: 'not-a-reference' | 'tracked' | 'invisible';
}

export type NodeShape =
  | 'none' // não aparece no grafo
  | 'callable' // nó com pinos de execução
  | 'pure' // nó sem pinos de execução
  | 'event' // nó de evento no Event Graph
  | 'override'; // função sobrescrevível (evento com valor de retorno)

/** Quem escreve o corpo da função com o nome original. */
export type BodyOwner =
  | 'yours' // você define ADoor::Nome no .cpp
  | 'generated' // o UHT gera ADoor::Nome; você não escreve nada
  | 'implementation'; // o UHT gera ADoor::Nome; você define ADoor::Nome_Implementation

export interface FnOutcome {
  reflected: boolean;
  node: NodeShape;
  body: BodyOwner;
}

export interface Evaluation {
  props: Record<PropId, PropOutcome>;
  fns: Record<FnId, FnOutcome>;
  diagnostics: Diagnostic[];
  /** Há erro que impede o UHT de gerar código: o build para antes do compilador. */
  blocked: boolean;
  surface: Surface;
}

/** Tamanho da interface que a classe oferece ao Blueprint e ao editor. */
export interface Surface {
  readable: number;
  writable: number;
  callable: number;
  overridable: number;
  editableInEditor: number;
}

function visibility(cfg: PropConfig, where: 'defaults' | 'instance'): Visibility {
  if (!cfg.reflected || cfg.edit === 'none') return 'absent';
  if (cfg.scope !== 'anywhere' && cfg.scope !== where) return 'absent';
  return cfg.edit === 'edit' ? 'editable' : 'readonly';
}

export function evaluateProp(def: PropDef, cfg: PropConfig): { outcome: PropOutcome; diagnostics: Diagnostic[] } {
  const diagnostics: Diagnostic[] = [];
  const exposedToBp = cfg.reflected && cfg.bp !== 'none';
  const outcome: PropOutcome = {
    reflected: cfg.reflected,
    defaults: visibility(cfg, 'defaults'),
    instance: visibility(cfg, 'instance'),
    get: exposedToBp,
    set: cfg.reflected && cfg.bp === 'readwrite',
    serialized: cfg.reflected,
    gc: !def.isObjectRef ? 'not-a-reference' : cfg.reflected ? 'tracked' : 'invisible',
  };

  if (!cfg.reflected) {
    if (def.isObjectRef) {
      diagnostics.push({
        member: def.id,
        severity: 'warning',
        source: 'doc',
        title: 'Ponteiro para UObject invisível para a engine',
        detail:
          'Sem UPROPERTY, a engine não sabe que este ponteiro existe: ele não impede a coleta do objeto apontado e não é anulado quando o Actor é destruído. Se o Actor morrer, o ponteiro fica dangling.',
      });
    } else {
      diagnostics.push({
        member: def.id,
        severity: 'info',
        source: 'doc',
        title: 'Membro C++ comum',
        detail: 'Sem UPROPERTY o membro não entra na tabela de reflexão: não aparece no editor nem no Blueprint e não é salvo com o asset.',
      });
    }
    return { outcome, diagnostics };
  }

  if (exposedToBp && cfg.access === 'private' && !cfg.allowPrivate) {
    diagnostics.push({
      member: def.id,
      severity: 'error',
      source: 'observed',
      title: `${BP_SPEC[cfg.bp as 'readonly' | 'readwrite']} em membro private`,
      detail:
        'O UHT recusa expor ao Blueprint um membro private. Ou o membro passa a protected/public, ou você declara a intenção com meta = (AllowPrivateAccess = "true").',
    });
  }

  if (cfg.edit === 'none' && cfg.bp === 'none') {
    diagnostics.push({
      member: def.id,
      severity: 'info',
      source: 'doc',
      title: 'Refletido, mas não exposto',
      detail: def.isObjectRef
        ? 'UPROPERTY() sem specifiers: nada aparece no editor, mas a referência passa a ser conhecida pelo garbage collector e é anulada se o Actor apontado for destruído.'
        : 'UPROPERTY() sem specifiers: nada aparece no editor, mas o valor passa a ser serializado com o objeto.',
    });
  }

  if (def.id === 'isOpen' && (cfg.bp === 'readwrite' || cfg.edit === 'edit')) {
    diagnostics.push({
      member: def.id,
      severity: 'warning',
      source: 'design',
      title: 'Estado de runtime alterável de fora',
      detail:
        'bIsOpen deveria mudar apenas dentro de Open(). Se o editor ou qualquer grafo pode gravá-lo, a classe deixa de garantir que “aberta” significa “Open() rodou” — rotação, som e eventos ficam fora de sincronia.',
    });
  }

  if (def.id === 'openAngle' && cfg.bp === 'readwrite') {
    diagnostics.push({
      member: def.id,
      severity: 'warning',
      source: 'design',
      title: 'Dado de tuning gravável em runtime',
      detail: 'Se qualquer grafo pode alterar OpenAngle durante o jogo, o valor ajustado pelo designer deixa de ser confiável. Tuning costuma ser BlueprintReadOnly.',
    });
  }

  return { outcome, diagnostics };
}

export function evaluateFn(def: FnDef, cfg: FnConfig): { outcome: FnOutcome; diagnostics: Diagnostic[] } {
  const diagnostics: Diagnostic[] = [];
  const hasReturn = def.returns !== 'void';
  let node: NodeShape = 'none';
  let body: BodyOwner = 'yours';

  switch (cfg.spec) {
    case 'none':
      break;
    case 'callable':
      node = cfg.isConst && hasReturn ? 'pure' : 'callable';
      if (node === 'pure') {
        diagnostics.push({
          member: def.id,
          severity: 'info',
          source: 'doc',
          title: 'const → nó pure',
          detail: 'Funções const expostas ao Blueprint viram nós pure por padrão: sem pinos de execução. BlueprintPure = false desfaz isso.',
        });
      }
      break;
    case 'pure':
      if (!hasReturn) {
        diagnostics.push({
          member: def.id,
          severity: 'error',
          source: 'observed',
          title: 'BlueprintPure sem valor de saída',
          detail: 'Um nó pure só tem pinos de dados. Sem retorno nem parâmetros de saída não haveria como conectá-lo a nada; o UHT recusa a declaração.',
        });
      } else {
        node = 'pure';
        if (!cfg.isConst) {
          diagnostics.push({
            member: def.id,
            severity: 'warning',
            source: 'design',
            title: 'Pureza prometida, não verificada',
            detail: 'BlueprintPure é um contrato: “não altero o objeto”. Sem const, o compilador não confere a promessa. E o nó pure não guarda o resultado: no compilador de Blueprint da 5.8.4, o código dele é copiado para cada nó com execução que depende do valor, direta ou indiretamente, e roda de novo sempre que esse nó roda. A contagem de chamadas sai do grafo e do fluxo de execução, não do número de fios.',
          });
        }
      }
      break;
    case 'implementable':
      node = hasReturn ? 'override' : 'event';
      body = 'generated';
      break;
    case 'native':
      node = hasReturn ? 'override' : 'event';
      body = 'implementation';
      break;
  }

  if (cfg.spec === 'callable' && (def.id === 'onOpened' || def.id === 'canOpen')) {
    diagnostics.push({
      member: def.id,
      severity: 'warning',
      source: 'design',
      title: 'O Blueprint chama, mas não pode personalizar',
      detail:
        def.id === 'onOpened'
          ? 'OnOpened é uma notificação. Como BlueprintCallable, um grafo consegue dispará-la sem que a porta tenha aberto; como evento, o Blueprint reagiria a ela.'
          : 'CanOpen é uma regra. Como BlueprintCallable, o designer consegue consultá-la, mas não substituí-la sem pedir código novo.',
    });
  }

  return { outcome: { reflected: cfg.spec !== 'none', node, body }, diagnostics };
}

export function evaluate(cfg: ClassConfig): Evaluation {
  const diagnostics: Diagnostic[] = [];
  const propOutcomes = {} as Record<PropId, PropOutcome>;
  const fnOutcomes = {} as Record<FnId, FnOutcome>;

  for (const def of props) {
    const r = evaluateProp(def, cfg.props[def.id]);
    propOutcomes[def.id] = r.outcome;
    diagnostics.push(...r.diagnostics);
  }
  for (const def of fns) {
    const r = evaluateFn(def, cfg.fns[def.id]);
    fnOutcomes[def.id] = r.outcome;
    diagnostics.push(...r.diagnostics);
  }

  const p = Object.values(propOutcomes);
  const f = Object.values(fnOutcomes);
  const surface: Surface = {
    readable: p.filter((o) => o.get).length + f.filter((o) => o.node === 'pure').length,
    writable: p.filter((o) => o.set).length,
    callable: f.filter((o) => o.node === 'callable').length,
    overridable: f.filter((o) => o.node === 'event' || o.node === 'override').length,
    editableInEditor: p.filter((o) => o.defaults === 'editable' || o.instance === 'editable').length,
  };

  return {
    props: propOutcomes,
    fns: fnOutcomes,
    diagnostics,
    blocked: diagnostics.some((d) => d.severity === 'error'),
    surface,
  };
}

/* ------------------------------------------------------------------ */
/* Atualizações de configuração                                        */
/* ------------------------------------------------------------------ */

export function withProp(cfg: ClassConfig, id: PropId, patch: Partial<PropConfig>): ClassConfig {
  const next = { ...cfg.props[id], ...patch };
  // Ligar um specifier implica a macro; desligar a macro limpa os specifiers.
  if (patch.reflected === false) Object.assign(next, { edit: 'none', bp: 'none', allowPrivate: false });
  if (patch.edit && patch.edit !== 'none') next.reflected = true;
  if (patch.bp && patch.bp !== 'none') next.reflected = true;
  if (next.bp === 'none' || next.access === 'public') next.allowPrivate = false;
  return { ...cfg, props: { ...cfg.props, [id]: next } };
}

export function withFn(cfg: ClassConfig, id: FnId, patch: Partial<FnConfig>): ClassConfig {
  const def = fnById.get(id)!;
  const next = { ...cfg.fns[id], ...patch };
  if (!def.constAllowed) next.isConst = false;
  return { ...cfg, fns: { ...cfg.fns, [id]: next } };
}

/* ------------------------------------------------------------------ */
/* Derivados para a interface                                          */
/* ------------------------------------------------------------------ */

/** Números (base 1) das linhas do header que pertencem a um membro. */
export function memberLineNumbers(lines: HeaderLine[], member: MemberId | null): number[] {
  if (!member) return [];
  const out: number[] = [];
  lines.forEach((l, i) => {
    if (l.member === member) out.push(i + 1);
  });
  return out;
}

export interface PalettePin {
  id: string;
  label?: string;
  type: 'exec' | PinKind;
}

/** Um nó que o designer encontra ao clicar com o botão direito no grafo de um Blueprint derivado. */
export interface PaletteNode {
  id: string;
  member: MemberId;
  title: string;
  subtitle?: string;
  kind: 'event' | 'function' | 'pure' | 'variable';
  inputs: PalettePin[];
  outputs: PalettePin[];
}

const TARGET: PalettePin = { id: 'self', label: 'Target', type: 'object' };

/** Nós disponíveis no grafo, na ordem dos membros da classe. */
export function paletteNodes(ev: Evaluation): PaletteNode[] {
  const nodes: PaletteNode[] = [];

  for (const def of props) {
    const o = ev.props[def.id];
    if (o.get) {
      nodes.push({ id: `${def.id}-get`, member: def.id, title: def.display, kind: 'variable', inputs: [], outputs: [{ id: 'v', type: def.pin }] });
    }
    if (o.set) {
      nodes.push({
        id: `${def.id}-set`,
        member: def.id,
        title: 'Set',
        kind: 'function',
        inputs: [
          { id: 'in', type: 'exec' },
          { id: 'v', label: def.display, type: def.pin },
        ],
        outputs: [
          { id: 'out', type: 'exec' },
          { id: 'r', type: def.pin },
        ],
      });
    }
  }

  for (const def of fns) {
    const o = ev.fns[def.id];
    const params: PalettePin[] = def.params.map((p) => ({ id: p.name, label: p.display, type: p.pin }));
    const ret: PalettePin[] = def.returns === 'bool' ? [{ id: 'ret', label: 'Return Value', type: 'bool' }] : [];
    if (o.node === 'callable') {
      nodes.push({
        id: `${def.id}-call`,
        member: def.id,
        title: def.display,
        subtitle: 'Target is Door',
        kind: 'function',
        inputs: [{ id: 'in', type: 'exec' }, TARGET, ...params],
        outputs: [{ id: 'out', type: 'exec' }, ...ret],
      });
    } else if (o.node === 'pure') {
      nodes.push({
        id: `${def.id}-pure`,
        member: def.id,
        title: def.display,
        subtitle: 'Target is Door',
        kind: 'pure',
        inputs: [TARGET, ...params],
        outputs: ret,
      });
    } else if (o.node === 'event') {
      nodes.push({
        id: `${def.id}-event`,
        member: def.id,
        title: `Event ${def.display}`,
        kind: 'event',
        inputs: [],
        outputs: [{ id: 'out', type: 'exec' }, ...params],
      });
    } else if (o.node === 'override') {
      nodes.push({
        id: `${def.id}-override`,
        member: def.id,
        title: def.display,
        subtitle: 'override: grafo de função',
        kind: 'event',
        inputs: [],
        outputs: [{ id: 'out', type: 'exec' }, ...params],
      });
    }
  }
  return nodes;
}

export interface CallStep {
  /** Onde o passo acontece. */
  side: 'cpp' | 'generated' | 'vm' | 'blueprint';
  text: string;
}

/**
 * O caminho de uma chamada à função, do chamador até o corpo que executa.
 * Para eventos, `overridden` diz se o Blueprint derivado implementou a função.
 */
export function callPath(def: FnDef, cfg: FnConfig, overridden: boolean): CallStep[] {
  const name = `ADoor::${def.name}`;
  switch (cfg.spec) {
    case 'none':
      return [
        { side: 'cpp', text: `Código C++ chama ${name} diretamente: o endereço foi resolvido pelo linker.` },
        { side: 'blueprint', text: 'Nenhum grafo consegue chamá-la: não existe entrada com esse nome na tabela de funções da classe.' },
      ];
    case 'callable':
    case 'pure': {
      if (cfg.spec === 'pure' && def.returns === 'void') {
        return [{ side: 'generated', text: 'Nada é gerado: o UHT recusa a declaração antes de o compilador rodar.' }];
      }
      return [
        { side: 'blueprint', text: `O grafo tem um nó ${def.display}. Compilado, ele vira uma instrução de bytecode que referencia a função pelo registro da classe.` },
        { side: 'vm', text: 'A VM avalia os pinos de entrada e guarda os valores no frame da chamada.' },
        { side: 'generated', text: `A VM invoca o thunk gerado pelo UHT, que lê os parâmetros do frame e os converte em argumentos C++.` },
        { side: 'cpp', text: `O thunk chama ${name}, que você escreveu. O retorno é copiado de volta para a VM.` },
        { side: 'cpp', text: `Código C++ continua chamando ${name} diretamente, sem passar por nada disso.` },
      ];
    }
    case 'implementable':
      return [
        { side: 'cpp', text: `Código C++ chama ${def.name}() como uma função qualquer.` },
        { side: 'generated', text: `O corpo de ${name} foi escrito pelo UHT: ele localiza a função pelo nome na classe do objeto e pede à engine que a execute.` },
        overridden
          ? { side: 'vm', text: 'O Blueprint derivado implementa o evento: a VM executa o bytecode do grafo.' }
          : { side: 'vm', text: `Nenhum Blueprint implementa o evento: a chamada não faz nada${def.returns === 'bool' ? ' e o retorno é o valor padrão (false)' : ''}.` },
      ];
    case 'native':
      return [
        { side: 'cpp', text: `Código C++ chama ${def.name}() como uma função qualquer.` },
        { side: 'generated', text: `O corpo de ${name} foi escrito pelo UHT: ele verifica se a classe do objeto tem uma versão em Blueprint.` },
        overridden
          ? { side: 'vm', text: `O Blueprint derivado sobrescreve: a VM executa o grafo. ${def.name}_Implementation só roda se o grafo chamar a versão do pai.` }
          : { side: 'cpp', text: `Não há override: a execução cai em ${name}_Implementation, que você escreveu.` },
      ];
  }
}
