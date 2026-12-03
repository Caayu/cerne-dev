import { describe, expect, it } from 'vitest';
import {
  callPath,
  designedBoundary,
  evaluate,
  everythingExposed,
  fnById,
  headerLines,
  matchPreset,
  memberLineNumbers,
  nothingExposed,
  paletteNodes,
  propSpecifiers,
  withFn,
  withProp,
  type ClassConfig,
} from './sim';

const text = (cfg: ClassConfig) =>
  headerLines(cfg)
    .map((l) => l.text)
    .join('\n');

describe('reflection-bridge · header gerado', () => {
  it('sem macros, o header é C++ comum com ponteiro cru', () => {
    const h = text(nothingExposed);
    expect(h).not.toContain('UPROPERTY');
    expect(h).not.toContain('UFUNCTION');
    expect(h).toContain('AActor* LastOpener = nullptr;');
    expect(h).toContain('GENERATED_BODY()');
    expect(h).not.toContain('private:');
  });

  it('combina eixo de edição e escopo em um único specifier', () => {
    const base = nothingExposed.props.openAngle;
    expect(propSpecifiers({ ...base, reflected: true, edit: 'edit', scope: 'defaults' })).toEqual(['EditDefaultsOnly', 'Category = "Door"']);
    expect(propSpecifiers({ ...base, reflected: true, edit: 'visible', scope: 'instance', bp: 'readonly' })).toEqual([
      'VisibleInstanceOnly',
      'BlueprintReadOnly',
      'Category = "Door"',
    ]);
    expect(propSpecifiers({ ...base, reflected: true })).toEqual([]);
    expect(propSpecifiers(base)).toEqual([]);
  });

  it('um UPROPERTY troca o ponteiro cru por TObjectPtr', () => {
    const cfg = withProp(nothingExposed, 'lastOpener', { reflected: true });
    expect(text(cfg)).toContain('    UPROPERTY()\n    TObjectPtr<AActor> LastOpener = nullptr;');
  });

  it('membros private vão para a seção private', () => {
    const lines = headerLines(designedBoundary).map((l) => l.text);
    const priv = lines.indexOf('private:');
    expect(priv).toBeGreaterThan(0);
    expect(lines.findIndex((l) => l.includes('bIsOpen'))).toBeGreaterThan(priv);
    expect(lines.findIndex((l) => l.includes('OpenAngle'))).toBeLessThan(priv);
  });

  it('BlueprintNativeEvent declara a função _Implementation virtual', () => {
    const h = text(designedBoundary);
    expect(h).toContain('UFUNCTION(BlueprintNativeEvent, Category = "Door")');
    expect(h).toContain('    bool CanOpen(const AActor* Opener) const;');
    expect(h).toContain('    virtual bool CanOpen_Implementation(const AActor* Opener) const;');
    expect(h).not.toContain('OnOpened_Implementation');
  });

  it('localiza as linhas de um membro', () => {
    const lines = headerLines(designedBoundary);
    const nums = memberLineNumbers(lines, 'canOpen');
    expect(nums).toHaveLength(3);
    nums.forEach((n) => expect(lines[n - 1].text).toMatch(/CanOpen|UFUNCTION/));
    expect(memberLineNumbers(lines, null)).toEqual([]);
  });
});

