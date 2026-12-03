import { create } from 'zustand';
import {
  canRun,
  DEBUG_PROTOCOL,
  isLive,
  type Breakpoint,
  type BreakpointRequest,
  type BuildInfo,
  type CommandRequest,
  type ConsoleChunk,
  type LaunchRequest,
  type NodeKey,
  type Operation,
  type ServiceStatus,
  type SessionEvent,
  type SessionState,
  type SessionStatus,
  type Snapshot,
  type StartupTimings,
  type StopInfo,
  type TargetInfo,
} from '@/debug/contract';
import { remember } from '@/debug/diff';
import { abandonSession, compatible, createSession, fetchStatus, loadLink, readEvents, saveLink, sendCommand, ServiceError, takeLinkFromLocation, type Link } from './connection';

/** Estado do serviço local, como o navegador o vê. */
export type ServiceState =
  | { kind: 'checking' }
  | { kind: 'unpaired' }
  | { kind: 'offline' }
  | { kind: 'refused'; message: string }
  | { kind: 'not-ready'; message: string }
  | { kind: 'ready'; status: ServiceStatus };

const DISCONNECTED: SessionStatus = { state: 'disconnected', closing: false, processes: { debugger: null, program: null } };
/** Trechos de console guardados; o serviço já limita o total por início do programa. */
const CONSOLE_CHUNKS = 2000;

interface DebugStore {
  link: Link | null;
  service: ServiceState;

  /** Sessão atual; null sem nenhuma aberta. */
  id: string | null;
  status: SessionStatus;
  /** A conexão de eventos caiu e está sendo retomada. */
  reconnecting: boolean;
  /** Exatamente o que foi compilado nesta sessão. */
  launched: LaunchRequest | null;
  build: BuildInfo | null;
  target: TargetInfo | null;
  startup: StartupTimings | null;
  breakpoints: Breakpoint[];
  console: ConsoleChunk[];
  stop: StopInfo | null;
  snapshot: Snapshot | null;
  history: Snapshot[];
  expanded: NodeKey[];
  /** Último erro de comando, para o aluno. */
  problem: string | null;
  /** ms entre o comando de execução e a parada recebida, e até o estado completo. */
  latency: { command: string; stopMs: number; snapshotMs: number | null } | null;

  initialize: () => void;
  pair: (link: Link) => Promise<void>;
  check: () => Promise<void>;
  open: (launch: LaunchRequest) => Promise<void>;
  send: (command: CommandRequest) => Promise<boolean>;
  toggleExpanded: (key: NodeKey) => void;
  leave: () => void;
}

let events: AbortController | null = null;
let checking: Promise<void> | null = null;
let timer: { op: string; at: number } | null = null;
/** Só uma operação de execução por vez sai do navegador. */
let executing = false;

const EXECUTION: readonly Operation[] = ['start', 'continue', 'stepInto', 'stepOver', 'stepOut', 'stepInstruction', 'restart'];

