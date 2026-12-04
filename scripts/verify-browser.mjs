// Verifica os Workbenches em um navegador REAL, com a plataforma real e o Debugger Workbench real (Docker e GDB).
// Uso: npm run verify:browser [-- --only <experimento,…>] [--shots <pasta>] [--no-debugger] [--real-only] [--remote]
//
//   --remote       executa um programa no Compiler Explorer (rede). Sem a opção, nada sai desta máquina.
//   --no-debugger  pula a execução real; o resultado sai como BLOQUEADO nessa parte, nunca como aprovado.
//   --real-only    só a execução real (para repetir essa parte; não substitui a verificação completa).
//   --performance-only  só o Performance Lab (idem).   --no-performance  pula o Performance Lab (idem).
//
// O Performance Lab compila e executa NESTA máquina, sem isolamento, os programas deste repositório (como verify:runtime).
//
// Precisa de um Chrome ou Chromium instalado (CERNE_BROWSER indica outro). Perfil temporário, portas próprias.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launchBrowser, findBrowser } from './browser/cdp.mjs';
import { install } from './browser/controls.mjs';
import { EXPERIMENTS } from './browser/experiments.mjs';
import { verifyPerformance } from './browser/performance.mjs';

const { values: options } = parseArgs({ options: { only: { type: 'string' }, shots: { type: 'string' }, 'no-debugger': { type: 'boolean' }, 'real-only': { type: 'boolean' }, 'performance-only': { type: 'boolean' }, 'no-performance': { type: 'boolean' }, remote: { type: 'boolean' } } });
if (!findBrowser()) {
  console.error('BLOQUEADO: nenhum Chrome ou Chromium encontrado (defina CERNE_BROWSER). Nada foi verificado no navegador.');
  process.exit(3);
}
const PORT = 5397;
const ORIGIN = `http://localhost:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const temp = mkdtempSync(join(tmpdir(), 'cerne-verify-'));

const results = [];
const measures = {};
async function check(name, fn) {
  const started = Date.now();
  try {
    const detail = await fn();
    results.push({ name, ok: true, detail, ms: Date.now() - started });
    console.log(`  ok    ${name}${detail ? ` — ${detail}` : ''}`);
  } catch (err) {
    results.push({ name, ok: false, detail: err.message, ms: Date.now() - started });
    console.log(`  FALHA ${name}\n        ${err.message.split('\n').slice(0, 6).join('\n        ')}`);
  }
}
const assert = (ok, message) => {
  if (!ok) throw new Error(message);
};
const same = (actual, expected, what) => assert(JSON.stringify(actual) === JSON.stringify(expected), `${what}: esperado ${JSON.stringify(expected)}, veio ${JSON.stringify(actual)}`);

const vite = await createServer({ server: { port: PORT, strictPort: true, host: 'localhost' }, logLevel: 'silent' });
await vite.listen();
const { allEntries, experimentPath } = await vite.ssrLoadModule('/src/workbenches/catalog.ts');
const { labPrograms } = await vite.ssrLoadModule('/src/workbenches/programs/index.ts');
const loaded = new Map();
for (const { bench, entry } of allEntries()) loaded.set(entry.id, { bench, entry, ...(await entry.load()).default });
const wanted = options.only?.split(',');
const only = options['performance-only'] ?? false;
const ids = only ? [] : [...loaded.keys()].filter((id) => !wanted || wanted.includes(id));
const full = !wanted && !options['real-only'] && !only;
const pathOf = (id) => experimentPath(loaded.get(id).bench.id, id);

let service = null;
let blocked = options['no-debugger'] ? 'a opção --no-debugger foi usada' : '';
if (!blocked) {
  const doctor = spawnSync(process.execPath, ['cli/cerne.mjs', 'debug', 'doctor'], { encoding: 'utf8' });
  if (doctor.status !== 0) blocked = `o debugger não está utilizável: ${(doctor.stdout + doctor.stderr).trim().split('\n')[0]}`;
}
const measuring = (!wanted && !options['real-only'] && !options['no-performance']) || only;
const { startService } = await import('../cli/debugger/server.ts');
// Com debugger e Performance Lab, o serviço é um só, como em `npm run workbench -- --trust-host-code`.
const local = !blocked || measuring ? await startService({ port: 0, origins: [ORIGIN], bench: { allowNative: measuring } }) : null;
if (!blocked) service = local;

const browser = await launchBrowser();
const page = await browser.newPage(ORIGIN);
// Interrompido, não deixa navegador, sessão de debugging nem pasta temporária para trás.
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, async () => {
    await browser.close().catch(() => {});
    await local?.close().catch(() => {});
    rmSync(temp, { recursive: true, force: true });
    process.exit(130);
  });
await page.viewport(1440, 1000);
console.log(`${browser.version} · ${ORIGIN}${service ? ' · serviço de debugging local' : ` · sem debugger: ${blocked}`}\n`);

/* ---------- ações ---------- */

async function open(id, how = 'goto') {
  await page[how](pathOf(id));
  await page.waitFor((x) => document.querySelector(`[data-experiment="${x}"]`) !== null && document.querySelector('#resultados') !== null, [id]);
  await page.evaluate(install);
}
/** Usa um controle do experimento: clique de mouse real em botões; valor nativo em faixas e seletores. */
async function act(name, value = null) {
  if (value !== null) return page.evaluate((n, v) => window.cerne.use(window.cerne.find(n), v), name, value);
  const at = await page.evaluate((n) => {
    const e = window.cerne.find(n);
    if (!e || e.disabled) return null;
    e.scrollIntoView({ block: 'center', behavior: 'instant' });
    const r = e.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, name);
  assert(at, `controle “${name}” ausente ou desabilitado`);
  await page.mouse('mousePressed', at.x, at.y);
  await page.mouse('mouseReleased', at.x, at.y);
  await sleep(25);
}
const observables = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#resultados [data-observable]')].map((e) => [e.dataset.observable, e.querySelector('dd').innerText])));
const slices = () =>
  page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('cerne');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(['kv', 'attempts']);
          const out = {};
          const keys = tx.objectStore('kv').getAllKeys();
          const all = tx.objectStore('kv').getAll();
          const list = tx.objectStore('attempts').getAll();
          tx.oncomplete = () => {
            keys.result.forEach((k, i) => (out[k] = all.result[i]));
            db.close();
            resolve({ ...out, attempts: list.result.length, attemptList: list.result });
          };
        };
      }),
  );
const shot = async (name) => {
  if (!options.shots) return;
  await sleep(250);
  await page.screenshot(join(options.shots, `${name}.webp`));
};
const top = () => page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));

/* ---------- preparação: um aluno com progresso e rascunho ---------- */

const SEED = {
  lessons: { 'cpp-build-pipeline': { marca: 'preservar' } },
  drafts: { 'cpp-build-pipeline/exercicio-de-teste': 'int main() { return 42; }' },
};
await page.goto('/workbenches');
await page.evaluate(
  (seed) =>
    new Promise((resolve, reject) => {
      const open = indexedDB.open('cerne');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(seed.drafts, 'drafts');
        tx.oncomplete = () => {
          open.result.close();
          resolve(true);
        };
      };
    }),
  SEED,
);
await page.goto('/workbenches');
const before = await slices();

/* ---------- navegação ---------- */

console.log('Navegação');
await check('o índice lista os experimentos e os quatro tipos de resultado', async () => {
  await page.waitFor(() => document.querySelector('main a[href^="/workbenches/"]') !== null);
  const links = await page.evaluate(() => document.querySelectorAll('main a[href^="/workbenches/"]').length);
  same(links, loaded.size, 'links');
  const text = await page.text();
  for (const label of ['Simulação didática', 'Calculado pelo modelo', 'Observado em execução real', 'Hipótese não verificada']) assert(text.toLowerCase().includes(label.toLowerCase()), `sem “${label}”`);
  await shot('01-indice');
});
await check('a busca global encontra um experimento e o abre pelo teclado', async () => {
  await page.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })));
  await page.waitFor(() => document.activeElement?.tagName === 'INPUT');
  await page.type('z-fighting');
  await sleep(150);
  await page.key('Enter');
  await page.waitFor(() => location.pathname === '/workbenches/rendering/profundidade');
});
await check('um endereço inexistente não abre um experimento', async () => {
  await page.goto('/workbenches/cpu/nao-existe');
  same(await page.evaluate(() => document.querySelector('[data-experiment]')), null, 'experimento');
});

/* ---------- cada experimento ---------- */

for (const id of options['real-only'] ? [] : ids) {
  const { experiment, bench } = loaded.get(id);
  const plan = EXPERIMENTS[id];
  console.log(`\n${bench.title} · ${experiment.title}`);
  await check(`${id}: abre, rotula a origem dos números e mostra modelo e limites`, async () => {
    await open(id);
    const text = await page.text();
    const tag = experiment.kind === 'model' ? 'calculado pelo modelo' : 'simulação didática';
    assert(text.toLowerCase().includes(tag), `sem o rótulo “${tag}”`);
    for (const part of ['Modelo, limites e critérios', 'Código e execução real', 'INVESTIGAÇÕES']) assert(text.toLowerCase().includes(part.toLowerCase()), `sem “${part}”`);
    same(Object.keys(await observables()), experiment.observables.map((o) => o.key), 'resultados mostrados');
    await top();
    await shot(`experimento-${id}`);
  });
  await check(`${id}: todo controle tem nome e efeito`, async () => {
    const merged = {};
    for (const context of [[], ...plan.contexts]) {
      const r = await page.evaluate((a, after) => window.cerne.scan(a, after), context, plan.after ?? {});
      for (const [name, effect] of Object.entries(r)) merged[name] = merged[name] || effect;
    }
    assert(!('' in merged), 'há um controle sem nome acessível');
    // Copiar o código age na área de transferência, fora do que o experimento mostra.
    const dead = Object.entries(merged).filter(([k, v]) => !v && k !== 'Copiar código').map(([k, v]) => (v === null ? `${k} (nunca ativo)` : k));
    assert(!dead.length, `sem efeito: ${dead.join(' · ')}`);
    return `${Object.keys(merged).length} controles`;
  });
  await check(`${id}: teclado opera um controle, e reiniciar volta ao estado inicial`, async () => {
    const initial = await page.evaluate(() => window.cerne.reset().then(() => window.cerne.signature()));
    const kind = await page.evaluate(() => {
      const e = window.cerne.list().find((x) => x.matches('input[type=range]') && Number(x.max) > Number(x.min) && !x.disabled) ?? window.cerne.list().find((x) => !x.disabled && x.matches('select, button'));
      e.focus();
      e.scrollIntoView({ block: 'center' });
      return document.activeElement === e ? (e.matches('input') ? 'range' : e.tagName) : null;
    });
    assert(kind, 'o controle não recebe foco');
    const value = () => page.evaluate(() => document.activeElement.value);
    const was = await value();
    if (kind === 'range') {
      await page.key('ArrowRight');
      if ((await value()) === was) await page.key('ArrowLeft');
      assert((await value()) !== was, 'a seta não mudou o valor');
    } else await page.key(kind === 'SELECT' ? 'ArrowDown' : 'Enter');
    await page.evaluate(() => window.cerne.reset());
    same(await page.evaluate(() => window.cerne.signature()) === initial, true, 'estado após reiniciar');
  });
  await check(`${id}: investigação completa pela interface`, async () => {
    const inv = experiment.investigations[plan.recipe.index];
    await page.click('[role=tab]', inv.title);
    const panel = '[role=tabpanel]';
    // Prever: de propósito, uma resposta que não é a do modelo.
    const wrong = inv.question.kind === 'number' ? '98765' : null;
    assert(await page.evaluate(() => document.querySelector('[role=tabpanel] form button').disabled), 'registra hipótese vazia');
    if (wrong) {
      await page.click(`${panel} form input`);
      await page.type(wrong);
    } else await page.click(`${panel} form input[type=radio]`);
    await page.click(`${panel} form button`, 'Registrar hipótese');
    if (inv.setup) await page.click(`${panel} button`, 'Carregar configuração');
    assert(await page.evaluate(() => [...document.querySelectorAll('[role=tabpanel] button')].find((b) => b.innerText.includes('Registrar observação')).disabled), 'aceita a observação sem o experimento');
    const served = () => page.evaluate(() => document.querySelector('[role=tabpanel]').innerText.includes('O estado atual serve.'));
    if (plan.recipe.until) for (let i = 0; i < 80 && !(await served()); i++) await act(plan.recipe.until);
    else for (const [name, value] of plan.recipe.do) await act(name, value);
    assert(await served(), 'as ações não realizaram o experimento');
    await page.click(`${panel} button`, 'Registrar observação');
    const verdict = await page.evaluate(() => document.querySelector('[data-observed]').dataset.observed);
    if (wrong) same(verdict, 'refutada', 'hipótese errada');
    const reference = 'Explicação de referência';
    assert(!(await page.text()).toLowerCase().includes(reference.toLowerCase()), 'a referência apareceu antes da explicação do aluno');
    await page.click(`${panel} textarea`);
    await page.type(`Explicação escrita pelo roteiro de verificação para ${id}, com mais de quarenta caracteres.`);
    await page.click(`${panel} button`, 'Comparar com a referência');
    await page.waitFor((t) => document.body.innerText.toLowerCase().includes(t.toLowerCase()), [reference]);
    // Verificar: primeiro errado, depois certo.
    const answer = inv.verify.answer();
    const reply = async (right) => {
      if (inv.verify.question.kind === 'number') {
        await page.click(`${panel} form input`);
        await page.type(right ? String(answer) : '98765');
      } else {
        const i = inv.verify.question.options.findIndex((o) => (o.id === answer) === right);
        const at = await page.evaluate((k) => {
          const e = document.querySelectorAll('[role=tabpanel] form label')[k];
          e.scrollIntoView({ block: 'center', behavior: 'instant' });
          const r = e.getBoundingClientRect();
          return { x: r.x + 20, y: r.y + r.height / 2 };
        }, i);
        await page.mouse('mousePressed', at.x, at.y);
        await page.mouse('mouseReleased', at.x, at.y);
      }
      await page.click(`${panel} form button`, 'Conferir');
    };
    await reply(false);
    assert((await page.text()).includes('ainda não'), 'a resposta errada foi aceita');
    await reply(true);
    await page.waitFor(() => document.querySelector('[data-verified]') !== null, [], { timeout: 3000, what: 'verificação aceita' });
    if (id === 'cache') await shot('02-investigacao-concluida');
    return `hipótese ${verdict}`;
  });
  await check(`${id}: comparação A/B e estado preservado ao navegar`, async () => {
    await page.evaluate(() => window.cerne.reset());
    const a = await observables();
    await page.click('#resultados button', 'Fixar como A');
    // Qualquer mudança que altere um resultado serve: usa a da receita, com a configuração dela.
    const inv = experiment.investigations[plan.recipe.index];
    await page.click('[role=tab]', inv.title);
    await page.click('[role=tabpanel] button', 'Refazer esta investigação');
    if (inv.question.kind === 'number') {
      await page.click('[role=tabpanel] form input');
      await page.type('1');
    } else await page.click('[role=tabpanel] form input[type=radio]');
    await page.click('[role=tabpanel] form button', 'Registrar hipótese');
    if (inv.setup) await page.click('[role=tabpanel] button', 'Carregar configuração');
    if (plan.recipe.until) for (let i = 0; i < 4; i++) await act(plan.recipe.until);
    else for (const [name, value] of plan.recipe.do) await act(name, value);
    const text = Object.values(await observables()).join(' ');
    assert(/A: /.test(text), `nenhum resultado mostra a diferença contra A: ${JSON.stringify(a)} → ${text}`);
    if (id === 'texturas') {
      await top();
      await shot('03-comparacao-a-b');
    }
    const state = await page.evaluate(() => window.cerne.signature());
    await page.route('/workbenches');
    await page.waitFor(() => document.querySelector('[data-experiment]') === null);
    await open(id, 'route');
    const back = await page.evaluate(() => window.cerne.signature());
    let i = 0;
    while (i < state.length && state[i] === back[i]) i++;
    assert(back === state, `o estado mudou ao ir e voltar: …${state.slice(Math.max(0, i - 60), i + 120)}… virou …${back.slice(Math.max(0, i - 60), i + 120)}…`);
    await page.click('#resultados button', 'Soltar A');
  });
}

/* ---------- controles que pedem gesto próprio ---------- */

if (full) {
  console.log('\nGestos e editores');
  await check('rasterizacao: arrastar um vértice com o mouse muda a cobertura', async () => {
    await open('rasterizacao');
    await page.evaluate(() => window.cerne.reset());
    const was = (await observables()).covered;
    const { x, y } = await page.locate('[role=button]', 'Vértice B');
    await page.mouse('mousePressed', x, y);
    for (let i = 1; i <= 8; i++) await page.mouse('mouseMoved', x + i * 6, y + i * 8);
    await page.mouse('mouseReleased', x + 48, y + 64);
    assert((await observables()).covered !== was, 'a cobertura não mudou');
    await page.evaluate(() => window.cerne.find('Vértice A').focus());
    const label = await page.evaluate(() => document.activeElement.getAttribute('aria-label'));
    await page.key('ArrowRight', 3);
    assert((await page.evaluate(() => document.activeElement.getAttribute('aria-label'))) !== label, 'as setas não moveram o vértice');
  });
  await check('iluminacao: clicar no objeto muda o ponto inspecionado', async () => {
    await open('iluminacao');
    await page.evaluate(() => window.cerne.reset());
    const was = (await observables()).ndotl;
    const r = await page.evaluate(() => {
      const c = document.querySelector('#experimento canvas');
      c.scrollIntoView({ block: 'center', behavior: 'instant' });
      const b = c.getBoundingClientRect();
      return { x: b.x + b.width * 0.8, y: b.y + b.height * 0.5 };
    });
    await page.mouse('mousePressed', r.x, r.y);
    await page.mouse('mouseReleased', r.x, r.y);
    await sleep(60);
    assert((await observables()).ndotl !== was, 'n·l não mudou');
  });
  await check('instrucoes: um erro de digitação é apontado na linha, e corrigi-lo volta a executar', async () => {
    await open('instrucoes');
    await page.evaluate(() => window.cerne.reset());
    const source = await page.evaluate(() => document.querySelector('#experimento textarea').value);
    await act('Código do programa', `${source}\nvoar r1`);
    await page.waitFor(() => document.querySelector('#experimento [role=alert]')?.innerText.includes('Linha'));
    await act('Código do programa', source);
    await page.waitFor(() => document.querySelector('#experimento [role=alert]') === null);
  });
  await check('pilha: reproduzir avança sozinho, pausar congela, e as setas vão e voltam', async () => {
    await open('pilha');
    await page.evaluate(() => window.cerne.reset());
    const step = () => page.evaluate(() => Number(window.cerne.find('Evento da simulação').value));
    await act('Reproduzir');
    await page.waitFor(() => Number(window.cerne.find('Evento da simulação').value) >= 2, [], { timeout: 6000 });
    await act('Pausar');
    const held = await step();
    await sleep(1600);
    same(await step(), held, 'passo depois de pausar');
    await page.evaluate(() => window.cerne.find('Próximo passo (→)').focus());
    await page.key('ArrowRight');
    same(await step(), held + 1, 'seta para a direita');
    await page.key('Home');
    same(await step(), 0, 'Home');
  });
}

/* ---------- execução real ---------- */

async function runInDebugger(program, { max = 260 } = {}) {
  await page.click(`[data-program="${program.id}"] a`, 'Abrir no Debugger Workbench');
  await page.waitFor((p) => location.pathname === p, [`/debugger/lab/${program.id}`]);
  await page.waitFor(() => [...document.querySelectorAll('button')].some((b) => /depurar|Recompilar/.test(b.innerText) && !b.disabled), [], { timeout: 15_000, what: 'serviço conectado' });
  // Um programa com os breakpoints sugeridos, marcados pela interface; os outros só param na entrada de main.
  if (program.id === 'mvp') await page.click('button', 'Marcar breakpoints sugeridos');
  await page.click('header button', 'ompilar');
  const state = () => page.evaluate(() => document.querySelector('[role=status][aria-live=polite]').innerText.split('\n')[0].trim());
  const until = async (...states) => {
    const end = Date.now() + 60_000;
    for (;;) {
      const now = await state();
      if (states.some((s) => now.startsWith(s))) return now;
      assert(Date.now() < end, `o debugger ficou em “${now}”`);
      await sleep(30);
    }
  };
  assert((await until('Pronto', 'Pausado', 'Finalizado', 'Erro')) !== 'Erro', 'não compilou');
  let stops = 0;
  for (; stops < max; stops++) {
    const now = await until('Pronto', 'Pausado', 'Finalizado', 'Erro');
    if (now.startsWith('Finalizado') || now.startsWith('Erro')) break;
    if (stops === 1 && program.id === 'mvp') await shot('05-debugger-mvp');
    await page.evaluate(() => document.querySelector('[aria-label="Continuar"]').click());
    await sleep(25);
  }
  same((await state()).startsWith('Finalizado'), true, 'programa finalizado');
  await page.waitFor(() => document.body.innerText.includes('registrada como resultado observado'), [], { timeout: 5000, what: 'saída registrada' });
  return stops;
}
const verdicts = (program) => page.evaluate((p) => [...document.querySelectorAll(`[data-program="${p}"] [data-run] [data-verdict]`)].map((r) => `${r.cells[0].innerText}: ${r.dataset.verdict}`), program.id);

if (service && !only) {
  console.log('\nExecução real pelo Debugger Workbench (container, compilador e GDB)');
  await page.goto(`/debugger#cerne-debug=${service.port}.${service.token}`);
  // A página precisa ler a chave do link antes de o roteiro seguir adiante.
  await page.waitFor(() => document.body.innerText.includes('Serviço local conectado'), [], { timeout: 20_000, what: 'serviço conectado' });
  const mine = labPrograms.filter((p) => ids.includes(p.experiment));
  for (const program of mine) {
    await check(`${program.id}: laboratório → debugger → resultado observado`, async () => {
      await open(program.experiment, 'route');
      await page.evaluate(() => window.cerne.reset());
      const param = await page.evaluate((p) => document.querySelector(`[data-program="${p}"] a`).getAttribute('href'), program.id);
      const stops = await runInDebugger(program);
      await page.click('a', 'Comparar com o modelo');
      await page.waitFor((p) => document.querySelector(`[data-program="${p}"] [data-run="debugger"]`) !== null, [program.id]);
      const rows = await verdicts(program);
      const wrong = rows.filter((r) => !r.endsWith(': equal'));
      assert(!wrong.length, wrong.join(' · '));
      assert((await page.evaluate((p) => document.querySelector(`[data-program="${p}"] [data-run]`).innerText, program.id)).toLowerCase().includes('observado em execução real'), 'sem o rótulo de observado');
      if (program.id === 'mvp') await shot('06-observado-mvp');
      return `${rows.length} valores iguais, ${stops} paradas, ${param}`;
    });
  }
  if (!wanted || wanted.includes('transformacoes')) {
    await check('mvp: o estado mudado no laboratório vai para o código, e volta comparado', async () => {
      await open('transformacoes', 'route');
      await act('Rotação Y', 75);
      await act('Escala x', 2);
      await act('Posição x', 1);
      const program = labPrograms.find((p) => p.id === 'mvp');
      await runInDebugger(program);
      const code = await page.evaluate(() => document.querySelector('.cm-content').innerText);
      assert(code.includes('75'), 'o código não usa o estado do laboratório');
      await page.click('a', 'Comparar com o modelo');
      await page.waitFor(() => document.querySelector('[data-program="mvp"] [data-run="debugger"] [data-verdict]') !== null);
      const rows = await verdicts(program);
      assert(rows.length >= 8 && rows.every((r) => r.endsWith(': equal')), rows.join(' · '));
      return `${rows.length} valores iguais`;
    });
    await check('código editado: a saída é observada, mas não é comparada com o modelo', async () => {
      await page.click('[data-program="mvp"] a', 'Abrir no Debugger Workbench');
      await page.waitFor(() => document.querySelector('.cm-content') !== null);
      // O editor acima mostra o código da sessão anterior até que se edite.
      await page.click('.cm-content');
      await page.evaluate(() => document.querySelector('.cm-content').focus());
      await page.key('Home');
      await page.type(' ');
      await page.waitFor(() => document.body.innerText.includes('Recompilar e depurar') || document.body.innerText.includes('Restaurar'), [], { timeout: 4000, what: 'edição percebida' });
      await page.click('header button', 'ompilar');
      for (let i = 0; i < 60; i++) {
        const now = await page.evaluate(() => document.querySelector('[role=status][aria-live=polite]').innerText);
        if (now.startsWith('Finalizado')) break;
        await page.evaluate(() => document.querySelector('[aria-label="Continuar"]').click());
        await sleep(250);
      }
      await page.waitFor(() => document.body.innerText.includes('código editado: sem comparação'), [], { timeout: 8000 });
    });
  }
  if (!wanted) {
    await check('manifesto exportado → Cerne Sandbox → relatório importado', async () => {
      await page.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: temp, eventsEnabled: false });
      await open('layout', 'route');
      await page.evaluate(() => window.cerne.reset());
      const program = labPrograms.find((p) => p.id === 'layout');
      await page.click('[data-program="layout"] button', 'Exportar para o Cerne Runtime');
      let file = null;
      for (let i = 0; i < 60 && !file; i++) {
        file = readdirSync(temp).find((f) => f.endsWith('.cerne.json')) ?? null;
        await sleep(100);
      }
      assert(file, 'o manifesto não foi baixado');
      const report = join(temp, 'relatorio.json');
      const run = spawnSync(process.execPath, ['cli/cerne.mjs', 'run', join(temp, file), '--sandbox', '--out', report], { encoding: 'utf8' });
      assert(run.status === 0 && existsSync(report), `o Runtime saiu com ${run.status}: ${run.stdout}${run.stderr}`);
      const { root } = await page.send('DOM.getDocument', { depth: 0 });
      const { nodeId } = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-program="layout"] input[type=file]' });
      await page.send('DOM.setFileInputFiles', { nodeId, files: [report] });
      await page.waitFor(() => document.querySelector('[data-program="layout"] [data-run="cerne-sandbox"]') !== null);
      const rows = await page.evaluate(() => [...document.querySelectorAll('[data-run="cerne-sandbox"] [data-verdict]')].map((r) => r.dataset.verdict));
      assert(rows.length && rows.every((v) => v === 'equal'), rows.join());
      return `${rows.length} valores iguais`;
    });
    await check('um relatório de outro programa é recusado com explicação', async () => {
      await open('aos-soa', 'route');
      const { root } = await page.send('DOM.getDocument', { depth: 0 });
      const { nodeId } = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-program="aos-soa"] input[type=file]' });
      await page.send('DOM.setFileInputFiles', { nodeId, files: [join(temp, 'relatorio.json')] });
      await page.waitFor(() => document.querySelector('[data-program="aos-soa"] [role=alert]')?.innerText.includes('workbench/layout'));
    });
    await check('uma demonstração existente do Debugger abre a partir do experimento e volta para ele', async () => {
      await open('pilha', 'route');
      const href = await page.evaluate(() => document.querySelector('#execucao-real a[href*="?de="]')?.getAttribute('href') ?? null);
      assert(href, 'sem demonstração ligada');
      await page.click('#execucao-real a[href*="?de="]');
      await page.waitFor(() => document.querySelector('.cm-content') !== null);
      await page.click('a', 'Voltar ao experimento');
      await page.waitFor(() => document.querySelector('[data-experiment="pilha"]') !== null);
    });
  }
}
if (options.remote) {
  console.log('\nExecução real no Compiler Explorer (rede)');
  await check('mips: compila e executa em x86-64, com os valores do modelo', async () => {
    await open('texturas', 'route');
    await page.evaluate(() => window.cerne.reset());
    await page.click('[data-program="mips"] button', 'Executar no Compiler Explorer');
    await page.waitFor(() => document.querySelector('[data-run="compiler-explorer"]') !== null, [], { timeout: 60_000, what: 'resultado do Compiler Explorer' });
    const rows = await page.evaluate(() => [...document.querySelectorAll('[data-run="compiler-explorer"] [data-verdict]')].map((r) => r.dataset.verdict));
    assert(rows.length === 3 && rows.every((v) => v === 'equal'), rows.join());
  });
}

