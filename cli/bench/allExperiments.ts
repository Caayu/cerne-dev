/** Para as verificações: todas as variantes de um experimento, no menor plano que ainda compila, executa e confere. */
import type { BenchConfig, BenchModality, Family } from '../../src/performance/contract.ts';
import { configFor, initialChoices, MINE, starterFiles } from '../../src/performance/experiments/request.ts';
import type { PerformanceExperiment } from '../../src/performance/experiments/types.ts';

export function smokeConfig(e: PerformanceExperiment, at: { modality: BenchModality; toolchain: Family; maxThreads: number }): BenchConfig {
  const choices = initialChoices(e, at);
  const base = configFor(
    e,
    { ...choices, variants: [...e.variants.map((v) => v.id), MINE], plan: { ...choices.plan, rounds: 1, samples: 1, warmupMs: 0, minRegionMs: 0.2 }, inspect: true },
    { maxThreads: at.maxThreads, fastCores: null, mine: starterFiles(e) },
  );
  const p = base.points[0];
  // A menor entrada oferecida é onde moram as fronteiras (restos de laço, fatias vazias).
  const points = [{ ...p, n: e.n.options[0].value }, p].filter((x, i, all) => all.findIndex((y) => y.n === x.n) === i);
  return { ...base, points, axis: points.length > 1 ? 'n' : null };
}
