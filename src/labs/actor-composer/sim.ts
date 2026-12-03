/**
 * Compositor de Actor: lógica pura (sem React).
 *
 * Modela um Actor como um conjunto de componentes em que só os componentes de
 * cena têm transform e podem formar uma hierarquia de attachment. A composição
 * de transforms é feita em 2D (vista de cima), com escala uniforme:
 *
 *   mundo(filho) = mundo(pai) ∘ relativo(filho)
 *     escala   = escalaPai × escalaFilho
 *     yaw      = yawPai + yawFilho
 *     posição  = posPai + R(yawPai) · (escalaPai × posFilho)
 *
 * É a mesma regra que a Unreal aplica com FTransform em 3D: primeiro escala,
 * depois rotação, depois translação.
 */

export type ComponentKind = 'scene' | 'staticMesh' | 'pointLight' | 'sphere' | 'box' | 'logic';

export interface KindInfo {
  kind: ComponentKind;
  /** Classe C++ da engine (ou do projeto, no caso de `logic`). */
  className: string;
  /** Header que o .cpp precisa incluir para usar a classe. */
  header: string;
  label: string;
  /** Deriva de USceneComponent: tem transform e pode ser anexado. */
  isScene: boolean;
  /** Deriva de UPrimitiveComponent: tem geometria para renderizar e/ou colidir. */
  isPrimitive: boolean;
  defaultName: string;
}

export const KINDS: Record<ComponentKind, KindInfo> = {
  scene: {
    kind: 'scene',
    className: 'USceneComponent',
    header: 'Components/SceneComponent.h',
    label: 'Scene (só transform)',
    isScene: true,
    isPrimitive: false,
    defaultName: 'Pivot',
  },
  staticMesh: {
    kind: 'staticMesh',
    className: 'UStaticMeshComponent',
    header: 'Components/StaticMeshComponent.h',
    label: 'Static Mesh',
    isScene: true,
    isPrimitive: true,
    defaultName: 'Mesh',
  },
  pointLight: {
    kind: 'pointLight',
    className: 'UPointLightComponent',
    header: 'Components/PointLightComponent.h',
    label: 'Point Light',
    isScene: true,
    isPrimitive: false,
    defaultName: 'Light',
  },
  sphere: {
    kind: 'sphere',
    className: 'USphereComponent',
    header: 'Components/SphereComponent.h',
    label: 'Sphere (colisão)',
    isScene: true,
    isPrimitive: true,
    defaultName: 'Trigger',
  },
  box: {
    kind: 'box',
    className: 'UBoxComponent',
    header: 'Components/BoxComponent.h',
    label: 'Box (colisão)',
    isScene: true,
    isPrimitive: true,
    defaultName: 'Blocker',
  },
  logic: {
    kind: 'logic',
    className: 'UHealthComponent',
    header: 'HealthComponent.h',
    label: 'Health (lógica, sem transform)',
    isScene: false,
    isPrimitive: false,
    defaultName: 'Health',
  },
};

export interface Transform2D {
  /** Eixo X (para a frente), em unidades da Unreal. */
  x: number;
  /** Eixo Y (para a direita). */
  y: number;
  /** Rotação em torno de Z, em graus. Positivo gira de +X para +Y. */
  yaw: number;
  /** Escala uniforme. */
  scale: number;
}

export const IDENTITY: Transform2D = { x: 0, y: 0, yaw: 0, scale: 1 };

export interface Comp {
  id: string;
  /** Nome do membro C++ e do subobjeto. */
  name: string;
  kind: ComponentKind;
  /** Pai na hierarquia de attachment. Sempre null para a raiz e para componentes sem transform. */
  parent: string | null;
  /** Transform relativo ao pai. Para a raiz, é o transform do Actor no mundo. */
  rel: Transform2D;
}

export interface ActorState {
  className: string;
  components: Comp[];
  rootId: string;
}

/* ------------------------------------------------------------------ */
/* Matemática                                                          */
/* ------------------------------------------------------------------ */

const round = (n: number, digits = 4) => {
  const f = 10 ** digits;
  const r = Math.round(n * f) / f;
  return Object.is(r, -0) ? 0 : r;
};

export function normalizeYaw(deg: number): number {
  let y = ((deg % 360) + 360) % 360;
  if (y > 180) y -= 360;
  return round(y);
}

/** Rotaciona um vetor por `deg` graus, de +X para +Y. */
export function rotate(x: number, y: number, deg: number): { x: number; y: number } {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { x: round(x * c - y * s), y: round(x * s + y * c) };
}

/** Compõe o transform relativo de um filho com o transform de mundo do pai. */
export function compose(parent: Transform2D, local: Transform2D): Transform2D {
  const offset = rotate(local.x * parent.scale, local.y * parent.scale, parent.yaw);
  return {
    x: round(parent.x + offset.x),
    y: round(parent.y + offset.y),
    yaw: normalizeYaw(parent.yaw + local.yaw),
    scale: round(parent.scale * local.scale),
  };
}

