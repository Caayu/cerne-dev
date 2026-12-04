/** Do resultado bruto às conclusões que ele sustenta — e só a elas. Puro. */
import type { BenchResult, Derived, Failure, PointResult, Sample, Series } from './contract.ts';
import { median, medianInterval, MIN_ROUNDS, pairedSpeedup, type Interval, type Ratio } from './stats.ts';

/** Diferença que layout de código, alinhamento e momento podem produzir sozinhos. Abaixo dela, nada é declarado. */
export const PRACTICAL = 0.03;

/** Tempo por chamada do kernel, em ns, de cada amostra. */
export const perCall = (s: Pick<Sample, 'ns' | 'iterations'>): number => s.ns / s.iterations;
export const callTimes = (series: Series): number[] => series.samples.map(perCall);

/** Uma observação por rodada (processo): a mediana dos lotes dele. É a unidade independente da análise. */
export function roundMedians(series: Series): { round: number; ns: number }[] {
  const byRound = new Map<number, number[]>();
  for (const s of series.samples) byRound.set(s.round, [...(byRound.get(s.round) ?? []), perCall(s)]);
  return [...byRound].sort(([a], [b]) => a - b).map(([round, xs]) => ({ round, ns: median(xs) }));
}

export type Verdict = 'baseline' | 'faster' | 'slower' | 'negligible' | 'inconclusive' | 'insufficient' | 'invalid';
export const VERDICT_LABEL: Record<Verdict, string> = {
  baseline: 'linha de base',
  faster: 'mais rápida',
  slower: 'mais lenta',
  negligible: 'diferença abaixo do limiar prático',
  inconclusive: 'inconclusivo',
  insufficient: 'amostras insuficientes',
  invalid: 'inválida: o tempo não conta',
};
export const VERDICT_HELP: Record<Verdict, string> = {
  baseline: 'As outras variantes são comparadas com esta.',
  faster: 'O intervalo de 95% do speedup fica inteiro acima de 1, e a diferença passa de 3%. Vale para esta máquina, estas flags e esta entrada.',
  slower: 'O intervalo de 95% do speedup fica inteiro abaixo de 1, e a diferença passa de 3%. Vale para esta máquina, estas flags e esta entrada.',
  negligible: 'O intervalo exclui 1, mas a diferença não passa de 3%: alinhamento do código e da memória podem produzi-la sem mudança de algoritmo.',
  inconclusive: 'O intervalo de 95% inclui 1, ou o controle A/A variou tanto quanto a diferença: a medição não separa as variantes.',
  insufficient: `Menos de ${MIN_ROUNDS} rodadas válidas em comum: nenhum intervalo é calculado.`,
  invalid: 'A variante falhou ou produziu resultado incorreto. Um programa errado não tem desempenho a comparar.',
};

export interface Comparison {
  variant: string;
  medianNs: number | null;
  interval: Interval | null;
  rounds: number;
  speedup: Ratio | null;
  verdict: Verdict;
  failure?: Failure;
}

/** Seed do bootstrap: fixa por resultado, para que a mesma análise se repita. */
const seedOf = (result: Pick<BenchResult, 'config'>, salt: number): number => (result.config.plan.orderSeed * 2654435761 + salt * 40503 + 17) >>> 0;

export function comparePoint(result: BenchResult, pointIndex: number): Comparison[] {
  const point = result.points[pointIndex];
  const base = point.series.find((s) => s.variant === result.config.baseline);
  const baseOk = statusOf(result, result.config.baseline) === 'ok';
  const baseRounds = base ? roundMedians(base) : [];
  const list = result.variants.map((v, i): Comparison => {
    const series = point.series.find((s) => s.variant === v.id);
    const rounds = series ? roundMedians(series) : [];
    if (v.status !== 'ok' || !rounds.length) return { variant: v.id, medianNs: null, interval: null, rounds: rounds.length, speedup: null, verdict: v.status === 'ok' ? 'insufficient' : 'invalid', ...(v.status === 'ok' ? {} : { failure: v.status }) };
    const own = { variant: v.id, medianNs: median(rounds.map((r) => r.ns)), interval: medianInterval(rounds.map((r) => r.ns), seedOf(result, pointIndex * 64 + i)), rounds: rounds.length };
    if (v.id === result.config.baseline) return { ...own, speedup: null, verdict: 'baseline' };
    if (!baseOk) return { ...own, speedup: null, verdict: 'invalid' };
    const common = rounds.filter((r) => baseRounds.some((b) => b.round === r.round));
    const paired = common.length ? pairedSpeedup(common.map((r) => baseRounds.find((b) => b.round === r.round)!.ns), common.map((r) => r.ns), seedOf(result, pointIndex * 64 + i + 32)) : null;
    return { ...own, speedup: paired, verdict: judge(paired) };
  });
  // O controle A/A mede o que "nenhuma mudança" parece nesta execução: uma diferença do mesmo porte não é sinal.
  const control = list.find((c) => result.variants.find((v) => v.id === c.variant)?.control);
  if (control?.speedup && (control.verdict === 'faster' || control.verdict === 'slower')) {
    const noise = Math.abs(Math.log(control.speedup.value));
    for (const c of list) if (c !== control && c.speedup && (c.verdict === 'faster' || c.verdict === 'slower') && Math.abs(Math.log(c.speedup.value)) <= 2 * noise) c.verdict = 'inconclusive';
  }
  return list;
}

