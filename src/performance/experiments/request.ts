/** Do experimento (dados) para um pedido de benchmark, com as escolhas de quem mede. Puro; usado pela interface e pelo CLI. */
import type { SourceFile } from '../../runtime/contract.ts';
import { DEFAULT_BENCH_LIMITS, DEFAULT_PLAN, DEFAULT_VARIANT_BUILD, type Axis, type BenchConfig, type BenchModality, type Family, type Kind, type Plan, type Point, type VariantBuild, type VariantSpec } from '../contract.ts';
import type { ExperimentVariant, PerformanceExperiment } from './types.ts';

/** A variante do aluno: mesma moldura, código dele. */
export const MINE = 'minha';

export interface Choices {
  modality: BenchModality;
  toolchain: Family;
  variants: string[];
  baseline: string;
  /** Alterações de build por variante. */
  builds: Record<string, Partial<VariantBuild>>;
  /** Nível pedido para todas as variantes que não fixam o próprio. */
  optimization: VariantBuild['optimization'];
  n: number;
  threads: number;
  arg: number;
  axis: Axis | null;
  seed: number;
  plan: Plan;
  inspect: boolean;
  totalTimeoutMs: number;
}

/**
 * Builds com que um compilador começa. O MSVC não tem flag que desligue a vetorização automática de uma unidade inteira,
 * e a variante que a pede é recusada, nunca compilada de outro jeito. Quando isso recusaria **todas** as variantes do
 * experimento (ele não mediria nada), elas começam com a vetorização ligada, visível e reversível na configuração; o
 * experimento diz isso nos seus limites. Quando só algumas pedem, a recusa é o próprio conteúdo e fica como está.
 */
export function toolchainBuilds(e: PerformanceExperiment, toolchain: Family): Choices['builds'] {
  if (toolchain !== 'msvc' || !e.variants.every((v) => v.build?.vectorize === false)) return {};
  return Object.fromEntries(e.variants.map((v) => [v.id, { vectorize: true }]));
}

export function initialChoices(e: PerformanceExperiment, at: { modality: BenchModality; toolchain: Family; maxThreads: number }): Choices {
  return {
    modality: at.modality,
    toolchain: at.toolchain,
    variants: e.initial ?? e.variants.map((v) => v.id),
    baseline: e.baseline,
    builds: toolchainBuilds(e, at.toolchain),
    optimization: 'O2',
    n: e.defaults.n,
    threads: Math.min(e.defaults.threads ?? 1, Math.max(1, at.maxThreads)),
    arg: e.defaults.arg ?? 0,
    axis: null,
    seed: e.defaults.seed ?? 1,
    plan: { ...DEFAULT_PLAN, ...e.plan },
    inspect: true,
    totalTimeoutMs: DEFAULT_BENCH_LIMITS.totalTimeoutMs,
  };
}

/** 1, 2, 4… até o que cabe, com o limite incluído e, se houver, o número de núcleos rápidos. */
export function threadSweep(maxThreads: number, fastCores: number | null): number[] {
  const list = new Set([1]);
  for (let t = 2; t < maxThreads; t *= 2) list.add(t);
  if (fastCores && fastCores <= maxThreads) list.add(fastCores);
  list.add(maxThreads);
  return [...list].sort((a, b) => a - b);
}

export function pointsFor(e: PerformanceExperiment, c: Pick<Choices, 'n' | 'threads' | 'arg' | 'axis'>, maxThreads: number, fastCores: number | null): Point[] {
  const base: Point = { n: c.n, threads: e.threads ? c.threads : 1, arg: c.arg };
  if (c.axis === 'n') return e.n.options.map((o) => ({ ...base, n: o.value }));
  if (c.axis === 'arg' && e.arg) return e.arg.options.map((o) => ({ ...base, arg: o.value }));
  if (c.axis === 'threads' && e.threads) return threadSweep(maxThreads, fastCores).map((threads) => ({ ...base, threads }));
  return [base];
}

const files = (v: Pick<ExperimentVariant, 'code' | 'files'>): SourceFile[] => [...(v.files ?? []), { path: 'variant.cpp', content: `${v.code}\n` }].map((f) => ({ path: f.path, content: f.content.endsWith('\n') ? f.content : `${f.content}\n` }));

/** Fontes de uma variante do experimento, como são compiladas. */
export const variantFiles = (e: PerformanceExperiment, id: string): SourceFile[] => files(e.variants.find((v) => v.id === id) ?? e.variants[0]);
export const sharedFiles = (e: PerformanceExperiment): SourceFile[] => e.shared.map((f) => ({ path: f.path, content: f.content.endsWith('\n') ? f.content : `${f.content}\n` }));
/** Ponto de partida da variante do aluno. */
export const starterFiles = (e: PerformanceExperiment): SourceFile[] => (e.starter ? files(e.starter) : variantFiles(e, e.baseline));

export function buildOf(e: PerformanceExperiment, id: string, c: Pick<Choices, 'builds' | 'optimization'>): VariantBuild {
  const v = e.variants.find((x) => x.id === id);
  return { ...DEFAULT_VARIANT_BUILD, optimization: c.optimization, ...v?.build, ...c.builds[id] };
}

export function configFor(e: PerformanceExperiment, c: Choices, options: { kind?: Kind; maxThreads: number; fastCores: number | null; mine?: SourceFile[] | null; shared?: SourceFile[] }): BenchConfig {
  const variants: VariantSpec[] = [];
  for (const v of e.variants) if (c.variants.includes(v.id)) variants.push({ id: v.id, label: v.label, files: variantFiles(e, v.id), build: buildOf(e, v.id, c), requires: v.requires ?? [], control: v.control ?? false });
  if (c.variants.includes(MINE) && options.mine) variants.push({ id: MINE, label: 'Sua variante', files: options.mine, build: buildOf(e, MINE, c), requires: [], control: false });
  const kind = options.kind ?? 'measure';
  const points = pointsFor(e, c, options.maxThreads, options.fastCores);
  return {
    kind,
    subject: { id: `performance/${e.id}`, title: e.title },
    modality: c.modality,
    toolchain: c.toolchain,
    shared: options.shared ?? sharedFiles(e),
    variants,
    baseline: variants.some((v) => v.id === c.baseline) ? c.baseline : (variants[0]?.id ?? c.baseline),
    points: kind === 'measure' ? points : points.slice(0, 1),
    axis: points.length > 1 && kind === 'measure' ? c.axis : null,
    seed: c.seed,
    plan: c.plan,
    tolerance: e.tolerance,
    inspect: kind === 'inspect' || c.inspect,
    limits: { ...DEFAULT_BENCH_LIMITS, totalTimeoutMs: c.totalTimeoutMs, ...(e.memoryMiB ? { memoryBytes: e.memoryMiB * 1024 * 1024 } : {}) },
  };
}
