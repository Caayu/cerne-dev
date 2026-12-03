import { describe, expect, it } from 'vitest';
import { buildTrace, flattenParts, resolveCall, scenarios, vtableOf, type ClassTable, type Step } from './sim';

const last = (steps: Step[]) => steps[steps.length - 1];
const calls = (steps: Step[], kind: 'ctor' | 'dtor' | 'call') =>
  last(steps)
    .log.filter((e) => e.kind === kind)
    .map((e) => e.text);

describe('object-lifecycle: regras de despacho', () => {
  const classes: ClassTable = {
    Weapon: {
      name: 'Weapon',
      members: [],
      virtualDtor: true,
      methods: [
        { name: 'attack', virtual: true, marker: '' },
        { name: 'describe', virtual: false, marker: '' },
      ],
    },
    Bow: {
      name: 'Bow',
      base: 'Weapon',
      members: [],
      methods: [
        { name: 'attack', virtual: true, marker: '' },
        { name: 'describe', virtual: false, marker: '' },
      ],
    },
    Club: { name: 'Club', base: 'Weapon', members: [] },
  };

  it('a vtable da derivada reaproveita os slots da base e troca as implementações sobrescritas', () => {
    expect(vtableOf(classes, 'Weapon').map((s) => s.impl)).toEqual(['Weapon::~Weapon', 'Weapon::attack']);
    expect(vtableOf(classes, 'Bow').map((s) => s.impl)).toEqual(['Bow::~Bow', 'Bow::attack']);
    expect(vtableOf(classes, 'Bow').map((s) => s.fn)).toEqual(vtableOf(classes, 'Weapon').map((s) => s.fn));
  });

  it('quem não sobrescreve herda a implementação da base no slot', () => {
    expect(vtableOf(classes, 'Club')[1]).toMatchObject({ impl: 'Weapon::attack', owner: 'Weapon' });
  });

  it('função virtual é decidida pelo tipo dinâmico; não virtual, pelo estático', () => {
    expect(resolveCall(classes, 'Weapon', 'Bow', 'attack')).toMatchObject({ virtual: true, target: 'Bow::attack', slot: 1 });
    expect(resolveCall(classes, 'Weapon', 'Bow', 'describe')).toMatchObject({ virtual: false, target: 'Weapon::describe' });
    expect(resolveCall(classes, 'Bow', 'Bow', 'describe')).toMatchObject({ virtual: false, target: 'Bow::describe' });
    expect(resolveCall(classes, 'Weapon', 'Weapon', 'attack').target).toBe('Weapon::attack');
  });
});

