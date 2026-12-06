// Diagnóstico: `docker rm -f` em um container criado com `--rm`. O que o rm responde, e o container ainda aparece
// em `docker ps -a` logo depois? Usa containers próprios (nome cerne-diag-*), sem rede, só com `sleep`.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const docker = (...args) => run('docker', args).then((r) => ({ code: 0, out: r.stdout.trim(), err: r.stderr.trim() }), (e) => ({ code: e.code, out: e.stdout?.trim() ?? '', err: e.stderr?.trim() ?? '' }));
const [image, cycles = '300', parallel = '1'] = process.argv.slice(2);
const seen = new Map();
let listed = 0;

async function once(i) {
  const name = `cerne-diag-${process.pid}-${i}`;
  const made = await docker('run', '-d', '--rm', '--init', '--network', 'none', '--name', name, '--entrypoint', 'sleep', image, '60');
  if (made.code !== 0) throw new Error(made.err);
  // Mesmo comando de Container.remove().
  const rm = await docker('rm', '-f', '--volumes', name);
  const ps = await docker('ps', '-a', '--filter', `name=^/${name}$`, '--format', '{{.State}}');
  const key = `exit=${rm.code} ${rm.err.replace(name, '<nome>').replace(/[0-9a-f]{64}/g, '<id>')}`.trim();
  seen.set(key, (seen.get(key) ?? 0) + 1);
  if (ps.out) {
    listed++;
    console.log(`ciclo ${i}: ainda listado (${ps.out}) depois de rm: ${key}`);
  }
}

for (let i = 0; i < Number(cycles); i += Number(parallel)) await Promise.all(Array.from({ length: Number(parallel) }, (_, k) => once(i + k)));
console.log(`ciclos=${cycles} paralelos=${parallel} ainda_listado_apos_rm=${listed}`);
console.log(Object.fromEntries(seen));
const rest = await docker('ps', '-a', '--filter', `name=cerne-diag-${process.pid}-`, '--format', '{{.Names}}');
console.log(`restantes_no_fim=${rest.out ? rest.out.split('\n').length : 0}`);
