// Verifica o Performance Lab de verdade: compila, mede, confere, cancela e limpa, com os compiladores desta máquina
// (Cerne Native) e com GCC e Clang no Sandbox. Nenhum tempo absoluto e nenhum ganho é exigido.
// Uso: npm run verify:performance  (aceita os mesmos filtros do vitest: -- -t "cancelamento")
//
// Sem Docker utilizável, a parte do Sandbox é BLOQUEADA: o resto roda, e o script sai com código 3 e diz por quê.
// Não deixe outra carga na máquina, nem sessões de debugging abertas, enquanto isto roda.
import { spawnSync } from 'node:child_process';

const run = (args, env = {}) => spawnSync(process.execPath, args, { encoding: 'utf8', stdio: env.inherit ? 'inherit' : 'pipe', env: { ...process.env, ...env.vars } });

const capabilities = run(['cli/cerne.mjs', 'bench', 'capabilities']);
console.log(`${capabilities.stdout}${capabilities.stderr}`);
const doctor = run(['cli/cerne.mjs', 'sandbox', 'doctor']);
const blocked = doctor.status !== 0;
if (blocked) console.error(`SANDBOX BLOQUEADO nesta máquina; só o Cerne Native será verificado:\n${doctor.stdout}${doctor.stderr}`);

const args = ['node_modules/vitest/vitest.mjs', 'run', 'cli/performance.verify.test.ts', '--no-file-parallelism', '--testTimeout=240000', '--hookTimeout=120000', '--reporter=verbose', ...process.argv.slice(2)];
const result = run(args, { inherit: true, vars: { VERIFY_PERFORMANCE: '1', ...(blocked ? { VERIFY_NO_SANDBOX: '1' } : {}) } });
if (result.status === 0 && blocked) {
  console.error('\nCerne Native: PASS. Sandbox: BLOQUEADO (veja acima). Prepare com: node cli/cerne.mjs sandbox build');
  process.exit(3);
}
process.exit(result.status ?? 1);
