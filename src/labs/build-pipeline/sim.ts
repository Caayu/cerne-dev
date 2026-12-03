/**
 * Simulação do pipeline de build de um mini-projeto C++ de três translation units.
 *
 * Lógica pura (sem React): o pré-processador é implementado de verdade sobre
 * os arquivos virtuais (#include e #pragma once); compilação e linking são
 * modelados no nível de SÍMBOLOS — exatamente o nível em que o linker raciocina.
 */

export interface BuildConfig {
  /** Headers têm `#pragma once`. */
  guards: boolean;
  /** `applyArmor` é DEFINIDA dentro de damage.h (em vez de apenas declarada). */
  defInHeader: boolean;
  /** A definição no header é marcada `inline`. Só tem efeito com defInHeader. */
  inlineDef: boolean;
  /** damage.cpp participa do build (é compilado e entregue ao linker). */
  linkDamageCpp: boolean;
  /** damage.cpp define `applyArmor(int)` em vez de `applyArmor(int, int)`. */
  signatureMismatch: boolean;
}

export const defaultConfig: BuildConfig = {
  guards: true,
  defInHeader: false,
  inlineDef: false,
  linkDamageCpp: true,
  signatureMismatch: false,
};

export type FileName = 'damage.h' | 'combat.h' | 'main.cpp' | 'combat.cpp' | 'damage.cpp';
export const units = ['main.cpp', 'combat.cpp', 'damage.cpp'] as const;
export type Unit = (typeof units)[number];

export function objectName(unit: Unit): string {
  return unit.replace('.cpp', '.o');
}

/* ------------------------------------------------------------------ */
/* Fontes                                                              */
/* ------------------------------------------------------------------ */

export function sources(cfg: BuildConfig): Record<FileName, string[]> {
  const guard = cfg.guards ? ['#pragma once', ''] : [];
  const armorInHeader = cfg.defInHeader
    ? [
        `${cfg.inlineDef ? 'inline ' : ''}int applyArmor(int raw, int armor) {`,
        '    return raw > armor ? raw - armor : 0;',
        '}',
      ]
    : ['int applyArmor(int raw, int armor);'];

  const damageCpp: string[] = ['#include "damage.h"', ''];
  if (cfg.signatureMismatch) {
    damageCpp.push('int applyArmor(int raw) {', '    return raw > 5 ? raw - 5 : 0;', '}');
  } else if (!cfg.defInHeader) {
    damageCpp.push('int applyArmor(int raw, int armor) {', '    return raw > armor ? raw - armor : 0;', '}');
  } else {
    damageCpp.push('// a definição foi movida para damage.h');
  }

  return {
    'damage.h': [...guard, 'struct Damage {', '    int amount;', '};', '', ...armorInHeader],
    'combat.h': [...guard, '#include "damage.h"', '', 'int strike(int base);'],
    'main.cpp': ['#include "combat.h"', '#include "damage.h"', '', 'int main() {', '    Damage hit{ strike(10) };', '    return hit.amount;', '}'],
    'combat.cpp': ['#include "combat.h"', '', 'int strike(int base) {', '    return applyArmor(base * 2, 5);', '}'],
    'damage.cpp': damageCpp,
  };
}

/** Linhas que diferem do projeto padrão — para destacar o efeito de cada alteração. */
export function changedLines(cfg: BuildConfig): Record<FileName, Set<number>> {
  const base = sources(defaultConfig);
  const now = sources(cfg);
  const out = {} as Record<FileName, Set<number>>;
  (Object.keys(now) as FileName[]).forEach((name) => {
    const baseSet = new Set(base[name]);
    out[name] = new Set(now[name].map((line, i) => (line.trim() !== '' && !baseSet.has(line) ? i + 1 : 0)).filter(Boolean));
  });
  return out;
}

/* ------------------------------------------------------------------ */
/* Pré-processamento                                                   */
/* ------------------------------------------------------------------ */

export interface PpLine {
  text: string;
  /** Arquivo de onde a linha veio. */
  origin: FileName;
  /** Linha informativa gerada pelo simulador (não existe na saída real). */
  marker?: 'enter' | 'skip';
}

