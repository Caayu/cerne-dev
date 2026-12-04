// Navegador real por Chrome DevTools Protocol, sem dependências: WebSocket e fetch do Node.
// Usa um Chrome/Chromium já instalado, headless, com perfil temporário próprio.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const CANDIDATES = [
  process.env.CERNE_BROWSER,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];
export const findBrowser = () => CANDIDATES.find((p) => p && existsSync(p)) ?? null;

const CALL_MS = 120_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launchBrowser() {
  const path = findBrowser();
  if (!path) throw new Error('Nenhum Chrome ou Chromium encontrado. Defina CERNE_BROWSER com o caminho do executável.');
  const profile = mkdtempSync(join(tmpdir(), 'cerne-browser-'));
  const child = spawn(path, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', '--force-color-profile=srgb', '--js-flags=--expose-gc', 'about:blank'], { stdio: 'ignore' });
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; !existsSync(portFile); i++) {
    if (i > 150 || child.exitCode !== null) throw new Error('O navegador não abriu.');
    await sleep(100);
  }
  await sleep(100);
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  const close = async () => {
    const exited = new Promise((r) => child.once('exit', r));
    child.kill();
    await Promise.race([exited, sleep(4000).then(() => child.kill('SIGKILL'))]);
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
  return { version: version.Browser, port, close, newPage: (origin) => newPage(port, origin) };
}

async function newPage(port, origin) {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error('CDP recusou a conexão'));
  });
  let id = 0;
  const pending = new Map();
  const errors = [];
  const requests = [];
  /** Corpos enviados, em ordem: o que a interface pediu de fato. */
  const posts = [];
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) p?.reject(new Error(`${p.method}: ${m.error.message}`));
      else p?.resolve(m.result);
    } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    else if (m.method === 'Network.requestWillBeSent') {
      const { url, method, postData } = m.params.request;
      requests.push(url);
      if (method === 'POST' || method === 'DELETE') posts.push({ url, method, body: postData ?? null });
    }
  };
  // Toda chamada tem prazo: um navegador que para de responder é uma falha, não uma espera sem fim.
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const call = ++id;
      const timer = setTimeout(() => {
        pending.delete(call);
        reject(new Error(`${method}: o navegador não respondeu em ${CALL_MS / 1000} s`));
      }, CALL_MS);
      pending.set(call, { resolve: (r) => (clearTimeout(timer), resolve(r)), reject: (e) => (clearTimeout(timer), reject(e)), method });
      ws.send(JSON.stringify({ id: call, method, params }));
    });
  await Promise.all(['Page', 'Runtime', 'Performance', 'DOM'].map((d) => send(`${d}.enable`)));
  // Outra aba pode tomar a frente (no macOS, o próprio Chrome do usuário abre abas neste processo). Uma página oculta não desenha
  // quadros, e o roteiro depende deles.
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  const front = () => send('Page.bringToFront');
  await send('Network.enable', { maxPostDataSize: 2 << 20 });

  /** Avalia uma função no contexto da página, com argumentos serializáveis. */
  const evaluate = async (fn, ...args) => {
    const r = await send('Runtime.evaluate', { expression: `(${fn})(${args.map((a) => JSON.stringify(a)).join(',')})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const waitFor = async (fn, args = [], { timeout = 10_000, what = String(fn) } = {}) => {
    const until = Date.now() + timeout;
    for (;;) {
      const left = Math.max(1, until - Date.now());
      const value = await Promise.race([evaluate(fn, ...args).catch(() => null), sleep(left).then(() => null)]);
      if (value) return value;
      if (Date.now() > until) throw new Error(`esperei ${timeout} ms por: ${what}`);
      await sleep(40);
    }
  };
  /** Centro do primeiro elemento visível que casa com o seletor e o texto (ou nome acessível). */
  const locate = async (selector, text) => {
    await front();
    return waitFor(
      async (sel, wanted) => {
        const name = (e) => `${e.getAttribute('aria-label') ?? ''} ${e.innerText ?? e.textContent ?? ''}`.replace(/\s+/g, ' ');
        const all = [...document.querySelectorAll(sel)].filter((e) => wanted === null || name(e).includes(wanted));
        const el = all.find((e) => e.getClientRects().length > 0);
        if (!el) return null;
        el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        // Um link quebrado em duas linhas tem duas caixas; o centro do conjunto pode cair fora dele.
        const r = el.getClientRects()[0];
        // A página pode estar se rearrumando: só vale uma posição que se mantém por alguns quadros.
        for (let i = 0; i < 3; i++) await new Promise((done) => requestAnimationFrame(done));
        const now = el.getClientRects()[0];
        if (!now || Math.abs(now.x - r.x) > 0.5 || Math.abs(now.y - r.y) > 0.5) return null;
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, disabled: el.disabled === true };
      },
      [selector, text ?? null],
      { what: `${selector}${text ? ` com “${text}”` : ''}` },
    );
  };
  const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...extra });
  const click = async (selector, text) => {
    const { x, y, disabled } = await locate(selector, text);
    if (disabled) throw new Error(`desabilitado: ${selector} ${text ?? ''}`);
    await mouse('mouseMoved', x, y, { buttons: 0 });
    await mouse('mousePressed', x, y);
    await mouse('mouseReleased', x, y);
    await sleep(30);
  };
  const KEYS = { Enter: ['Enter', 13, '\r'], Tab: ['Tab', 9], Escape: ['Escape', 27], ArrowLeft: ['ArrowLeft', 37], ArrowUp: ['ArrowUp', 38], ArrowRight: ['ArrowRight', 39], ArrowDown: ['ArrowDown', 40], Home: ['Home', 36], End: ['End', 35], Space: ['Space', 32, ' '] };
  const key = async (name, times = 1) => {
    const [code, vk, text] = KEYS[name] ?? [name, name.charCodeAt(0), name];
    const base = { key: name === 'Space' ? ' ' : name, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
    for (let i = 0; i < times; i++) {
      await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', text, ...base });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
    }
    await sleep(20);
  };
  /** Leva um controle de faixa a um valor, como o navegador faz ao arrastar. */
  const range = async (label, value) => {
    const ok = await evaluate(
      (wanted, v) => {
        const el = [...document.querySelectorAll('input[type=range], input[type=number], select')].find((e) => {
          const l = e.labels?.[0]?.innerText ?? e.getAttribute('aria-label') ?? '';
          return l.replace(/\s+/g, ' ').startsWith(wanted);
        });
        if (!el) return false;
        const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, String(v));
        el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
        return el.value === String(v);
      },
      label,
      value,
    );
    if (!ok) throw new Error(`controle “${label}” não aceitou ${value}`);
    await sleep(40);
  };
  return {
    send,
    evaluate,
    waitFor,
    locate,
    click,
    key,
    range,
    mouse,
    errors,
    requests,
    posts,
    goto: async (path) => {
      await send('Page.navigate', { url: path.startsWith('http') ? path : origin + path });
      await waitFor(() => document.readyState === 'complete' && document.querySelector('#conteudo') !== null, [], { what: `página ${path}` });
    },
    /** Navega por dentro da SPA, sem recarregar (o estado efêmero sobrevive). */
    route: async (path) => {
      await evaluate((p) => {
        history.pushState({}, '', p);
        dispatchEvent(new PopStateEvent('popstate', { state: {} }));
      }, path);
      await sleep(80);
    },
    /** Campo numérico que só vale ao sair dele. */
    number: async (label, value) => {
      await range(label, value);
      await evaluate(
        (wanted) => {
          const el = [...document.querySelectorAll('input[type=number]')].find((e) => (e.labels?.[0]?.innerText ?? '').replace(/\s+/g, ' ').startsWith(wanted));
          el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        },
        label,
      );
      await sleep(40);
    },
    /** Troca o texto de um editor CodeMirror, como colar por cima de tudo. */
    replace: async (selector, text) => {
      await evaluate((sel) => {
        const e = document.querySelector(sel);
        e.scrollIntoView({ block: 'center', behavior: 'instant' });
        e.focus();
        getSelection().selectAllChildren(e);
      }, selector);
      await sleep(60);
      await send('Input.insertText', { text });
      await sleep(80);
    },
    type: async (text) => {
      await send('Input.insertText', { text });
      await sleep(30);
    },
    text: () => evaluate(() => document.body.innerText),
    viewport: (width, height, scale = 1) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false }),
    screenshot: async (file) => {
      const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 82 });
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, Buffer.from(data, 'base64'));
    },
    heap: async () => {
      await evaluate(() => globalThis.gc?.());
      const { metrics } = await send('Performance.getMetrics');
      return metrics.find((m) => m.name === 'JSHeapUsedSize').value;
    },
    close: () => {
      ws.close();
      return fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
    },
  };
}