/** Operação inversa: dado o mundo do pai e o mundo desejado do filho, qual é o relativo. */
export function relativeTo(parent: Transform2D, world: Transform2D): Transform2D {
  const d = rotate(world.x - parent.x, world.y - parent.y, -parent.yaw);
  return {
    x: round(d.x / parent.scale),
    y: round(d.y / parent.scale),
    yaw: normalizeYaw(world.yaw - parent.yaw),
    scale: round(world.scale / parent.scale),
  };
}

/* ------------------------------------------------------------------ */
/* Consultas                                                           */
/* ------------------------------------------------------------------ */

export function getComp(state: ActorState, id: string): Comp | undefined {
  return state.components.find((c) => c.id === id);
}

export function isScene(comp: Comp): boolean {
  return KINDS[comp.kind].isScene;
}

/** Cadeia de ancestrais, do pai imediato até a raiz. */
export function ancestors(state: ActorState, id: string): Comp[] {
  const out: Comp[] = [];
  let current = getComp(state, id);
  let guard = 0;
  while (current?.parent && guard++ < 64) {
    const parent = getComp(state, current.parent);
    if (!parent) break;
    out.push(parent);
    current = parent;
  }
  return out;
}

export function childrenOf(state: ActorState, id: string): Comp[] {
  return state.components.filter((c) => c.parent === id);
}

export function descendants(state: ActorState, id: string): Comp[] {
  return childrenOf(state, id).flatMap((c) => [c, ...descendants(state, c.id)]);
}

/** Transform de mundo de um componente de cena; null para componentes sem transform. */
export function worldTransform(state: ActorState, id: string): Transform2D | null {
  const comp = getComp(state, id);
  if (!comp || !isScene(comp)) return null;
  const chain = [comp, ...ancestors(state, id)].reverse();
  return chain.reduce<Transform2D>((world, c) => compose(world, c.rel), IDENTITY);
}

/** Componentes de cena em ordem de criação válida: pais antes dos filhos. */
export function sceneOrder(state: ActorState): { comp: Comp; depth: number }[] {
  const out: { comp: Comp; depth: number }[] = [];
  const walk = (id: string, depth: number) => {
    const comp = getComp(state, id);
    if (!comp) return;
    out.push({ comp, depth });
    childrenOf(state, id).forEach((c) => walk(c.id, depth + 1));
  };
  walk(state.rootId, 0);
  return out;
}

export function logicComponents(state: ActorState): Comp[] {
  return state.components.filter((c) => !isScene(c));
}

/* ------------------------------------------------------------------ */
/* Edição                                                              */
/* ------------------------------------------------------------------ */

export interface Verdict {
  ok: boolean;
  reason?: string;
}

export function canAttach(state: ActorState, childId: string, parentId: string): Verdict {
  const child = getComp(state, childId);
  const parent = getComp(state, parentId);
  if (!child || !parent) return { ok: false, reason: 'Componente inexistente.' };
  if (!isScene(child)) {
    return { ok: false, reason: `${child.name} deriva de UActorComponent: não tem transform, então não há o que anexar.` };
  }
  if (!isScene(parent)) {
    return { ok: false, reason: `${parent.name} não tem transform: nada pode ser anexado a ele.` };
  }
  if (childId === parentId) return { ok: false, reason: 'Um componente não pode ser anexado a si mesmo.' };
  if (childId === state.rootId) {
    return { ok: false, reason: 'A raiz não é anexada a nada: ela define onde o Actor está. Escolha outra raiz primeiro.' };
  }
  if (descendants(state, childId).some((d) => d.id === parentId)) {
    return { ok: false, reason: `${parent.name} está abaixo de ${child.name}: anexar criaria um ciclo.` };
  }
  return { ok: true };
}

function update(state: ActorState, id: string, patch: Partial<Comp>): ActorState {
  return { ...state, components: state.components.map((c) => (c.id === id ? { ...c, ...patch } : c)) };
}

/**
 * Anexa `childId` a `parentId`. Com `keepWorld`, o transform relativo é
 * recalculado para o componente não sair do lugar (KeepWorldTransform); sem
 * ele, o relativo é mantido e o componente "pula" (KeepRelativeTransform).
 */
export function attach(state: ActorState, childId: string, parentId: string, keepWorld = false): ActorState {
  if (!canAttach(state, childId, parentId).ok) return state;
  const child = getComp(state, childId)!;
  let rel = child.rel;
  if (keepWorld) {
    const world = worldTransform(state, childId)!;
    const parentWorld = worldTransform(state, parentId)!;
    rel = relativeTo(parentWorld, world);
  }
  return update(state, childId, { parent: parentId, rel });
}

