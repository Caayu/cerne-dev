// Entrada do Cerne Runtime. O CLI é TypeScript executado direto pelo Node (type stripping).
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 18)) {
  console.error(`O Cerne Runtime precisa de Node.js 22.18 ou mais recente (atual: ${process.versions.node}).`);
  process.exit(3);
}

const { main } = await import('./main.ts');
const controller = new AbortController();
// O primeiro sinal cancela, encerra o programa e grava o relatório; o segundo interrompe o CLI.
const interrupt = () => {
  if (controller.signal.aborted) process.exit(130);
  console.error('\nCancelando…');
  controller.abort();
};
// SIGHUP é o fechamento do terminal; SIGBREAK, o Ctrl+Break do Windows.
for (const name of ['SIGINT', 'SIGTERM', 'SIGHUP', ...(process.platform === 'win32' ? ['SIGBREAK'] : [])]) process.on(name, interrupt);
process.exitCode = await main(process.argv.slice(2), { out: (l) => console.log(l), err: (l) => console.error(l) }, controller.signal);
