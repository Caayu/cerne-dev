import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { InfrastructureError, IsolationError, UnsupportedError } from '../../src/runtime/contract.ts';
import { InvalidDocument } from '../../src/runtime/validate.ts';
import { DEBUG_LIMITS, DEBUG_PROTOCOL, type ServiceStatus, type SessionEvent } from '../../src/debug/contract.ts';
import { parseCommand, parseLaunch } from '../../src/debug/validate.ts';
import { BENCH_LIMITS } from '../../src/performance/contract.ts';
import { parseRequest } from '../../src/performance/validate.ts';
import { BenchService, type BenchRun, type BenchServiceOptions } from '../bench/service.ts';
import type { SandboxEnv } from '../sandbox/container.ts';
import { describeEngine } from '../sandbox/docker.ts';
import { prepareEnvironment } from '../sandbox/environment.ts';
import { locateDebugImage } from './image.ts';
import { DebugSession, type SessionLimits } from './session.ts';

export interface ServiceOptions {
  port: number;
  /** Origens do navegador aceitas (`http://localhost:5173`…). */
  origins: string[];
  /** Verificação do ambiente; substituível nos testes do protocolo. */
  prepare?: () => Promise<SandboxEnv>;
  limits?: Partial<SessionLimits> & { disconnectedMs?: number };
  /** Performance Lab: o Cerne Native fica desligado se não for permitido aqui. */
  bench?: Partial<BenchServiceOptions>;
  token?: string;
  log?: (line: string) => void;
}

export interface DebugService {
  port: number;
  token: string;
  sessions: () => DebugSession[];
  bench: BenchService;
  close: () => Promise<void>;
}

interface Attached {
  session: DebugSession;
  listeners: Set<ServerResponse>;
  orphanTimer?: NodeJS.Timeout;
}

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const HEARTBEAT_MS = 10_000;
/** Um ouvinte que não lê acumularia memória aqui; passou disto, é desconectado (a reconexão recebe o retrato atual). */
const MAX_BACKLOG = 8 << 20;

/**
 * Serviço local dos Workbenches (Debugger e Performance): HTTP em loopback, sem dependências.
 *
 *   GET  /v1/status                  ambiente pronto ou não
 *   POST /v1/sessions                cria uma sessão (compila e abre o GDB)
 *   GET  /v1/sessions/<id>/events    eventos, um JSON por linha, enquanto a conexão durar
 *   POST /v1/sessions/<id>/commands  uma operação enumerada em src/debug/contract.ts
 *   DELETE /v1/sessions/<id>         encerra
 *   GET  /v1/bench/status            máquina, compiladores e capacidades
 *   POST /v1/bench/runs              começa um benchmark (um por vez, sem sessões de debugging abertas)
 *   GET  /v1/bench/runs/<id>/events  eventos, como acima
 *   DELETE /v1/bench/runs/<id>       cancela
 *
 * Toda requisição precisa do Host de loopback, de uma origem permitida e da chave da
 * sessão local (impressa no terminal que iniciou o serviço).
 */
