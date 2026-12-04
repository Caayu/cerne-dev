/** O que a página oferece, dado o que o serviço diz que existe. Puro. */
import type { BenchConfig, BenchModality, BenchStatus, Family, ToolchainInfo } from '@/performance/contract';
import { BENCH_LIMITS } from '@/performance/contract';
import { initialChoices, MINE, toolchainBuilds, type Choices } from '@/performance/experiments/request';
import type { PerformanceExperiment } from '@/performance/experiments/types';

export interface Place {
  ok: boolean;
  problem: string | null;
  toolchains: ToolchainInfo[];
  maxThreads: number;
  /** Núcleos do grupo mais rápido, quando os grupos diferem e o programa roda fora do container. */
  fastCores: number | null;
}
export function placeOf(status: BenchStatus, modality: BenchModality): Place {
  if (modality === 'native') {
    const { allowed, problem, toolchains, maxThreads } = status.native;
    return { ok: allowed && toolchains.length > 0, problem, toolchains, maxThreads, fastCores: status.machine.groups.length > 1 ? status.machine.groups[0].physical : null };
  }
  const { ready, problem, toolchains, maxThreads } = status.sandbox;
  return { ok: ready, problem, toolchains, maxThreads, fastCores: null };
}

/** Onde começar: no Native, se foi permitido; senão no Sandbox. Nunca troca por conta própria depois. */
export function firstChoices(e: PerformanceExperiment, status: BenchStatus): Choices {
  const modality: BenchModality = placeOf(status, 'native').ok || !placeOf(status, 'sandbox').ok ? 'native' : 'sandbox';
  const place = placeOf(status, modality);
  return initialChoices(e, { modality, toolchain: place.toolchains[0]?.family ?? 'clang', maxThreads: place.maxThreads });
}

/** Trocar de lugar pode deixar o compilador ou as threads fora do que existe lá. */
export function moveTo(c: Choices, status: BenchStatus, modality: BenchModality, e: PerformanceExperiment): Choices {
  const place = placeOf(status, modality);
  const toolchain: Family = place.toolchains.some((t) => t.family === c.toolchain) ? c.toolchain : (place.toolchains[0]?.family ?? c.toolchain);
  // Outro compilador, outras builds iniciais (como ao escolhê-lo na lista); o mesmo compilador mantém as do aluno.
  const builds = toolchain === c.toolchain ? c.builds : toolchainBuilds(e, toolchain);
  return { ...c, modality, toolchain, builds, threads: Math.max(1, Math.min(c.threads, place.maxThreads)) };
}

export interface Estimate {
  processes: number;
  seconds: number;
}
/** Piso do tempo de medição: aquecimento e regiões mínimas. Compilar e preparar dados vêm por cima. */
export function estimate(config: BenchConfig): Estimate {
  const processes = config.points.length * config.variants.length * (config.plan.rounds + 1);
  const each = config.plan.warmupMs + config.plan.samples * config.plan.minRegionMs + 20;
  return { processes, seconds: (processes * each) / 1000 };
}

/** O que impede de medir agora, em palavras; null quando dá. */
export function blocker(c: Choices, config: BenchConfig, status: BenchStatus): string | null {
  const place = placeOf(status, c.modality);
  if (!place.ok) return place.problem ?? 'Este lugar de execução não está pronto.';
  if (status.debugSessions > 0) return 'Há uma sessão de debugging aberta: ela disputaria o processador com a medição. Encerre-a antes.';
  if (status.busy) return 'Outra medição está em andamento neste serviço.';
  if (config.variants.length < 2) return 'Escolha pelo menos duas variantes.';
  if (!config.variants.some((v) => v.id === c.baseline)) return 'A linha de base não está entre as variantes escolhidas.';
  const e = estimate(config);
  if (e.processes > BENCH_LIMITS.processes) return `Seriam ${e.processes} processos; o teto é ${BENCH_LIMITS.processes}. Reduza rodadas, pontos ou variantes.`;
  if (e.seconds * 1000 > config.limits.totalTimeoutMs) return `Só o aquecimento e as regiões mínimas levariam ${Math.ceil(e.seconds)} s, mais que o prazo total de ${config.limits.totalTimeoutMs / 1000} s.`;
  return null;
}

export const draftKey = (e: PerformanceExperiment, part: string): string => `performance/${e.id}/${part}`;
export const codeKey = (e: PerformanceExperiment, path: string): string => draftKey(e, `${MINE}/${path}`);