describe('object-lifecycle: cenários', () => {
  it('todos os cenários geram passos com linhas válidas e narração', () => {
    for (const scenario of scenarios) {
      for (const virtualDtor of [false, true]) {
        const { code, steps } = buildTrace(scenario.id, { virtualDtor });
        const total = code.split('\n').length;
        expect(steps.length, scenario.id).toBeGreaterThanOrEqual(5);
        for (const step of steps) {
          expect(step.line >= 1 && step.line <= total, `${scenario.id}: linha ${step.line}`).toBe(true);
          expect(step.title.length).toBeGreaterThan(3);
          expect(step.text.length).toBeGreaterThan(20);
        }
      }
    }
  });

  it('membros: construídos na ordem de declaração, destruídos na inversa — apesar da lista de inicialização', () => {
    const { steps } = buildTrace('members');
    expect(calls(steps, 'ctor')).toEqual(['Health::Health()', 'Stamina::Stamina()', 'Character::Character()']);
    expect(calls(steps, 'dtor')).toEqual(['Character::~Character()', 'Stamina::~Stamina()', 'Health::~Health()']);
    expect(last(steps).output).toEqual(['Health()', 'Stamina()', 'Character()', '-- em jogo --', '~Character()', '~Stamina()', '~Health()']);
  });

  it('membros: o objeto só fica vivo depois do corpo do construtor', () => {
    const { steps } = buildTrace('members');
    const body = steps.find((s) => s.title === 'Character::Character()')!;
    expect(body.objects[0].root.state).toBe('constructing');
    expect(body.objects[0].root.children.map((c) => c.state)).toEqual(['alive', 'alive']);
    expect(steps[steps.indexOf(body) + 1].objects[0].root.state).toBe('alive');
  });

  it('escopos: cada bloco destrói seus objetos na ordem inversa, na chave que fecha', () => {
    const { steps } = buildTrace('scopes');
    expect(last(steps).output).toEqual(['+ shield', '+ haste', '+ rage', '- rage', '- haste', '+ regen', '- regen', '- shield']);
    const regenBorn = steps.find((s) => s.output.includes('+ regen'))!;
    const state = (name: string) => regenBorn.objects.find((o) => o.name === name)!.root.state;
    expect([state('shield'), state('haste'), state('rage')]).toEqual(['alive', 'destroyed', 'destroyed']);
  });

  it('herança: base, membros, corpo — e o espelho na destruição', () => {
    const { steps } = buildTrace('inheritance');
    expect(last(steps).output).toEqual(['Weapon()', 'Grip()', 'Sword()', '~Sword()', '~Grip()', '~Weapon()']);
    const blade = steps[0].objects[0];
    expect(blade.root.children.map((c) => `${c.role}:${c.label}`)).toEqual(['base:Weapon', 'member:m_grip']);
    expect(flattenParts(last(steps).objects[0].root).every((p) => p.state === 'destroyed')).toBe(true);
  });

  it('chamada virtual: o vptr muda durante a construção e decide o alvo', () => {
    const { steps } = buildTrace('virtual-call');
    const vptrs = steps.filter((s) => s.title.includes('construtor implícito')).map((s) => s.objects[0].vptr);
    expect(vptrs).toEqual(['Weapon', 'Bow']);
    expect(last(steps).output).toEqual(['flecha', 'uma arma', 'um arco']);
    const phases = steps.filter((s) => s.dispatch?.expr === 'weapon->attack()').map((s) => s.dispatch!.phase);
    expect(phases).toEqual(['vptr', 'slot', 'call']);
    const direct = steps.find((s) => s.dispatch?.expr === 'weapon->describe()')!.dispatch!;
    expect(direct).toMatchObject({ virtual: false, phase: 'static', target: 'Weapon::describe', dynamicType: 'Bow' });
  });

  it('delete pela base sem destrutor virtual: só ~Weapon roda e o resto fica sem destruir (UB)', () => {
    const { steps } = buildTrace('delete-base', { virtualDtor: false });
    expect(last(steps).output).toEqual(['~Weapon()']);
    expect(steps.some((s) => s.ub)).toBe(true);
    const parts = flattenParts(last(steps).objects[0].root);
    expect(parts.find((p) => p.label === 'm_quiver')!.state).toBe('leaked');
    expect(parts.find((p) => p.label === 'Weapon')!.state).toBe('destroyed');
    expect(last(steps).objects[0].hasVptr).toBe(false);
  });

  it('delete pela base com destrutor virtual: destruição completa, pela vtable', () => {
    const { steps, code } = buildTrace('delete-base', { virtualDtor: true });
    expect(code).toContain('virtual ~Weapon()');
    expect(last(steps).output).toEqual(['~Bow()', '~Quiver(): flechas devolvidas', '~Weapon()']);
    expect(steps.some((s) => s.ub)).toBe(false);
    expect(steps.find((s) => s.dispatch)!.dispatch).toMatchObject({ target: 'Bow::~Bow', slot: 0, staticType: 'Weapon' });
    expect(flattenParts(last(steps).objects[0].root).every((p) => p.state === 'destroyed')).toBe(true);
  });

  it('slicing: a cópia por valor é um Weapon de verdade; a referência continua sendo o Bow', () => {
    const { steps } = buildTrace('slicing');
    expect(last(steps).output).toEqual(['10', '15']);
    const copied = steps.find((s) => s.objects.some((o) => o.name === 'w'))!;
    const w = copied.objects.find((o) => o.name === 'w')!;
    expect(w.type).toBe('Weapon');
    expect(w.vptr).toBe('Weapon');
    expect(flattenParts(w.root).map((p) => p.label)).toEqual(['w', 'm_base']);
    const targets = steps.filter((s) => s.dispatch?.phase === 'call').map((s) => s.dispatch!.target);
    expect(targets).toEqual(['Weapon::damage', 'Bow::damage']);
    const byRef = steps.find((s) => s.pointers.some((p) => p.kind === 'reference'))!;
    expect(byRef.objects.filter((o) => !o.released).map((o) => o.name)).toEqual(['bow']);
  });

  it('retroceder é exato: cada passo guarda sua própria fotografia', () => {
    const { steps } = buildTrace('inheritance');
    const snapshot = JSON.stringify(steps[1]);
    steps[4].objects[0].root.state = 'leaked';
    expect(JSON.stringify(steps[1])).toBe(snapshot);
  });
});
