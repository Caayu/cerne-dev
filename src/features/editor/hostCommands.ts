/**
 * Como apresentar os comandos do Cerne Runtime no sistema de quem está usando.
 * O navegador não executa nada: isto só decide o texto que o aluno copia.
 */
export type HostSystem = 'windows' | 'macos' | 'linux';

export const hostSystem = (userAgent: string): HostSystem => (/Windows/i.test(userAgent) ? 'windows' : /Mac OS X|Macintosh/i.test(userAgent) ? 'macos' : 'linux');

export const HOST: Record<HostSystem, { shell: string; docker: string }> = {
  windows: { shell: 'no PowerShell', docker: 'o Docker Desktop (containers Linux)' },
  macos: { shell: 'no Terminal', docker: 'o Docker Desktop' },
  linux: { shell: 'no terminal', docker: 'o Docker Engine ou o Docker Desktop' },
};

/** Executa o manifesto exportado, onde o navegador costuma salvá-lo. */
export function runCommand(system: HostSystem, fileName: string, mode: 'sandbox' | 'native'): string {
  const path = system === 'windows' ? `$HOME\\Downloads\\${fileName}` : `$HOME/Downloads/${fileName}`;
  return `node cli/cerne.mjs run "${path}" ${mode === 'sandbox' ? '--sandbox' : '--trust-host-code'}`;
}
