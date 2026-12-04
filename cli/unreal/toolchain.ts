import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ENGINE_FILES } from './detect.ts';

/**
 * Compatibilidade do toolchain com a engine, pelas regras que a própria engine publica em `Windows_SDK.json` (versão
 * mínima do MSVC, faixas preferidas e banidas; versão mínima do Windows SDK). Quem escolhe o compilador é o
 * UnrealBuildTool: aqui só se mostra o que existe e como a engine o classifica.
 */

export interface SdkRules {
  minimumMsvc: string;
  preferredMsvc: [string, string][];
  bannedMsvc: [string, string][];
  minimumWindowsSdk: string;
}

/** Remove comentários `//` fora de strings (o arquivo da Epic é JSON com comentários). */
export function stripJsonComments(text: string): string {
  let out = '';
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      out += c;
      if (c === '\\') out += text[++i] ?? '';
      else if (c === '"') inString = false;
    } else if (c === '"') {
      inString = true;
      out += c;
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
    } else out += c;
  }
  // Vírgula antes de `]` ou `}` sobra quando o último item tinha comentário; JSON estrito não aceita.
  return out.replace(/,(\s*[\]}])/g, '$1');
}

const range = (s: string): [string, string] => {
  const [a, b] = s.split('-');
  return [a, b ?? a];
};

export function parseSdkRules(text: string): SdkRules | null {
  try {
    const raw = JSON.parse(stripJsonComments(text)) as Record<string, unknown>;
    const list = (k: string) => (Array.isArray(raw[k]) ? (raw[k] as unknown[]).filter((x): x is string => typeof x === 'string').map(range) : []);
    if (typeof raw.MinimumVisualCppVersion !== 'string' || typeof raw.MinVersion !== 'string') return null;
    return { minimumMsvc: raw.MinimumVisualCppVersion, preferredMsvc: list('PreferredVisualCppVersions'), bannedMsvc: list('BannedVisualCppVersions'), minimumWindowsSdk: raw.MinVersion };
  } catch {
    return null;
  }
}

export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

const within = (v: string, [lo, hi]: [string, string]) => compareVersions(v, lo) >= 0 && compareVersions(v, hi) <= 0;

export type MsvcVerdict = 'preferida' | 'suportada' | 'banida' | 'abaixo-do-minimo';

export function classifyMsvc(version: string, rules: SdkRules): MsvcVerdict {
  if (rules.bannedMsvc.some((r) => within(version, r))) return 'banida';
  if (compareVersions(version, rules.minimumMsvc) < 0) return 'abaixo-do-minimo';
  return rules.preferredMsvc.some((r) => within(version, r)) ? 'preferida' : 'suportada';
}

export interface ToolchainReport {
  rules: SdkRules | null;
  /** `registered`: a instalação aparece na API de Setup do Visual Studio, a única fonte que o UnrealBuildTool consulta. */
  msvc: { version: string; product: string; registered: boolean; verdict: MsvcVerdict | 'sem-regras' }[];
  windowsSdks: { version: string; ok: boolean }[];
}

export interface ToolchainDeps {
  vsInstalls: () => { path: string; product: string; registered: boolean }[];
  exists: (p: string) => boolean;
  list: (dir: string) => string[];
  read: (p: string) => string;
  windowsKitsInclude: string;
}

export function inspectToolchain(engineRoot: string, deps: ToolchainDeps): ToolchainReport {
  const sdkFile = join(engineRoot, ENGINE_FILES.sdkConfig);
  const rules = deps.exists(sdkFile) ? parseSdkRules(deps.read(sdkFile)) : null;
  const msvc = deps.vsInstalls().flatMap(({ path, product, registered }) => {
    const dir = join(path, 'VC', 'Tools', 'MSVC');
    if (!deps.exists(dir)) return [];
    return deps
      .list(dir)
      .filter((v) => /^\d+\.\d+\.\d+$/.test(v))
      .map((version) => ({ version, product, registered, verdict: rules ? classifyMsvc(version, rules) : ('sem-regras' as const) }));
  });
  const windowsSdks = deps.exists(deps.windowsKitsInclude)
    ? deps
        .list(deps.windowsKitsInclude)
        .filter((v) => /^10\.\d+\.\d+\.\d+$/.test(v))
        .map((version) => ({ version, ok: rules ? compareVersions(version, rules.minimumWindowsSdk) >= 0 : false }))
    : [];
  return { rules, msvc, windowsSdks };
}

/**
 * Instalações do Visual Studio: as que o `vswhere` lista e as pastas `Microsoft Visual Studio/<versão>/<edição>` (o mesmo
 * critério do Cerne Runtime). As duas fontes, porque o `vswhere` pode não enxergar uma instalação que existe em disco.
 * Nada é alterado.
 */
export function systemToolchainDeps(): ToolchainDeps {
  const x86 = process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)';
  const vswhere = join(x86, 'Microsoft Visual Studio', 'Installer', 'vswhere.exe');
  const dirs = (p: string) => (existsSync(p) ? readdirSync(p, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : []);
  return {
    vsInstalls: () => {
      const found = new Map<string, { path: string; product: string; registered: boolean }>();
      if (existsSync(vswhere)) {
        const r = spawnSync(vswhere, ['-all', '-prerelease', '-products', '*', '-format', 'json', '-utf8'], { encoding: 'utf8', windowsHide: true, timeout: 15_000 });
        try {
          for (const i of r.status === 0 ? (JSON.parse(r.stdout) as { installationPath: string; displayName?: string }[]) : []) found.set(i.installationPath.toLowerCase(), { path: i.installationPath, product: i.displayName ?? 'Visual Studio', registered: true });
        } catch {
          // Saída ilegível: fica só a varredura de pastas.
        }
      }
      for (const root of [process.env.ProgramFiles, x86]) {
        if (!root) continue;
        const base = join(root, 'Microsoft Visual Studio');
        for (const version of dirs(base).filter((v) => /^\d+$/.test(v))) {
          for (const edition of dirs(join(base, version))) {
            const path = join(base, version, edition);
            if (!found.has(path.toLowerCase()) && existsSync(join(path, 'VC', 'Tools', 'MSVC'))) found.set(path.toLowerCase(), { path, product: `Visual Studio ${version} ${edition}`, registered: false });
          }
        }
      }
      return [...found.values()];
    },
    exists: existsSync,
    list: (dir) => readdirSync(dir),
    read: (p) => readFileSync(p, 'utf8'),
    windowsKitsInclude: join(x86, 'Windows Kits', '10', 'Include'),
  };
}
