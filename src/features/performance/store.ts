import { create } from 'zustand';
import { BENCH_LIMITS, BENCH_PROTOCOL, isFinal, trustText, type BenchConfig, type BenchResult, type BenchStatus, type Kind, type RunEvent, type RunStatus, type VariantResult } from '@/performance/contract';
import type { Choices } from '@/performance/experiments/request';
import { checkResult, looksLikeStatus } from '@/performance/validate';
import { abandon, call, loadLink, readStream, saveLink, ServiceError, takeLinkFromLocation, type Link } from '@/features/debugger/connection';
import { listHistory, loadResult, saveResult, type HistoryEntry, type Origin } from './history';

export type Service = { kind: 'checking' } | { kind: 'unpaired' } | { kind: 'offline' } | { kind: 'refused'; message: string } | { kind: 'ready'; status: BenchStatus };

export interface RunView {
  id: string | null;
  config: BenchConfig;
  status: RunStatus;
  variants: VariantResult[];
  /** Tempos por chamada que já chegaram, por `ponto/variante`. */
  samples: Record<string, number[]>;
  beganAt: number;
  problem: string | null;
}
export interface Shown {
  result: BenchResult;
  origin: Origin;
}

interface PerfStore {
  link: Link | null;
  service: Service;
  run: RunView | null;
  /** Escolhas por experimento, enquanto a página viver. */
  choices: Record<string, Choices>;
  /** Resultado aberto em cada experimento. */
  shown: Record<string, Shown>;
  /** Segundo resultado, para comparar execuções. */
  compare: Record<string, Shown | null>;
  history: HistoryEntry[];
  historyProblem: string | null;

  initialize: () => void;
  pair: (link: Link) => Promise<void>;
  check: () => Promise<void>;
  setChoices: (id: string, choices: Choices) => void;
  start: (config: BenchConfig) => Promise<void>;
  cancel: () => Promise<void>;
  dismiss: () => void;
  refreshHistory: () => Promise<void>;
  show: (result: BenchResult, origin: Origin) => void;
  open: (id: string, as: 'shown' | 'compare') => Promise<void>;
  setCompare: (subject: string, shown: Shown | null) => void;
}

let events: AbortController | null = null;
let checking: Promise<void> | null = null;

/** SHA-256 do que está na tela quando a pessoa autoriza. */
export async function digest(config: BenchConfig): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(trustText(config)));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Medição, só Assembly e pilha amostrada de um experimento são resultados diferentes: um não apaga o outro. */
export const shownKey = (subject: string, kind: Kind): string => (kind === 'measure' ? subject : `${subject}#${kind}`);

const IDLE: RunStatus = { state: 'preparing', done: 0, total: null, estimatedMs: null };

