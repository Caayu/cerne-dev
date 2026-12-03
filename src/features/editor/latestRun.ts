import { useEffect, useState } from 'react';

/** Só a operação mais recente pode publicar resultado: começar outra, ou cancelar, aborta a anterior. */
export class LatestRun {
  private controller: AbortController | null = null;

  begin(): AbortSignal {
    this.cancel();
    this.controller = new AbortController();
    return this.controller.signal;
  }

  cancel(): void {
    this.controller?.abort();
    this.controller = null;
  }
}

/** `LatestRun` que também cancela quando o componente sai da tela. */
export function useLatestRun(): LatestRun {
  const [latest] = useState(() => new LatestRun());
  useEffect(() => () => latest.cancel(), [latest]);
  return latest;
}
