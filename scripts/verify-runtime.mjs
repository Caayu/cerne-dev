// Verifica o Cerne Runtime com os compiladores instalados nesta máquina (compila e executa de verdade).
// Uso: npm run verify:runtime  (aceita os mesmos filtros do vitest: -- -t "cenário 3")
import { spawnSync } from 'node:child_process';

const args = ['node_modules/vitest/vitest.mjs', 'run', 'cli/runtime.verify.test.ts', 'cli/workbenches.verify.test.ts', '--no-file-parallelism', '--testTimeout=120000', ...process.argv.slice(2)];
const result = spawnSync(process.execPath, args, { stdio: 'inherit', env: { ...process.env, VERIFY_RUNTIME: '1' } });
process.exit(result.status ?? 1);
