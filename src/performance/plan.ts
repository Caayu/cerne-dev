/** Ordem, estimativa e avisos de uma execução. Puro e determinístico. */
import { rng, shuffled } from '../workbenches/shared/rng.ts';
import { callTimes, countersOf, roundMedians } from './analysis.ts';
import type { BenchResult, Note, Plan } from './contract.ts';
import { median, summarize } from './stats.ts';

export interface Slot {
  round: number;
  point: number;
  variant: string;
  /** Posição da variante dentro do ponto, nesta rodada. */
  position: number;
}

/**
 * Uma rodada passa por todos os pontos; em cada ponto, todas as variantes executam em sequência, para que a comparação
 * pareada use execuções próximas no tempo. `random` sorteia as duas ordens com a seed registrada; `alternate` inverte
 * a ordem das variantes a cada rodada (A B, B A, A B…) e percorre os pontos em ida e volta.
 */
export function schedule(plan: Pick<Plan, 'rounds' | 'order' | 'orderSeed'>, points: number, variants: readonly string[]): Slot[] {
  const random = rng(plan.orderSeed);
  const slots: Slot[] = [];
  for (let round = 0; round < plan.rounds; round++) {
    const indexes = Array.from({ length: points }, (_, i) => i);
    const order = plan.order === 'random' ? shuffled(indexes, random) : round % 2 ? indexes.reverse() : indexes;
    for (const point of order) {
      const list = plan.order === 'random' ? shuffled(variants, random) : round % 2 ? [...variants].reverse() : variants;
      list.forEach((variant, position) => slots.push({ round, point, variant, position }));
    }
  }
  return slots;
}

/** Avisos tirados dos próprios dados. Dizem o que olhar; não mudam nenhum número. */
export function diagnose(result: BenchResult): Note[] {
  const notes: Note[] = [];
  const add = (code: string, severity: Note['severity'], message: string, variant?: string) => notes.push({ code, severity, message, ...(variant ? { variant } : {}) });
  const label = (id: string) => result.variants.find((v) => v.id === id)?.label ?? id;
  const { config, environment: env } = result;

  if (result.clock && config.plan.minRegionMs * 1e6 < result.clock.tickNs * 1000) add('region-short', 'warning', `A região mínima (${config.plan.minRegionMs} ms) tem menos de 1000 passos do relógio (${result.clock.tickNs} ns).`);
  if (config.plan.warmupMs < 60) add('warmup-short', 'warning', `Aquecimento de ${config.plan.warmupMs} ms: nesta plataforma a frequência do núcleo ainda pode estar subindo.`);
  if (config.plan.rounds < 6) add('few-rounds', 'warning', `${config.plan.rounds} rodada(s): nenhum intervalo de confiança é calculado com menos de 6.`);
  if (env.modality === 'sandbox')
    add('sandbox', 'info', 'Cerne Sandbox: o programa roda em um container, dentro da máquina virtual Linux do Docker quando o sistema é macOS ou Windows, com cota de CPU e sem contadores do processador. Compare Sandbox com Sandbox.');
  if (env.machine.groups.length > 1) {
    const fast = env.machine.groups[0];
    const over = result.points.filter((p) => p.threads > fast.physical);
    add('heterogeneous', 'info', `Núcleos heterogêneos (${env.machine.groups.map((g) => `${g.physical} ${g.name}`).join(' + ')}). As threads pedem a classe de desempenho; quem escolhe o núcleo é o sistema, e não há afinidade fixa.`);
    if (over.length) add('mixed-cores', 'info', `Com mais de ${fast.physical} threads, parte do trabalho vai para núcleos mais lentos: o speedup ideal deixa de ser linear, mesmo sem contenção.`);
  }
  for (const c of env.conditions) if (/economia|bateria/i.test(c.label) && /^sim|bateria/i.test(c.value)) add('power', 'warning', `${c.label}: ${c.value}. A frequência pode ser menor e variar.`);

  for (const v of result.variants) if (v.compile && v.compile.warnings > 0) add('warnings', 'warning', `${v.label} compilou com ${v.compile.warnings} warning(s).`, v.id);

  for (const [i, p] of result.points.entries()) {
    const where = result.points.length > 1 ? ` (ponto ${i + 1})` : '';
    for (const s of p.series) {
      if (s.samples.length < 2) continue;
      const times = callTimes(s);
      const cv = summarize(times).cv;
      if (cv !== null && cv > 0.1) add('noisy', 'warning', `${label(s.variant)}${where}: coeficiente de variação de ${(cv * 100).toFixed(0)}%. Veja as amostras antes de concluir.`, s.variant);
      const last = config.plan.samples - 1;
      if (last > 0) {
        const at = (index: number) => s.samples.filter((x) => x.index === index).map((x) => x.ns / x.iterations);
        const [first, end] = [at(0), at(last)];
        if (first.length >= 3 && end.length >= 3 && median(first) > median(end) * 1.05) add('warming', 'warning', `${label(s.variant)}${where}: a primeira amostra de cada processo é ${((median(first) / median(end) - 1) * 100).toFixed(0)}% mais lenta que a última. O aquecimento pode ser curto.`, s.variant);
      }
      const rounds = roundMedians(s).map((r) => r.ns);
      if (rounds.length >= 9) {
        const third = Math.floor(rounds.length / 3);
        const drift = median(rounds.slice(-third)) / median(rounds.slice(0, third));
        if (Math.abs(drift - 1) > 0.08) add('drift', 'warning', `${label(s.variant)}${where}: as últimas rodadas foram ${Math.abs((drift - 1) * 100).toFixed(0)}% ${drift > 1 ? 'mais lentas' : 'mais rápidas'} que as primeiras (temperatura, frequência ou outros processos).`, s.variant);
      }
      const share = countersOf(s).pShare;
      if (share !== null && p.threads === 1 && share < 0.95) add('slow-cores', 'warning', `${label(s.variant)}${where}: ${((1 - share) * 100).toFixed(0)}% dos ciclos foram em núcleos que não são os de desempenho.`, s.variant);
      const batch = median(s.samples.map((x) => x.ns)) / 1e6;
      if (batch < config.plan.minRegionMs * 0.5) add('region-missed', 'warning', `${label(s.variant)}${where}: o lote durou ${batch.toFixed(2).replace('.', ',')} ms, menos da metade da região mínima pedida.`, s.variant);
      const busy = countersOf(s).cpuShare;
      if (busy !== null && p.threads === 1 && busy < 0.9) add('descheduled', 'warning', `${label(s.variant)}${where}: o processo só teve CPU em ${(busy * 100).toFixed(0)}% do tempo medido; outra coisa usou o núcleo.`, s.variant);
    }
  }
  // Um mesmo aviso em muitos pontos vira um só, com a contagem.
  const merged = new Map<string, Note & { count: number }>();
  for (const n of notes) {
    const key = `${n.code}/${n.variant ?? ''}`;
    const seen = merged.get(key);
    if (seen) seen.count++;
    else merged.set(key, { ...n, count: 1 });
  }
  return [...merged.values()].map(({ count, ...n }) => (count > 1 ? { ...n, message: `${n.message} O mesmo aviso vale para outros ${count - 1} ponto(s).` } : n));
}