describe('reflection-bridge · propriedades', () => {
  it('sem UPROPERTY nada é visível, salvo ou rastreado', () => {
    const ev = evaluate(nothingExposed);
    expect(ev.props.openAngle).toMatchObject({ defaults: 'absent', instance: 'absent', get: false, set: false, serialized: false, gc: 'not-a-reference' });
    expect(ev.props.lastOpener.gc).toBe('invisible');
    expect(ev.blocked).toBe(false);
    expect(ev.diagnostics.find((d) => d.member === 'lastOpener')?.severity).toBe('warning');
    expect(ev.surface).toEqual({ readable: 0, writable: 0, callable: 0, overridable: 0, editableInEditor: 0 });
  });

  it('DefaultsOnly e InstanceOnly restringem o painel em que a propriedade aparece', () => {
    const d = evaluate(withProp(nothingExposed, 'openAngle', { edit: 'edit', scope: 'defaults' })).props.openAngle;
    expect([d.defaults, d.instance]).toEqual(['editable', 'absent']);
    const i = evaluate(withProp(nothingExposed, 'openAngle', { edit: 'visible', scope: 'instance' })).props.openAngle;
    expect([i.defaults, i.instance]).toEqual(['absent', 'readonly']);
    const a = evaluate(withProp(nothingExposed, 'openAngle', { edit: 'visible', scope: 'anywhere' })).props.openAngle;
    expect([a.defaults, a.instance]).toEqual(['readonly', 'readonly']);
  });

  it('o eixo do editor e o eixo do Blueprint são independentes', () => {
    const onlyBp = evaluate(withProp(nothingExposed, 'openAngle', { bp: 'readonly' })).props.openAngle;
    expect(onlyBp).toMatchObject({ defaults: 'absent', instance: 'absent', get: true, set: false });
    const onlyEdit = evaluate(withProp(nothingExposed, 'openAngle', { edit: 'edit' })).props.openAngle;
    expect(onlyEdit).toMatchObject({ defaults: 'editable', get: false, set: false });
    const rw = evaluate(withProp(nothingExposed, 'openAngle', { bp: 'readwrite' })).props.openAngle;
    expect(rw).toMatchObject({ get: true, set: true });
  });

  it('UPROPERTY() vazio já basta para serialização e para o garbage collector', () => {
    const ev = evaluate(withProp(nothingExposed, 'lastOpener', { reflected: true }));
    expect(ev.props.lastOpener).toMatchObject({ defaults: 'absent', get: false, serialized: true, gc: 'tracked' });
    expect(ev.diagnostics.some((d) => d.member === 'lastOpener' && d.severity === 'warning')).toBe(false);
  });

  it('expor membro private ao Blueprint bloqueia o build até declarar AllowPrivateAccess', () => {
    let cfg = withProp(nothingExposed, 'isOpen', { access: 'private', bp: 'readonly' });
    let ev = evaluate(cfg);
    expect(ev.blocked).toBe(true);
    const err = ev.diagnostics.find((d) => d.severity === 'error');
    expect(err?.member).toBe('isOpen');
    expect(err?.source).toBe('observed');

    cfg = withProp(cfg, 'isOpen', { allowPrivate: true });
    ev = evaluate(cfg);
    expect(ev.blocked).toBe(false);
    expect(text(cfg)).toContain('meta = (AllowPrivateAccess = "true")');
  });

  it('specifiers de edição em membro private não exigem AllowPrivateAccess', () => {
    const ev = evaluate(withProp(nothingExposed, 'isOpen', { access: 'private', edit: 'visible' }));
    expect(ev.blocked).toBe(false);
  });

  it('avisa quando o estado de runtime fica gravável de fora', () => {
    const ev = evaluate(everythingExposed);
    const warn = ev.diagnostics.find((d) => d.member === 'isOpen' && d.source === 'design');
    expect(warn?.severity).toBe('warning');
    expect(evaluate(designedBoundary).diagnostics.filter((d) => d.severity !== 'info')).toEqual([]);
  });
});

describe('reflection-bridge · funções', () => {
  it('BlueprintCallable gera nó com pinos de execução', () => {
    const ev = evaluate(withFn(nothingExposed, 'open', { spec: 'callable' }));
    expect(ev.fns.open).toEqual({ reflected: true, node: 'callable', body: 'yours' });
    const node = paletteNodes(ev).find((n) => n.member === 'open')!;
    expect(node.inputs[0].type).toBe('exec');
    expect(node.outputs[0].type).toBe('exec');
  });

  it('função const com retorno exposta como BlueprintCallable vira nó pure', () => {
    const ev = evaluate(withFn(nothingExposed, 'isOpenFn', { spec: 'callable', isConst: true }));
    expect(ev.fns.isOpenFn.node).toBe('pure');
    const node = paletteNodes(ev).find((n) => n.member === 'isOpenFn')!;
    expect(node.kind).toBe('pure');
    expect([...node.inputs, ...node.outputs].some((p) => p.type === 'exec')).toBe(false);

    const nonConst = evaluate(withFn(nothingExposed, 'isOpenFn', { spec: 'callable', isConst: false }));
    expect(nonConst.fns.isOpenFn.node).toBe('callable');
  });

  it('BlueprintPure sem valor de saída é recusado', () => {
    const ev = evaluate(withFn(nothingExposed, 'open', { spec: 'pure' }));
    expect(ev.blocked).toBe(true);
    expect(ev.fns.open.node).toBe('none');
    expect(paletteNodes(ev).some((n) => n.member === 'open')).toBe(false);
  });

  it('BlueprintPure sem const funciona, mas gera aviso de projeto', () => {
    const ev = evaluate(withFn(nothingExposed, 'isOpenFn', { spec: 'pure', isConst: false }));
    expect(ev.blocked).toBe(false);
    expect(ev.fns.isOpenFn.node).toBe('pure');
    expect(ev.diagnostics.some((d) => d.member === 'isOpenFn' && d.source === 'design')).toBe(true);
  });

  it('funções void não aceitam const no modelo', () => {
    expect(withFn(nothingExposed, 'open', { isConst: true }).fns.open.isConst).toBe(false);
  });

  it('eventos: quem escreve o corpo muda conforme o specifier', () => {
    const impl = evaluate(withFn(nothingExposed, 'onOpened', { spec: 'implementable' }));
    expect(impl.fns.onOpened).toEqual({ reflected: true, node: 'event', body: 'generated' });
    const native = evaluate(withFn(nothingExposed, 'canOpen', { spec: 'native' }));
    expect(native.fns.canOpen).toEqual({ reflected: true, node: 'override', body: 'implementation' });
    expect(evaluate(nothingExposed).fns.canOpen.body).toBe('yours');
  });

  it('evento sem retorno vira nó de evento; com retorno, função sobrescrevível', () => {
    const ev = evaluate(designedBoundary);
    const nodes = paletteNodes(ev);
    expect(nodes.find((n) => n.member === 'onOpened')?.title).toBe('Event On Opened');
    const canOpen = nodes.find((n) => n.member === 'canOpen')!;
    expect(canOpen.subtitle).toContain('override');
    expect(canOpen.outputs.map((p) => p.type)).toEqual(['exec', 'object']);
  });
});

