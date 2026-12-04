import { benchmarkExperiments } from './benchmark.ts';
import { compilerExperiments } from './compiler.ts';
import { memoryExperiments } from './memory.ts';
import { parallelExperiments } from './parallel.ts';
import type { LabId, PerformanceExperiment } from './types.ts';

export interface LabInfo {
  id: LabId;
  title: string;
  summary: string;
  intro: string;
  experiments: PerformanceExperiment[];
}

export const labs: LabInfo[] = [
  {
    id: 'benchmark',
    title: 'Benchmark Workbench',
    summary: 'Comparar implementações e saber quando a diferença existe.',
    intro: 'Comece pelo controle A/A: ele mostra o tamanho do erro desta bancada, nesta máquina. Depois compare algoritmos de jogo.',
    experiments: benchmarkExperiments,
  },
  {
    id: 'memoria',
    title: 'Memory Lab',
    summary: 'Localidade, organização dos dados, alocação e banda lógica.',
    intro: 'O tempo cresce quando os dados deixam de caber. Aqui se mede o tempo e se discute a causa; contadores de cache não são medidos.',
    experiments: memoryExperiments,
  },
  {
    id: 'paralelo',
    title: 'Parallel Lab',
    summary: 'Escala, balanceamento, contenção e o custo de despachar.',
    intro: 'Todos os programas são corretos e livres de data race. O que muda é quanto as threads se atrapalham, e quanto custa chamá-las.',
    experiments: parallelExperiments,
  },
  {
    id: 'compilador',
    title: 'Compiler Lab',
    summary: 'O que o compilador faz com o seu código, com Assembly e relatórios reais.',
    intro: 'Cada variante mostra o Assembly que o compilador emitiu nesta arquitetura, as flags usadas e o relatório dele, ao lado do tempo medido.',
    experiments: compilerExperiments,
  },
];

export const experiments: PerformanceExperiment[] = labs.flatMap((l) => l.experiments);
export const getExperiment = (id: string | undefined): PerformanceExperiment | undefined => experiments.find((e) => e.id === id);
export const getLab = (id: string | undefined): LabInfo | undefined => labs.find((l) => l.id === id);
export const subjectId = (e: PerformanceExperiment): string => `performance/${e.id}`;
