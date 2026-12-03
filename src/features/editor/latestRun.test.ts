import { afterEach, describe, expect, it, vi } from 'vitest';
import { compileAndRun, pickCompiler } from './compilerExplorer';
import { LatestRun } from './latestRun';

/** O mesmo uso das telas: só publica se ainda for a operação mais recente. */
async function publish(latest: LatestRun, work: Promise<string>, out: string[]): Promise<void> {
  const signal = latest.begin();
  const value = await work;
  if (!signal.aborted) out.push(value);
}
const later = (value: string, ms: number) => new Promise<string>((resolve) => setTimeout(() => resolve(value), ms));

describe('operação mais recente', () => {
  it('um resultado antigo que chega depois não substitui o novo', async () => {
    const latest = new LatestRun();
    const out: string[] = [];
    await Promise.all([publish(latest, later('antigo', 40), out), publish(latest, later('novo', 5), out)]);
    expect(out).toEqual(['novo']);
  });

  it('cancelar (inclusive ao desmontar) aborta o que está em curso e nada é publicado', async () => {
    const latest = new LatestRun();
    const out: string[] = [];
    const pending = publish(latest, later('x', 10), out);
    latest.cancel();
    await pending;
    expect(out).toEqual([]);
    // Depois de desmontar e montar de novo, volta a funcionar.
    await publish(latest, later('y', 1), out);
    expect(out).toEqual(['y']);
  });

  it('aborta o sinal anterior, e só ele', () => {
    const latest = new LatestRun();
    const first = latest.begin();
    const second = latest.begin();
    expect([first.aborted, second.aborted]).toEqual([true, false]);
  });
});

describe('cancelamento da compilação remota', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('não envia o código se a página foi abandonada durante a escolha do compilador, e interrompe um envio em curso', async () => {
    const posts: string[] = [];
    let listed = () => {};
    vi.stubGlobal('fetch', (url: string, init: RequestInit = {}) => {
      if (init.method !== 'POST') {
        return new Promise((resolve) => (listed = () => resolve({ ok: true, json: async () => [{ id: 'g142', name: 'x86-64 gcc 14.2' }] })));
      }
      posts.push(url);
      return new Promise((_, reject) => init.signal?.addEventListener('abort', () => reject(new Error('interrompido'))));
    });
    const early = new AbortController();
    const abandoned = compileAndRun('int main() {}', '', early.signal);
    early.abort();
    listed();
    await expect(abandoned).rejects.toThrow();
    expect(posts).toEqual([]);

    await pickCompiler();
    const late = new AbortController();
    const running = compileAndRun('int main() {}', '', late.signal);
    await vi.waitFor(() => expect(posts).toHaveLength(1));
    late.abort();
    await expect(running).rejects.toThrow('interrompido');
  });
});
