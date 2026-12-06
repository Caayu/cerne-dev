// verify:cpp integral em lotes (mesmo arquivo de teste e mesma variável de `npm run verify:cpp`), com pausa entre eles.
// Rode da raiz do repositório: node <este arquivo> <pasta de saída>
// Repete SOMENTE testes que falharam por indisponibilidade externa (429, 5xx, rede). Reprovação de asserção não é repetida.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const out = resolve(process.argv[2]);
mkdirSync(out, { recursive: true });
const SIZE = 5;
const PAUSE = 150_000;
const RETRY_PAUSE = 300_000;
const MAX_ATTEMPTS = 4;
const EXTERNAL = /Compiler Explorer respondeu (429|5\d\d)|fetch failed|ECONNRESET|ETIMEDOUT|ENOTFOUND|UND_ERR|Test timed out/;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ids = readdirSync('src/content/lessons', { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join('src/content/lessons', d.name, 'lesson.ts')))
  .map((d) => d.name)
  .sort();
const batches = [{ name: '00-contrato', pattern: 'contrato de execução no serviço real' }];
for (let i = 0; i < ids.length; i += SIZE) {
  const group = ids.slice(i, i + SIZE);
  batches.push({ name: `${String(batches.length).padStart(2, '0')}`, lessons: group, pattern: `(${group.map(escape).join('|')}) · ` });
}

const tests = new Map(); // nome completo → { status, attempts, message }
const runs = [];

function runBatch(batch, pattern, attempt) {
  const json = join(out, `lote-${batch.name}-t${attempt}.json`);
  const started = Date.now();
  const r = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', 'src/content/exercises.verify.test.ts', '-t', pattern, '--reporter=verbose', '--reporter=json', `--outputFile.json=${json}`], {
    encoding: 'utf8',
    env: { ...process.env, VERIFY_CPP: '1', NO_COLOR: '1', FORCE_COLOR: '0' },
    maxBuffer: 64 * 1024 * 1024,
  });
  writeFileSync(join(out, `lote-${batch.name}-t${attempt}.txt`), `${r.stdout}${r.stderr}`);
  const report = JSON.parse(readFileSync(json, 'utf8'));
  const external = [];
  let passed = 0;
  let failed = 0;
  for (const file of report.testResults)
    for (const t of file.assertionResults) {
      if (t.status !== 'passed' && t.status !== 'failed') continue;
      const message = t.failureMessages.join('\n').slice(0, 1500);
      tests.set(t.fullName, { status: t.status, attempts: attempt, batch: batch.name, message: message || undefined });
      if (t.status === 'passed') passed++;
      else {
        failed++;
        if (EXTERNAL.test(message)) external.push(t.title);
      }
    }
  const run = { batch: batch.name, lessons: batch.lessons, attempt, exitCode: r.status, passed, failed, externalFailures: external.length, seconds: Math.round((Date.now() - started) / 1000), at: new Date().toISOString() };
  runs.push(run);
  console.log(JSON.stringify(run));
  writeFileSync(join(out, 'resumo.json'), JSON.stringify({ runs, tests: Object.fromEntries(tests) }, null, 2));
  return external;
}

for (const [index, batch] of batches.entries()) {
  if (index > 0) await sleep(PAUSE);
  let external = runBatch(batch, batch.pattern, 1);
  for (let attempt = 2; external.length && attempt <= MAX_ATTEMPTS; attempt++) {
    await sleep(RETRY_PAUSE);
    external = runBatch(batch, `(${external.map(escape).join('|')})$`, attempt);
  }
}

const all = [...tests.values()];
console.log(`FIM: ${ids.length} aulas, ${all.length} testes, ${all.filter((t) => t.status === 'passed').length} aprovados, ${all.filter((t) => t.status === 'failed').length} reprovados`);
