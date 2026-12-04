import { request } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { UnsupportedError } from '../../src/runtime/contract.ts';
import { DEBUG_LIMITS, DEBUG_PROTOCOL } from '../../src/debug/contract.ts';
import { parseOwned } from '../sandbox/environment.ts';
import { createArgs, LABEL, LIMITS, SECCOMP_PATH } from '../sandbox/profile.ts';
import { LineSplitter, list, num, parseMiLine, quote, str, tuple, tuples } from './mi.ts';
import { RelayReader } from './relay.ts';
import { DEBUGGER_DIR, debugContextHash, debugImageReference } from './image.ts';
import { connectionLink } from './command.ts';
import { normalizeAddress } from './session.ts';
import { startService, type DebugService } from './server.ts';

describe('parser do GDB/MI', () => {
  it('lê um resultado com token, tuplas e listas aninhadas', () => {
    const r = parseMiLine('12^done,bkpt={number="1",type="breakpoint",addr="0x0000aaaaaaab0a3c",func="main()",fullname="/work/src/main.cpp",line="9",locations=[{number="1.1",line="9"},{number="1.2",line="9"}]}');
    if (r.kind !== 'result') throw new Error(r.kind);
    expect(r).toMatchObject({ token: 12, class: 'done' });
    const bkpt = tuple(r.results.bkpt)!;
    expect(num(bkpt.line)).toBe(9);
    expect(tuples(bkpt.locations).map((l) => str(l.number))).toEqual(['1.1', '1.2']);
  });

  it('descarta os nomes repetidos de uma lista de resultados', () => {
    const r = parseMiLine('^done,stack=[frame={level="0",func="f"},frame={level="1",func="main"}]');
    if (r.kind !== 'result') throw new Error(r.kind);
    expect(tuples(r.results.stack).map((f) => str(f.func))).toEqual(['f', 'main']);
  });

  it('distingue registros assíncronos, de fluxo e o prompt', () => {
    expect(parseMiLine('*stopped,reason="end-stepping-range",thread-id="1"')).toMatchObject({ kind: 'async', channel: 'exec', class: 'stopped', results: { reason: 'end-stepping-range' } });
    expect(parseMiLine('=thread-group-started,id="i1",pid="77"')).toMatchObject({ kind: 'async', channel: 'notify' });
    expect(parseMiLine('*running,thread-id="all"')).toMatchObject({ kind: 'async', class: 'running' });
    expect(parseMiLine('~"texto\\n"')).toEqual({ kind: 'stream', channel: 'console', text: 'texto\n' });
    expect(parseMiLine('&"aviso"')).toEqual({ kind: 'stream', channel: 'log', text: 'aviso' });
    expect(parseMiLine('(gdb) ')).toEqual({ kind: 'prompt' });
    expect(parseMiLine('7^exit')).toEqual({ kind: 'result', token: 7, class: 'exit', results: {} });
  });

  it('decodifica escapes e bytes octais como UTF-8', () => {
    expect(parseMiLine('~"a\\tb\\"c\\\\d"')).toMatchObject({ text: 'a\tb"c\\d' });
    // "á" em UTF-8 é C3 A1 = \303\241.
    expect(parseMiLine('~"inv\\303\\241lido"')).toMatchObject({ text: 'inválido' });
  });

  it.each(['saída solta do programa', '12^done,x=', '^done,x={a="1"', '~"sem fim', '*stopped,reason="x" lixo', '~"\\q"', ''])('não interpreta por aproximação: %j', (line) => {
    expect(parseMiLine(line).kind).toBe('unknown');
  });

  it('campos ausentes ou de outro tipo são undefined, não valores inventados', () => {
    expect(str({})).toBeUndefined();
    expect(num('12x')).toBeUndefined();
    expect(num('-3')).toBe(-3);
    expect(tuple('a')).toBeUndefined();
    expect(list('a')).toEqual([]);
  });

  it('cita argumentos sem deixar aspas escaparem', () => {
    expect(quote('a"b\\c')).toBe('"a\\"b\\\\c"');
  });

  it('divide linhas sem partir caracteres e limita linhas sem fim', () => {
    const s = new LineSplitter(64);
    const data = Buffer.from('~"á"\n(gdb)\nresto');
    const lines = [...data].flatMap((byte) => s.push(Buffer.from([byte])));
    expect(lines).toEqual(['~"á"', '(gdb)']);
    expect(() => s.push(Buffer.alloc(100, 65))).toThrow('longa demais');
  });

  it('normaliza endereços', () => {
    expect(normalizeAddress('0x0000aaaaAAAB0a3c')).toBe('0xaaaaaaab0a3c');
    expect(normalizeAddress('<PENDING>')).toBe('0x0');
    expect(normalizeAddress(undefined)).toBe('0x0');
  });
});

