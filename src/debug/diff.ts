/**
 * Comparação entre paradas observadas. Puro: só lê snapshots já recebidos.
 *
 * Nada aqui volta a execução no tempo: um snapshot anterior é uma fotografia, e o
 * processo real continua onde parou por último.
 */
import type { Frame, Location, MemoryRead, Register, Snapshot, VariableNode, VariableSet } from './contract.ts';

export const HISTORY_LIMIT = 40;

/** Acrescenta (ou substitui, pela mesma parada) e mantém as mais recentes. */
export function remember(history: readonly Snapshot[], snapshot: Snapshot): Snapshot[] {
  return [...history.filter((s) => s.stop.n !== snapshot.stop.n), snapshot].slice(-HISTORY_LIMIT);
}

/**
 * Identidade observável de um frame: distância até a base da pilha, função e o
 * ponto de retorno em quem chamou. Duas chamadas seguidas do mesmo ponto têm a
 * mesma identidade (o GDB também as identifica igual, pela função e pelo endereço
 * da pilha): a interface diz isso ao aluno.
 */
export function frameIdentity(snapshot: Pick<Snapshot, 'depth' | 'frames'>, level: number): string | null {
  const frame = snapshot.frames[level];
  if (!frame) return null;
  const caller = snapshot.frames[level + 1];
  return `${snapshot.depth - level}|${frame.func}|${caller?.address ?? ''}`;
}

const identities = (s: Snapshot): Map<string, Frame> => new Map(s.frames.map((f) => [frameIdentity(s, f.level)!, f]));

/** A pilha observada mostra que o frame desta identidade não existia naquela parada. */
function frameWasGone(s: Snapshot, identity: string): boolean {
  const level = s.depth - Number(identity.slice(0, identity.indexOf('|')));
  if (level < 0) return true;
  // Acima do limite de frames lidos não há como saber.
  return level < s.frames.length && frameIdentity(s, level) !== identity;
}

/**
 * A parada mais recente, do mesmo início do programa, em que este frame era o do topo.
 * Se alguma parada posterior a ela mostra a pilha sem o frame, aquela era outra chamada.
 */
export function baselineFor(history: readonly Snapshot[], snapshot: Snapshot, level: number): Snapshot | null {
  const identity = frameIdentity(snapshot, level);
  for (let i = history.length - 1; i >= 0; i--) {
    const s = history[i];
    if (s.stop.n >= snapshot.stop.n) continue;
    if (s.stop.run !== snapshot.stop.run) return null;
    if (identity === null) return null;
    if (s.view.level === 0 && frameIdentity(s, 0) === identity) return s;
    if (frameWasGone(s, identity)) return null;
  }
  return null;
}

const index = (nodes: readonly VariableNode[], into = new Map<string, VariableNode>()): Map<string, VariableNode> => {
  for (const n of nodes) {
    into.set(n.key, n);
    if (n.children) index(n.children, into);
  }
  return into;
};

const HAS_VALUE = new Set<VariableNode['state']>(['ok', 'null', 'bad-pointer']);

export interface VariableDiff {
  /** Nós cujo valor lido difere do da parada de referência. */
  changed: ReadonlyMap<string, { before: string | null }>;
  /** Variáveis cuja declaração executou entre as duas paradas. */
  initialized: ReadonlySet<string>;
  /** Estavam em escopo no frame na parada de referência e não estão mais. */
  left: VariableNode[];
  /** A lista atual está incompleta ou indisponível: não há como saber o que saiu de escopo. */
  leftUnknown: boolean;
}

export const NO_VARIABLE_DIFF: VariableDiff = { changed: new Map(), initialized: new Set(), left: [], leftUnknown: false };

/** A lista não traz tudo o que está em escopo: a ausência de uma variável nada diz. */
export const isPartial = (set: VariableSet): boolean => !set.available || set.omitted === true;

export function diffVariables(before: readonly VariableNode[], after: readonly VariableNode[], partial = false): VariableDiff {
  const old = index(before);
  const changed = new Map<string, { before: string | null }>();
  const initialized = new Set<string>();
  for (const [key, node] of index(after)) {
    const previous = old.get(key);
    if (!previous) continue;
    if (previous.state === 'pending' && node.state !== 'pending') initialized.add(key);
    else if (HAS_VALUE.has(node.state) && HAS_VALUE.has(previous.state) && (node.value !== previous.value || node.bytes !== previous.bytes || node.digest !== previous.digest)) changed.set(key, { before: previous.value });
    else if (node.state !== previous.state && node.state !== 'pending') changed.set(key, { before: previous.value });
  }
  const present = new Set(after.map((n) => n.key));
  return { changed, initialized, left: partial ? [] : before.filter((n) => !present.has(n.key) && n.role !== 'synthetic'), leftUnknown: partial };
}

export function diffRegisters(before: readonly Register[], after: readonly Register[]): ReadonlyMap<string, string> {
  const old = new Map(before.map((r) => [r.name, r.value]));
  const changed = new Map<string, string>();
  for (const r of after) {
    const previous = old.get(r.name);
    if (previous != null && r.value !== null && previous !== r.value) changed.set(r.name, previous);
  }
  return changed;
}

/** Posições que mudaram, só quando as duas leituras são da mesma região. */
export function diffMemory(before: MemoryRead | null, after: MemoryRead | null): ReadonlyMap<number, number> {
  const changed = new Map<number, number>();
  if (!before || !after || before.address !== after.address) return changed;
  after.bytes.forEach((byte, i) => {
    const previous = before.bytes[i];
    if (byte !== null && previous != null && previous !== byte) changed.set(i, previous);
  });
  return changed;
}

export interface SnapshotDiff {
  /** Os dois são do mesmo início do programa; sem isso, nada é comparável. */
  comparable: boolean;
  from: Location;
  to: Location;
  created: Frame[];
  removed: Frame[];
  registers: ReadonlyMap<string, string>;
  memory: ReadonlyMap<number, number>;
  /** Variáveis só são comparadas quando o frame do topo é o mesmo. */
  variables: VariableDiff | null;
}

export function diffSnapshots(before: Snapshot, after: Snapshot): SnapshotDiff {
  const comparable = before.stop.run === after.stop.run;
  const a = identities(before);
  const b = identities(after);
  const sameFrame = comparable && before.view.level === 0 && after.view.level === 0 && frameIdentity(before, 0) === frameIdentity(after, 0);
  return {
    comparable,
    from: before.stop.location,
    to: after.stop.location,
    created: comparable ? [...b].filter(([id]) => !a.has(id)).map(([, f]) => f) : [],
    removed: comparable ? [...a].filter(([id]) => !b.has(id)).map(([, f]) => f) : [],
    registers: comparable ? diffRegisters(before.registers, after.registers) : new Map(),
    memory: comparable ? diffMemory(before.memory, after.memory) : new Map(),
    variables: sameFrame ? diffVariables(before.view.variables.variables, after.view.variables.variables, isPartial(after.view.variables)) : null,
  };
}
