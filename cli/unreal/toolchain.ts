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

/**
 * Como o `MicrosoftPlatformSDK` do UnrealBuildTool: o banimento e o mínimo valem para a versão do `cl.exe`; a preferência,
 * para a família (o nome da pasta do toolset). As duas diferem a cada atualização do Visual Studio: a pasta `14.44.35207`
 * continua com esse nome depois que o compilador dentro dela já saiu da faixa banida.
 */
export function classifyMsvc(version: string, rules: SdkRules, family = version): MsvcVerdict {
  if (rules.bannedMsvc.some((r) => within(version, r))) return 'banida';
  if (compareVersions(version, rules.minimumMsvc) < 0) return 'abaixo-do-minimo';
  return rules.preferredMsvc.some((r) => within(family, r)) ? 'preferida' : 'suportada';
}

/**
 * `ProductVersion` (três partes) do bloco `VS_FIXEDFILEINFO` de um executável do Windows: é o que o UnrealBuildTool lê do
 * `cl.exe`. O bloco começa pela assinatura `0xFEEF04BD` seguida da versão da estrutura, `0x00010000`.
 */
export function parsePeProductVersion(file: Buffer): string | null {
  const signature = Buffer.from([0xbd, 0x04, 0xef, 0xfe, 0x00, 0x00, 0x01, 0x00]);
  const at = file.indexOf(signature);
  if (at < 0 || at + 24 > file.length) return null;
  const high = file.readUInt32LE(at + 16);
  const low = file.readUInt32LE(at + 20);
  const major = high >>> 16;
  return major ? `${major}.${high & 0xffff}.${low >>> 16}` : null;
}

/**
 * A pasta do .NET que vem com a engine. O formato mudou entre versões: a 5.4 usa `DotNet/6.0.302/windows` e a 5.8,
 * `DotNet/10.0/win-x64` (o `GetDotnetPath.bat` de cada engine mostra qual).
 */
export function findBundledDotnet(engineRoot: string, arch: string, deps: Pick<ToolchainDeps, 'exists' | 'list'>): { base: string; dir: string | undefined } {
  const base = join(engineRoot, 'Engine', 'Binaries', 'ThirdParty', 'DotNet');
  if (!deps.exists(base)) return { base, dir: undefined };
  const versions = deps
    .list(base)
    .filter((v) => /^\d+(\.\d+){1,2}$/.test(v))
    .sort((a, b) => compareVersions(b, a));
  const hosts = arch === 'arm64' ? ['win-arm64'] : ['win-x64', 'windows'];
  const dir = versions.flatMap((v) => hosts.map((h) => join(base, v, h))).find((d) => deps.exists(join(d, 'dotnet.exe')));
  return { base, dir };
}

export interface ToolchainReport {
  rules: SdkRules | null;
  /**
   * `version`: a pasta do toolset. `compiler`: a versão do `cl.exe` dentro dela (`null` se não pôde ser lida).
   * `registered`: a instalação aparece na API de Setup do Visual Studio, a única fonte que o UnrealBuildTool consulta.
   */
  msvc: { version: string; compiler: string | null; product: string; registered: boolean; verdict: MsvcVerdict | 'sem-regras' }[];
  windowsSdks: { version: string; ok: boolean }[];
}

export interface ToolchainDeps {
  vsInstalls: () => { path: string; product: string; registered: boolean }[];
  exists: (p: string) => boolean;
  list: (dir: string) => string[];
  read: (p: string) => string;
  /** Versão do `cl.exe` de um toolset: `undefined` sem compilador (o UBT ignora a pasta), `null` se ilegível. */
  compilerVersion: (toolsetDir: string) => string | null | undefined;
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
      .flatMap((version) => {
        const compiler = deps.compilerVersion(join(dir, version));
        if (compiler === undefined) return [];
        // Sem versão legível no cl.exe, o UnrealBuildTool usa o nome da pasta.
        return [{ version, compiler, product, registered, verdict: rules ? classifyMsvc(compiler ?? version, rules, version) : ('sem-regras' as const) }];
      });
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
    compilerVersion: (toolsetDir) => {
      const cl = join(toolsetDir, 'bin', process.arch === 'arm64' ? 'Hostarm64' : 'Hostx64', 'x64', 'cl.exe');
      if (!existsSync(cl)) return undefined;
      try {
        return parsePeProductVersion(readFileSync(cl));
      } catch {
        return null;
      }
    },
    windowsKitsInclude: join(x86, 'Windows Kits', '10', 'Include'),
  };
}
