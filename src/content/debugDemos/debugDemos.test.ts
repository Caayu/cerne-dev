import { describe, expect, it } from 'vitest';
import { parseLaunch } from '@/debug/validate';
import { DEBUG_PROTOCOL } from '@/debug/contract';
import { debugDemos, getDebugDemo, suggestedLine } from '.';

describe('catálogo do Debugger Workbench', () => {
  it('tem as dez demonstrações, com IDs únicos', () => {
    expect(debugDemos).toHaveLength(10);
    expect(new Set(debugDemos.map((d) => d.id)).size).toBe(10);
    expect(getDebugDemo('recursao')?.title).toContain('Recursão');
    expect(getDebugDemo('nao-existe')).toBeUndefined();
  });

  it.each(debugDemos.map((d) => [d.id, d] as const))('%s: roteiro completo e breakpoints que apontam para uma única linha', (_id, demo) => {
    expect(demo.objective.length).toBeGreaterThan(30);
    expect(demo.breakpoints.length).toBeGreaterThanOrEqual(2);
    expect(demo.observe.length).toBeGreaterThanOrEqual(3);
    expect(demo.questions.length).toBeGreaterThanOrEqual(3);
    const lines = demo.breakpoints.map((b) => `${b.file}:${suggestedLine(demo, b)}`);
    expect(new Set(lines).size).toBe(lines.length);
    for (const q of demo.questions) expect(q).toContain('?');
  });

  it.each(debugDemos.map((d) => [d.id, d] as const))('%s: é um pedido de sessão válido, com comentários próprios', (_id, demo) => {
    const request = { protocol: DEBUG_PROTOCOL, subject: { id: `debugger/${demo.id}`, title: demo.title }, files: demo.files, toolchain: 'gcc', optimization: 'O0', stdin: demo.stdin ?? '', breakpoints: demo.breakpoints.map((b) => ({ file: b.file, line: suggestedLine(demo, b) })) };
    expect(() => parseLaunch(request)).not.toThrow();
    const source = demo.files.map((f) => f.content).join('\n');
    expect(source).not.toMatch(/TODO|coloque seu código|acrescente aqui/i);
    expect(source.match(/^\s*\/\/ /gm)?.length ?? 0).toBeGreaterThanOrEqual(1);
  });

  it('os comentários não se repetem entre programas', () => {
    const all = debugDemos.flatMap((d) => d.files.flatMap((f) => f.content.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('//'))));
    expect(all.filter((c, i) => all.indexOf(c) !== i)).toEqual([]);
  });
});
