/** Cliente de teste do serviço de debugging: fala o mesmo protocolo HTTP do navegador. */
import { request, type ClientRequest } from 'node:http';
import type { CommandRequest, CommandResult, LaunchRequest, SessionEvent, SessionState, SessionSync, Snapshot, VariableNode } from '../../src/debug/contract.ts';

export interface Target {
  port: number;
  token: string;
}

export const ORIGIN = 'http://localhost:5173';

export function call(target: Target, method: string, path: string, body?: unknown): Promise<{ status: number; data: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const text = body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body);
    const req = request({ host: '127.0.0.1', port: target.port, method, path, headers: { origin: ORIGIN, authorization: `Bearer ${target.token}`, ...(text === undefined ? {} : { 'content-type': 'application/json' }) } }, (res) => {
      let data = '';
      res.on('data', (c: Buffer) => (data += c.toString('utf8')));
      res.on('end', () => resolve({ status: res.statusCode!, data: JSON.parse(data || '{}') as Record<string, unknown> }));
    });
    req.on('error', reject);
    req.end(text);
  });
}

type Predicate = (event: SessionEvent) => boolean;

/** Uma sessão vista de fora: só o que os eventos e as respostas contam. */
export class Client {
  readonly target: Target;
  readonly id: string;
  readonly events: SessionEvent[] = [];
  state: SessionState = 'preparing';
  message: string | undefined;
  snapshot: Snapshot | null = null;
  stdout = '';
  stderr = '';
  system = '';
  private stream: ClientRequest | null = null;
  private waiters: { test: Predicate; resolve: (e: SessionEvent) => void }[] = [];

  constructor(target: Target, id: string) {
    this.target = target;
    this.id = id;
  }

  static async create(target: Target, launch: LaunchRequest): Promise<Client> {
    const r = await call(target, 'POST', '/v1/sessions', launch);
    if (r.status !== 201) throw new Error(`${r.status}: ${String(r.data.error)}`);
    const client = new Client(target, r.data.id as string);
    await client.listen();
    return client;
  }