/** Expande um .cpp em sua translation unit: cola os headers, respeitando `#pragma once`. */
export function preprocess(cfg: BuildConfig, unit: Unit): PpLine[] {
  const files = sources(cfg);
  const once = new Set<FileName>();
  const out: PpLine[] = [];

  const expand = (name: FileName, depth: number) => {
    if (depth > 8) return;
    for (const text of files[name]) {
      if (text === '#pragma once') {
        once.add(name);
        continue;
      }
      const inc = text.match(/^#include "(.+)"$/);
      if (inc) {
        const target = inc[1] as FileName;
        if (once.has(target)) {
          out.push({ text: `// ${target}: já incluído nesta TU — #pragma once descarta o conteúdo`, origin: name, marker: 'skip' });
          continue;
        }
        out.push({ text: `// ── início de ${target} (colado por #include)`, origin: target, marker: 'enter' });
        expand(target, depth + 1);
        continue;
      }
      out.push({ text, origin: name });
    }
  };

  expand(unit, 0);
  return out;
}

/* ------------------------------------------------------------------ */
/* Compilação                                                          */
/* ------------------------------------------------------------------ */

export interface Diagnostic {
  stage: 'compile' | 'link';
  /** Onde o erro é reportado. */
  where: string;
  message: string;
  /** Explicação da causa, em português. */
  why: string;
}

export interface Sym {
  /** Assinatura legível, ex.: `applyArmor(int, int)`. */
  name: string;
  /** Nome decorado (Itanium C++ ABI, usado por GCC e Clang). */
  mangled: string;
  /** defined: este object file contém o código. undefined: apenas o usa. */
  kind: 'defined' | 'undefined';
  /** Definição `inline`: o linker pode fundir cópias idênticas. */
  inline?: boolean;
}

export interface ObjectFile {
  unit: Unit;
  name: string;
  /** Faz parte do build? (damage.cpp pode ser excluído.) */
  included: boolean;
  errors: Diagnostic[];
  symbols: Sym[];
  tuLines: number;
}

function mangle(fn: string, params: number): string {
  if (fn === 'main') return 'main';
  return `_Z${fn.length}${fn}${params === 0 ? 'v' : 'i'.repeat(params)}`;
}

function signature(fn: string, params: number): string {
  return `${fn}(${Array(params).fill('int').join(', ')})`;
}

const FN_DEF = /^(inline )?int (\w+)\(([^)]*)\) \{$/;
const FN_DECL = /^int (\w+)\(([^)]*)\);$/;
const CALL = /\b(\w+)\(([^()]*)\)/g;

function countParams(list: string): number {
  return list.trim() === '' ? 0 : list.split(',').length;
}

export function compile(cfg: BuildConfig, unit: Unit): ObjectFile {
  const included = unit !== 'damage.cpp' || cfg.linkDamageCpp;
  const tu = preprocess(cfg, unit).filter((l) => !l.marker);
  const errors: Diagnostic[] = [];
  const defined = new Map<string, Sym>();
  const used = new Map<string, Sym>();
  const declared = new Set<string>();
  let structs = 0;
  let depth = 0;

  for (const line of tu) {
    const text = line.text.trim();
    if (text === 'struct Damage {') {
      structs += 1;
      if (structs === 2) {
        errors.push({
          stage: 'compile',
          where: unit,
          message: `${line.origin}: error: redefinition of 'struct Damage'`,
          why: `Sem include guard, damage.h foi colado duas vezes nesta translation unit (uma via combat.h, outra direto). Um tipo só pode ser definido uma vez por TU.`,
        });
      }
    }
    const def = text.match(FN_DEF);
    if (def && depth === 0) {
      const params = countParams(def[3]);
      const key = mangle(def[2], params);
      if (defined.has(key)) {
        errors.push({
          stage: 'compile',
          where: unit,
          message: `${line.origin}: error: redefinition of 'int ${signature(def[2], params)}'`,
          why: `A definição da função apareceu duas vezes na mesma translation unit, porque o header que a contém foi incluído duas vezes sem include guard.`,
        });
      }
      defined.set(key, { name: signature(def[2], params), mangled: key, kind: 'defined', inline: Boolean(def[1]) });
      declared.add(key);
    }
    const decl = text.match(FN_DECL);
    if (decl) declared.add(mangle(decl[1], countParams(decl[2])));

    if (depth > 0) {
      for (const call of text.matchAll(CALL)) {
        const fn = call[1];
        if (fn === 'Damage' || fn === 'return') continue;
        const params = countParams(call[2]);
        const key = mangle(fn, params);
        if (!declared.has(key)) {
          errors.push({
            stage: 'compile',
            where: unit,
            message: `${line.origin}: error: '${fn}' was not declared in this scope`,
            why: `O compilador precisa ter visto ao menos uma declaração compatível antes do uso.`,
          });
        } else {
          used.set(key, { name: signature(fn, params), mangled: key, kind: 'undefined' });
        }
      }
    }
    depth += (text.match(/\{/g)?.length ?? 0) - (text.match(/\}/g)?.length ?? 0);
  }

  const symbols: Sym[] = [...defined.values()];
  for (const [key, sym] of used) if (!defined.has(key)) symbols.push(sym);
  symbols.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'defined' ? -1 : 1));

  return { unit, name: objectName(unit), included, errors, symbols: errors.length ? [] : symbols, tuLines: tu.length };
}

