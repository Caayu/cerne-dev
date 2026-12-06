// Diagnóstico (não altera o repositório): repete o ciclo dos testes "exercícios existentes" — sessão, executar até o fim,
// DELETE — e logo depois lista os containers. Registra cada `docker rm` feito pelo serviço e o que ele respondeu.
// Uso (da raiz do repositório): node repro-cleanup.mjs <ciclos>
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const load = (p) => import(pathToFileURL(resolve(p)).href);
const { startService } = await load('cli/debugger/server.ts');
const { Client, ORIGIN } = await load('cli/debugger/testClient.ts');
const { locateDebugImage } = await load('cli/debugger/image.ts');
const { prepareEnvironment, listOwned, removeOwned } = await load('cli/sandbox/environment.ts');
const { liveContainers } = await load('cli/sandbox/container.ts');
const { DEBUG_PROTOCOL } = await load('src/debug/contract.ts');

const env = await prepareEnvironment(undefined, locateDebugImage);
const removals = [];
const tally = new Map();
const call = env.docker.call.bind(env.docker);
env.docker.call = async (args, options) => {
  const r = await call(args, options);
  if (args[0] === 'rm') { const i = await call(['inspect', '--format', '{{.State.Status}}', args.at(-1)], { timeoutMs: 15_000 }); const key = (r.exitCode === 0 ? 'rm=0' : /already in progress/i.test(r.stderr.toString()) ? 'rm=em_andamento' : 'rm=outro') + (i.exitCode === 0 ? ' ainda_existe(' + i.stdout.toString().trim() + ')' : ' inexistente'); tally.set(key, (tally.get(key) ?? 0) + 1); removals.push({ name: args.at(-1), exitCode: r.exitCode, timedOut: r.timedOut, ms: Math.round(r.durationMs), stderr: r.stderr.toString('utf8').trim() }); }
  return r;
};
const service = await startService({ port: 0, origins: [ORIGIN], prepare: async () => env });
const code = '#include <iostream>\nint main() {\n    int total = 2 + 3;\n    std::cout << total << std::endl;\n}\n';
const mine = async () => (await listOwned(env.docker)).filter((c) => c.name.includes('-debug-') && c.pid === process.pid).map((c) => c.name);

const cycles = Number(process.argv[2] ?? 60);
let left = 0;
for (let i = 1; i <= cycles; i++) {
  removals.length = 0;
  const c = await Client.create(service, { protocol: DEBUG_PROTOCOL, subject: { id: 'repro', title: 'repro' }, files: [{ path: 'main.cpp', content: code }], toolchain: 'gcc', optimization: 'O0', stdin: '', breakpoints: [] });
  if ((await c.reach('ready', 'error')) !== 'ready') throw new Error(c.message);
  await c.step('start');
  await c.drain();
  const closed = await c.close().then(() => 'ok', (e) => e.message);
  const after = await mine();
  if (after.length) {
    left++;
    const state = await call(['ps', '-a', '--filter', `name=${after[0]}`, '--format', '{{.State}}|{{.Status}}'], { timeoutMs: 15_000 });
    await new Promise((r) => setTimeout(r, 3000));
    console.log(JSON.stringify({ cycle: i, closed, leftover: after, state: state.stdout.toString('utf8').trim(), liveInProcess: liveContainers(), removals: [...removals], after3s: await mine() }));
  }
}
console.log("no retorno do rm:", Object.fromEntries(tally));
console.log(`ciclos=${cycles} com_container_apos_DELETE=${left}`);
await service.close();
await removeOwned(env.docker, (await listOwned(env.docker)).filter((c) => c.pid === process.pid));
console.log(`restantes_no_fim=${(await mine()).length}`);