export function startService(options: ServiceOptions): Promise<DebugService> {
  const token = options.token ?? randomBytes(24).toString('base64url');
  const origins = new Set(options.origins);
  const prepare = options.prepare ?? (() => prepareEnvironment(undefined, locateDebugImage));
  const disconnectedMs = options.limits?.disconnectedMs ?? DEBUG_LIMITS.disconnectedMs;
  const attached = new Map<string, Attached>();
  const log = options.log ?? (() => {});
  const bench = new BenchService({ allowNative: false, log, ...options.bench });
  let port = options.port;
  let closing = false;

  const authorized = (header: string | undefined): boolean => {
    const given = Buffer.from(header ?? '');
    const wanted = Buffer.from(`Bearer ${token}`);
    return given.length === wanted.length && timingSafeEqual(given, wanted);
  };

  const readBody = async (req: IncomingMessage, maxBytes: number = DEBUG_LIMITS.requestBytes): Promise<unknown> => {
    if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) throw new HttpError(415, 'Envie application/json.');
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req as AsyncIterable<Buffer>) {
      size += chunk.length;
      if (size > maxBytes) throw new HttpError(413, 'Pedido grande demais.');
      chunks.push(chunk);
    }
    try {
      return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      throw new HttpError(400, 'O corpo não é um JSON válido.');
    }
  };

  const send = (res: ServerResponse, status: number, body: unknown) => {
    const data = JSON.stringify(body);
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-length': Buffer.byteLength(data) });
    res.end(data);
  };

  /** Um debugger parado em breakpoint ou uma compilação ao lado disputariam a máquina com a medição. */
  const requireIdle = () => {
    if (bench.busy) throw new HttpError(409, 'Há um benchmark em andamento: outra execução ao mesmo tempo mudaria o que ele mede. Espere terminar ou cancele.');
  };

  const live = () => [...attached.values()].filter((a) => !a.session.dead).length;

  const status = async (): Promise<ServiceStatus> => {
    // Perguntar ao Docker agora entraria na medição.
    if (bench.busy) return { protocol: DEBUG_PROTOCOL, ready: false, problem: 'Há um benchmark em andamento; o debugger volta quando ele terminar.', sessions: live() };
    try {
      const env = await prepare();
      return { protocol: DEBUG_PROTOCOL, ready: true, image: env.image.reference, engine: describeEngine(env.engine), sessions: live() };
    } catch (err) {
      return { protocol: DEBUG_PROTOCOL, ready: false, problem: (err as Error).message, sessions: live() };
    }
  };

  const broadcast = (entry: Attached, event: SessionEvent) => {
    const line = `${JSON.stringify(event)}\n`;
    for (const res of entry.listeners) {
      if (res.writableLength > MAX_BACKLOG) res.destroy();
      else res.write(line);
    }
  };

  /** Sem ninguém ouvindo, a sessão tem um prazo para ser retomada. */
  const armOrphan = (entry: Attached) => {
    clearTimeout(entry.orphanTimer);
    if (entry.listeners.size || entry.session.dead) return;
    entry.orphanTimer = setTimeout(() => {
      log(`sessão ${entry.session.id.slice(0, 8)}: sem navegador conectado; encerrando`);
      void entry.session.close('cancelled', 'O navegador ficou desconectado por tempo demais e a sessão foi encerrada.').then(() => attached.delete(entry.session.id));
    }, disconnectedMs);
  };

  const create = async (req: IncomingMessage, res: ServerResponse) => {
    const launch = parseLaunch(await readBody(req));
    if (closing) throw new HttpError(503, 'O serviço está encerrando.');
    requireIdle();
    if (live() >= DEBUG_LIMITS.sessions) throw new HttpError(429, `Já há ${DEBUG_LIMITS.sessions} sessões abertas neste serviço. Encerre uma antes.`);
    const env = await prepare();
    requireIdle();
    // Sessões mortas ficam só até a próxima criação: servem para quem ainda vai ler o estado final.
    for (const [id, a] of attached) if (a.session.dead && !a.listeners.size) attached.delete(id);
    if (live() >= DEBUG_LIMITS.sessions) throw new HttpError(429, `Já há ${DEBUG_LIMITS.sessions} sessões abertas neste serviço. Encerre uma antes.`);
    const session: DebugSession = new DebugSession({ env, launch, limits: options.limits, emit: (event) => broadcast(entry, event) });
    const entry: Attached = { session, listeners: new Set() };
    attached.set(session.id, entry);
    armOrphan(entry);
    log(`sessão ${session.id.slice(0, 8)}: ${launch.subject.id} (${launch.toolchain}, ${launch.optimization})`);
    void session.prepare();
    send(res, 201, { id: session.id });
  };

  const stream = (entry: Attached, res: ServerResponse) => {
    res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' });
    res.socket?.setNoDelay(true);
    res.write(`${JSON.stringify({ type: 'sync', sync: entry.session.sync() } satisfies SessionEvent)}\n`);
    entry.listeners.add(res);
    clearTimeout(entry.orphanTimer);
    const heartbeat = setInterval(() => res.write('{"type":"ping"}\n'), HEARTBEAT_MS);
    res.on('close', () => {
      clearInterval(heartbeat);
      entry.listeners.delete(res);
      armOrphan(entry);
    });
  };

  const startBench = async (req: IncomingMessage, res: ServerResponse) => {
    const request = parseRequest(await readBody(req, BENCH_LIMITS.requestBytes));
    if (closing) throw new HttpError(503, 'O serviço está encerrando.');
    requireIdle();
    if (live()) throw new HttpError(409, `Há ${live()} sessão(ões) de debugging aberta(s). Encerre-as antes de medir.`);
    send(res, 201, { id: bench.start(request).id });
  };

  const streamBench = (run: BenchRun, res: ServerResponse) => {
    res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' });
    res.socket?.setNoDelay(true);
    res.write(`${JSON.stringify({ type: 'sync', sync: run.sync() })}\n`);
    run.listeners.add(res);
    clearTimeout(run.orphan);
    const heartbeat = setInterval(() => res.write('{"type":"ping"}\n'), HEARTBEAT_MS);
    res.on('close', () => {
      clearInterval(heartbeat);
      run.listeners.delete(res);
      bench.arm(run);
    });
  };

  const handleBench = async (req: IncomingMessage, res: ServerResponse, path: string) => {
    if (path === '/v1/bench/status' && req.method === 'GET') return send(res, 200, await bench.status(live()));
    if (path === '/v1/bench/runs' && req.method === 'POST') return await startBench(req, res);
    const match = /^\/v1\/bench\/runs\/([0-9a-f-]{36})(\/events)?$/.exec(path);
    if (!match) throw new HttpError(404, 'Recurso desconhecido.');
    const run = bench.get(match[1]);
    if (!run) throw new HttpError(404, 'A execução não existe mais.');
    if (match[2] && req.method === 'GET') return streamBench(run, res);
    if (!match[2] && req.method === 'DELETE') {
      await bench.cancel(run);
      return send(res, 200, { ok: true });
    }
    throw new HttpError(405, 'Método não permitido.');
  };

  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const origin = req.headers.origin;
    // Host: um nome externo apontado para 127.0.0.1 (DNS rebinding) não é aceito.
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host ?? '')) throw new HttpError(403, 'Host não permitido.');
    if (!origin || !origins.has(origin)) throw new HttpError(403, 'Origem não permitida.');
    res.setHeader('access-control-allow-origin', origin);
    res.setHeader('vary', 'origin');
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'access-control-allow-methods': 'GET, POST, DELETE', 'access-control-allow-headers': 'authorization, content-type', 'access-control-max-age': '600', 'access-control-allow-private-network': 'true' });
      res.end();
      return;
    }
    if (!authorized(req.headers.authorization)) throw new HttpError(401, 'Chave de conexão ausente ou inválida.');

    const path = (req.url ?? '').split('?')[0];
    if (path.startsWith('/v1/bench/')) return await handleBench(req, res, path);
    if (path === '/v1/status' && req.method === 'GET') return send(res, 200, await status());
    if (path === '/v1/sessions' && req.method === 'POST') return await create(req, res);
    const match = /^\/v1\/sessions\/([0-9a-f-]{36})(?:\/(events|commands))?$/.exec(path);
    const entry = match ? attached.get(match[1]) : undefined;
    if (!match) throw new HttpError(404, 'Recurso desconhecido.');
    if (!entry) throw new HttpError(404, 'A sessão não existe mais.');
    if (match[2] === 'events' && req.method === 'GET') return stream(entry, res);
    if (match[2] === 'commands' && req.method === 'POST') return send(res, 200, await entry.session.command(parseCommand(await readBody(req))));
    if (!match[2] && req.method === 'DELETE') {
      await entry.session.close('cancelled', 'Sessão encerrada por você.');
      return send(res, 200, { ok: true });
    }
    throw new HttpError(405, 'Método não permitido.');
  };

  const server: Server = createServer((req, res) => {
    handle(req, res).catch((err: unknown) => {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (err instanceof HttpError) send(res, err.status, { error: err.message });
      else if (err instanceof InvalidDocument) send(res, 400, { error: err.message });
      else if (err instanceof UnsupportedError || err instanceof InfrastructureError || err instanceof IsolationError) send(res, 503, { error: err.message });
      else {
        log(`falha inesperada: ${(err as Error).stack ?? String(err)}`);
        send(res, 500, { error: 'Falha inesperada do serviço local.' });
      }
    });
  });

  const close = async () => {
    closing = true;
    await bench.close();
    await Promise.all([...attached.values()].map((a) => a.session.close('cancelled', 'O serviço local foi encerrado.')));
    for (const a of attached.values()) {
      clearTimeout(a.orphanTimer);
      for (const res of a.listeners) res.end();
    }
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  };

  return new Promise((resolve, reject) => {
    server.once('error', (err: NodeJS.ErrnoException) => reject(new InfrastructureError(err.code === 'EADDRINUSE' ? `A porta ${options.port} já está em uso (outro serviço de debugging aberto?). Use --port.` : err.message)));
    server.listen(options.port, '127.0.0.1', () => {
      port = (server.address() as AddressInfo).port;
      resolve({ port, token, sessions: () => [...attached.values()].map((a) => a.session), bench, close });
    });
  });
}