describe('ponte de entrada e saída', () => {
  const frame = (kind: string, text: string | Buffer) => {
    const data = Buffer.from(text as string);
    const head = Buffer.alloc(5);
    head.write(kind);
    head.writeUInt32BE(data.length, 1);
    return Buffer.concat([head, data]);
  };
  const collect = () => {
    const reader = new RelayReader();
    const out: unknown[] = [];
    reader.onReady = (t) => out.push(t);
    reader.onChunk = (c) => out.push(c);
    return { reader, out };
  };

  it('separa stdout, stderr e o aviso de limite, byte a byte', () => {
    const { reader, out } = collect();
    const data = Buffer.concat([Buffer.from('ready /dev/pts/1 /dev/pts/2\n'), frame('O', 'olá\n'), frame('E', 'erro'), frame('T', '')]);
    for (const b of data) reader.push(Buffer.from([b]));
    expect(out).toEqual([
      { stdout: '/dev/pts/1', stderr: '/dev/pts/2' },
      { stream: 'stdout', text: 'olá\n' },
      { stream: 'stderr', text: 'erro' },
      { stream: 'system', text: expect.stringContaining('Limite de saída') },
    ]);
  });

  it('remonta um caractere partido entre quadros', () => {
    const { reader, out } = collect();
    reader.push(Buffer.concat([Buffer.from('ready /dev/pts/1 /dev/pts/2\n'), frame('O', Buffer.from([0xc3])), frame('O', Buffer.from([0xa1]))]));
    expect(out.slice(1)).toEqual([{ stream: 'stdout', text: 'á' }]);
  });

  it.each(['pronto /dev/pts/1\n', 'ready /etc/passwd /dev/pts/2\n', 'ready /dev/pts/1 /dev/pts/2; x\n', 'x'.repeat(300)])('recusa uma abertura inesperada: %j', (text) => {
    expect(() => new RelayReader().push(Buffer.from(text))).toThrow('inesperada');
  });

  it('recusa quadros desconhecidos ou grandes demais', () => {
    const open = Buffer.from('ready /dev/pts/1 /dev/pts/2\n');
    expect(() => new RelayReader().push(Buffer.concat([open, frame('X', 'a')]))).toThrow('inválido');
    expect(() => new RelayReader().push(Buffer.concat([open, Buffer.from([79, 0xff, 0, 0, 0])]))).toThrow('inválido');
  });
});

describe('imagem do debugger', () => {
  it('a etiqueta carrega o hash, e mudar a base ou um arquivo muda a etiqueta', () => {
    const hash = debugContextHash();
    expect(debugContextHash()).toBe(hash);
    expect(debugImageReference(hash)).toBe(`cerne-debugger:1-${hash.slice(0, 12)}`);
    expect(debugContextHash(DEBUGGER_DIR, 'outra-base')).not.toBe(hash);
    const copy = mkdtempSync(join(tmpdir(), 'cerne-debugger-'));
    try {
      for (const f of ['Dockerfile', 'relay.c', 'cerne_inspect.py']) writeFileSync(join(copy, f), readFileSync(join(DEBUGGER_DIR, f)));
      expect(debugContextHash(copy)).toBe(hash);
      writeFileSync(join(copy, 'relay.c'), '/* outro */');
      expect(debugContextHash(copy)).not.toBe(hash);
    } finally {
      rmSync(copy, { recursive: true, force: true });
    }
  });

  it('deriva da imagem do Sandbox e volta para um usuário sem privilégios', () => {
    const dockerfile = readFileSync(join(DEBUGGER_DIR, 'Dockerfile'), 'utf8');
    expect(dockerfile).toMatch(/^FROM \$\{?BASE\}?/m);
    expect(dockerfile.trim().split('\n').filter((l) => /^USER /.test(l)).at(-1)).not.toMatch(/root|\b0\b/);
  });
});