/* ---------- Performance Lab ---------- */

if (measuring) {
  const sandbox = spawnSync(process.execPath, ['cli/cerne.mjs', 'sandbox', 'doctor'], { encoding: 'utf8' }).status === 0;
  if (!sandbox && !blocked) blocked = 'o Sandbox não está utilizável';
  await verifyPerformance({ page, check, assert, same, shot, top, service: local, temp, slices, measures, vite, sandbox, debuggerReady: service !== null });
}

/* ---------- persistência ---------- */

console.log('\nProgresso e persistência');
await check('nenhuma aula, cartão ou domínio foi gravado; as únicas tentativas novas são previsões e verificações de investigação', async () => {
  await sleep(1200);
  const now = await slices();
  // Fase 4: a previsão conferida e a verificação de uma investigação são evidência por conceito (contexto
  // `investigation`, id `workbench:…`). Nada mais pode entrar, e nenhuma aula, cartão ou domínio muda.
  const added = now.attemptList.slice(before.attempts);
  const strange = added.filter((a) => a.context !== 'investigation' || !a.lessonId.startsWith('workbench:') || !/#(predict|verify)$/.test(a.questionId) || !a.concepts.length);
  same(strange, [], 'tentativas fora de investigação');
  for (const key of ['lessons', 'cards', 'milestones', 'interview']) same(now[key] ?? null, before[key] ?? null, key);
  return `${added.length} tentativas de investigação`;
});
await check('rascunhos de exercícios intactos; só o texto das explicações foi guardado', async () => {
  const { drafts } = await slices();
  for (const [key, value] of Object.entries(SEED.drafts)) same(drafts[key], value, key);
  const extra = Object.keys(drafts).filter((k) => !(k in SEED.drafts) && !k.startsWith('workbench/') && !k.startsWith('performance/'));
  same(extra, [], 'rascunhos inesperados');
  return `${Object.keys(drafts).filter((k) => k.startsWith('workbench/')).length} explicações`;
});
if (!options['real-only'] && !only) await check('recarregar mantém a explicação escrita e descarta o estado efêmero', async () => {
  const id = ids[0];
  const title = loaded.get(id).experiment.investigations[EXPERIMENTS[id].recipe.index].title;
  await open(id);
  await page.click('[role=tab]', title);
  assert(await page.evaluate(() => document.querySelector('[data-verified]') === null), 'a investigação continuou concluída');
  const key = `workbench/${id}/${loaded.get(id).experiment.investigations[EXPERIMENTS[id].recipe.index].id}`;
  assert((await slices()).drafts[key]?.includes('roteiro de verificação'), 'a explicação se perdeu');
});

/* ---------- larguras ---------- */

console.log('\nResponsividade do layout');
for (const [w, h] of options['real-only'] || only ? [] : [[1440, 900], [1280, 800], [1024, 768], [390, 844]]) {
  await check(`${w} px: nenhuma página rola na horizontal nem corta um controle`, async () => {
    await page.viewport(w, h);
    const bad = [];
    for (const id of ids) {
      await open(id, 'route');
      await sleep(60);
      const r = await page.evaluate(() => {
        const limit = document.documentElement.clientWidth;
        const cut = window.cerne.list().filter((e) => {
          const b = e.getBoundingClientRect();
          // Dentro de uma área com rolagem própria, sair da vista é esperado.
          let p = e.parentElement;
          while (p && p.id !== 'experimento') {
            if (['auto', 'scroll'].includes(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth) return false;
            p = p.parentElement;
          }
          return b.width > 0 && (b.right > limit + 1 || b.left < -1);
        });
        return { overflow: document.documentElement.scrollWidth - limit, cut: cut.map(window.cerne.name).slice(0, 4) };
      });
      if (r.overflow > 1 || r.cut.length) bad.push(`${id}: ${r.overflow} px, ${r.cut.join(', ')}`);
    }
    if (options.shots && w < 1440) {
      await open('cache', 'route');
      await top();
      await shot(`largura-${w}`);
    }
    assert(!bad.length, bad.join('\n'));
  });
}
await page.viewport(1440, 1000);

/* ---------- desempenho ---------- */

if (full) {
  console.log('\nDesempenho (servidor de desenvolvimento, esta máquina)');
  const pct = (list, q) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))];
  const heavy = [
    ['cache', [['Traço', 'columns']], 'Colunas', [8, 16, 24, 32, 40, 48, 56, 64]],
    ['localidade', [['N', 7]], 'Ways', [1, 2, 4, 8, 16]],
    ['interleaving', [['Threads', 3], ['Incrementos por thread', 2]], 'Seed', [1, 2, 3, 4, 5, 6]],
    ['jobs', [['Ir ao fim']], 'Workers', [1, 2, 3, 4, 5, 6, 7, 8]],
    ['rasterizacao', [['Carregar', 'piso']], 'w de B', [1, 2, 3, 4, 5, 6, 7, 8]],
    ['texturas', [['Textura', 1024], ['Filtro: Bilinear'], ['Mipmaps: Entre dois mips']], 'Altura da câmera', [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4]],
    ['iluminacao', [['Modelo: Blinn-Phong']], 'Azimute da luz', [-90, -60, -30, 0, 30, 60, 90, 120]],
    ['profundidade', [['Cena', 'cartaz']], 'Near', [0, 1, 2, 3, 4, 5, 6]],
  ];
  measures.interaction = {};
  for (const [id, setup, control, list] of heavy) {
    await check(`${id}: mudar “${control}” até a tela ser redesenhada`, async () => {
      await open(id, 'route');
      await page.evaluate(() => window.cerne.reset());
      for (const [n, v] of setup) await act(n, v ?? null);
      const times = await page.evaluate(
        async (name, values) => {
          const out = [];
          for (let round = 0; round < 5; round++)
            for (const v of values) {
              const e = window.cerne.find(name);
              await window.cerne.frame();
              const t = performance.now();
              const proto = e.tagName === 'SELECT' ? HTMLSelectElement : HTMLInputElement;
              Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(e, String(v));
              e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
              // Um quadro pedido depois do evento já inclui o redesenho; a tarefa seguinte é posterior à pintura.
              await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
              out.push(performance.now() - t);
            }
          return out;
        },
        control,
        list,
      );
      const m = { n: times.length, p50: pct(times, 0.5), p95: pct(times, 0.95), max: Math.max(...times) };
      measures.interaction[id] = m;
      assert(m.p95 < 200, `p95 de ${m.p95.toFixed(0)} ms`);
      return `p50 ${m.p50.toFixed(1)} ms · p95 ${m.p95.toFixed(1)} ms · máx ${m.max.toFixed(1)} ms (n = ${m.n})`;
    });
  }
  await check('memória estável ao percorrer todos os experimentos repetidas vezes', async () => {
    const heap = [];
    for (let round = 0; round < 6; round++) {
      for (const id of ids) {
        await open(id, 'route');
        await page.evaluate(() => {
          const e = window.cerne.list().find((x) => x.matches('input[type=range]') && !x.disabled);
          if (e) return window.cerne.use(e, e.max).then(() => window.cerne.reset());
        });
      }
      await page.route('/workbenches');
      await sleep(200);
      heap.push(await page.heap());
    }
    measures.heapMiB = heap.map((b) => Math.round((b / 2 ** 20) * 10) / 10);
    // A primeira volta carrega módulos e preenche caches limitados; depois disso não pode crescer sem parar.
    const growth = heap[5] - heap[2];
    assert(growth < 4 * 2 ** 20, `cresceu ${(growth / 2 ** 20).toFixed(1)} MiB entre a 3ª e a 6ª volta: ${measures.heapMiB.join(' → ')}`);
    return `${measures.heapMiB.join(' → ')} MiB`;
  });
  await check('cliques repetidos e reprodução automática não deixam o experimento inconsistente', async () => {
    await open('cache', 'route');
    await page.evaluate(async () => {
      await window.cerne.reset();
      window.cerne.find('Reproduzir').click();
      for (let i = 0; i < 120; i++) {
        window.cerne.use(window.cerne.find('Acessos'), 1 + ((i * 37) % 256));
        if (i % 5 === 0) (window.cerne.find('Pausar') ?? window.cerne.find('Reproduzir'))?.click();
        if (i % 11 === 0) window.cerne.find('Próximo passo (→)')?.click();
        if (i % 10 === 0) await window.cerne.frame();
      }
      await window.cerne.frame();
      await window.cerne.reset();
    });
    assert(await page.evaluate(() => document.querySelector('#resultados') !== null), 'a interface caiu');
  });
}

console.log('\nConsole e rede');
await check('nenhum erro de JavaScript', async () => same([...new Set(page.errors)], [], 'erros'));
await check('nenhuma requisição saiu desta máquina', async () => {
  const outside = [...new Set(page.requests.filter((u) => /^(https?|wss?):/.test(u) && !/^(https?|wss?):\/\/(localhost|127\.0\.0\.1)[:/]/.test(u)).map((u) => new URL(u).host))];
  same(outside, options.remote ? ['godbolt.org'] : [], 'hosts');
});

const failed = results.filter((r) => !r.ok);
if (options.shots) writeFileSync(join(options.shots, 'verificacao-navegador.json'), `${JSON.stringify({ browser: browser.version, date: new Date().toISOString(), node: process.version, blocked: blocked || null, passed: results.length - failed.length, failed: failed.length, measures, checks: results }, null, 2)}\n`);
await page.close();
await browser.close();
await local?.close();
await vite.close();
rmSync(temp, { recursive: true, force: true });
console.log(`\n${results.length - failed.length} verificações aprovadas, ${failed.length} reprovadas${blocked ? `; execução real BLOQUEADA (${blocked})` : ''}`);
process.exit(failed.length ? 1 : blocked ? 3 : 0);
