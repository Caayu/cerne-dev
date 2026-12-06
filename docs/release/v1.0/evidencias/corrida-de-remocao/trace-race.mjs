// Diagnóstico temporário (fora do repositório). Reconstrói a sequência de eventos do ciclo do teste:
// sessão -> executar até o fim -> DELETE -> listagem de containers (a asserção do afterEach).
// Cada `docker rm` do serviço é observado sem atrasar o retorno: a sonda `inspect` roda em paralelo.
// Uso (raiz do repo): node <este arquivo> <ciclos> <carga>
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
const load_n = Number(process.argv[3] ?? 0);
const burners = Array.from({ length: load_n }, () => spawn(process.execPath, ['-e', 'for(;;){}'], { stdio: 'ignore' }));

const env = await prepareEnvironment(undefined, locateDebugImage);
const raw = env.docker.call.bind(env.docker);
const T0 = performance.now();
const now = () => Math.round((performance.now() - T0) * 10) / 10;
let events = [];
env.docker.call = async (args, options) => {
  if (args[0] !== 'rm') return raw(args, options);
  const name = args.at(-1);
  const t0 = now();
  const r = await raw(args, options);
  const t1 = now();
  const verdict = r.exitCode === 0 ? 'exit0' : /already in progress/i.test(r.stderr.toString()) ? 'already_in_progress' : `outro:${r.stderr.toString().trim().slice(0, 80)}`;
  const ev = { ev: 'rm', name: name.slice(-26), start: t0, end: t1, verdict };
  events.push(ev);
  // Sonda paralela: o container ainda existe logo depois que `rm` voltou?
  raw(['inspect', '--format', '{{.State.Status}}', name], { timeoutMs: 15_000 }).then((i) => { ev.inspect_apos_rm = i.exitCode === 0 ? `existe(${i.stdout.toString().trim()})` : 'inexistente'; ev.inspect_at = now(); });
  return r;
};
const service = await startService({ port: 0, origins: [ORIGIN], prepare: async () => env });
const code = '#include <iostream>\nint main() {\n    int total = 2 + 3;\n    std::cout << total << std::endl;\n}\n';
const mine = async () => (await listOwned(env.docker)).filter((c) => c.name.includes('-debug-') && c.pid === process.pid).map((c) => c.name);

const tally = {};
const bump = (k) => (tally[k] = (tally[k] ?? 0) + 1);
let leftover = 0;
for (let i = 1; i <= cycles; i++) {
  events = [];
  const c = await Client.create(service, { protocol: DEBUG_PROTOCOL, subject: { id: 'trace', title: 'trace' }, files: [{ path: 'main.cpp', content: code }], toolchain: 'gcc', optimization: 'O0', stdin: '', breakpoints: [] });
  if ((await c.reach('ready', 'error')) !== 'ready') throw new Error(c.message);
  await c.step('start');
  await c.drain();
  const tDelete = now();
  await c.close().catch(() => {});
  const tDeleteEnd = now();
  const after = await mine(); // a listagem da asserção do afterEach
  const tList = now();
  const rm = events.find((e) => e.ev === 'rm');
  bump(`${rm?.verdict ?? 'sem_rm'} | listagem_apos_DELETE=${after.length ? 'AINDA_LISTADO' : 'vazia'}`);
  if (after.length) {
    leftover++;
    const polls = [];
    for (let k = 0; k < 40 && (await mine()).length; k++) polls.push(now());
    console.log(JSON.stringify({ cycle: i, tDelete, tDeleteEnd, tList, rm_end: rm?.end, rm_verdict: rm?.verdict, inspect_apos_rm: rm?.inspect_apos_rm, listados: after, sumiu_apos_ms: now() - tDeleteEnd, polls: polls.length }));
  }
  await new Promise((r) => setTimeout(r, 20));
  if (i <= 3 || i % 50 === 0) console.log(JSON.stringify({ cycle: i, rm: events.filter((e) => e.ev === 'rm'), tDelete, tDeleteEnd, tList }));
}
console.log('resultado:', JSON.stringify(tally, null, 1));
console.log(`ciclos=${cycles} carga=${load_n} com_container_listado_apos_DELETE=${leftover}`);
burners.forEach((b) => b.kill());
await service.close();
await removeOwned(env.docker, (await listOwned(env.docker)).filter((c) => c.pid === process.pid));
console.log(`restantes_no_fim=${(await mine()).length}`);
