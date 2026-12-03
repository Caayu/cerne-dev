import { frameBudget } from '@/labs/perf-frame-anatomy-trace/budget';

/** Orçamento de frame com custos HIPOTÉTICOS, escolhidos pelo aluno. Reaproveita o modelo do laboratório da aula. */
export interface Pass {
  name: string;
  /** ms que não dependem da resolução. */
  fixed: number;
  /** ms por megapixel sombreado. */
  perMegapixel: number;
}
export interface Config {
  target: 30 | 40 | 60 | 120;
  /** Frequência do monitor, para o vsync. */
  refresh: number;
  vsync: boolean;
  resolution: '1080p' | '1440p' | '2160p';
  /** Fração da resolução em cada eixo (0,5 a 1). */
  scale: number;
  passes: Pass[];
  game: number;
  render: number;
  rhi: number;
  /** Fração do trabalho da game thread que pode ir para workers. */
  parallel: number;
  workers: number;
  /** Estágios sobrepostos em frames diferentes, ou um depois do outro. */
  pipelined: boolean;
}
export const PIXELS = { '1080p': 1920 * 1080, '1440p': 2560 * 1440, '2160p': 3840 * 2160 } as const;
export const megapixels = (c: Pick<Config, 'resolution' | 'scale'>): number => (PIXELS[c.resolution] * c.scale * c.scale) / 1e6;
export const passCost = (p: Pass, mp: number): number => p.fixed + p.perMegapixel * mp;
/** Lei de Amdahl: a parte serial não diminui. */
export const amdahl = (time: number, parallel: number, workers: number): number => time * (1 - parallel) + (time * parallel) / workers;

export interface Result {
  budget: number;
  game: number;
  gpuPasses: number[];
  gpu: number;
  stages: { name: string; time: number }[];
  /** Tempo entre frames prontos, antes do vsync. */
  interval: number;
  limiting: string[];
  /** Intervalo efetivamente mostrado. */
  shown: number;
  fps: number;
  meets: boolean;
  /** Do começo do frame ao fim do último estágio. */
  latency: number;
}
export function evaluate(c: Config): Result {
  const mp = megapixels(c);
  const game = amdahl(c.game, c.parallel, c.workers);
  const gpuPasses = c.passes.map((p) => passCost(p, mp));
  const b = frameBudget({ targetFps: c.target, game, render: c.render, rhi: c.rhi, gpuPasses });
  const interval = c.pipelined ? b.interval : b.serial;
  const period = 1000 / c.refresh;
  // Tolerância para não pular um período por arredondamento.
  const shown = c.vsync ? Math.max(1, Math.ceil(interval / period - 1e-9)) * period : interval;
  return {
    budget: b.budget,
    game,
    gpuPasses,
    gpu: b.gpu,
    stages: [
      { name: 'Game', time: game },
      { name: 'Render', time: c.render },
      { name: 'RHI', time: c.rhi },
      { name: 'GPU', time: b.gpu },
    ],
    interval,
    limiting: c.pipelined ? b.limiting : ['todos, em série'],
    shown,
    fps: 1000 / shown,
    meets: shown <= b.budget + 1e-9,
    latency: b.serial,
  };
}
export const DEFAULT_PASSES: Pass[] = [
  { name: 'Sombras', fixed: 2, perMegapixel: 0 },
  { name: 'Geometria', fixed: 1, perMegapixel: 1 },
  { name: 'Iluminação', fixed: 0.5, perMegapixel: 2 },
  { name: 'Pós-processo', fixed: 0, perMegapixel: 1 },
  { name: 'Interface', fixed: 0.5, perMegapixel: 0 },
];