export function judge(r: Ratio | null): Verdict {
  if (!r) return 'insufficient';
  if (r.low <= 1 && r.high >= 1) return 'inconclusive';
  if (Math.abs(r.value - 1) < PRACTICAL) return 'negligible';
  return r.value > 1 ? 'faster' : 'slower';
}

const statusOf = (r: Pick<BenchResult, 'variants'>, id: string) => r.variants.find((v) => v.id === id)?.status;

export function derive(result: BenchResult): Derived[] {
  return result.points.flatMap((_, point) =>
    comparePoint(result, point)
      .filter((c) => c.medianNs !== null)
      .map((c) => ({ point, variant: c.variant, medianNs: c.medianNs!, ci: c.interval, speedup: c.speedup && { value: c.speedup.value, low: c.speedup.low, high: c.speedup.high } })),
  );
}

/** IPC só existe quando as duas contagens são reais e do mesmo lote. */
export function countersOf(series: Series): { ipc: number | null; instructionsPerCall: number | null; cyclesPerCall: number | null; pShare: number | null; cpuShare: number | null } {
  const pick = (f: (s: Sample) => number | null): number | null => {
    const xs = series.samples.map(f);
    return xs.length && xs.every((x) => x !== null && Number.isFinite(x)) ? median(xs as number[]) : null;
  };
  return {
    ipc: pick((s) => (s.instructions !== null && s.cycles ? s.instructions / s.cycles : null)),
    instructionsPerCall: pick((s) => (s.instructions === null ? null : s.instructions / s.iterations)),
    cyclesPerCall: pick((s) => (s.cycles === null ? null : s.cycles / s.iterations)),
    pShare: pick((s) => (s.pCycles !== null && s.cycles ? s.pCycles / s.cycles : null)),
    cpuShare: pick((s) => (s.cpuNs === null ? null : s.cpuNs / s.ns)),
  };
}

/** Cada amostra é a duração de uma chamada, ou a média de um lote de chamadas? São distribuições diferentes. */
export const isBatch = (series: Series): boolean => series.iterations > 1;

/** Pontos que só diferem no eixo variado, para curvas. */
export const alongAxis = (result: BenchResult): { value: number; point: PointResult; index: number }[] => {
  const axis = result.config.axis;
  return axis ? result.points.map((point, index) => ({ value: point[axis], point, index })) : [];
};

export interface Compatibility {
  level: 'same' | 'changed-code' | 'different-environment' | 'incompatible';
  differences: string[];
}
/**
 * Duas execuções podem ser comparadas como condições equivalentes? Máquina, sistema, compilador, flags, modalidade ou
 * entrada diferentes nunca viram um speedup: aparecem lado a lado, com as diferenças ditas.
 */
export function compatibility(a: BenchResult, b: BenchResult): Compatibility {
  const incompatible: string[] = [];
  const environment: string[] = [];
  const code: string[] = [];
  const check = (list: string[], what: string, x: unknown, y: unknown) => {
    const [l, r] = [typeof x === 'string' ? x : JSON.stringify(x), typeof y === 'string' ? y : JSON.stringify(y)];
    if (l !== r) list.push(`${what}: ${l} × ${r}`);
  };
  if (a.config.subject.id !== b.config.subject.id) incompatible.push(`experimento: ${a.config.subject.id} × ${b.config.subject.id}`);
  if (a.hashes.shared !== b.hashes.shared) incompatible.push('dados e preparação do experimento são de versões diferentes');
  if (a.hashes.harness !== b.hashes.harness) incompatible.push('a moldura de medição é de outra versão');
  check(incompatible, 'seed da entrada', a.config.seed, b.config.seed);
  const pts = (r: BenchResult) => r.points.map((p) => `${p.n}/${p.threads}/${p.arg}`).join(' ');
  check(incompatible, 'entrada (n/threads/parâmetro)', pts(a), pts(b));
  if (incompatible.length) return { level: 'incompatible', differences: incompatible };

  const [ea, eb] = [a.environment, b.environment];
  check(environment, 'processador', ea.machine.cpu, eb.machine.cpu);
  check(environment, 'arquitetura', ea.machine.arch, eb.machine.arch);
  if (ea.machine.fingerprint !== eb.machine.fingerprint && ea.machine.cpu === eb.machine.cpu) environment.push('outra máquina ou outro sistema, com o mesmo processador');
  check(environment, 'sistema', `${ea.os.name} ${ea.os.release}`, `${eb.os.name} ${eb.os.release}`);
  check(environment, 'modalidade', ea.modality, eb.modality);
  check(environment, 'compilador', ea.toolchain.name, eb.toolchain.name);
  check(environment, 'imagem', ea.container?.imageId ?? 'nenhuma', eb.container?.imageId ?? 'nenhuma');
  check(environment, 'aquecimento e região mínima', [a.config.plan.warmupMs, a.config.plan.minRegionMs], [b.config.plan.warmupMs, b.config.plan.minRegionMs]);
  for (const v of a.variants) {
    const w = b.variants.find((x) => x.id === v.id);
    if (!w) code.push(`variante ${v.label} só existe em uma das execuções`);
    else {
      check(environment, `flags de ${v.label}`, v.compile?.flags.compile.join(' ') ?? '', w.compile?.flags.compile.join(' ') ?? '');
      if (a.hashes.variants[v.id] !== b.hashes.variants[v.id]) code.push(`o código de ${v.label} mudou`);
    }
  }
  if (environment.length) return { level: 'different-environment', differences: [...environment, ...code] };
  return code.length ? { level: 'changed-code', differences: code } : { level: 'same', differences: [] };
}
