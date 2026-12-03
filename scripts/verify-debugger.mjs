// Verifica o Debugger Workbench com GDB e Docker REAIS (compila e depura programas em containers).
// Uso: npm run verify:debugger  (aceita os mesmos filtros do vitest: -- -t "recursão")
//
// Sem Docker utilizável ou sem a imagem preparada, a fase é BLOQUEADA: o script sai com código 3 e diz por quê.
import { spawnSync } from 'node:child_process';

const probe = spawnSync(process.execPath, ['cli/cerne.mjs', 'debug', 'doctor'], { encoding: 'utf8' });
if (probe.status !== 0) {
  console.error(`${probe.stdout}${probe.stderr}`);
  console.error('\nFASE 1C BLOQUEADA: o debugger não está utilizável nesta máquina (veja acima). Nenhum teste de debugging foi executado.');
  console.error('Prepare com: node cli/cerne.mjs sandbox build && node cli/cerne.mjs debug build   e confira com: node cli/cerne.mjs debug doctor');
  process.exit(3);
}
console.log(probe.stdout);

const args = ['node_modules/vitest/vitest.mjs', 'run', 'cli/debugger.verify.test.ts', 'cli/workbenches.verify.test.ts', '--no-file-parallelism', '--testTimeout=90000', '--hookTimeout=180000', ...process.argv.slice(2)];
const result = spawnSync(process.execPath, args, { stdio: 'inherit', env: { ...process.env, VERIFY_DEBUGGER: '1' } });
process.exit(result.status ?? 1);
