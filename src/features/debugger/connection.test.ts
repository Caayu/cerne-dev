import { describe, expect, it } from 'vitest';
import { parseLink } from './connection';
import { sameFiles } from './debugStore';

const TOKEN = 'AbC_-'.padEnd(32, 'x');

describe('link de conexão', () => {
  it('aceita o link impresso, o fragmento ou só porta e chave', () => {
    const link = { port: 5190, token: TOKEN };
    expect(parseLink(`http://localhost:5173/debugger#cerne-debug=5190.${TOKEN}`)).toEqual(link);
    expect(parseLink(`#cerne-debug=5190.${TOKEN}`)).toEqual(link);
    expect(parseLink(`  5190.${TOKEN}\n`)).toEqual(link);
  });

  it.each(['', '5190', `80.${TOKEN}`, `70000.${TOKEN}`, '5190.curta', `5190.${TOKEN}x`, `malicioso.example:5190.${TOKEN}`, `http://malicioso.example/${TOKEN}`, `#cerne-debug=5190.${TOKEN}#`])('recusa %j', (text) => expect(parseLink(text)).toBeNull());
});

describe('código compilado e código em edição', () => {
  const launched = { protocol: 1 as const, subject: { id: 'x', title: 'X' }, files: [{ path: 'a.cpp', content: '1' }], toolchain: 'gcc' as const, optimization: 'O0' as const, stdin: '', breakpoints: [] };
  it('qualquer diferença torna a sessão desatualizada', () => {
    expect(sameFiles(launched, [{ path: 'a.cpp', content: '1' }])).toBe(true);
    expect(sameFiles(launched, [{ path: 'a.cpp', content: '1 ' }])).toBe(false);
    expect(sameFiles(launched, [{ path: 'b.cpp', content: '1' }])).toBe(false);
    expect(sameFiles(launched, [])).toBe(false);
    expect(sameFiles(null, [])).toBe(false);
  });
});
