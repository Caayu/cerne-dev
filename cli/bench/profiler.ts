/**
 * Amostragem de pilha. O fluxo integrado usa `/usr/bin/sample`, que no macOS observa um processo do próprio usuário sem
 * privilégio. Onde não há equivalente sem elevação, o fluxo é recusado — nunca aproximado.
 */
import { existsSync } from 'node:fs';
import { CancelledError, InfrastructureError, UnsupportedError } from '../../src/runtime/contract.ts';
import type { Profile, ProfileFunction } from '../../src/performance/contract.ts';
import { runProcess } from '../process.ts';
import { baseEnv } from '../toolchains.ts';
import type { BenchHost } from './host.ts';

const SAMPLE = '/usr/bin/sample';
export const canSampleStacks = (): boolean => process.platform === 'darwin' && existsSync(SAMPLE);

export async function recordStacks(host: BenchHost, program: string, input: string, variant: string, durationMs: number, warmupMs: number): Promise<Profile> {
  if (host.modality !== 'native') throw new UnsupportedError('A amostragem de pilha só existe no Cerne Native: o container não expõe contadores nem permite observar processos de fora.');
  if (!canSampleStacks()) throw new UnsupportedError('Não há, nesta plataforma, uma ferramenta de amostragem de pilha que funcione sem privilégio administrativo. Veja o diagnóstico de capacidades.');
  let observed: Promise<{ text: string; ok: boolean }> | null = null;
  const run = await host.run(program, input, 20_000, (pid) => {
    observed = (async () => {
      // Só depois da conferência e do aquecimento: amostra o laço, não a preparação.
      await new Promise((done) => setTimeout(done, warmupMs + 600));
      const r = await runProcess({ command: SAMPLE, args: [String(pid), String(Math.round(durationMs / 1000)), '1', '-mayDie'], cwd: '/', env: baseEnv(), timeoutMs: durationMs + 15_000, maxOutputBytes: 2 << 20 });
      return { text: r.stdout, ok: r.exitCode === 0 };
    })();
  });
  const seen = await (observed as Promise<{ text: string; ok: boolean }> | null);
  if (run.cancelled) throw new CancelledError('Cancelado.');
  if (!seen?.ok) throw new InfrastructureError('A ferramenta `sample` não conseguiu observar o processo.');
  const parsed = parseSample(seen.text);
  if (!parsed) throw new InfrastructureError('A saída de `sample` não foi reconhecida.');
  return { variant, tool: 'sample (macOS), 1 ms, sem privilégio', intervalMs: 1, durationMs, ...parsed };
}

/** A saída traz caminhos, identificadores e a lista de bibliotecas do processo: só o grafo e o topo da pilha são lidos. */
export function parseSample(text: string): Pick<Profile, 'samples' | 'functions' | 'raw'> | null {
  const graphAt = text.indexOf('Call graph:');
  const endAt = text.indexOf('Total number in stack');
  if (graphAt < 0 || endAt < 0) return null;
  const graph = text.slice(graphAt, endAt).split('\n').slice(1);
  const functions = new Map<string, ProfileFunction>();
  let samples = 0;
  const path: { depth: number; name: string }[] = [];
  const clean: string[] = [];
  for (const line of graph) {
    const m = /^(\s*[+!:|\s]*?)(\d+)\s+(.+?)\s*$/.exec(line);
    if (!m) continue;
    const depth = m[1].length;
    const count = Number(m[2]);
    const thread = /^Thread_/.test(m[3]);
    const name = m[3].replace(/\s+\(in .*$/, '').replace(/\s+\+\s+\d.*$/, '');
    const location = /\s([\w.-]+\.(?:cpp|hpp|h|cc)):(\d+)\s*$/.exec(m[3]);
    clean.push(`${m[1]}${count} ${thread ? 'thread' : name}${location ? ` ${location[1]}:${location[2]}` : ''}`);
    while (path.length && path[path.length - 1].depth >= depth) path.pop();
    if (thread) {
      samples += count;
      path.push({ depth, name: '' });
      continue;
    }
    const f = functions.get(name) ?? { name, self: 0, total: 0, location: location ? `${location[1]}:${location[2]}` : null };
    // Recursão não conta duas vezes.
    if (!path.some((x) => x.name === name)) f.total += count;
    functions.set(name, f);
    path.push({ depth, name });
  }
  if (!samples) return null;
  const top = /Sort by top of stack, same collapsed[^\n]*\n([\s\S]*?)(?:\n\s*\n|Binary Images)/.exec(text)?.[1] ?? '';
  for (const m of top.matchAll(/^\s+(.+?)\s{2,}\(in [^)]*\)\s+(\d+)\s*$|^\s+(.+?)\s+\(in [^)]*\)\s+(\d+)\s*$/gm)) {
    const name = (m[1] ?? m[3]).trim();
    const f = functions.get(name) ?? { name, self: 0, total: 0, location: null };
    f.self += Number(m[2] ?? m[4]);
    f.total = Math.max(f.total, f.self);
    functions.set(name, f);
  }
  return { samples, functions: [...functions.values()].sort((a, b) => b.self - a.self || b.total - a.total).slice(0, 60), raw: clean.join('\n').slice(0, 64 * 1024) };
}
