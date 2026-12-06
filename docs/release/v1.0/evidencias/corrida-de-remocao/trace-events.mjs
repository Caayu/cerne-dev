// Diagnóstico temporário (fora do repositório). Usa `docker events` (relógio do daemon, ms) para medir a MARGEM entre o
// `destroy` efetivo do container e (a) o retorno do CLI `docker rm -f` e (b) o início da listagem da asserção do afterEach.
// margem > 0: o container já tinha sido destruído quando o instante foi atingido. margem <= 0: a corrida teria ocorrido.
// Uso (raiz do repo): node <este arquivo> <ciclos> <burners>
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
const load = (p) => import(pathToFileURL(resolve(p)).href);
const { startService } = await load('cli/debugger/server.ts');
const { Client, ORIGIN } = await load('cli/debugger/testClient.ts');
const { locateDebugImage } = await load('cli/debugger/image.ts');
const { prepareEnvironment, listOwned, removeOwned } = await load('cli/sandbox/environment.ts');
const { DEBUG_PROTOCOL } = await load('src/debug/contract.ts');
const cycles = Number(process.argv[2] ?? 100);
const burners = Array.from({ length: Number(process.argv[3] ?? 0) }, () => spawn(process.execPath, ['-e', 'for(;;){}'], { stdio: 'ignore' }));
const env = await prepareEnvironment(undefined, locateDebugImage);

const events = new Map(); // nome -> { die, destroy } (ms, relógio do daemon)
const ev = spawn(env.docker.path, ['events', '--filter', 'type=container', '--format', '{{json .}}'], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
let buf = '';
ev.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); try { const e = JSON.parse(line); const n = e.Actor?.Attributes?.name; if (n?.includes('-debug-') && ['kill', 'die', 'destroy'].includes(e.Action)) (events.get(n) ?? events.set(n, {}).get(n))[e.Action] = Number(e.timeNano) / 1e6; } catch {} } });
await new Promise((r) => setTimeout(r, 1500));

const rows = [];
const raw = env.docker.call.bind(env.docker);
let current = null;
env.docker.call = async (args, options) => {
  if (args[0] !== 'rm') return raw(args, options);
  const name = args.at(-1);
  const rmStart = Date.now();
  const r = await raw(args, options);
  current = { name, rmStart, rmReturn: Date.now(), verdict: r.exitCode === 0 ? 'exit0' : /already in progress/i.test(r.stderr.toString()) ? 'in_progress' : 'outro' };
  return r;
};
const service = await startService({ port: 0, origins: [ORIGIN], prepare: async () => env });
const code = '#include <iostream>\nint main() {\n    int total = 2 + 3;\n    std::cout << total << std::endl;\n}\n';
for (let i = 0; i < cycles; i++) {
  current = null;
  const c = await Client.create(service, { protocol: DEBUG_PROTOCOL, subject: { id: 'e', title: 'e' }, files: [{ path: 'main.cpp', content: code }], toolchain: 'gcc', optimization: 'O0', stdin: '', breakpoints: [] });
  if ((await c.reach('ready', 'error')) !== 'ready') throw new Error(c.message);
  await c.step('start'); await c.drain();
  await c.close().catch(() => {});
  const lsStart = Date.now();
  await listOwned(env.docker);
  if (current) rows.push({ ...current, lsStart });
  await new Promise((r) => setTimeout(r, 30));
}
await new Promise((r) => setTimeout(r, 1500));
ev.kill();
const q = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))];
const stat = (label, a) => console.log(`${label}: n=${a.length} min=${Math.round(Math.min(...a))} p10=${Math.round(q(a, 0.1))} mediana=${Math.round(q(a, 0.5))} max=${Math.round(Math.max(...a))}`);
const withEv = rows.filter((r) => events.get(r.name)?.destroy);
for (const v of ['in_progress', 'exit0']) {
  const set = withEv.filter((r) => r.verdict === v);
  if (!set.length) continue;
  console.log(`--- rm ${v} (n=${set.length}) — margens em ms; positivo = o daemon já tinha destruído o container`);
  stat('  retorno do rm  - destroy', set.map((r) => r.rmReturn - events.get(r.name).destroy));
  stat('  início do ls   - destroy', set.map((r) => r.lsStart - events.get(r.name).destroy));
  stat('  destroy - início do rm  ', set.map((r) => events.get(r.name).destroy - r.rmStart));
}
console.log(`ciclos=${cycles} burners=${burners.length} com_margem_do_ls_<=0: ${withEv.filter((r) => r.lsStart - events.get(r.name).destroy <= 0).length}; com_margem_do_rm_<=0: ${withEv.filter((r) => r.rmReturn - events.get(r.name).destroy <= 0).length}`);
burners.forEach((b) => b.kill());
await service.close();
await removeOwned(env.docker, (await listOwned(env.docker)).filter((c) => c.pid === process.pid));