export function setRelative(state: ActorState, id: string, patch: Partial<Transform2D>): ActorState {
  const comp = getComp(state, id);
  if (!comp || !isScene(comp)) return state;
  const rel = { ...comp.rel, ...patch };
  rel.scale = Math.max(0.25, rel.scale);
  rel.yaw = normalizeYaw(rel.yaw);
  return update(state, id, { rel });
}

/**
 * Torna `id` o RootComponent. A posição de mundo de todos os componentes é
 * preservada: a antiga raiz passa a ser filha da nova.
 */
export function setRoot(state: ActorState, id: string): ActorState {
  const comp = getComp(state, id);
  if (!comp || !isScene(comp) || id === state.rootId) return state;
  const oldRootId = state.rootId;
  const newRootWorld = worldTransform(state, id)!;
  const oldRootWorld = worldTransform(state, oldRootId)!;
  let next = update(state, id, { parent: null, rel: newRootWorld });
  next = { ...next, rootId: id };
  next = update(next, oldRootId, { parent: id, rel: relativeTo(newRootWorld, oldRootWorld) });
  return next;
}

const NAME_OK = /^[A-Z][A-Za-z0-9]*$/;

export function uniqueName(state: ActorState, base: string): string {
  const taken = new Set(state.components.map((c) => c.name));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}${n}`)) n += 1;
  return `${base}${n}`;
}

export function addComponent(state: ActorState, kind: ComponentKind, parentId?: string): { state: ActorState; id: string } {
  const info = KINDS[kind];
  const name = uniqueName(state, info.defaultName);
  const id = `c${state.components.reduce((max, c) => Math.max(max, Number(c.id.slice(1)) || 0), 0) + 1}`;
  const parent = info.isScene ? (parentId && getComp(state, parentId) && isScene(getComp(state, parentId)!) ? parentId : state.rootId) : null;
  const comp: Comp = { id, name, kind, parent, rel: { ...IDENTITY } };
  return { state: { ...state, components: [...state.components, comp] }, id };
}

export function canRemove(state: ActorState, id: string): Verdict {
  if (id === state.rootId) return { ok: false, reason: 'Todo Actor com presença no mundo precisa de um RootComponent. Defina outra raiz antes de remover esta.' };
  return { ok: true };
}

/** Remove um componente; seus filhos sobem para o avô mantendo a posição de mundo. */
export function removeComponent(state: ActorState, id: string): ActorState {
  const comp = getComp(state, id);
  if (!comp || !canRemove(state, id).ok) return state;
  let next = state;
  for (const child of childrenOf(state, id)) {
    next = attach(next, child.id, comp.parent ?? state.rootId, true);
  }
  return { ...next, components: next.components.filter((c) => c.id !== id) };
}

export function rename(state: ActorState, id: string, name: string): ActorState {
  if (!NAME_OK.test(name) || state.components.some((c) => c.id !== id && c.name === name)) return state;
  return update(state, id, { name });
}

/* ------------------------------------------------------------------ */
/* Geração de código                                                   */
/* ------------------------------------------------------------------ */

const num = (n: number) => (Number.isInteger(n) ? `${n}.0` : `${round(n, 2)}`);

export interface GeneratedCode {
  code: string;
  /** Linhas (1-based) que pertencem a cada componente, para destacar a seleção. */
  linesOf: Record<string, number[]>;
}

export function generateHeader(state: ActorState): GeneratedCode {
  const lines: string[] = [];
  const linesOf: Record<string, number[]> = {};
  const push = (text: string, owner?: string) => {
    lines.push(text);
    if (owner) (linesOf[owner] ??= []).push(lines.length);
  };
  const ordered = [...sceneOrder(state).map((s) => s.comp), ...logicComponents(state)];

  push('#pragma once');
  push('');
  push('#include "CoreMinimal.h"');
  push('#include "GameFramework/Actor.h"');
  push(`#include "${state.className.slice(1)}.generated.h"`);
  push('');
  const forwards = [...new Set(ordered.map((c) => KINDS[c.kind].className))].sort();
  forwards.forEach((cls) => push(`class ${cls};`));
  push('');
  push('UCLASS()');
  push(`class MYGAME_API ${state.className} : public AActor`);
  push('{');
  push('    GENERATED_BODY()');
  push('');
  push('public:');
  push(`    ${state.className}();`);
  push('');
  push('private:');
  ordered.forEach((c, i) => {
    push('    UPROPERTY(VisibleAnywhere)', c.id);
    push(`    TObjectPtr<${KINDS[c.kind].className}> ${c.name};`, c.id);
    if (i < ordered.length - 1) push('');
  });
  push('};');
  return { code: lines.join('\n'), linesOf };
}

