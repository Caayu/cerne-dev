/** Linhas de comando do Performance Lab: as flags do Runtime mais as poucas que uma variante pode pedir. Nada é texto livre. */
import { OPTIMIZATIONS, UnsupportedError, type Optimization } from '../../src/runtime/contract.ts';
import type { Family, VariantBuild } from '../../src/performance/contract.ts';
import { flagsFor, isX86Target, noSuchOptimization, supportsOptimization } from '../toolchains.ts';

export interface Compiler {
  family: Family;
  name: string;
  target: string | null;
}

const MSVC_LEVEL = { O0: '/Od', O1: '/O1', O2: '/O2', O3: '' } as const;
export const levelsOf = (family: Family): { level: Optimization; flag: string }[] =>
  OPTIMIZATIONS.filter((o) => supportsOptimization(family, o)).map((level) => ({ level, flag: family === 'msvc' ? MSVC_LEVEL[level] : `-${level}` }));

/** O MSVC só desliga a vetorização por laço (`#pragma loop(no_vector)`): não há flag equivalente. */
export const canDisableVectorizer = (family: Family): boolean => family !== 'msvc';
const isX86 = (c: Compiler): boolean => c.family === 'msvc' || isX86Target(c.target ?? undefined);

export function benchFlags(c: Compiler, build: VariantBuild, windows: boolean): { compile: string[]; link: string[] } {
  if (!supportsOptimization(c.family, build.optimization)) throw noSuchOptimization(c.name, build.optimization);
  const base = flagsFor({ family: c.family }, { standard: 'c++20', optimization: build.optimization, sanitizers: [], assembly: false }, windows);
  const extra: string[] = [];
  if (build.isa === 'avx2') {
    if (!isX86(c)) throw new UnsupportedError(`AVX2 é um conjunto de instruções x86-64; o alvo aqui é ${c.target ?? c.name}.`);
    extra.push(c.family === 'msvc' ? '/arch:AVX2' : '-mavx2');
  }
  if (!build.vectorize) {
    if (!canDisableVectorizer(c.family)) throw new UnsupportedError('O MSVC não documenta uma flag que desligue a vetorização automática de uma unidade inteira; só o pragma por laço. A variante não foi compilada.');
    extra.push(...(c.family === 'clang' ? ['-fno-vectorize', '-fno-slp-vectorize'] : ['-fno-tree-vectorize', '-fno-tree-slp-vectorize']));
  }
  return { compile: [...base.compile, ...extra], link: base.link };
}

/** Compilação de inspeção: as mesmas flags, mais linhas do fonte (`-g1`, que não altera o código gerado) e o relatório do compilador. */
export function inspectArgs(c: Compiler, flags: string[], source: string, assembly: string, object: string): { args: string[]; remarks: string } {
  if (c.family === 'msvc') return { args: [...flags, '/c', source, '/FAs', `/Fa${assembly}`, `/Fo${object}`, '/Qvec-report:2'], remarks: 'MSVC /Qvec-report:2 (só o vetorizador)' };
  const intel = isX86(c) ? ['-masm=intel'] : [];
  const report =
    c.family === 'clang'
      ? ['-Rpass=loop-vectorize|slp-vectorizer|loop-unroll|inline|licm|loop-delete|loop-idiom', '-Rpass-missed=loop-vectorize|slp-vectorizer|inline', '-Rpass-analysis=loop-vectorize']
      : ['-fopt-info-optimized-missed'];
  return {
    args: [...flags, '-g1', '-S', ...intel, ...report, source, '-o', assembly],
    remarks: c.family === 'clang' ? 'Clang -Rpass, -Rpass-missed e -Rpass-analysis' : 'GCC -fopt-info-optimized-missed',
  };
}

export const profileFlags = (c: Compiler): string[] => (c.family === 'msvc' ? ['/Z7'] : ['-g', '-fno-omit-frame-pointer']);