describe('perfil do container de debugging', () => {
  const spec = { name: 'cerne-sbx-0a1b2c3d-debug-ab12', role: 'debug' as const, runId: '0a1b2c3d-1111-2222-3333-444455556666', imageId: `sha256:${'a'.repeat(64)}`, maxOutputBytes: 65_536, lifetimeSeconds: 40, expiresAt: 1_900_000_000_000 };
  const args = createArgs(spec);
  const values = (flag: string) => args.filter((_a, i) => args[i - 1] === flag);

  it('tem as mesmas proteções do Sandbox e nenhuma permissão a mais', () => {
    // Dos argumentos de um caso comum do Sandbox só diferem os limites, o papel e o nome.
    const plain = createArgs({ ...spec, role: 'case', name: 'cerne-sbx-0a1b2c3d-case-0-ab12' });
    const flags = (list: string[]) => list.filter((a) => a.startsWith('--'));
    expect(flags(args)).toEqual(flags(plain));
    expect(values('--security-opt')).toEqual(['no-new-privileges', `seccomp=${SECCOMP_PATH}`]);
    expect(values('--cap-drop')).toEqual(['ALL']);
    expect(values('--network')).toEqual(['none']);
    expect(values('--user')).toEqual(['10001:10001']);
    for (const flag of ['--cap-add', '--privileged', '--pid', '--mount', '-v', '--volume', '--publish', '-p']) expect(args).not.toContain(flag);
    expect(values('--memory')).toEqual([String(LIMITS.debug.memoryBytes)]);
    expect(values('--pids-limit')).toEqual([String(LIMITS.debug.pids)]);
  });

  it('é reconhecido como container da Cerne pela limpeza', () => {
    const row = JSON.stringify({ ID: 'abcdef012345', Names: spec.name, State: 'running', Labels: `${LABEL.owner}=sandbox,${LABEL.run}=${spec.runId},${LABEL.role}=debug,${LABEL.expires}=2000,${LABEL.pid}=99` });
    expect(parseOwned([row])).toMatchObject([{ name: spec.name, pid: 99 }]);
  });
});

/* ------------------------------------------------------------------ */

