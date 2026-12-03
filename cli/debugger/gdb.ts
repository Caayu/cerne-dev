import type { ChildProcess } from 'node:child_process';
import { LineSplitter, parseMiLine, str, type MiRecord, type MiTuple } from './mi.ts';

/** O GDB recusou um comando (`^error`). */
export class GdbError extends Error {
  override name = 'GdbError';
}
/** O GDB terminou ou deixou de responder: a sessão acabou. */
export class GdbGone extends Error {
  override name = 'GdbGone';
}

export type AsyncRecord = Extract<MiRecord, { kind: 'async' }>;

interface Pending {
  resolve: (r: { class: string; results: MiTuple }) => void;
  reject: (e: Error) => void;
  timer: NodeJS.Timeout;
}

/**
 * Um processo GDB em modo MI. Associa cada resultado ao comando pelo token e
 * entrega os registros assíncronos na ordem em que chegam.
 */
export class Gdb {
  private readonly child: ChildProcess;
  private readonly pending = new Map<number, Pending>();
  private token = 0;
  private ended: string | null = null;
  private readonly splitter = new LineSplitter();
  /** Últimas mensagens do próprio GDB, para explicar um fim inesperado. */
  private readonly log: string[] = [];
  private readonly timeoutMs: number;
  private readonly onAsync: (record: AsyncRecord) => void;
  private readonly onEnd: (message: string) => void;

  constructor(child: ChildProcess, options: { timeoutMs: number; onAsync: (record: AsyncRecord) => void; onEnd: (message: string) => void }) {
    this.child = child;
    this.timeoutMs = options.timeoutMs;
    this.onAsync = options.onAsync;
    this.onEnd = options.onEnd;
    child.stdout!.on('data', (chunk: Buffer) => {
      try {
        for (const line of this.splitter.push(chunk)) this.accept(parseMiLine(line));
      } catch (err) {
        this.finish((err as Error).message);
      }
    });
    child.stderr!.on('data', (chunk: Buffer) => this.note(chunk.toString('utf8')));
    child.stdin!.on('error', () => {});
    child.on('error', (e) => this.finish(e.message));
    child.on('close', () => this.finish(this.log.at(-1) ?? 'o processo do GDB terminou'));
  }

  private note(text: string): void {
    const clean = text.trim();
    if (!clean) return;
    this.log.push(clean.slice(0, 400));
    if (this.log.length > 20) this.log.shift();
  }

  private accept(record: MiRecord): void {
    if (record.kind === 'async') this.onAsync(record);
    else if (record.kind === 'stream' && record.channel === 'log') this.note(record.text);
    else if (record.kind === 'result' && record.token !== null) {
      const waiting = this.pending.get(record.token);
      if (!waiting) return;
      this.pending.delete(record.token);
      clearTimeout(waiting.timer);
      if (record.class === 'error') waiting.reject(new GdbError(str(record.results.msg) ?? 'o GDB recusou o comando'));
      else waiting.resolve({ class: record.class, results: record.results });
    }
  }

  private finish(message: string): void {
    if (this.ended !== null) return;
    this.ended = message;
    for (const p of this.pending.values()) {
      clearTimeout(p.timer);
      p.reject(new GdbGone(message));
    }
    this.pending.clear();
    this.child.kill('SIGKILL');
    this.onEnd(message);
  }

  /** Envia um comando MI. Só o serviço monta comandos: nada vindo do navegador chega aqui como texto livre. */
  send(command: string): Promise<MiTuple> {
    if (this.ended !== null) return Promise.reject(new GdbGone(this.ended));
    if (/[\r\n]/.test(command)) return Promise.reject(new GdbError('comando com quebra de linha'));
    const token = ++this.token;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(token);
        // Sem resposta, o que o GDB está fazendo é desconhecido: continuar mostraria dados sem garantia.
        this.finish(`o GDB não respondeu em ${this.timeoutMs} ms`);
        reject(new GdbGone('sem resposta'));
      }, this.timeoutMs);
      this.pending.set(token, { resolve: (r) => resolve(r.results), reject, timer });
      this.child.stdin!.write(`${token}${command}\n`);
    });
  }

  /** Comando de `cerne_inspect.py`: pedido JSON em base64, resposta JSON. */
  async inspect<T>(command: '-cerne-target' | '-cerne-variables' | '-cerne-regions', request?: unknown): Promise<T> {
    const argument = request === undefined ? '' : ` ${Buffer.from(JSON.stringify(request)).toString('base64')}`;
    const results = await this.send(`${command}${argument}`);
    return JSON.parse(str(results.json) ?? 'null') as T;
  }

  close(): void {
    this.finish('sessão encerrada');
  }
}