/* ------------------------------------------------------------------ */
/* Linking                                                             */
/* ------------------------------------------------------------------ */

export interface Resolution {
  symbol: Sym;
  /** Object file que referencia o símbolo. */
  from: string;
  /** Object file que o define; undefined se ninguém define. */
  to?: string;
}

export interface LinkResult {
  ran: boolean;
  /** Por que o linker não chegou a rodar. */
  skippedBecause?: string;
  errors: Diagnostic[];
  resolutions: Resolution[];
  /** Símbolos inline definidos em vários objects e fundidos em um. */
  merged: { symbol: Sym; objects: string[] }[];
  /** Símbolos definidos que ninguém referencia (excluindo main). */
  unused: { symbol: Sym; object: string }[];
  output?: string;
}

export function link(objects: ObjectFile[]): LinkResult {
  const inputs = objects.filter((o) => o.included);
  const failed = inputs.filter((o) => o.errors.length > 0);
  if (failed.length) {
    return {
      ran: false,
      skippedBecause: `${failed.map((o) => o.unit).join(', ')} não ${failed.length > 1 ? 'compilaram' : 'compilou'}: sem todos os object files, o linker nem é chamado.`,
      errors: [],
      resolutions: [],
      merged: [],
      unused: [],
    };
  }

  const errors: Diagnostic[] = [];
  const definers = new Map<string, { sym: Sym; objects: string[] }>();
  for (const obj of inputs) {
    for (const sym of obj.symbols) {
      if (sym.kind !== 'defined') continue;
      const entry = definers.get(sym.mangled) ?? { sym, objects: [] };
      entry.objects.push(obj.name);
      definers.set(sym.mangled, entry);
    }
  }

  const merged: LinkResult['merged'] = [];
  for (const { sym, objects: where } of definers.values()) {
    if (where.length < 2) continue;
    if (sym.inline) {
      merged.push({ symbol: sym, objects: where });
    } else {
      errors.push({
        stage: 'link',
        where: where.slice(1).join(', '),
        message: `multiple definition of '${sym.name}'; first defined in ${where[0]}`,
        why: `${where.length} object files contêm o código de ${sym.name}. Cada .cpp que incluiu o header ganhou sua própria definição; o linker não sabe qual usar e a One Definition Rule foi violada.`,
      });
    }
  }

  const resolutions: Resolution[] = [];
  const referenced = new Set<string>();
  for (const obj of inputs) {
    for (const sym of obj.symbols) {
      if (sym.kind !== 'undefined') continue;
      referenced.add(sym.mangled);
      const target = definers.get(sym.mangled);
      resolutions.push({ symbol: sym, from: obj.name, to: target?.objects[0] });
      if (!target) {
        errors.push({
          stage: 'link',
          where: obj.name,
          message: `undefined reference to '${sym.name}'`,
          why: `${obj.name} chama ${sym.name}, mas nenhum object file entregue ao linker contém essa definição. Para o compilador bastou a declaração; a conta chega aqui.`,
        });
      }
    }
  }

  if (!definers.has('main')) {
    errors.push({ stage: 'link', where: 'crt', message: `undefined reference to 'main'`, why: 'Todo executável precisa de exatamente uma função main.' });
  }

  const unused: LinkResult['unused'] = [];
  for (const { sym, objects: where } of definers.values()) {
    if (sym.mangled !== 'main' && !referenced.has(sym.mangled)) unused.push({ symbol: sym, object: where[0] });
  }

  return { ran: true, errors, resolutions, merged, unused, output: errors.length ? undefined : 'game.exe' };
}

/* ------------------------------------------------------------------ */
/* Build completo                                                      */
/* ------------------------------------------------------------------ */

export type StageStatus = 'ok' | 'error' | 'skipped';

export interface BuildResult {
  objects: ObjectFile[];
  link: LinkResult;
  status: { preprocess: StageStatus; compile: StageStatus; link: StageStatus };
}

export function simulateBuild(cfg: BuildConfig): BuildResult {
  const objects = units.map((u) => compile(cfg, u));
  const linked = link(objects);
  const compileFailed = objects.some((o) => o.included && o.errors.length > 0);
  return {
    objects,
    link: linked,
    status: {
      preprocess: 'ok',
      compile: compileFailed ? 'error' : 'ok',
      link: !linked.ran ? 'skipped' : linked.errors.length ? 'error' : 'ok',
    },
  };
}
