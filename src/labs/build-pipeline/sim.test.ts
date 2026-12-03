import { describe, expect, it } from 'vitest';
import { compile, defaultConfig, preprocess, simulateBuild, type BuildConfig } from './sim';

const cfg = (over: Partial<BuildConfig> = {}): BuildConfig => ({ ...defaultConfig, ...over });

describe('build-pipeline: pré-processamento', () => {
  it('cola damage.h uma única vez em main.cpp quando há #pragma once', () => {
    const tu = preprocess(cfg(), 'main.cpp');
    expect(tu.filter((l) => l.text === 'struct Damage {')).toHaveLength(1);
    expect(tu.some((l) => l.marker === 'skip')).toBe(true);
    expect(tu.every((l) => !l.text.startsWith('#'))).toBe(true);
  });

  it('cola damage.h duas vezes em main.cpp sem include guard', () => {
    const tu = preprocess(cfg({ guards: false }), 'main.cpp');
    expect(tu.filter((l) => l.text === 'struct Damage {')).toHaveLength(2);
  });
});

describe('build-pipeline: compilação', () => {
  it('projeto padrão: combat.o usa applyArmor sem defini-la', () => {
    const obj = compile(cfg(), 'combat.cpp');
    expect(obj.errors).toEqual([]);
    expect(obj.symbols).toContainEqual({ name: 'strike(int)', mangled: '_Z6strikei', kind: 'defined', inline: false });
    expect(obj.symbols).toContainEqual({ name: 'applyArmor(int, int)', mangled: '_Z10applyArmorii', kind: 'undefined' });
  });

  it('sem include guard, só main.cpp falha — com redefinição de tipo', () => {
    const result = simulateBuild(cfg({ guards: false }));
    const failed = result.objects.filter((o) => o.errors.length).map((o) => o.unit);
    expect(failed).toEqual(['main.cpp']);
    expect(result.objects[0].errors[0].message).toContain("redefinition of 'struct Damage'");
    expect(result.link.ran).toBe(false);
    expect(result.status.link).toBe('skipped');
  });
});

describe('build-pipeline: linking', () => {
  it('projeto padrão gera o executável e resolve todos os símbolos', () => {
    const result = simulateBuild(cfg());
    expect(result.status).toEqual({ preprocess: 'ok', compile: 'ok', link: 'ok' });
    expect(result.link.output).toBe('game.exe');
    expect(result.link.resolutions).toContainEqual(
      expect.objectContaining({ from: 'combat.o', to: 'damage.o', symbol: expect.objectContaining({ mangled: '_Z10applyArmorii' }) }),
    );
    expect(result.link.resolutions.every((r) => r.to)).toBe(true);
  });

  it('sem damage.cpp no build: undefined reference', () => {
    const result = simulateBuild(cfg({ linkDamageCpp: false }));
    expect(result.status.compile).toBe('ok');
    expect(result.link.errors.map((e) => e.message)).toEqual(["undefined reference to 'applyArmor(int, int)'"]);
    expect(result.link.output).toBeUndefined();
  });

  it('assinatura divergente compila, mas não linka — e sobra um símbolo sem uso', () => {
    const result = simulateBuild(cfg({ signatureMismatch: true }));
    expect(result.status.compile).toBe('ok');
    expect(result.link.errors[0].message).toBe("undefined reference to 'applyArmor(int, int)'");
    expect(result.link.unused.map((u) => u.symbol.mangled)).toEqual(['_Z10applyArmori']);
  });

  it('definição não-inline em header: multiple definition', () => {
    const result = simulateBuild(cfg({ defInHeader: true }));
    expect(result.status.compile).toBe('ok');
    expect(result.link.errors).toHaveLength(1);
    expect(result.link.errors[0].message).toContain("multiple definition of 'applyArmor(int, int)'");
  });

  it('definição inline em header: o linker funde as cópias', () => {
    const result = simulateBuild(cfg({ defInHeader: true, inlineDef: true }));
    expect(result.status.link).toBe('ok');
    expect(result.link.merged[0].objects).toEqual(['main.o', 'combat.o', 'damage.o']);
  });

  it('definição em header dispensa damage.cpp', () => {
    const result = simulateBuild(cfg({ defInHeader: true, inlineDef: true, linkDamageCpp: false }));
    expect(result.link.output).toBe('game.exe');
  });
});