describe('reflection-bridge · visão de conjunto', () => {
  it('a fronteira projetada expõe menos do que “tudo exposto”', () => {
    const all = evaluate(everythingExposed).surface;
    const designed = evaluate(designedBoundary).surface;
    expect(all.writable).toBe(3);
    expect(designed.writable).toBe(0);
    expect(designed.overridable).toBe(2);
    expect(all.overridable).toBe(0);
    expect(designed.editableInEditor).toBe(1);
  });

  it('nós da paleta seguem a exposição: Get e Set para ReadWrite, só Get para ReadOnly', () => {
    const all = paletteNodes(evaluate(everythingExposed)).map((n) => n.id);
    expect(all).toEqual(expect.arrayContaining(['openAngle-get', 'openAngle-set', 'isOpen-set', 'lastOpener-set', 'open-call']));
    const designed = paletteNodes(evaluate(designedBoundary)).map((n) => n.id);
    expect(designed).toEqual(['openAngle-get', 'open-call', 'isOpenFn-pure', 'onOpened-event', 'canOpen-override']);
    expect(paletteNodes(evaluate(nothingExposed))).toEqual([]);
  });

  it('reconhece os presets e detecta quando a configuração deixou de ser um deles', () => {
    expect(matchPreset(nothingExposed)).toBe('nothing');
    expect(matchPreset(designedBoundary)).toBe('designed');
    expect(matchPreset(withProp(designedBoundary, 'openAngle', { bp: 'readwrite' }))).toBeNull();
  });

  it('desligar a macro limpa os specifiers; ligar um specifier liga a macro', () => {
    const on = withProp(nothingExposed, 'openAngle', { edit: 'edit' });
    expect(on.props.openAngle.reflected).toBe(true);
    const off = withProp(everythingExposed, 'openAngle', { reflected: false });
    expect(off.props.openAngle).toMatchObject({ reflected: false, edit: 'none', bp: 'none' });
    expect(nothingExposed.props.openAngle.reflected).toBe(false);
  });

  it('o caminho da chamada de um evento depende de o Blueprint tê-lo implementado', () => {
    const def = fnById.get('canOpen')!;
    const cfg = designedBoundary.fns.canOpen;
    const withOverride = callPath(def, cfg, true);
    const without = callPath(def, cfg, false);
    expect(withOverride.at(-1)?.side).toBe('vm');
    expect(without.at(-1)?.side).toBe('cpp');
    expect(without.at(-1)?.text).toContain('CanOpen_Implementation');

    const plain = callPath(fnById.get('open')!, nothingExposed.fns.open, false);
    expect(plain.some((s) => s.side === 'generated')).toBe(false);
    const callable = callPath(fnById.get('open')!, designedBoundary.fns.open, false);
    expect(callable.map((s) => s.side)).toEqual(['blueprint', 'vm', 'generated', 'cpp', 'cpp']);
  });
});
