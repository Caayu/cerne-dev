import { describe, expect, it } from 'vitest';
import { changedAt, EMPTY, FLAG_LABEL, FLAG_ORDER, indexOfStep, SCENARIO_ORDER, SCENARIOS, stateAt } from './sim';

const all = SCENARIO_ORDER.map((id) => SCENARIOS[id]);

describe('actor-lifecycle: integridade dos cenários', () => {
  it('cada cenário tem passos com id único, explicação, ação segura e erro típico', () => {
    for (const sc of all) {
      expect(sc.steps.length).toBeGreaterThanOrEqual(5);
      expect(new Set(sc.steps.map((s) => s.id)).size).toBe(sc.steps.length);
      for (const step of sc.steps) {
        expect(step.what.length).toBeGreaterThan(40);
        expect(step.safe.length).toBeGreaterThanOrEqual(1);
        expect(step.mistake.action.length).toBeGreaterThan(10);
        expect(step.mistake.why.length).toBeGreaterThan(20);
      }
    }
  });

  it('todo fato tem rótulo', () => {
    expect(FLAG_ORDER).toHaveLength(Object.keys(EMPTY).length);
    for (const key of FLAG_ORDER) expect(FLAG_LABEL[key].length).toBeGreaterThan(5);
  });

  it('invariantes valem em todo passo: tick só em jogo, jogo só com componentes prontos, nada em jogo depois de liberado', () => {
    for (const sc of all) {
      sc.steps.forEach((_, i) => {
        const s = stateAt(sc, i);
        if (s.ticking) expect(s.inPlay).toBe(true);
        if (s.inPlay) expect(s.componentsReady && s.constructed && s.instanceValues).toBe(true);
        if (s.freed) expect(s.inPlay || s.constructed).toBe(false);
        if (s.constructed) expect(s.cdo).toBe(true);
      });
    }
  });
});

describe('actor-lifecycle: estado derivado', () => {
  it('retroceder é exato: o estado depende só do índice', () => {
    const sc = SCENARIOS.spawned;
    const forward = sc.steps.map((_, i) => stateAt(sc, i));
    const backward = sc.steps.map((_, i) => stateAt(sc, sc.steps.length - 1 - i)).reverse();
    expect(backward).toEqual(forward);
    expect(stateAt(sc, -1)).toEqual(sc.initial);
    expect(stateAt(sc, 999)).toEqual(forward[forward.length - 1]);
  });

  it('changedAt aponta só o que mudou no passo', () => {
    const sc = SCENARIOS.placed;
    expect(changedAt(sc, 0)).toEqual(['cdo']);
    expect(changedAt(sc, indexOfStep(sc, 'pre-init'))).toEqual([]);
    expect(changedAt(sc, indexOfStep(sc, 'begin-play'))).toEqual(['inPlay']);
  });
});

describe('actor-lifecycle: ordem documentada', () => {
  it('o primeiro construtor é o do CDO, e nele não existe instância nem jogo', () => {
    for (const id of ['placed', 'spawned'] as const) {
      const sc = SCENARIOS[id];
      expect(sc.steps[0].subject).toBe('cdo');
      expect(stateAt(sc, 0)).toEqual({ ...EMPTY, cdo: true });
    }
  });

  it('no construtor da instância os valores por instância ainda não foram aplicados', () => {
    for (const id of ['placed', 'spawned'] as const) {
      const sc = SCENARIOS[id];
      const s = stateAt(sc, indexOfStep(sc, 'instance-ctor'));
      expect(s.constructed).toBe(true);
      expect(s.instanceValues).toBe(false);
      expect(s.componentsReady).toBe(false);
      expect(s.inPlay).toBe(false);
    }
  });

  it('PostLoad e PostActorCreated são mutuamente exclusivos', () => {
    expect(indexOfStep(SCENARIOS.placed, 'post-load')).toBeGreaterThan(0);
    expect(indexOfStep(SCENARIOS.placed, 'post-actor-created')).toBe(-1);
    expect(indexOfStep(SCENARIOS.spawned, 'post-actor-created')).toBeGreaterThan(0);
    expect(indexOfStep(SCENARIOS.spawned, 'post-load')).toBe(-1);
  });

  it('a inicialização dos componentes vem na ordem Pre → Initialize → Post → BeginPlay → Tick', () => {
    for (const id of ['placed', 'spawned'] as const) {
      const sc = SCENARIOS[id];
      const order = ['instance-ctor', 'pre-init', 'init-component', 'post-init', 'begin-play', 'tick'].map((step) => indexOfStep(sc, step));
      expect(order.every((i) => i >= 0)).toBe(true);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      const atBeginPlay = stateAt(sc, indexOfStep(sc, 'begin-play'));
      expect(atBeginPlay.componentsReady).toBe(true);
      expect(atBeginPlay.instanceValues).toBe(true);
      expect(atBeginPlay.ticking).toBe(false);
    }
  });

  it('no spawn, OnConstruction vem depois de PostActorCreated e antes da inicialização; OnActorSpawned vem antes de BeginPlay', () => {
    const sc = SCENARIOS.spawned;
    const i = (id: string) => indexOfStep(sc, id);
    expect(i('spawn-call')).toBeLessThan(i('instance-ctor'));
    expect(i('post-actor-created')).toBeLessThan(i('on-construction'));
    expect(i('on-construction')).toBeLessThan(i('pre-init'));
    expect(i('post-init')).toBeLessThan(i('on-actor-spawned'));
    expect(i('on-actor-spawned')).toBeLessThan(i('begin-play'));
  });

  it('Destroy: EndPlay tira do jogo, mas a memória só é liberada em FinishDestroy', () => {
    const sc = SCENARIOS.destroyed;
    const afterEndPlay = stateAt(sc, indexOfStep(sc, 'end-play'));
    expect(afterEndPlay.inPlay).toBe(false);
    expect(afterEndPlay.ticking).toBe(false);
    expect(afterEndPlay.constructed).toBe(true);
    expect(afterEndPlay.freed).toBe(false);
    const pending = stateAt(sc, indexOfStep(sc, 'pending'));
    expect(pending.pendingDestroy).toBe(true);
    expect(pending.freed).toBe(false);
    const end = stateAt(sc, sc.steps.length - 1);
    expect(end.freed).toBe(true);
    expect(end.cdo).toBe(true);
  });

  it('fim do jogo: EndPlay acontece sem Destroy, e o CDO sobrevive', () => {
    const sc = SCENARIOS.teardown;
    expect(indexOfStep(sc, 'destroy-call')).toBe(-1);
    expect(indexOfStep(sc, 'end-play')).toBe(1);
    const end = stateAt(sc, sc.steps.length - 1);
    expect(end).toEqual({ ...EMPTY, cdo: true, pendingDestroy: true, freed: true });
  });
});
