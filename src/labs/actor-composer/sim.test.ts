import { describe, expect, it } from 'vitest';
import {
  addComponent,
  attach,
  canAttach,
  canRemove,
  compose,
  generateConstructor,
  generateHeader,
  getComp,
  PRESETS,
  relativeTo,
  removeComponent,
  rotate,
  sceneOrder,
  setRelative,
  setRoot,
  worldTransform,
  type ActorState,
  type Transform2D,
} from './sim';

const T = (x: number, y: number, yaw = 0, scale = 1): Transform2D => ({ x, y, yaw, scale });

describe('actor-composer: composição de transforms', () => {
  it('rotação positiva leva +X para +Y', () => {
    expect(rotate(10, 0, 90)).toEqual({ x: 0, y: 10 });
    expect(rotate(10, 0, 180)).toEqual({ x: -10, y: 0 });
  });

  it('aplica escala, depois rotação, depois translação do pai', () => {
    // pai em (100, 0), yaw 90, escala 2; filho relativo (10, 0)
    expect(compose(T(100, 0, 90, 2), T(10, 0))).toEqual(T(100, 20, 90, 2));
  });

  it('acumula rotação e escala ao longo da cadeia', () => {
    const root = T(0, 0, 90);
    const arm = compose(root, T(50, 0, 90));
    expect(arm).toEqual(T(0, 50, 180, 1));
    expect(compose(arm, T(10, 0))).toEqual(T(-10, 50, 180, 1));
  });

  it('relativeTo é o inverso de compose', () => {
    const parent = T(30, -20, 37, 1.5);
    const local = T(12, 8, -15, 2);
    const back = relativeTo(parent, compose(parent, local));
    expect(back.x).toBeCloseTo(local.x, 3);
    expect(back.y).toBeCloseTo(local.y, 3);
    expect(back.yaw).toBeCloseTo(local.yaw, 3);
    expect(back.scale).toBeCloseTo(local.scale, 3);
  });
});

