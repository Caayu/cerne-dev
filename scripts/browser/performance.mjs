// O Performance Lab em um navegador real, com o serviço, os compiladores e as medições reais. Nenhum tempo é exigido.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export async function verifyPerformance({ page, check, assert, same, shot, top, service, temp, slices, measures, vite, sandbox, debuggerReady }) {
  const { labs, experiments } = await vite.ssrLoadModule('/src/performance/experiments/index.ts');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pathOf = (id) => {
    const e = experiments.find((x) => x.id === id);
    return `/performance/${e.lab}/${e.id}`;
  };
  const open = async (id, how = 'route') => {
    await page[how](pathOf(id));
    await page.waitFor((x) => document.querySelector(`[data-performance="${x}"]`) !== null, [id]);
    await page.waitFor(() => document.querySelector('[data-estimate]') !== null, [], { timeout: 20_000, what: 'configuração com o serviço conectado' });
  };
  const runs = () => page.posts.filter((p) => p.method === 'POST' && p.url.endsWith('/v1/bench/runs'));
  const state = () => page.evaluate(() => document.querySelector('[data-run]')?.dataset.run ?? null);
  const resultId = () => page.evaluate(() => document.querySelector('[data-result]')?.dataset.result ?? null);
  const tab = async (id) => {
    const label = { comparacao: 'Comparação', amostras: 'Amostras', curvas: 'Curvas', codigo: 'Assembly', perfil: 'Pilha amostrada', metodo: 'Método e ambiente', execucoes: 'Outra execução' }[id];
    await page.click('#resultados [role=tab]', label);
    await page.waitFor((x) => [...document.querySelectorAll('#resultados [data-tab]')].some((e) => e.dataset.tab === x && e.getAttribute('role') !== 'tab'), [id]);
  };
  const advanced = async () => {
    if (await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => b.innerText.startsWith('Plano de medição')))) await page.click('button', 'Plano de medição');
  };
  /** O menor plano que ainda dá intervalos. */
  const quick = async (change = {}) => {
    await advanced();
    for (const [label, value] of Object.entries({ Rodadas: 6, 'Amostras por processo': 3, Aquecimento: 20, 'Região mínima': 1, ...change })) await page.number(label, value);
  };
  const native = () => page.click('[role=radio]', 'Cerne Native');
  const grant = async () => {
    await page.waitFor(() => document.querySelector('[data-consent]') !== null, [], { what: 'pedido de autorização' });
    if (await page.evaluate(() => document.querySelector('[data-consent]').dataset.consent === 'nao')) {
      await page.waitFor(() => !document.querySelector('[data-grant]').disabled, [], { what: 'hash calculado' });
      await page.click('[data-grant]');
      await page.waitFor(() => document.querySelector('[data-consent="sim"]') !== null);
    }
  };
  const finish = async (...wanted) => {
    const end = Date.now() + 180_000;
    for (;;) {
      const now = await state();
      if (wanted.includes(now)) return now;
      assert(!['failed', 'cancelled', 'done'].includes(now), `a execução terminou em “${now}”: ${await page.evaluate(() => document.querySelector('[data-run]').innerText)}`);
      assert(Date.now() < end, `a execução ficou em “${now}”`);
      await sleep(60);
    }
  };
  const measure = async (button = 'Medir') => {
    const before = await resultId();
    await page.click('[data-run] button', button);
    await finish('done');
    await page.waitFor((b) => document.querySelector('[data-result]') && document.querySelector('[data-result]').dataset.result !== b, [before], { what: 'resultado novo' });
  };
  const select = (label, value) => page.range(label, value);
  /** Este seletor só muda quando o resultado termina de ser lido do histórico. */
  const compareWith = async (id) => {
    await page.evaluate((v) => {
      const e = document.querySelector('[data-choose-run]');
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, v);
      e.dispatchEvent(new Event('change', { bubbles: true }));
    }, id);
    await page.waitFor((v) => document.querySelector('[data-choose-run]')?.value === v, [id], { what: 'execução escolhida' });
  };
  const upload = async (file) => {
    const { root } = await page.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-import]' });
    await page.send('DOM.setFileInputFiles', { nodeId, files: [file] });
  };
  const downloads = join(temp, 'performance');
  mkdirSync(downloads, { recursive: true });
  const download = async (button, suffix) => {
    const had = new Set(readdirSync(downloads));
    await page.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads, eventsEnabled: false });
    await page.click('#resultados button', button);
    for (let i = 0; i < 100; i++) {
      const file = readdirSync(downloads).find((f) => !had.has(f) && f.endsWith(suffix));
      if (file) return join(downloads, file);
      await sleep(100);
    }
    throw new Error(`“${button}” não baixou um arquivo ${suffix}`);
  };
  const folders = () => readdirSync(tmpdir()).filter((f) => f.startsWith('cerne-bench-'));
  const leftovers = folders();
  const before = await slices();

  console.log('\nPerformance Lab');
  await check('o índice mostra os quatro ambientes, a máquina e o diagnóstico de capacidades; nada foi executado', async () => {
    await page.goto(`/performance#cerne-debug=${service.port}.${service.token}`);
    await page.waitFor(() => document.querySelector('[data-machine]') !== null, [], { timeout: 30_000, what: 'serviço conectado' });
    const text = await page.text();
    for (const l of labs) assert(text.includes(l.title), `sem ${l.title}`);
    same(await page.evaluate(() => document.querySelectorAll('main ul a[href^="/performance/"]').length), experiments.length, 'experimentos');
    const statuses = await page.evaluate(() => [...document.querySelectorAll('[data-capability]')].map((e) => e.dataset.status));
    assert(statuses.length >= 8 && statuses.every((s) => ['available', 'unavailable', 'unsupported', 'not-measured'].includes(s)), statuses.join());
    same(runs().length, 0, 'execuções pedidas');
    await shot('perf-01-indice');
    await page.evaluate(() => document.querySelector('#capacidades').scrollIntoView({ behavior: 'instant' }));
    await shot('perf-02-capacidades');
    return `${experiments.length} experimentos, ${statuses.length} capacidades`;
  });

  await check('todos os experimentos abrem, mostram o código real e não executam nada sozinhos', async () => {
    for (const e of experiments) {
      await open(e.id);
      const text = await page.text();
      assert(text.includes(e.title), `${e.id}: sem título`);
      assert(await page.evaluate(() => document.querySelector('.cm-content').innerText.includes('kernel')), `${e.id}: o editor não mostra o kernel`);
      same(await page.evaluate(() => document.querySelectorAll('[data-choose]').length), e.variants.length + 1, `${e.id}: variantes`);
      assert(!e.discussion.some((d) => text.includes(d.replace(/[`*]/g, '').slice(0, 60))), `${e.id}: a discussão apareceu antes da medição`);
    }
    same(runs().length, 0, 'execuções pedidas');
  });

  await check('cada variante e os dados comuns podem ser lidos antes de executar', async () => {
    await open('colisoes');
    for (const label of ['Grade uniforme', 'Mundo (comum)']) {
      await page.click('[data-code] [role=radio]', label);
      await page.waitFor(() => document.querySelector('[data-code] pre, [data-code] code') !== null);
    }
    const code = await page.evaluate(() => document.querySelector('[data-code]').innerText);
    assert(code.includes('struct World') || code.includes('class World'), 'o mundo não aparece');
    await page.click('[data-code] [role=radio]', 'Sua variante');
  });

  /* ---------------- Benchmark Workbench: o fluxo inteiro ---------------- */

  const hasNative = await page.evaluate(() => [...document.querySelectorAll('[role=radio]')].some((b) => b.innerText.trim() === 'Cerne Native'));
  assert(hasNative, 'sem a escolha do Cerne Native');

  await check('benchmark: sem autorização, Medir não funciona; a autorização vale para aquelas fontes', async () => {
    await open('colisoes');
    await native();
    await quick();
    assert(await page.evaluate(() => [...document.querySelectorAll('[data-run] button')].find((b) => b.innerText.trim() === 'Medir').disabled), 'Medir estava habilitado');
    await grant();
    await page.replace('.cm-content', `${await page.evaluate(() => document.querySelector('.cm-content').innerText)}\n// editado\n`);
    await page.evaluate(() => document.querySelector('[data-choose="minha"] input[type=checkbox]').click());
    await page.waitFor(() => document.querySelector('[data-consent="nao"]') !== null, [], { what: 'autorização desfeita pela mudança' });
    await page.click('button', 'Voltar ao código inicial');
    await page.evaluate(() => document.querySelector('[data-choose="minha"] input[type=checkbox]').click());
  });

  await check('benchmark: prever, medir com progresso real, e ver comparação, amostras, Assembly e método', async () => {
    await page.click('[data-stage] label', 'todos contra todos');
    await grant();
    const requests = page.requests.length;
    const before = await resultId();
    await page.click('[data-run] button', 'Medir');
    const seen = new Set();
    let progress = false;
    for (let now = await state(); !['done', 'failed', 'cancelled'].includes(now); now = await state()) {
      seen.add(now);
      progress ||= await page.evaluate(() => /\d+ de \d+ processos/.test(document.querySelector('[data-progress]')?.innerText ?? ''));
      await sleep(20);
    }
    same(await state(), 'done', 'estado final');
    await page.waitFor((b) => document.querySelector('[data-result]') && document.querySelector('[data-result]').dataset.result !== b, [before]);
    assert(progress, 'o progresso não apareceu');
    for (const s of ['compiling', 'calibrating', 'measuring']) assert(seen.has(s), `não passou por “${s}”: ${[...seen].join()}`);
    const during = page.requests.slice(requests).filter((u) => u.includes('/v1/'));
    assert(during.filter((u) => u.endsWith('/status')).length <= 1, `o serviço foi consultado durante a medição: ${during.join()}`);
    const rows = await page.evaluate(() => [...document.querySelectorAll('[data-table="comparacao"] tbody tr')].map((r) => [r.dataset.variant, r.innerText]));
    same(rows.map((r) => r[0]), ['pares', 'grade', 'varredura'], 'linhas');
    for (const [, text] of rows) assert(/(ns|µs|ms)/.test(text), `sem unidade: ${text}`);
    await page.evaluate(() => document.querySelector('#resultados').scrollIntoView({ behavior: 'instant' }));
    await shot('perf-03-comparacao');
    await tab('amostras');
    const figures = await page.evaluate(() => [...document.querySelectorAll('#resultados figure')].map((f) => [f.querySelector('figcaption').innerText, f.querySelectorAll('svg circle, svg rect').length]));
    assert(figures.length === 4 && figures.every((f) => f[1] > 5), JSON.stringify(figures));
    await shot('perf-04-amostras');
    await page.click('[role=radio]', 'Eixo recortado');
    await page.waitFor(() => document.body.innerText.includes('Eixo recortado: começa em'));
    await page.click('[role=radio]', 'Eixo desde 0');
    // As amostras individuais estão na tabela: 3 variantes × 6 rodadas × 3 amostras.
    await page.evaluate(() => [...document.querySelectorAll('#resultados figure')][2].querySelector('button[aria-expanded]').click());
    await page.waitFor(() => document.querySelectorAll('#resultados figure table tbody tr').length === 54, [], { what: '54 amostras na tabela' });
    await tab('codigo');
    const asm = await page.evaluate(() => document.querySelector('[data-panel="assembly"]').innerText);
    assert(/kernel/.test(asm) && /instru/i.test(asm), 'sem Assembly');
    await shot('perf-05-assembly');
    await tab('metodo');
    const method = await page.evaluate(() => document.querySelector('#resultados').innerText);
    for (const part of ['steady_clock', 'Seed da entrada', 'Hashes', 'O que este resultado não permite concluir', 'regiões medidas', 'aquecimento', 'compilação']) assert(method.includes(part), `sem “${part}”`);
    await shot('perf-06-metodo');
    return `fases: ${[...seen].join(' → ')}`;
  });

  await check('benchmark: a discussão só abre depois de medir e explicar', async () => {
    assert(await page.evaluate(() => document.querySelector('[data-discussion]') === null && ![...document.querySelectorAll('button')].some((b) => b.innerText.includes('Comparar com a discussão'))), 'a discussão abriu cedo');
    await page.click('textarea[aria-label^="Sua explicação"], textarea[placeholder^="Sua explicação"]');
    await page.type('Explicação do roteiro de verificação, longa o bastante para abrir a discussão do experimento de colisões.');
    await page.click('button', 'Comparar com a discussão');
    await page.waitFor(() => document.querySelector('[data-discussion]') !== null);
    const text = await page.evaluate(() => document.querySelector('[data-discussion]').innerText);
    assert(text.includes('Sua previsão') && text.includes('todos contra todos'), text.slice(0, 200));
  });

  let exported = null;
  await check('benchmark: repetir e comparar com a execução anterior; mudar a entrada torna incompatível', async () => {
    const first = await resultId();
    await grant();
    await measure();
    await tab('execucoes');
    await compareWith(first);
    await page.waitFor(() => document.querySelector('[data-compatibility]') !== null);
    same(await page.evaluate(() => document.querySelector('[data-compatibility]').dataset.compatibility), 'same', 'compatibilidade da repetição');
    await shot('perf-07-outra-execucao');
    exported = await download('Exportar resultado', '.cerne-benchmark.json');
    await select('Esferas', 128);
    await page.number('Seed da entrada', 7);
    await grant();
    await measure();
    const sent = JSON.parse(runs().at(-1).body);
    same([sent.points[0].n, sent.seed], [128, 7], 'pedido');
    await tab('execucoes');
    same(await page.evaluate(() => document.querySelector('[data-compatibility]').dataset.compatibility), 'incompatible', 'compatibilidade com outra entrada');
  });

  await check('benchmark: exportar e importar; o resultado de outra máquina fica identificado e sem razão calculada', async () => {
    const result = JSON.parse(readFileSync(exported, 'utf8'));
    const entries = () => page.evaluate(() => [...document.querySelectorAll('[data-entry]')].map((e) => [e.dataset.entry, e.dataset.origin]));
    const had = (await entries()).length;
    await upload(exported);
    await page.waitFor(() => document.body.innerText.includes('já estava(m) no histórico'), [], { what: 'duplicado reconhecido' });
    same((await entries()).length, had, 'histórico depois do duplicado');
    const win = { ...result, id: crypto.randomUUID(), environment: { ...result.environment, os: { platform: 'win32', release: '10.0.26100', name: 'Windows 11 (teste)' }, machine: { ...result.environment.machine, cpu: 'Processador de teste', arch: 'x64', fingerprint: 'f'.repeat(result.environment.machine.fingerprint.length) } } };
    const other = join(downloads, 'outra-maquina.cerne-benchmark.json');
    writeFileSync(other, JSON.stringify(win));
    await upload(other);
    await page.waitFor((id) => document.querySelector(`[data-entry="${id}"][data-origin="imported"]`) !== null, [win.id], { what: 'importado no histórico' });
    await page.evaluate((id) => [...document.querySelector(`[data-entry="${id}"]`).querySelectorAll('button')].find((b) => b.innerText.trim() === 'Abrir').click(), result.id);
    await page.waitFor((id) => document.querySelector('[data-result]').dataset.result === id, [result.id]);
    await tab('execucoes');
    await compareWith(win.id);
    await page.waitFor(() => document.querySelector('[data-compatibility="different-environment"]') !== null);
    const text = await page.evaluate(() => document.querySelector('[data-panel="execucoes"]').innerText);
    assert(text.includes('não calculada') && text.includes('Processador de teste') && !/\d,\d{3}×/.test(text), text.slice(0, 400));
    await shot('perf-08-outra-maquina');
    const bad = join(downloads, 'adulterado.json');
    writeFileSync(bad, JSON.stringify({ ...result, id: crypto.randomUUID(), derived: result.derived.map((d) => ({ ...d, medianNs: d.medianNs / 2 })) }));
    await upload(bad);
    await page.waitFor(() => /recusad|incoerente/i.test(document.body.innerText), [], { what: 'adulterado recusado' }).catch(async (err) => {
      throw new Error(`${err.message}: ${await page.evaluate(() => [...document.querySelectorAll('[role=status]')].map((e) => e.innerText).join(' | '))}`);
    });
  });

  await check('todo controle da configuração chega ao pedido enviado ao serviço', async () => {
    const e = experiments.find((x) => x.arg && x.threads) ?? experiments.find((x) => x.threads);
    await open(e.id);
    await native();
    await quick({ Rodadas: 7, 'Amostras por processo': 4, Aquecimento: 33, 'Região mínima': 2.5, 'Iterações por lote': 9, 'Seed da ordem': 5, 'Prazo total': 77 });
    const last = (list) => list[list.length - 1];
    const n = last(e.n.options.slice(0, 2)).value;
    await select(e.n.label, n);
    const arg = e.arg ? last(e.arg.options).value : 0;
    if (e.arg) await select(e.arg.label, arg);
    await page.number('Threads', 2);
    await page.number('Seed da entrada', 41);
    await select('Ordem', 'alternate');
    await select('Otimização', 'O1');
    const [a, b] = e.variants.map((v) => v.id);
    const labelOf = (id) => e.variants.find((v) => v.id === id).label;
    await page.evaluate((id) => document.querySelector(`[data-choose="${id}"] input[type=radio]`).click(), b);
    await page.range(`Otimização de ${labelOf(b)}`, 'O2');
    await page.evaluate((id) => document.querySelector(`[data-choose="${id}"] [role=switch]`)?.click(), a);
    await grant();
    await page.click('[data-run] button', 'Medir');
    await page.waitFor(() => ['compiling', 'calibrating', 'measuring'].includes(document.querySelector('[data-run]').dataset.run), [], { timeout: 20_000, what: 'execução começou' });
    await page.click('[data-run] button', 'Cancelar');
    await finish('cancelled');
    const sent = JSON.parse(runs().at(-1).body);
    same(sent.plan, { rounds: 7, samples: 4, iterations: 9, warmupMs: 33, minRegionMs: 2.5, order: 'alternate', orderSeed: 5 }, 'plano');
    same([sent.points[0], sent.seed, sent.baseline, sent.limits.totalTimeoutMs, sent.modality], [{ n, threads: 2, arg }, 41, b, 77_000, 'native'], 'entrada');
    const build = (id) => sent.variants.find((v) => v.id === id).build;
    same([build(a).optimization, build(b).optimization], ['O1', 'O2'], 'otimização');
    return `${e.id}: ${sent.variants.length} variantes`;
  });

  await check('cancelar responde logo e não deixa processo nem pasta', async () => {
    await open('npcs');
    await native();
    await quick({ Rodadas: 40, 'Amostras por processo': 10, 'Região mínima': 20 });
    await grant();
    await page.click('[data-run] button', 'Medir');
    await finish('measuring');
    const began = Date.now();
    await page.click('[data-run] button', 'Cancelar');
    await finish('cancelled');
    const ms = Date.now() - began;
    assert(ms < 8000, `${ms} ms`);
    assert((await page.evaluate(() => document.querySelector('[data-run]').innerText)).includes('nada foi registrado'), 'sem a explicação do cancelamento');
    same(folders().filter((f) => !leftovers.includes(f)), [], 'pastas');
    return `${ms} ms`;
  });

  await check('variante incorreta, que não compila ou que trava: estado próprio, sem tempo e sem derrubar as outras', async () => {
    await open('livre');
    await native();
    await quick({ 'Prazo total': 60 });
    const initial = await page.evaluate(() => document.querySelector('.cm-content').innerText);
    if (!(await page.evaluate(() => document.querySelector('[data-choose="minha"] input[type=checkbox]').checked))) await page.evaluate(() => document.querySelector('[data-choose="minha"] input[type=checkbox]').click());
    const attempt = async (code, kind) => {
      await page.replace('.cm-content', code);
      await grant();
      await measure();
      same(await page.evaluate(() => document.querySelector('#resultados [data-failure]')?.dataset.failure), kind, 'falha');
      const row = await page.evaluate(() => document.querySelector('[data-variant="minha"]')?.innerText ?? '');
      assert(!/\d(,\d+)? (ns|µs|ms)/.test(row), `a variante inválida tem tempo: ${row}`);
    };
    await attempt('#include "world.hpp"\n\nvoid kernel(World& world) {\n    world.output[0] = 1.0f;\n}\n', 'incorrect');
    await page.evaluate(() => document.querySelector('#resultados').scrollIntoView({ behavior: 'instant' }));
    await shot('perf-09-incorreta');
    await attempt('#include "world.hpp"\n\nvoid kernel(World& world) {\n    world.naoExiste = 1;\n}\n', 'compile-error');
    await attempt('#include "world.hpp"\n\nvoid kernel(World& world) {\n    for (;;) cerne::clobber();\n    world.output[0] = 0.0f;\n}\n', 'timeout');
    await page.click('button', 'Voltar ao código inicial');
    same((await page.evaluate(() => document.querySelector('.cm-content').innerText)).trim(), initial.trim(), 'código restaurado');
  });

  if (await page.evaluate(() => !document.querySelector('select[aria-label="Variante a amostrar"]').disabled)) {
    await check('pilha amostrada: um perfil real, por função', async () => {
      await open('colisoes');
      await native();
      await grant();
      await page.evaluate(() => {
        const e = document.querySelector('select[aria-label="Variante a amostrar"]');
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, 'grade');
        e.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await measure('Amostrar a pilha de');
      const text = await page.evaluate(() => document.querySelector('#resultados').innerText);
      assert(/kernel/.test(text) && /amostras/.test(text), text.slice(0, 300));
      await page.evaluate(() => document.querySelector('#resultados').scrollIntoView({ behavior: 'instant' }));
      await shot('perf-10-pilha');
    });
  } else console.log('  N/A   pilha amostrada: sem ferramenta sem privilégio nesta plataforma');

  /* ---------------- Memory, Parallel e Compiler Lab ---------------- */

  const sweep = async (id, axis, name) => {
    await open(id);
    await native();
    await quick({ 'Região mínima': 0.5, Aquecimento: 10, 'Amostras por processo': 2 });
    await select('Varrer', axis);
    await grant();
    await measure();
    await tab('curvas');
    const r = await page.evaluate(() => ({ lines: document.querySelectorAll('#resultados figure polyline').length, marks: document.querySelectorAll('#resultados figure circle').length, title: document.querySelector('#resultados figcaption').innerText }));
    assert(r.lines >= 2 && r.marks >= 4, JSON.stringify(r));
    await page.evaluate(() => document.querySelector('#resultados').scrollIntoView({ behavior: 'instant' }));
    await shot(name);
    return r;
  };
  await check('memória: varrer o tamanho mostra curvas por grandeza, com unidade e bytes lógicos', async () => {
    const r = await sweep('percurso', 'n', 'perf-11-memoria');
    const options = await page.evaluate(() => [...document.querySelectorAll('#resultados [data-tab="curvas"] select')].flatMap((s) => [...s.options].map((o) => o.text)));
    assert(options.length >= 3, options.join());
    return `${r.lines} curvas`;
  });
  await check('paralelo: varrer threads mostra escala, eficiência, limite linear e o modelo de Amdahl como modelo', async () => {
    await sweep('escala', 'threads', 'perf-12-paralelo');
    const options = await page.evaluate(() => [...document.querySelectorAll('#resultados select')].flatMap((s) => [...s.options].map((o) => [o.value, o.text])));
    for (const key of ['scaling', 'efficiency']) assert(options.some((o) => o[0] === key), `sem ${key}: ${JSON.stringify(options)}`);
    await select('Grandeza', 'scaling');
    await page.waitFor(() => document.querySelector('#resultados').innerText.includes('limite linear (modelo)'));
    const models = () => page.evaluate(() => document.querySelectorAll('#resultados figure polyline').length);
    const had = await models();
    await page.range('Modelo de Amdahl', 20);
    await page.waitFor(() => document.querySelector('#resultados').innerText.includes('Amdahl com 20'));
    assert((await models()) === had + 1, 'a curva de Amdahl não apareceu');
    await shot('perf-13-escala-amdahl');
    await tab('comparacao');
    await select('Ponto mostrado', 1);
    await page.waitFor(() => /desequil|trabalho/i.test(document.querySelector('#resultados').innerText), [], { what: 'divisão do trabalho' });
  });
  await check('compilador: Assembly por nível de otimização, sem medir; linhas ligadas ao C++', async () => {
    await open('niveis');
    await native();
    await grant();
    await measure('Só ver o Assembly');
    same(await page.evaluate(() => [...document.querySelectorAll('#resultados [role=tab]')].some((t) => t.innerText === 'Comparação')), false, 'aba de medição');
    await tab('codigo');
    const flags = await page.evaluate(() => document.querySelector('[data-panel="assembly"]').innerText);
    assert(/-O0|\/Od/.test(flags), 'sem as flags da variante');
    const pick = await page.evaluate(() => {
      const b = document.querySelector('[data-panel="assembly"] button[aria-label^="Linha "]');
      b.click();
      return new Promise((r) => setTimeout(() => r(document.querySelector('[data-panel="assembly"] button[aria-label^="Linha "][aria-pressed="true"]') !== null), 200));
    });
    assert(pick, 'a linha não foi marcada');
    await page.evaluate(() => document.querySelector('#resultados').scrollIntoView({ behavior: 'instant' }));
    await shot('perf-14-compilador');
    await measure();
    await tab('comparacao');
    assert((await page.evaluate(() => document.querySelectorAll('[data-table="comparacao"] tbody tr').length)) >= 3, 'níveis medidos');
  });
  await check('compilador: SIMD indisponível é dito, e não executado', async () => {
    await open('simd');
    await native();
    await quick();
    for (const id of ['sse', 'avx2', 'neon']) await page.evaluate((x) => (document.querySelector(`[data-choose="${x}"] input[type=checkbox]`).checked ? 0 : document.querySelector(`[data-choose="${x}"] input[type=checkbox]`).click()), id);
    await grant();
    await measure();
    const failures = await page.evaluate(() => [...document.querySelectorAll('#resultados [data-failure]')].map((e) => [e.dataset.failure, e.innerText]));
    assert(failures.length >= 1 && failures.every((f) => f[0] === 'unsupported'), JSON.stringify(failures));
    return `${failures.length} recusada(s)`;
  });

  if (sandbox) {
    await check('Sandbox: a mesma interface mede no container, sem autorização de código e com o ambiente identificado', async () => {
      await open('selecao-atributos');
      await page.click('[role=radio]', 'Cerne Sandbox');
      await quick({ 'Região mínima': 0.5 });
      same(await page.evaluate(() => document.querySelector('[data-consent]')), null, 'pedido de autorização');
      await measure();
      await page.evaluate(() => document.querySelector('#resultados').scrollIntoView({ behavior: 'instant' }));
      await shot('perf-15-sandbox');
      assert((await page.evaluate(() => document.querySelector('[data-result]').innerText)).includes('Cerne Sandbox'), 'sem a modalidade');
      same(JSON.parse(runs().at(-1).body).modality, 'sandbox', 'modalidade pedida');
      same(JSON.parse(runs().at(-1).body).trust, null, 'autorização');
    });
  } else console.log('  BLOQUEADO Sandbox no Performance Lab: sem Docker utilizável');

  if (debuggerReady) {
    await check('uma variante abre no Debugger, compila e para; voltar ao experimento mantém o resultado', async () => {
      await open('busca-entidade');
      await page.click('[data-code] [role=radio]', 'Busca binária');
      await page.click('[data-code] a', 'Abrir no Debugger');
      await page.waitFor(() => location.pathname.startsWith('/debugger/performance/'));
      await page.waitFor(() => [...document.querySelectorAll('button')].some((b) => /depurar|Recompilar/.test(b.innerText) && !b.disabled), [], { timeout: 20_000, what: 'debugger pronto' });
      await page.click('header button', 'ompilar');
      const now = () => page.evaluate(() => document.querySelector('[role=status][aria-live=polite]').innerText.split('\n')[0].trim());
      for (const end = Date.now() + 60_000; !/^(Pronto|Pausado)/.test(await now()); await sleep(40)) assert(Date.now() < end, `o debugger ficou em “${await now()}”`);
      await page.evaluate(() => document.querySelector('[aria-label="Continuar"]').click());
      await page.waitFor(() => /^(Finalizado|Pausado)/.test(document.querySelector('[role=status][aria-live=polite]').innerText), [], { timeout: 60_000, what: 'parada ou fim' });
      assert((await page.text()).includes('O debugger não mede'), 'sem o aviso');
      await shot('perf-16-debugger');
      await page.click('button', 'Encerrar').catch(() => {});
      await page.click('a', 'Voltar ao experimento');
      await page.waitFor(() => document.querySelector('[data-performance="busca-entidade"]') !== null);
    });
  }

  /* ---------------- persistência, histórico, largura e resposta ---------------- */

  await check('recarregar: histórico e textos continuam, nada é reexecutado, e o histórico abre um resultado', async () => {
    const posted = runs().length;
    await page.goto('/performance/historico');
    await page.waitFor(() => document.querySelectorAll('[data-entry]').length >= 5, [], { what: 'histórico' });
    const entries = await page.evaluate(() => document.querySelectorAll('[data-entry]').length);
    await shot('perf-17-historico');
    await page.click('[data-entry] a', 'Abrir');
    await page.waitFor(() => document.querySelector('[data-result]') !== null);
    await open('colisoes', 'goto');
    assert(await page.evaluate(() => [...document.querySelectorAll('textarea')].some((t) => t.value.includes('roteiro de verificação'))), 'a explicação se perdeu');
    assert(await page.evaluate(() => document.querySelector('[data-stage^="1"]').dataset.done === 'true'), 'a previsão se perdeu');
    same(runs().length, posted, 'execuções pedidas');
    return `${entries} resultados`;
  });
  await check('o Performance Lab não altera aulas, tentativas, cartões nem domínio; só guarda textos e código dele', async () => {
    await sleep(1200);
    const now = await slices();
    same(now.attempts, before.attempts, 'tentativas');
    for (const key of ['lessons', 'cards', 'milestones', 'interview', 'notes', 'favorites']) same(now[key] ?? null, before[key] ?? null, key);
    const changed = Object.keys({ ...before.drafts, ...now.drafts }).filter((k) => before.drafts?.[k] !== now.drafts?.[k]);
    same(changed.filter((k) => !k.startsWith('performance/')), [], 'rascunhos alheios');
    return `${changed.length} textos`;
  });
  for (const [w, h] of [[1440, 900], [1024, 768], [390, 844]]) {
    await check(`Performance Lab em ${w} px: nenhuma página rola na horizontal`, async () => {
      await page.viewport(w, h);
      const bad = [];
      const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      for (const path of ['/performance', '/performance/historico', ...experiments.map((e) => pathOf(e.id))]) {
        await page.route(path);
        await sleep(70);
        const o = await overflow();
        if (o > 1) bad.push(`${path}: ${o} px`);
      }
      await open('colisoes');
      await page.evaluate(() => [...document.querySelectorAll('[data-entry] button')].find((b) => b.innerText.trim() === 'Abrir').click());
      await page.waitFor(() => document.querySelector('[data-result]') !== null);
      for (const t of ['comparacao', 'amostras', 'codigo', 'metodo', 'execucoes']) {
        await tab(t);
        await sleep(60);
        const o = await overflow();
        if (o > 1) bad.push(`resultado/${t}: ${o} px`);
      }
      if (w < 1440) {
        await top();
        await shot(`perf-largura-${w}`);
        await tab('comparacao');
        await page.evaluate(() => document.querySelector('#resultados').scrollIntoView({ behavior: 'instant' }));
        await shot(`perf-largura-${w}-resultado`);
      }
      assert(!bad.length, bad.join('\n'));
    });
  }
  await page.viewport(1440, 1000);
  await check('resposta da interface com um resultado aberto: troca de aba até a tela ser redesenhada', async () => {
    const times = [];
    for (let i = 0; i < 6; i++) {
      for (const label of ['Comparação', 'Amostras', 'Assembly', 'Método e ambiente', 'Outra execução']) {
        times.push(
          await page.evaluate(async (wanted) => {
            const t = performance.now();
            [...document.querySelectorAll('#resultados [role=tab]')].find((x) => x.innerText === wanted).click();
            await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
            return performance.now() - t;
          }, label),
        );
      }
    }
    const s = times.sort((a, b) => a - b);
    const m = { n: s.length, p50: s[Math.floor(s.length * 0.5)], p95: s[Math.floor(s.length * 0.95)], max: s.at(-1) };
    measures.performanceTabs = m;
    assert(m.p95 < 300, `p95 de ${m.p95.toFixed(0)} ms`);
    return `p50 ${m.p50.toFixed(1)} ms · p95 ${m.p95.toFixed(1)} ms · máx ${m.max.toFixed(1)} ms (n = ${m.n})`;
  });
  await check('as abas, as escolhas e a autorização são operáveis por teclado', async () => {
    await page.evaluate(() => document.querySelector('#resultados [role=tab][aria-selected="true"]').focus());
    const was = await page.evaluate(() => document.querySelector('#resultados [role=tab][aria-selected="true"]').innerText);
    await page.key('ArrowLeft');
    assert((await page.evaluate(() => document.querySelector('#resultados [role=tab][aria-selected="true"]').innerText)) !== was, 'a seta não trocou de aba');
    const unnamed = await page.evaluate(() => [...document.querySelectorAll('[data-performance] :is(button, select, textarea, input:not([type=file]))')].filter((e) => e.getClientRects().length && !(e.getAttribute('aria-label') || e.labels?.[0]?.innerText || e.innerText?.trim() || e.closest('label')?.innerText || e.title)).map((e) => e.outerHTML.slice(0, 120)));
    same(unnamed, [], 'controles sem nome');
  });
  await check('nada ficou em execução depois do Performance Lab', async () => {
    same(folders().filter((f) => !leftovers.includes(f)), [], 'pastas');
    same(service.bench.busy, false, 'serviço ocupado');
  });
}
