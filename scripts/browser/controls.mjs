// Verifica que todo controle de um experimento tem efeito. Roda dentro da página: usa os controles como o
// navegador os entrega (eventos nativos) e compara o que o experimento mostra, sem contar o próprio controle.

/** Instala `window.cerne` na página. */
export function install() {
  const main = () => document.querySelector('[data-experiment]');
  const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  /** Nome acessível, sem os números que um rótulo possa trazer. */
  const name = (e) => {
    const label = e.labels?.[0];
    // O rótulo de um slider traz o valor em um segundo span.
    const spans = label ? [...label.children].filter((c) => c.tagName === 'SPAN') : [];
    const own = label ? (spans.length === 2 ? spans[0].innerText : label.innerText) : '';
    const group = e.closest('[role=radiogroup]')?.getAttribute('aria-label');
    const text = e.getAttribute('aria-label') ?? (e.matches('[role=switch]') ? e.closest('label')?.innerText : own) ?? '';
    return `${group ? `${group}: ` : ''}${(text || e.innerText || '').replace(/\s+/g, ' ').trim()}`;
  };
  const list = () => {
    document.querySelectorAll('#experimento details').forEach((d) => (d.open = true));
    return [...document.querySelectorAll('#experimento :is(input, select, textarea, button, [role=button], [role=slider])')].filter((e) => e.getClientRects().length > 0);
  };
  /** O que o experimento mostra: texto, desenhos e resultados, sem os controles. */
  const signature = () => {
    const parts = [document.querySelector('#resultados')?.innerText ?? ''];
    const root = document.querySelector('#experimento').cloneNode(true);
    root.querySelectorAll('input, select, textarea, label, [role=radiogroup], [aria-label="Controles da simulação"]').forEach((e) => e.remove());
    // Ids gerados a cada montagem e painéis abertos não são estado do experimento.
    root.querySelectorAll('details').forEach((d) => d.removeAttribute('open'));
    // A ordem dos atributos e das propriedades depende de quando o DOM os recebeu, não do que eles mostram.
    for (const e of root.querySelectorAll('*')) {
      const style = e.getAttribute('style');
      if (style) e.setAttribute('style', style.split(';').map((x) => x.trim()).filter(Boolean).sort().join(';'));
      const attributes = [...e.attributes].map((x) => [x.name, x.value]).sort(([x], [y]) => (x < y ? -1 : 1));
      attributes.forEach(([n]) => e.removeAttribute(n));
      attributes.forEach(([n, v]) => e.setAttribute(n, v));
    }
    parts.push(root.innerHTML.replace(/_r_[0-9a-z]+_/g, ''));
    // Um campo de texto é conteúdo do experimento (o programa que o aluno edita).
    document.querySelectorAll('#experimento textarea').forEach((e) => parts.push(e.value));
    document.querySelectorAll('#experimento canvas').forEach((c) => parts.push(c.toDataURL()));
    return parts.join('\u0001');
  };
  const write = (e, value) => {
    const proto = { SELECT: HTMLSelectElement, TEXTAREA: HTMLTextAreaElement }[e.tagName] ?? HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(e, String(value));
    e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  };
  /** Valores a experimentar em um controle; `null` para clicar. */
  const values = (e) => {
    if (e.tagName === 'SELECT') return [...e.options].map((o) => o.value).filter((v) => v !== e.value);
    if (e.tagName === 'INPUT' && (e.type === 'range' || e.type === 'number')) {
      const step = Number(e.step) || 1;
      const now = Number(e.value);
      const all = [e.min, e.max, now + step, now - step].filter((v) => v !== '').map(Number);
      return [...new Set(all)].filter((v) => v !== now && (e.min === '' || v >= Number(e.min)) && (e.max === '' || v <= Number(e.max)));
    }
    if (e.tagName === 'TEXTAREA') return [`${e.value}\nli r7, 5`];
    if (e.tagName === 'INPUT' && e.type === 'text') return [`${e.value}x`];
    return [null];
  };
  const use = async (e, value) => {
    if (value !== null) write(e, value);
    else if (e.click) e.click();
    else {
      // Elemento SVG operável: foco e seta, como pelo teclado.
      e.focus();
      e.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    }
    await frame();
    await frame();
  };
  const reset = async () => {
    [...main().querySelectorAll('button')].find((b) => b.innerText.includes('Reiniciar experimento')).click();
    await frame();
    await frame();
  };
  // Desabilitado, ou opção que já é a escolhida.
  const chosen = (e) => e.getAttribute('role') === 'radio' && e.getAttribute('aria-checked') === 'true';
  const inert = (e) => e.disabled || e.getAttribute('aria-disabled') === 'true';
  const pressed = (e) => e.getAttribute('role') !== 'switch' && e.getAttribute('aria-pressed') === 'true';
  const find = (wanted) => list().find((e) => name(e) === wanted) ?? list().find((e) => name(e).startsWith(wanted)) ?? list().find((e) => name(e).includes(wanted));
  const prepare = async (actions) => {
    await reset();
    for (const [wanted, value = null] of actions) {
      const e = find(wanted);
      if (!e) throw new Error(`sem controle “${wanted}” entre: ${list().map(name).join(' | ')}`);
      if (e.disabled) throw new Error(`controle “${wanted}” desabilitado`);
      const option = e.tagName === 'SELECT' && value !== null ? ([...e.options].find((o) => o.value === String(value) || o.text === String(value))?.value ?? value) : value;
      await use(e, option);
    }
  };
  /** Controles com efeito em um contexto: nome → true; sem efeito → false; inativo ou já escolhido → null. */
  const scan = async (actions, after = {}) => {
    const result = {};
    await prepare(actions);
    const count = list().length;
    for (let i = 0; i < count; i++) {
      await prepare(actions);
      const e = list()[i];
      if (!e) continue;
      const id = name(e);
      if (inert(e)) {
        result[id] ??= null;
        continue;
      }
      let effect = false;
      for (const v of values(e)) {
        await prepare(actions);
        // A opção já escolhida: parte de cada uma das outras do grupo.
        if (chosen(e)) {
          const others = [...e.closest('[role=radiogroup]').querySelectorAll('[role=radio]')].map(name).filter((n) => n !== id);
          for (const other of others) {
            await prepare([...actions, [other]]);
            const was = signature();
            await use(list().find((x) => name(x) === id), null);
            effect = effect || signature() !== was;
          }
          break;
        }
        // Um parâmetro que só vale na próxima ação (a seed): compara o resultado dessa ação.
        if (after[id]) await use(find(after[id]), null);
        const before = signature();
        if (after[id]) await prepare(actions);
        const target = list()[i];
        await use(target, v);
        if (after[id]) await use(find(after[id]), null);
        // A reprodução automática precisa de tempo para dar o primeiro passo.
        if (!effect && /Reproduzir/.test(id)) await new Promise((r) => setTimeout(r, 900));
        effect = signature() !== before;
        if (effect) break;
      }
      result[id] = result[id] || effect || (pressed(e) ? null : false);
    }
    await reset();
    return result;
  };
  window.cerne = { scan, prepare, reset, signature, list, name, find, use, frame };
  return true;
}
