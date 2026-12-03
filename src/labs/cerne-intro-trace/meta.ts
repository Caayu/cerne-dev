import type { LabMeta } from '../types';
export const meta: LabMeta = {
  id: 'cerne-intro-trace', lessonId: 'cerne-intro-first-program',
  title: 'Primeiro rastreamento de uma variável',
  objective: 'Acompanhar a diferença entre inicialização, atualização do valor e saída textual em instruções sequenciais.',
  simplification: 'Modelo determinístico de três instruções, não um interpretador nem compilador C++. Não representa memória física, buffering de saída ou inicialização do ambiente de execução. Os controles restringem os números a valores inteiros pequenos.',
  experiments: [
    { do: 'Com vida 100 e dano 25, preveja o valor após a atualização e avance.', observe: 'A variável muda de 100 para 75; nenhuma saída aparece até a terceira instrução.' },
    { do: 'Defina vida 50 e dano 0. Preveja a saída e execute os três passos.', observe: 'O valor continua 50: a atribuição acontece mesmo sem mudar o número.' },
    { do: 'Defina vida 10 e dano 20. Preveja a saída antes de avançar.', observe: 'O resultado é -10. O código ainda não implementa um limite mínimo de vida.' },
  ],
};
