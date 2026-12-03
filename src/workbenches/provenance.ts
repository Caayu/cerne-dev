import type { Provenance } from './types';

export const PROVENANCE: Record<Provenance, { label: string; tone: 'info' | 'teal' | 'ok' | 'warn'; help: string }> = {
  simulation: { label: 'Simulação didática', tone: 'info', help: 'Execução passo a passo por regras simplificadas e declaradas. Nenhum programa foi compilado.' },
  model: { label: 'Calculado pelo modelo', tone: 'teal', help: 'Número produzido pelas regras do modelo, para os parâmetros escolhidos. Não é uma medição.' },
  observed: { label: 'Observado em execução real', tone: 'ok', help: 'Saída de um programa C++ que foi compilado e executado. Vale para aquele compilador, aquela arquitetura e aquelas opções.' },
  hypothesis: { label: 'Hipótese não verificada', tone: 'warn', help: 'O que você previu e ainda não conferiu.' },
};
