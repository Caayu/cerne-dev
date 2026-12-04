// Plataforma + serviço local (debugging e benchmarks) em um comando: npm run workbench
//
// Sobe o Vite em uma porta fixa e o serviço em loopback, aceitando só a origem
// do próprio Vite, e imprime o link que conecta os dois. Ctrl+C encerra ambos.
//
// Benchmarks no Cerne Native (sem isolamento) só com permissão explícita:
//   npm run workbench -- --trust-host-code
import { createServer } from 'vite';
import { parseArgs } from 'node:util';

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 18)) {
  console.error(`O serviço de debugging precisa de Node.js 22.18 ou mais recente (atual: ${process.versions.node}).`);
  process.exit(3);
}

const { values } = parseArgs({ options: { port: { type: 'string', default: '5173' }, 'debug-port': { type: 'string', default: '5190' }, 'trust-host-code': { type: 'boolean', default: false } } });
const { main } = await import('../cli/main.ts');

const vite = await createServer({ server: { port: Number(values.port), strictPort: true, host: 'localhost' } });
try {
  await vite.listen();
} catch (err) {
  console.error(`A porta ${values.port} já está em uso (${err.message}). Feche o outro servidor ou use: npm run workbench -- --port 5174`);
  process.exit(1);
}
vite.printUrls();

const controller = new AbortController();
const stop = () => {
  if (controller.signal.aborted) process.exit(130);
  controller.abort();
};
for (const name of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(name, stop);

const origin = `http://localhost:${values.port}`;
process.exitCode = await main(['debug', 'serve', '--port', values['debug-port'], '--origin', origin, '--origin', `http://127.0.0.1:${values.port}`, ...(values['trust-host-code'] ? ['--trust-host-code'] : [])], { out: (l) => console.log(l), err: (l) => console.error(l) }, controller.signal);
await vite.close();