describe('serviço local (protocolo, sem Docker)', () => {
  const ORIGIN = 'http://localhost:5173';
  const TOKEN = 'a'.repeat(32);
  let service: DebugService | null = null;
  afterEach(async () => {
    await service?.close();
    service = null;
  });
  const open = async () => {
    service = await startService({ port: 0, origins: [ORIGIN], token: TOKEN, prepare: () => Promise.reject(new UnsupportedError('Docker parado')) });
    return service;
  };
  /** node:http em vez de fetch: fetch não deixa escolher Host nem Origin. */
  const call = (method: string, path: string, headers: Record<string, string> = {}, body?: string) =>
    new Promise<{ status: number; body: string; headers: Record<string, unknown> }>((resolve, reject) => {
      const base = { host: `127.0.0.1:${service!.port}`, origin: ORIGIN, authorization: `Bearer ${TOKEN}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) };
      const all = Object.fromEntries(Object.entries({ ...base, ...headers }).filter(([, v]) => v !== ''));
      const req = request({ host: '127.0.0.1', port: service!.port, method, path, headers: all }, (res) => {
        let text = '';
        res.on('data', (c: Buffer) => (text += c.toString('utf8')));
        res.on('end', () => resolve({ status: res.statusCode!, body: text, headers: res.headers }));
      });
      req.on('error', reject);
      req.end(body);
    });
  const launch = { protocol: DEBUG_PROTOCOL, subject: { id: 'x', title: 'X' }, files: [{ path: 'main.cpp', content: 'int main(){}' }], toolchain: 'gcc', optimization: 'O0', stdin: '', breakpoints: [] };

  it('escuta só em loopback', async () => {
    const s = await open();
    expect(s.port).toBeGreaterThan(0);
    const { networkInterfaces } = await import('node:os');
    const external = Object.values(networkInterfaces()).flat().find((i) => i && !i.internal && i.family === 'IPv4')?.address;
    if (!external) return;
    await expect(
      new Promise((resolve, reject) => {
        const req = request({ host: external, port: s.port, path: '/v1/status', timeout: 2000 }, resolve);
        req.on('error', reject);
        req.on('timeout', () => req.destroy(new Error('timeout')));
        req.end();
      }),
    ).rejects.toThrow();
  });

  it('recusa Host externo (DNS rebinding), origem ausente ou desconhecida e chave errada', async () => {
    await open();
    expect((await call('GET', '/v1/status', { host: 'malicioso.example' })).status).toBe(403);
    expect((await call('GET', '/v1/status', { origin: '' })).status).toBe(403);
    expect((await call('GET', '/v1/status', { origin: 'null' })).status).toBe(403);
    expect((await call('GET', '/v1/status', { origin: 'https://malicioso.example' })).status).toBe(403);
    expect((await call('GET', '/v1/status', { authorization: '' })).status).toBe(401);
    expect((await call('GET', '/v1/status', { authorization: `Bearer ${'b'.repeat(32)}` })).status).toBe(401);
    expect((await call('GET', '/v1/status', { authorization: TOKEN })).status).toBe(401);
  });

  it('uma origem recusada não recebe cabeçalho de CORS', async () => {
    await open();
    const refused = await call('OPTIONS', '/v1/sessions', { origin: 'https://malicioso.example' });
    expect(refused.status).toBe(403);
    expect(refused.headers['access-control-allow-origin']).toBeUndefined();
    const preflight = await call('OPTIONS', '/v1/sessions', { authorization: '' });
    expect(preflight.status).toBe(204);
    expect(preflight.headers['access-control-allow-origin']).toBe(ORIGIN);
  });

  it('informa que o ambiente não está pronto e recusa abrir sessão', async () => {
    await open();
    expect(JSON.parse((await call('GET', '/v1/status')).body)).toEqual({ protocol: DEBUG_PROTOCOL, ready: false, problem: 'Docker parado', sessions: 0 });
    const r = await call('POST', '/v1/sessions', {}, JSON.stringify(launch));
    expect(r.status).toBe(503);
    expect(JSON.parse(r.body)).toEqual({ error: 'Docker parado' });
  });

  it('recusa corpo inválido, de outro tipo ou grande demais', async () => {
    await open();
    expect((await call('POST', '/v1/sessions', {}, '{')).status).toBe(400);
    expect((await call('POST', '/v1/sessions', { 'content-type': 'text/plain' }, JSON.stringify(launch))).status).toBe(415);
    expect((await call('POST', '/v1/sessions', {}, JSON.stringify({ ...launch, command: 'rm -rf /' }))).status).toBe(400);
    expect((await call('POST', '/v1/sessions', {}, JSON.stringify({ ...launch, files: [{ path: '../fora.cpp', content: '' }] }))).status).toBe(400);
    // O serviço recusa no meio do envio: 413, ou a conexão cortada.
    const huge = await call('POST', '/v1/sessions', {}, ' '.repeat(DEBUG_LIMITS.requestBytes + 10)).catch(() => ({ status: 413 }));
    expect(huge.status).toBe(413);
  });

  it('não há outros recursos, e sessão inexistente é 404', async () => {
    await open();
    for (const path of ['/', '/v1', '/v1/exec', '/v1/files/etc/passwd', '/v1/sessions/../../etc', `/v1/sessions/${'0'.repeat(36)}/commands`]) expect((await call('GET', path)).status).toBe(404);
    const id = '00000000-0000-4000-8000-000000000000';
    expect((await call('POST', `/v1/sessions/${id}/commands`, {}, '{"op":"stop"}')).status).toBe(404);
    expect((await call('DELETE', `/v1/sessions/${id}`)).status).toBe(404);
  });

  it('cada serviço gera uma chave própria, que só aparece no fragmento do link', async () => {
    service = await startService({ port: 0, origins: [ORIGIN] });
    expect(service.token).toMatch(/^[A-Za-z0-9_-]{32}$/);
    const url = new URL(connectionLink(ORIGIN, service));
    expect(url.search).toBe('');
    expect(url.hash).toBe(`#cerne-debug=${service.port}.${service.token}`);
  });

  it('porta ocupada é um erro claro', async () => {
    const s = await open();
    await expect(startService({ port: s.port, origins: [ORIGIN] })).rejects.toThrow('já está em uso');
  });
});
