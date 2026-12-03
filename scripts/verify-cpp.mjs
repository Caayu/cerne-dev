// Compila de verdade (Compiler Explorer) as soluções dos exercícios de C++ padrão.
// Uso: npm run verify:cpp            → todas as aulas
//      npm run verify:cpp -- -t <id> → só os testes cujo nome contém <id>
import { spawnSync } from 'node:child_process';

const args = ['vitest', 'run', 'src/content/exercises.verify.test.ts', ...process.argv.slice(2)];
const result = spawnSync('npx', args, {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, VERIFY_CPP: '1' },
});
process.exit(result.status ?? 1);