export const useDebug = create<DebugStore>()((set, get) => {
  const reset = () => ({ status: DISCONNECTED, reconnecting: false, build: null, target: null, startup: null, breakpoints: [], console: [], stop: null, snapshot: null, history: [], expanded: [], problem: null, latency: null });

  const apply = (event: SessionEvent) => {
    switch (event.type) {
      case 'sync': {
        const { status, build, target, startup, breakpoints, console, stop, snapshot } = event.sync;
        set((s) => ({ status, build, target, startup, breakpoints, console, stop, snapshot, reconnecting: false, history: snapshot ? remember(s.history, snapshot) : s.history }));
        break;
      }
      case 'status':
        set({ status: event.status });
        break;
      case 'build':
        set({ build: event.build });
        break;
      case 'target':
        set({ target: event.target, startup: event.startup });
        break;
      case 'breakpoints':
        set({ breakpoints: event.breakpoints });
        break;
      case 'console':
        set((s) => {
          const last = s.console.at(-1);
          const next = last && last.stream === event.chunk.stream && last.text.length < 8192 ? [...s.console.slice(0, -1), { ...last, text: last.text + event.chunk.text }] : [...s.console, event.chunk];
          return { console: next.slice(-CONSOLE_CHUNKS) };
        });
        break;
      case 'console-clear':
        set({ console: [], stop: null, snapshot: null });
        break;
      case 'stopped':
        set({ stop: event.stop, ...(timer ? { latency: { command: timer.op, stopMs: performance.now() - timer.at, snapshotMs: null } } : {}) });
        break;
      case 'snapshot':
        set((s) => ({
          snapshot: event.snapshot,
          history: remember(s.history, event.snapshot),
          latency: timer && s.latency ? { ...s.latency, snapshotMs: performance.now() - timer.at } : s.latency,
        }));
        timer = null;
        break;
      case 'ping':
        break;
    }
  };

  /** Mantém o fluxo de eventos; retoma depois de uma queda e desiste quando a sessão não existe mais. */
  const listen = async (link: Link, id: string) => {
    events?.abort();
    const controller = new AbortController();
    events = controller;
    const started = performance.now();
    let lostAt: number | null = null;
    for (let attempt = 0; !controller.signal.aborted; attempt++) {
      try {
        await readEvents(link, id, (event) => {
          if (controller.signal.aborted) return;
          attempt = 0;
          lostAt = null;
          apply(event);
        }, controller.signal);
      } catch (err) {
        if (err instanceof ServiceError && err.status !== 0) {
          set((s) => ({ reconnecting: false, status: { ...DISCONNECTED, message: isLive(s.status.state) ? 'A sessão não existe mais no serviço local.' : s.status.message } }));
          return;
        }
      }
      if (controller.signal.aborted || get().id !== id) return;
      // A sessão terminou: não há o que retomar.
      if (!isLive(get().status.state) && !get().status.closing) return;
      lostAt ??= performance.now();
      if (performance.now() - lostAt > 15_000 && performance.now() - started > 15_000) break;
      set({ reconnecting: true });
      await new Promise((resolve) => setTimeout(resolve, Math.min(2000, 250 * 2 ** attempt)));
    }
    if (controller.signal.aborted || get().id !== id) return;
    set({ reconnecting: false, status: { ...DISCONNECTED, message: 'O serviço local deixou de responder. A sessão é encerrada do lado dele; o histórico guarda as paradas observadas.' } });
    void get().check();
  };

  return {
    link: null,
    service: { kind: 'checking' },
    id: null,
    launched: null,
    ...reset(),

    initialize: () => {
      const link = takeLinkFromLocation() ?? get().link ?? loadLink();
      set({ link });
      void get().check();
    },

    pair: async (link) => {
      saveLink(link);
      set({ link, service: { kind: 'checking' } });
      await get().check();
    },

    check: () => {
      checking ??= (async () => {
        const { link } = get();
        if (!link) return set({ service: { kind: 'unpaired' } });
        try {
          const status = await fetchStatus(link);
          if (!compatible(status)) set({ service: { kind: 'refused', message: 'O serviço local é de outra versão da Cerne. Reinicie-o a partir desta cópia do projeto.' } });
          else if (!status.ready) set({ service: { kind: 'not-ready', message: status.problem ?? 'O ambiente de debugging não está pronto.' } });
          else set({ service: { kind: 'ready', status } });
        } catch (err) {
          const status = err instanceof ServiceError ? err.status : 0;
          if (status === 401) set({ service: { kind: 'refused', message: 'O serviço local foi reiniciado e a chave mudou. Abra o link impresso no terminal ou cole o novo código.' } });
          else if (status === 403) set({ service: { kind: 'refused', message: 'O serviço local não aceita esta origem. Inicie-o com --origin e o endereço desta página.' } });
          else set({ service: { kind: 'offline' } });
        }
      })().finally(() => (checking = null));
      return checking;
    },

    open: async (launch) => {
      const { link, id, status } = get();
      if (!link) return;
      if (id && isLive(status.state)) {
        // Recompilar é abrir outra sessão: a anterior termina antes.
        await sendCommand(link, id, { op: 'stop' }).catch(() => {});
      }
      events?.abort();
      executing = false;
      timer = null;
      set({ ...reset(), id: null, launched: launch, status: { ...DISCONNECTED, state: 'preparing' } });
      try {
        const created = await createSession(link, { ...launch, protocol: DEBUG_PROTOCOL });
        set({ id: created.id });
        void listen(link, created.id);
      } catch (err) {
        set({ launched: null, status: { ...DISCONNECTED, state: 'error', message: (err as Error).message } });
        void get().check();
      }
    },

    send: async (command) => {
      const { link, id, status } = get();
      const op = command.op;
      if (!link || !id || status.closing || !canRun(status.state, op)) return false;
      const execution = EXECUTION.includes(op);
      if (execution) {
        if (executing) return false;
        executing = true;
        timer = { op, at: performance.now() };
      }
      set({ problem: null });
      try {
        const result = await sendCommand(link, id, command);
        if (!result.ok) {
          // Estado que mudou no caminho (um passo que terminou o programa, por exemplo) não é um problema a relatar.
          if (result.error.code !== 'state') set({ problem: result.error.message });
          if (execution) timer = null;
          return false;
        }
        if (result.view) {
          const view = result.view;
          set((s) => {
            if (!s.snapshot) return {};
            const snapshot = { ...s.snapshot, view };
            // O histórico guarda a visão do frame do topo, que é a comparável entre paradas.
            return { snapshot, history: view.level === 0 ? remember(s.history, snapshot) : s.history };
          });
        }
        if (result.memory !== undefined) {
          const memory = result.memory;
          set((s) => {
            if (!s.snapshot) return {};
            return { snapshot: { ...s.snapshot, memory }, history: s.history.map((h) => (h.stop.n === s.snapshot!.stop.n ? { ...h, memory } : h)) };
          });
        }
        return true;
      } catch (err) {
        if (execution) timer = null;
        set({ problem: (err as Error).message });
        return false;
      } finally {
        if (execution) executing = false;
      }
    },

    toggleExpanded: (key) => {
      const expanded = get().expanded.includes(key) ? get().expanded.filter((k) => k !== key && !k.startsWith(`${key}/`)) : [...get().expanded, key].slice(-64);
      set({ expanded });
      void get().send({ op: 'expand', keys: expanded });
    },

    leave: () => {
      const { link, id, status } = get();
      if (link && id && isLive(status.state)) abandonSession(link, id);
      events?.abort();
      executing = false;
      timer = null;
      set({ ...reset(), id: null, launched: null });
    },
  };
});

export const sameFiles = (launched: LaunchRequest | null, files: LaunchRequest['files']): boolean =>
  !!launched && launched.files.length === files.length && launched.files.every((f) => files.some((g) => g.path === f.path && g.content === f.content));

export const breakpointKey = (b: BreakpointRequest): string => `${b.file}:${b.line}`;
export const isRunningState = (state: SessionState): boolean => state === 'preparing' || state === 'compiling' || state === 'running';