describe('actor-composer: hierarquia', () => {
  const torch = (): ActorState => PRESETS.torch.build();

  it('mover ou girar a raiz arrasta toda a subárvore', () => {
    const before = worldTransform(torch(), 'c3')!;
    const moved = setRelative(torch(), 'c1', { x: 40 });
    const after = worldTransform(moved, 'c3')!;
    expect(after.x - before.x).toBeCloseTo(100, 3);
    expect(after.y).toBeCloseTo(before.y, 3);

    const rotated = setRelative(torch(), 'c1', { yaw: 90 });
    expect(worldTransform(rotated, 'c3')!.yaw).toBe(120);
    expect(getComp(rotated, 'c3')!.rel).toEqual(getComp(torch(), 'c3')!.rel);
  });

  it('o relativo do filho não muda quando o pai muda', () => {
    const moved = setRelative(torch(), 'c2', { x: 0, y: 0, yaw: 0 });
    expect(getComp(moved, 'c3')!.rel).toEqual(T(50, 0));
    expect(worldTransform(moved, 'c3')).toEqual(T(-10, 0));
  });

  it('componente de lógica não tem transform nem pode ser anexado', () => {
    const chest = PRESETS.chest.build();
    expect(worldTransform(chest, 'c4')).toBeNull();
    expect(canAttach(chest, 'c4', 'c1').ok).toBe(false);
    expect(canAttach(chest, 'c2', 'c4').ok).toBe(false);
    expect(setRelative(chest, 'c4', { x: 10 })).toBe(chest);
  });

  it('recusa ciclos, auto-anexo e anexar a raiz', () => {
    const s = torch();
    expect(canAttach(s, 'c2', 'c3').ok).toBe(false);
    expect(canAttach(s, 'c2', 'c2').ok).toBe(false);
    expect(canAttach(s, 'c1', 'c3').ok).toBe(false);
    expect(attach(s, 'c2', 'c3')).toBe(s);
  });

  it('reanexar mantendo o relativo faz o componente pular; mantendo o mundo, não', () => {
    const s = torch();
    const worldBefore = worldTransform(s, 'c3')!;
    const jump = attach(s, 'c3', 'c1');
    expect(getComp(jump, 'c3')!.rel).toEqual(getComp(s, 'c3')!.rel);
    expect(worldTransform(jump, 'c3')).not.toEqual(worldBefore);
    const stay = attach(s, 'c3', 'c1', true);
    const worldAfter = worldTransform(stay, 'c3')!;
    expect(worldAfter.x).toBeCloseTo(worldBefore.x, 3);
    expect(worldAfter.y).toBeCloseTo(worldBefore.y, 3);
    expect(worldAfter.yaw).toBeCloseTo(worldBefore.yaw, 3);
  });

  it('trocar a raiz preserva as posições de mundo', () => {
    const s = PRESETS.sentry.build();
    const before = s.components.map((c) => worldTransform(s, c.id));
    const next = setRoot(s, 'c3');
    expect(next.rootId).toBe('c3');
    expect(getComp(next, 'c3')!.parent).toBeNull();
    expect(getComp(next, 'c1')!.parent).toBe('c3');
    next.components.forEach((c, i) => {
      const w = worldTransform(next, c.id);
      if (!before[i]) expect(w).toBeNull();
      else {
        expect(w!.x).toBeCloseTo(before[i]!.x, 3);
        expect(w!.y).toBeCloseTo(before[i]!.y, 3);
        expect(w!.yaw).toBeCloseTo(before[i]!.yaw, 3);
      }
    });
  });

  it('não remove a raiz; ao remover um nó intermediário os filhos sobem sem sair do lugar', () => {
    const s = torch();
    expect(canRemove(s, 'c1').ok).toBe(false);
    expect(removeComponent(s, 'c1')).toBe(s);
    const flame = worldTransform(s, 'c3')!;
    const next = removeComponent(s, 'c2');
    expect(next.components.map((c) => c.id)).toEqual(['c1', 'c3']);
    expect(getComp(next, 'c3')!.parent).toBe('c1');
    expect(worldTransform(next, 'c3')!.x).toBeCloseTo(flame.x, 3);
  });

  it('novos componentes de cena entram sob a raiz; os de lógica, fora da hierarquia', () => {
    const s = torch();
    const a = addComponent(s, 'sphere');
    expect(getComp(a.state, a.id)!.parent).toBe('c1');
    const b = addComponent(a.state, 'logic');
    expect(getComp(b.state, b.id)!.parent).toBeNull();
    const c = addComponent(b.state, 'logic');
    expect(getComp(c.state, c.id)!.name).toBe('Health2');
  });
});

describe('actor-composer: código gerado', () => {
  it('cria pais antes de filhos e define a raiz', () => {
    const s = PRESETS.sentry.build();
    const { code } = generateConstructor(s);
    const order = sceneOrder(s).map((x) => x.comp.name);
    const positions = order.map((name) => code.indexOf(`${name} = CreateDefaultSubobject`));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(code).toContain('SetRootComponent(Root);');
    expect(code).toContain('Muzzle->SetupAttachment(Turret);');
    expect(code).toContain('Turret->SetRelativeRotation(FRotator(0.0, 40.0, 0.0));');
    expect(code).toContain('Detection->SetRelativeScale3D(FVector(3.5));');
    expect(code).toContain('#include "Components/SphereComponent.h"');
  });

  it('componente de lógica é criado sem attachment; a raiz não recebe transform relativo', () => {
    const { code } = generateConstructor(PRESETS.chest.build());
    expect(code).toContain('Health = CreateDefaultSubobject<UHealthComponent>(TEXT("Health"));');
    expect(code).not.toContain('Health->SetupAttachment');
    expect(code).not.toContain('Body->SetRelative');
    expect(code).not.toContain('Body->SetupAttachment');
  });

  it('o header declara cada componente como UPROPERTY com TObjectPtr e mapeia as linhas', () => {
    const s = PRESETS.chest.build();
    const { code, linesOf } = generateHeader(s);
    expect(code).toContain('TObjectPtr<UStaticMeshComponent> Lid;');
    expect(code).toContain('class UHealthComponent;');
    expect(code.match(/UPROPERTY\(VisibleAnywhere\)/g)).toHaveLength(4);
    const lines = code.split('\n');
    expect(linesOf.c2.map((n) => lines[n - 1].trim())).toEqual(['UPROPERTY(VisibleAnywhere)', 'TObjectPtr<UStaticMeshComponent> Lid;']);
  });
});
