import type { BuildStatus, CaseOutcome, ExecutionReport } from './contract.ts';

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

/** Por que um caso terminou assim e por onde começar a investigar. */
export const OUTCOME_HELP: Record<CaseOutcome, string> = {
  passed: '',
  'wrong-output': 'O programa terminou normalmente, mas a saída difere da esperada (espaços no fim das linhas e linhas vazias finais são ignorados). Compare os dois blocos.',
  executed: 'Terminou com código 0. Sem saída esperada, não há o que comparar.',
  'nonzero-exit': 'O programa terminou com código de saída diferente de 0. main deve devolver 0 em caso de sucesso: confira return e exit().',
  crash: 'O sistema derrubou o processo (SIGSEGV: acesso inválido à memória; SIGABRT: abort() ou assert; SIGKILL: possível limite de memória). Rode com --sanitize address para localizar.',
  sanitizer: 'O sanitizer interrompeu o programa ao detectar o defeito indicado; a pilha de chamadas em stderr aponta a linha.',
  timeout: 'O programa passou do tempo limite do caso: provável laço infinito ou espera por uma entrada que não vem.',
  'output-limit': 'O programa escreveu mais do que o limite de saída do caso: provável laço que imprime sem parar.',
  cancelled: 'A execução foi cancelada antes de terminar.',
  'not-run': 'O build não foi concluído, então nenhum caso foi executado.',
};

/** As três modalidades de execução da plataforma. */
export type Modality = 'compiler-explorer' | 'cerne-sandbox' | 'cerne-native';

export const MODALITY_LABEL: Record<Modality, string> = {
  'compiler-explorer': 'Compiler Explorer',
  'cerne-sandbox': 'Cerne Sandbox',
  'cerne-native': 'Cerne Native',
};

export const modalityOf = (r: Pick<ExecutionReport, 'origin' | 'isolation'>): Modality =>
  r.origin === 'compiler-explorer' ? 'compiler-explorer' : r.isolation === 'container' ? 'cerne-sandbox' : 'cerne-native';
