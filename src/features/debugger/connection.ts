import { DEBUG_PROTOCOL, type CommandRequest, type CommandResult, type LaunchRequest, type ServiceStatus, type SessionEvent } from '@/debug/contract';

/** Porta e chave do serviço local, impressas por `npm run workbench`. */
export interface Link {
  port: number;
  token: string;
}

const STORAGE_KEY = 'cerne.debug.link';

/** `porta.chave`, como no link impresso no terminal. */
export function parseLink(text: string): Link | null {
  const match = /(?:^|#cerne-debug=)(\d{4,5})\.([A-Za-z0-9_-]{32})$/.exec(text.trim());
  if (!match) return null;
  const port = Number(match[1]);
  return port >= 1024 && port <= 65_535 ? { port, token: match[2] } : null;
}

export function loadLink(): Link | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? parseLink(raw) : null;
  } catch {
    return null;
  }
}

export function saveLink(link: Link | null): void {
  try {
    if (link) localStorage.setItem(STORAGE_KEY, `${link.port}.${link.token}`);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Sem localStorage, a conexão vale só para esta página.
  }
}

/** Lê a chave do fragmento da URL e a tira da barra de endereços. */
export function takeLinkFromLocation(): Link | null {
  const link = /^#cerne-debug=/.test(window.location.hash) ? parseLink(window.location.hash) : null;
  if (link) {
    saveLink(link);
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  }
  return link;
}

export class ServiceError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const url = (link: Link, path: string) => `http://127.0.0.1:${link.port}${path}`;

export async function call<T>(link: Link, method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url(link, path), {
      method,
      headers: { authorization: `Bearer ${link.token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ServiceError(0, 'O serviço local não respondeu.');
  }
  const data = (await response.json().catch(() => null)) as (T & { error?: unknown }) | null;
  if (!response.ok || data === null) throw new ServiceError(response.status, typeof data?.error === 'string' ? data.error : `O serviço local respondeu ${response.status}.`);
  return data;
}

export const fetchStatus = (link: Link, signal?: AbortSignal) => call<ServiceStatus>(link, 'GET', '/v1/status', undefined, signal);
export const createSession = (link: Link, launch: LaunchRequest) => call<{ id: string }>(link, 'POST', '/v1/sessions', launch);
export const sendCommand = (link: Link, id: string, command: CommandRequest) => call<CommandResult>(link, 'POST', `/v1/sessions/${id}/commands`, command);

/** Encerramento na saída da página: sobrevive ao fechamento da aba. */
export const abandonSession = (link: Link, id: string): void => abandon(link, `/v1/sessions/${id}`);
export function abandon(link: Link, path: string): void {
  void fetch(url(link, path), { method: 'DELETE', headers: { authorization: `Bearer ${link.token}` }, keepalive: true }).catch(() => {});
}

export const readEvents = (link: Link, id: string, onEvent: (event: SessionEvent) => void, signal: AbortSignal): Promise<void> => readStream(link, `/v1/sessions/${id}/events`, onEvent, signal, 'A sessão não existe mais.');

/** Lê um fluxo de eventos até ele terminar. Rejeita com `ServiceError` quando o que ele descreve não existe mais. */
export async function readStream<T>(link: Link, path: string, onEvent: (event: T) => void, signal: AbortSignal, gone: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(url(link, path), { headers: { authorization: `Bearer ${link.token}` }, signal });
  } catch (err) {
    if (signal.aborted) return;
    throw new ServiceError(0, (err as Error).message);
  }
  if (!response.ok || !response.body) throw new ServiceError(response.status, gone);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      rest += value;
      let end = rest.indexOf('\n');
      while (end >= 0) {
        const line = rest.slice(0, end);
        rest = rest.slice(end + 1);
        if (line) onEvent(JSON.parse(line) as T);
        end = rest.indexOf('\n');
      }
    }
  } catch (err) {
    if (signal.aborted) return;
    throw new ServiceError(0, (err as Error).message);
  }
}

export const compatible = (status: ServiceStatus): boolean => status.protocol === DEBUG_PROTOCOL;