export function generateConstructor(state: ActorState): GeneratedCode {
  const lines: string[] = [];
  const linesOf: Record<string, number[]> = {};
  const push = (text: string, owner?: string) => {
    lines.push(text);
    if (owner) (linesOf[owner] ??= []).push(lines.length);
  };
  const scene = sceneOrder(state).map((s) => s.comp);
  const logic = logicComponents(state);
  const headers = [...new Set([...scene, ...logic].map((c) => KINDS[c.kind].header))].sort();

  push(`#include "${state.className.slice(1)}.h"`);
  push('');
  headers.forEach((h) => push(`#include "${h}"`));
  push('');
  push(`${state.className}::${state.className}()`);
  push('{');
  scene.forEach((c) => {
    const cls = KINDS[c.kind].className;
    push(`    ${c.name} = CreateDefaultSubobject<${cls}>(TEXT("${c.name}"));`, c.id);
    if (c.id === state.rootId) {
      push(`    SetRootComponent(${c.name});`, c.id);
    } else {
      const parent = getComp(state, c.parent ?? state.rootId)!;
      push(`    ${c.name}->SetupAttachment(${parent.name});`, c.id);
      if (c.rel.x !== 0 || c.rel.y !== 0) push(`    ${c.name}->SetRelativeLocation(FVector(${num(c.rel.x)}, ${num(c.rel.y)}, 0.0));`, c.id);
      if (c.rel.yaw !== 0) push(`    ${c.name}->SetRelativeRotation(FRotator(0.0, ${num(c.rel.yaw)}, 0.0));`, c.id);
      if (c.rel.scale !== 1) push(`    ${c.name}->SetRelativeScale3D(FVector(${num(c.rel.scale)}));`, c.id);
    }
    push('');
  });
  logic.forEach((c) => {
    push(`    ${c.name} = CreateDefaultSubobject<${KINDS[c.kind].className}>(TEXT("${c.name}"));`, c.id);
  });
  if (!logic.length) lines.pop();
  push('}');
  return { code: lines.join('\n'), linesOf };
}

/* ------------------------------------------------------------------ */
/* Presets                                                             */
/* ------------------------------------------------------------------ */

const t = (x = 0, y = 0, yaw = 0, scale = 1): Transform2D => ({ x, y, yaw, scale });

export type PresetId = 'torch' | 'chest' | 'sentry';

export const PRESETS: Record<PresetId, { label: string; describe: string; build: () => ActorState }> = {
  torch: {
    label: 'Tocha de parede',
    describe: 'Um pivô na parede, um braço de metal e a luz na ponta do braço.',
    build: () => ({
      className: 'ATorch',
      rootId: 'c1',
      components: [
        { id: 'c1', name: 'Root', kind: 'scene', parent: null, rel: t(-60, 0, 0) },
        { id: 'c2', name: 'Arm', kind: 'staticMesh', parent: 'c1', rel: t(40, 0, 30) },
        { id: 'c3', name: 'Flame', kind: 'pointLight', parent: 'c2', rel: t(50, 0) },
      ],
    }),
  },
  chest: {
    label: 'Baú destrutível',
    describe: 'O corpo é a raiz; a tampa gira em torno da dobradiça; uma esfera detecta o jogador; a vida é um componente de lógica.',
    build: () => ({
      className: 'AChest',
      rootId: 'c1',
      components: [
        { id: 'c1', name: 'Body', kind: 'staticMesh', parent: null, rel: t(0, 0, 0, 1.5) },
        { id: 'c2', name: 'Lid', kind: 'staticMesh', parent: 'c1', rel: t(-28, 0, 0, 0.6) },
        { id: 'c3', name: 'InteractZone', kind: 'sphere', parent: 'c1', rel: t(40, 0, 0, 1.5) },
        { id: 'c4', name: 'Health', kind: 'logic', parent: null, rel: t() },
      ],
    }),
  },
  sentry: {
    label: 'Sentinela',
    describe: 'Base fixa, torre que gira, luz no cano e uma esfera de detecção — mais um componente de vida.',
    build: () => ({
      className: 'ASentry',
      rootId: 'c1',
      components: [
        { id: 'c1', name: 'Root', kind: 'scene', parent: null, rel: t(0, 0, 0) },
        { id: 'c2', name: 'Base', kind: 'staticMesh', parent: 'c1', rel: t(0, 0, 0, 1.4) },
        { id: 'c3', name: 'Turret', kind: 'staticMesh', parent: 'c1', rel: t(0, 0, 40) },
        { id: 'c4', name: 'Muzzle', kind: 'pointLight', parent: 'c3', rel: t(55, 0) },
        { id: 'c5', name: 'Detection', kind: 'sphere', parent: 'c1', rel: t(0, 0, 0, 3.5) },
        { id: 'c6', name: 'Health', kind: 'logic', parent: null, rel: t() },
      ],
    }),
  },
};
