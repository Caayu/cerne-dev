// Verifica o Cerne Sandbox com testes REAIS em Docker (compila e executa programas de teste em containers).
// Uso: npm run verify:sandbox  (aceita os mesmos filtros do vitest: -- -t "cancelamento")
//
// Sem Docker utilizável ou sem a imagem preparada, a fase é BLOQUEADA: o script sai com código 3 e diz por quê.
import { spawnSync } from 'node:child_process';

const probe = spawnSync(process.execPath, ['cli/cerne.mjs', 'sandbox', 'doctor'], { encoding: 'utf8' });
if (probe.status !== 0) {
  console.error(`${probe.stdout}${probe.stderr}`);
  console.error('\nFASE 1B BLOQUEADA: o Cerne Sandbox não está utilizável nesta máquina (veja acima). Nenhum teste de isolamento foi executado.');
  console.error('Prepare com: node cli/cerne.mjs sandbox build   e confira com: node cli/cerne.mjs sandbox doctor');
  process.exit(3);
}

const args = ['node_modules/vitest/vitest.mjs', 'run', 'cli/sandbox.verify.test.ts', '--testTimeout=180000', '--hookTimeout=180000', ...process.argv.slice(2)];
const result = spawnSync(process.execPath, args, { stdio: 'inherit', env: { ...process.env, VERIFY_SANDBOX: '1' } });
process.exit(result.status ?? 1);