export const usePerf = create<PerfStore>()((set, get) => {
  const patch = (change: Partial<RunView>) => set((s) => (s.run ? { run: { ...s.run, ...change } } : {}));
  const upsert = (list: VariantResult[], v: VariantResult) => (list.some((x) => x.id === v.id) ? list.map((x) => (x.id === v.id ? v : x)) : [...list, v]);

  const finish = async (raw: BenchResult) => {
    // O serviço é local, mas o que ele manda passa pela mesma validação de um arquivo.
    const result = checkResult(raw);
    // Sem nenhuma variante válida, o painel da execução já mostra as falhas, e o resultado anterior continua na tela.
    if (result.outcome === 'failed') return;
    set((s) => ({ shown: { ...s.shown, [shownKey(result.config.subject.id, result.config.kind)]: { result, origin: 'local' } } }));
    if (result.config.kind !== 'measure' || result.outcome !== 'complete') return;
    try {
      const { removed } = await saveResult(result, 'local');
      set({ historyProblem: removed ? `${removed} resultado(s) antigo(s) saíram do histórico para caber este. Exporte os que quiser manter.` : null });
    } catch (err) {
      set({ historyProblem: `O resultado está na tela, mas não foi para o histórico: ${(err as Error).message}` });
    }
    await get().refreshHistory();
  };

  const apply = (event: RunEvent) => {
    switch (event.type) {
      case 'sync':
        patch({ status: event.sync.status, variants: event.sync.variants });
        if (event.sync.result) void finish(event.sync.result);
        break;
      case 'status':
        patch({ status: event.status });
        break;
      case 'variant':
        set((s) => (s.run ? { run: { ...s.run, variants: upsert(s.run.variants, event.variant) } } : {}));
        break;
      case 'samples': {
        const key = `${event.point}/${event.variant}`;
        set((s) => (s.run ? { run: { ...s.run, samples: { ...s.run.samples, [key]: [...(s.run.samples[key] ?? []), ...event.samples] } } } : {}));
        break;
      }
      case 'result':
        void finish(event.result).catch((err: unknown) => patch({ problem: `O resultado recebido foi recusado: ${(err as Error).message}` }));
        break;
      case 'ping':
        break;
    }
  };

  const listen = async (link: Link, id: string) => {
    const controller = new AbortController();
    events = controller;
    let lostAt: number | null = null;
    for (let attempt = 0; !controller.signal.aborted; attempt++) {
      try {
        await readStream<RunEvent>(
          link,
          `/v1/bench/runs/${id}/events`,
          (event) => {
            if (controller.signal.aborted) return;
            attempt = 0;
            lostAt = null;
            apply(event);
            // Nada mais virá: soltar o fluxo libera a execução no serviço e deixa perguntar o estado dele.
            if (event.type === 'status' && isFinal(event.status.state)) controller.abort();
          },
          controller.signal,
          'A execução não existe mais no serviço local.',
        );
      } catch (err) {
        if (err instanceof ServiceError && err.status !== 0) return patch({ status: { ...IDLE, state: 'failed', message: err.message } });
      }
      const run = get().run;
      if (run?.id !== id) return;
      if (isFinal(run.status.state)) break;
      if (controller.signal.aborted) return;
      lostAt ??= performance.now();
      if (performance.now() - lostAt > BENCH_LIMITS.disconnectedMs) return patch({ status: { ...run.status, state: 'failed', message: 'O serviço local deixou de responder. A execução é encerrada do lado dele e nada foi registrado.' } });
      await new Promise((resolve) => setTimeout(resolve, Math.min(2000, 250 * 2 ** attempt)));
    }
    void get().check();
  };

  return {
    link: null,
    service: { kind: 'checking' },
    run: null,
    choices: {},
    shown: {},
    compare: {},
    history: [],
    historyProblem: null,

    initialize: () => {
      set({ link: takeLinkFromLocation() ?? get().link ?? loadLink() });
      void get().check();
    },

    pair: async (link) => {
      saveLink(link);
      set({ link, service: { kind: 'checking' } });
      await get().check();
    },

    check: () => {
      checking ??= (async () => {
        const { link, run } = get();
        if (!link) return set({ service: { kind: 'unpaired' } });
        // Enquanto mede, nada é perguntado ao serviço: o fluxo de eventos já diz o que importa.
        if (run && !isFinal(run.status.state)) return;
        try {
          const status = await call<unknown>(link, 'GET', '/v1/bench/status');
          // A resposta de antes de começar (ou do meio da medição) ficaria velha na tela.
          const now = get().run;
          if (now && now !== run && !isFinal(now.status.state)) return;
          if (!looksLikeStatus(status)) set({ service: { kind: 'refused', message: 'O serviço local é de outra versão da Cerne. Reinicie-o a partir desta cópia do projeto.' } });
          else set({ service: { kind: 'ready', status } });
        } catch (err) {
          const status = err instanceof ServiceError ? err.status : 0;
          if (status === 401) set({ service: { kind: 'refused', message: 'O serviço local foi reiniciado e a chave mudou. Abra o link impresso no terminal ou cole o novo código.' } });
          else if (status === 403) set({ service: { kind: 'refused', message: 'O serviço local não aceita esta origem. Inicie-o com --origin e o endereço desta página.' } });
          else if (status === 404) set({ service: { kind: 'refused', message: 'O serviço local é de uma versão anterior ao Performance Lab. Reinicie-o a partir desta cópia do projeto.' } });
          else set({ service: { kind: 'offline' } });
        }
      })().finally(() => (checking = null));
      return checking;
    },

    setChoices: (id, choices) => set((s) => ({ choices: { ...s.choices, [id]: choices } })),

    start: async (config) => {
      const { link, run } = get();
      if (!link || (run && !isFinal(run.status.state))) return;
      events?.abort();
      set({ run: { id: null, config, status: IDLE, variants: [], samples: {}, beganAt: Date.now(), problem: null } });
      try {
        const trust = config.modality === 'native' ? await digest(config) : null;
        const { id } = await call<{ id: string }>(link, 'POST', '/v1/bench/runs', { protocol: BENCH_PROTOCOL, trust, ...config });
        patch({ id });
        void listen(link, id);
      } catch (err) {
        patch({ status: { ...IDLE, state: 'failed', message: (err as Error).message } });
        void get().check();
      }
    },

    cancel: async () => {
      const { link, run } = get();
      if (!link || !run?.id || isFinal(run.status.state)) return;
      try {
        await call(link, 'DELETE', `/v1/bench/runs/${run.id}`);
      } catch (err) {
        patch({ problem: (err as Error).message });
      }
    },

    dismiss: () => {
      const { run } = get();
      if (run && !isFinal(run.status.state)) return;
      events?.abort();
      set({ run: null });
    },

    refreshHistory: async () => {
      try {
        set({ history: await listHistory() });
      } catch (err) {
        set({ historyProblem: `O histórico não pôde ser lido: ${(err as Error).message}` });
      }
    },

    show: (result, origin) => set((s) => ({ shown: { ...s.shown, [result.config.subject.id]: { result, origin } } })),

    open: async (id, as) => {
      const entry = get().history.find((h) => h.id === id);
      if (!entry) return;
      try {
        const result = await loadResult(id);
        if (!result) throw new Error('o registro não existe mais');
        const value: Shown = { result, origin: entry.origin };
        if (as === 'shown') set((s) => ({ shown: { ...s.shown, [entry.subject.id]: value }, historyProblem: null }));
        else set((s) => ({ compare: { ...s.compare, [entry.subject.id]: value }, historyProblem: null }));
      } catch (err) {
        set({ historyProblem: `O resultado não pôde ser aberto: ${(err as Error).message}` });
      }
    },

    setCompare: (subject, shown) => set((s) => ({ compare: { ...s.compare, [subject]: shown } })),
  };
});

// Fechar a aba no meio de uma medição libera a máquina na hora, sem esperar o prazo do serviço.
if (typeof window !== 'undefined')
  window.addEventListener('pagehide', () => {
    const { link, run } = usePerf.getState();
    if (link && run?.id && !isFinal(run.status.state)) abandon(link, `/v1/bench/runs/${run.id}`);
  });
