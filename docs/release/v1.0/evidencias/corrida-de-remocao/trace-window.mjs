// Diagnóstico temporário (fora do repositório). Mede, com o daemon REAL, a janela entre o retorno de `docker rm -f`
// ("already in progress") e o desaparecimento efetivo do container. A sonda consulta a API do daemon diretamente
// (pipe nomeado, ~1 ms por consulta, sem o custo de iniciar o CLI) e roda em paralelo, sem atrasar o retorno do `rm`.
// Também mede a listagem exata da asserção do afterEach (`container ls` pelo CLI) logo depois do DELETE.
// Uso (raiz do repo): node <este arquivo> <ciclos> <paralelos>
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import http from 'node:http';
const load = (p) => import(pathToFileURL(resolve(p)).href);
const { startService } = await load('cli/debugger/server.ts');
const { Client, ORIGIN } = await load('cli/debugger/testClient.ts');
const { locateDebugImage } = await load('cli/debugger/image.ts');
const { prepareEnvironment, listOwned, removeOwned } = await load('cli/sandbox/environment.ts');
const { DEBUG_PROTOCOL } = await load('src/debug/contract.ts');

const cycles = Number(process.argv[2] ?? 100);
const parallel = Number(process.argv[3] ?? 1);
import { spawn } from 'node:child_process';
const burners = Array.from({ length: Number(process.argv[4] ?? 0) }, () => spawn(process.execPath, ['-e', 'for(;;){}'], { stdio: 'ignore' }));
const PIPE = '\\.\pipe\dockerDesktopLinuxEngine';
const exists = (name) => new Promise((res) => {
  const req = http.request({ socketPath: PIPE, path: `/containers/${name}/json`, method: 'GET' }, (r) => { r.resume(); r.on('end', () => res(r.statusCode === 200)); });
  req.on('error', () => res(null));
  req.end();
});

const env = await prepareEnvironment(undefined, locateDebugImage);
const raw = env.docker.call.bind(env.docker);
const samples = [];
env.docker.call = async (args, options) => {
  if (args[0] !== 'rm') return raw(args, options);
  const name = args.at(-1);
  const r = await raw(args, options);
  const returned = performance.now();
  const verdict = r.exitCode === 0 ? 'exit0' : /already in progress/i.test(r.stderr.toString()) ? 'already_in_progress' : 'outro';
  const sample = { name, verdict, presentAtReturn: null, msUntilGone: null };
  samples.push(sample);
  (async () => {
    sample.presentAtReturn = await exists(name);
    let polls = 0;
    while (sample.presentAtReturn && (await exists(name))) { if (++polls > 20000) break; }
    sample.msUntilGone = sample.presentAtReturn ? Math.round((performance.now() - returned) * 10) / 10 : 0;
  })();
  return r;
};
// Carga no daemon: N laços criam e removem containers descartáveis ao mesmo tempo (contenção real no dockerd).
const churn = Number(process.argv[5] ?? 0);
let churning = churn > 0;
const churnLoops = Array.from({ length: churn }, async () => {
  while (churning) await new Promise((res) => { const p = spawn(env.docker.path, ['run', '--rm', '--pull', 'never', '--network', 'none', '--entrypoint', '/bin/true', env.image.id], { stdio: 'ignore', windowsHide: true }); p.on('close', res); p.on('error', res); });
});
const service = await startService({ port: 0, origins: [ORIGIN], prepare: async () => env });
const code = '#include <iostream>\nint main() {\n    int total = 2 + 3;\n    std::cout << total << std::endl;\n}\n';
const mine = async () => (await listOwned(env.docker)).filter((c) => c.name.includes('-debug-') && c.pid === process.pid).map((c) => c.name);

let listedAfterDelete = 0, total = 0;
async function worker(n) {
  for (let i = 0; i < n; i++) {
    const c = await Client.create(service, { protocol: DEBUG_PROTOCOL, subject: { id: 'w', title: 'w' }, files: [{ path: 'main.cpp', content: code }], toolchain: 'gcc', optimization: 'O0', stdin: '', breakpoints: [] });
    if ((await c.reach('ready', 'error')) !== 'ready') throw new Error(c.message);
    await c.step('start'); await c.drain();
    await c.close().catch(() => {});
    total++;
    if (parallel === 1 && (await mine()).length) listedAfterDelete++; // a listagem da asserção, só no modo sequencial
  }
}
await Promise.all(Array.from({ length: parallel }, () => worker(Math.ceil(cycles / parallel))));
await new Promise((r) => setTimeout(r, 1500));
const by = {};
for (const s of samples) { const k = `${s.verdict}${s.presentAtReturn ? ' + container AINDA EXISTIA no retorno' : ' + container já inexistente'}`; (by[k] ??= []).push(s.msUntilGone ?? 0); }
const q = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))];
console.log(`ciclos=${total} paralelos=${parallel} remocoes=${samples.length}`);
for (const [k, v] of Object.entries(by)) console.log(`${k}: n=${v.length} janela_ms mediana=${q(v, 0.5)} p90=${q(v, 0.9)} max=${Math.max(...v)}`);
if (parallel === 1) console.log(`container ainda listado pela asserção (container ls) logo após o DELETE: ${listedAfterDelete}/${total}`);
churning = false;
await Promise.all(churnLoops);
burners.forEach((b) => b.kill());
await service.close();
await removeOwned(env.docker, (await listOwned(env.docker)).filter((c) => c.pid === process.pid));
console.log(`restantes_no_fim=${(await mine()).length}`);
