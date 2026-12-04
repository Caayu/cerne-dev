// Validação de uma plataforma real: roda todos os portões em sequência e guarda a evidência em
// docs/fase-3/validacao-<plataforma>-<arquitetura>.json. Igual no macOS e no Windows.
//
// Uso: npm run validate:platform [-- --only verify:sandbox,verify:performance]
//
// PASS: saiu com 0. BLOCKED: o próprio portão saiu com 3 (falta um pré-requisito, dito na saída). FAIL: o resto.
// Nada é instalado, baixado nem elevado. O registro não guarda caminhos, usuário nem nome do computador.
// Rode com a máquina ociosa, na tomada, sem sessões do Workbench abertas.
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, hostname, userInfo } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: { only: { type: 'string' } } });
const GATES = ['typecheck', 'test', 'verify:runtime', 'verify:sandbox', 'verify:debugger', 'verify:performance', 'verify:browser', 'build'];
const only = values.only?.split(',');
const unknown = only?.filter((g) => !GATES.includes(g) && g !== 'portabilidade');
if (unknown?.length) {
  console.error(`Portão desconhecido: ${unknown.join(', ')}. Opções: ${GATES.join(', ')}, portabilidade.`);
  process.exit(4);
}
const npm = process.env.npm_execpath;
if (!npm) {
  console.error('Rode por npm: npm run validate:platform');
  process.exit(4);
}
const RESULTS = 'docs/fase-3/resultados';
const id = `${process.platform}-${process.arch}`;
// Uma repetição parcial não substitui a evidência completa.
const evidence = join('docs', 'fase-3', `validacao-${id}${only ? '-parcial' : ''}.json`);
const logs = join('node_modules', '.cache', 'cerne-validation');
mkdirSync(logs, { recursive: true });

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const private_ = [process.cwd(), homedir(), hostname(), hostname().split('.')[0], userInfo().username].filter((s) => s.length > 2).map((s) => new RegExp(escape(s).replace(/\\\\/g, '[\\\\/]+'), 'gi'));
const clean = (text) =>
  private_
    .reduce((t, secret) => t.replace(secret, '…'), text.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, ''))
    .replace(/(?:\/(?:Users|private|var|home|Applications|usr|opt)\/|[A-Z]:[\\/])[^\s'"`]*/g, '…');
const ask = (command, args) => {
  const r = spawnSync(command, args, { encoding: 'utf8', windowsHide: true });
  return clean(`${r.stdout ?? ''}${r.stderr ?? ''}`.trim());
};
const cerne = (...args) => ask(process.execPath, ['cli/cerne.mjs', ...args]);

function run(gate) {
  return new Promise((done) => {
    const log = join(logs, `${gate.replace(':', '-')}.txt`);
    writeFileSync(log, '');
    const started = Date.now();
    const child = spawn(process.execPath, [npm, 'run', '-s', gate], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' } });
    for (const stream of [child.stdout, child.stderr])
      stream.on('data', (chunk) => {
        appendFileSync(log, chunk);
        process.stdout.write(chunk);
      });
    child.on('close', (code) => {
      const lines = clean(readFileSync(log, 'utf8')).split(/\r?\n/);
      const summary = lines.filter((l) => /^\s*(Tests|Test Files)\s|verificações aprovadas|BLOQUEAD|✓ built/.test(l)).map((l) => l.trim());
      const failures = code === 0 ? [] : [...new Set(lines.filter((l) => /^\s*(FAIL|FALHA)\b|error TS\d|AssertionError|^Error:/.test(l)).map((l) => l.trim().slice(0, 300)))].slice(0, 60);
      done({ gate, status: code === 0 ? 'PASS' : code === 3 ? 'BLOCKED' : 'FAIL', exitCode: code, seconds: Math.round((Date.now() - started) / 1000), summary, failures });
    });
  });
}

/** Resultados medidos na OUTRA plataforma precisam ser lidos e conferidos aqui. Ler os desta não prova portabilidade: N/A. */
function portability() {
  const files = existsSync(RESULTS) ? readdirSync(RESULTS).filter((f) => f.endsWith('.cerne-benchmark.json')) : [];
  const seen = files.map((f) => {
    const r = spawnSync(process.execPath, ['cli/cerne.mjs', 'bench', 'show', join(RESULTS, f)], { encoding: 'utf8' });
    const os = JSON.parse(readFileSync(join(RESULTS, f), 'utf8')).environment?.os?.platform;
    return { file: f, ok: r.status === 0, foreign: os !== process.platform, environment: clean(/^ambiente\s+(.*)$/m.exec(r.stdout)?.[1] ?? r.stderr.trim().slice(0, 200)) };
  });
  return { gate: 'portabilidade', status: seen.some((s) => !s.ok) ? 'FAIL' : seen.some((s) => s.foreign) ? 'PASS' : 'N/A', seconds: 0, summary: seen.map((s) => `${s.ok ? 'lido' : 'RECUSADO'}${s.foreign ? ' (outra plataforma)' : ''} ${s.file} — ${s.environment}`), failures: [] };
}

const dirty = ask('git', ['status', '--porcelain', '--', '.', ':(exclude)docs']);
const record = {
  format: 'cerne-platform-validation',
  version: 1,
  platform: id,
  date: new Date().toISOString(),
  commit: ask('git', ['rev-parse', 'HEAD']),
  // Fora de docs/: a evidência só vale para o commit se nada mais mudou.
  workingTree: dirty ? `alterado:\n${dirty}` : 'limpo',
  node: process.version,
  docker: ask('docker', ['version', '--format', '{{.Server.Version}} {{.Server.Os}}/{{.Server.Arch}}']),
  capabilities: cerne('bench', 'capabilities').split('\n'),
  toolchains: cerne('doctor').split('\n'),
  gates: [],
};
for (const gate of GATES.filter((g) => !only || only.includes(g))) {
  console.log(`\n===== ${gate} =====\n`);
  record.gates.push(await run(gate));
  writeFileSync(evidence, `${JSON.stringify(record, null, 2)}\n`);
}
if (!only || only.includes('portabilidade')) record.gates.push(portability());
// O código pode mudar enquanto os portões rodam: a evidência só vale para o commit se o fim é igual ao começo.
const after = { commit: ask('git', ['rev-parse', 'HEAD']), dirty: ask('git', ['status', '--porcelain', '--', '.', ':(exclude)docs']) };
if (after.commit !== record.commit || after.dirty !== dirty) record.workingTree = `alterado durante a execução (fim em ${after.commit}):\n${after.dirty || '(limpo no fim)'}`;
writeFileSync(evidence, `${JSON.stringify(record, null, 2)}\n`);

console.log(`\n===== ${id} · ${record.commit.slice(0, 7)} (${record.workingTree.split(':')[0]}) =====\n`);
for (const g of record.gates) console.log(`${g.status.padEnd(8)} ${g.gate.padEnd(20)} ${String(g.seconds).padStart(5)} s  ${g.summary.join(' · ')}`);
console.log(`\nEvidência: ${evidence}\nSaídas completas (não versionadas): ${logs}`);
process.exit(record.gates.some((g) => g.status === 'FAIL') ? 1 : record.gates.some((g) => g.status === 'BLOCKED') ? 3 : 0);