  /** Abre (ou reabre) o fluxo de eventos e espera o retrato inicial. */
  listen(): Promise<SessionSync> {
    return new Promise((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port: this.target.port, path: `/v1/sessions/${this.id}/events`, headers: { origin: ORIGIN, authorization: `Bearer ${this.target.token}` } }, (res) => {
        if (res.statusCode !== 200) return reject(new Error(String(res.statusCode)));
        let rest = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          rest += chunk;
          for (let end = rest.indexOf('\n'); end >= 0; end = rest.indexOf('\n')) {
            const event = JSON.parse(rest.slice(0, end)) as SessionEvent;
            rest = rest.slice(end + 1);
            this.accept(event);
            if (event.type === 'sync') resolve(event.sync);
          }
        });
        res.on('error', () => {});
      });
      req.on('error', (e) => reject(e));
      req.end();
      this.stream = req;
    });
  }

  disconnect(): void {
    this.stream?.destroy();
    this.stream = null;
  }

  private accept(event: SessionEvent): void {
    this.events.push(event);
    if (event.type === 'sync') {
      this.state = event.sync.status.state;
      this.message = event.sync.status.message;
      this.snapshot = event.sync.snapshot;
    } else if (event.type === 'status') {
      this.state = event.status.state;
      this.message = event.status.message;
    } else if (event.type === 'snapshot') this.snapshot = event.snapshot;
    else if (event.type === 'console') this[event.chunk.stream] += event.chunk.text;
    else if (event.type === 'console-clear') this.stdout = this.stderr = this.system = '';
    this.waiters = this.waiters.filter((w) => {
      if (!w.test(event)) return true;
      w.resolve(event);
      return false;
    });
  }

  next(test: Predicate, ms = 60_000): Promise<SessionEvent> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`nada em ${ms} ms; estado ${this.state}: ${this.message ?? ''}`)), ms);
      this.waiters.push({
        test,
        resolve: (e) => {
          clearTimeout(timer);
          resolve(e);
        },
      });
    });
  }

  async reach(...states: SessionState[]): Promise<SessionState> {
    if (!states.includes(this.state)) await this.next((e) => e.type === 'status' && states.includes(e.status.state));
    return this.state;
  }

  /** Espera o container ter sido removido de fato. */
  async gone(): Promise<void> {
    const done = (e: SessionEvent | undefined) => e?.type === 'status' && !e.status.closing && ['finished', 'cancelled', 'error'].includes(e.status.state) && e.status.processes.debugger === null;
    const last = this.events.findLast((e) => e.type === 'status');
    if (!done(last)) await this.next((e) => done(e) === true);
  }

  async command(command: CommandRequest): Promise<CommandResult> {
    const r = await call(this.target, 'POST', `/v1/sessions/${this.id}/commands`, command);
    if (r.status !== 200) throw new Error(`${r.status}: ${String(r.data.error)}`);
    return r.data as unknown as CommandResult;
  }

  /** Envia e exige que seja aceito. */
  async ok(command: CommandRequest): Promise<Extract<CommandResult, { ok: true }>> {
    const r = await this.command(command);
    if (!r.ok) throw new Error(`${command.op}: ${r.error.code}: ${r.error.message}`);
    return r;
  }

  /** Executa até a próxima parada completa. Falha se o programa terminar antes. */
  async step(op: 'start' | 'continue' | 'stepInto' | 'stepOver' | 'stepOut' | 'stepInstruction' | 'restart' | 'pause'): Promise<Snapshot> {
    const stop = this.next((e) => e.type === 'snapshot' || (e.type === 'status' && ['finished', 'error', 'cancelled'].includes(e.status.state)));
    await this.ok({ op });
    const event = await stop;
    if (event.type !== 'snapshot') throw new Error(`${op}: o programa não parou: ${this.state} ${this.message ?? ''}`);
    return event.snapshot;
  }

  async finish(op: 'start' | 'continue' | 'restart' | 'stepOver' = 'continue'): Promise<void> {
    const end = this.next((e) => e.type === 'status' && ['finished', 'error', 'cancelled'].includes(e.status.state));
    await this.ok({ op });
    await end;
  }

  /** Continua até o programa terminar, qualquer que seja o número de paradas. */
  async drain(limit = 200): Promise<number> {
    for (let stops = 0; stops < limit; stops++) {
      const event = this.next((e) => e.type === 'snapshot' || (e.type === 'status' && ['finished', 'error', 'cancelled'].includes(e.status.state)));
      await this.ok({ op: 'continue' });
      if ((await event).type === 'status') return stops;
    }
    throw new Error('paradas demais');
  }

  async close(): Promise<void> {
    await call(this.target, 'DELETE', `/v1/sessions/${this.id}`).catch(() => {});
    this.disconnect();
  }
}

/** Variável da parada por nome (a não sombreada). */
export function variable(snapshot: Pick<Snapshot, 'view'>, name: string): VariableNode {
  const found = snapshot.view.variables.variables.find((v) => v.name === name && !v.shadowed);
  if (!found) throw new Error(`sem variável ${name}: ${snapshot.view.variables.variables.map((v) => v.name).join(', ')}`);
  return found;
}
export const child = (node: VariableNode, name: string): VariableNode => {
  const found = node.children?.find((c) => c.name === name);
  if (!found) throw new Error(`sem filho ${name} em ${node.name}: ${node.children?.map((c) => c.name).join(', ')}`);
  return found;
};
/** Linha (1-based) da única ocorrência do trecho. */
export function lineOf(source: string, text: string): number {
  const hits = source.split('\n').flatMap((l, i) => (l.includes(text) ? [i + 1] : []));
  if (hits.length !== 1) throw new Error(`“${text}” aparece ${hits.length} vezes`);
  return hits[0];
}
