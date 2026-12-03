import type { BuildStatus, CaseOutcome } from './contract.ts';

/** Textos comuns ao CLI e à interface. */
export const OUTCOME_LABEL: Record<CaseOutcome, string> = {
  passed: 'aprovado',
  'wrong-output': 'saída diferente da esperada',
  executed: 'executado, sem saída esperada para comparar',
  'nonzero-exit': 'código de saída diferente de 0',
  crash: 'o processo foi derrubado',
  sanitizer: 'defeito acusado por sanitizer',
  timeout: 'tempo esgotado',
  'output-limit': 'saída acima do limite',
  cancelled: 'cancelado',
  'not-run': 'não executado',
};

export const BUILD_LABEL: Record<BuildStatus, string> = {
  ok: 'concluído',
  'compile-error': 'erro de compilação',
  'link-error': 'erro de linking',
  'build-error': 'falha em etapa não determinada',
  timeout: 'tempo de build esgotado',
  cancelled: 'build cancelado',
};
