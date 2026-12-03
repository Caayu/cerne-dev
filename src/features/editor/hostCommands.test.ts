import { describe, expect, it } from 'vitest';
import { hostSystem, runCommand } from './hostCommands';

describe('comandos do Runtime por sistema', () => {
  it.each([
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36', 'macos'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'windows'],
    ['Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36', 'linux'],
  ] as const)('reconhece %s', (agent, system) => expect(hostSystem(agent)).toBe(system));

  it('usa o separador de caminho do sistema', () => {
    expect(runCommand('macos', 'a.cerne.json', 'sandbox')).toBe('node cli/cerne.mjs run "$HOME/Downloads/a.cerne.json" --sandbox');
    expect(runCommand('windows', 'a.cerne.json', 'native')).toBe('node cli/cerne.mjs run "$HOME\\Downloads\\a.cerne.json" --trust-host-code');
    expect(runCommand('linux', 'a.cerne.json', 'sandbox')).not.toContain('\\');
  });
});
