import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * Detecção de instalações reais da Unreal Engine no Windows. Só lê: registro, a lista do Epic Games Launcher, pastas e o
 * `Build.version` de cada engine. Nada é instalado, baixado ou alterado.
 */

export interface EngineVersion {
  major: number;
  minor: number;
  patch: number;
  changelist: number;
  branch: string;
}

export type EngineSource = 'explicita' | 'registro' | 'launcher' | 'pasta';

/** Arquivos sem os quais a ponte não funciona; o Insights só falta para `trace`. */
export const ENGINE_FILES = {
  version: 'Engine/Build/Build.version',
  editorCmd: 'Engine/Binaries/Win64/UnrealEditor-Cmd.exe',
  ubt: 'Engine/Binaries/DotNET/UnrealBuildTool/UnrealBuildTool.exe',
  insights: 'Engine/Binaries/Win64/UnrealInsights.exe',
  sdkConfig: 'Engine/Config/Windows/Windows_SDK.json',
} as const;

export interface EngineCandidate {
  root: string;
  sources: EngineSource[];
  /** `ok`: versão lida e binários presentes. `ausente`: a pasta não existe (registro antigo). `incompleta`: falta algo. */
  status: 'ok' | 'ausente' | 'incompleta';
  version?: EngineVersion;
  missing: string[];
  insights: boolean;
}

export function parseBuildVersion(text: string): EngineVersion | null {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const n = (k: string) => (Number.isInteger(raw[k]) ? (raw[k] as number) : NaN);
  const version = { major: n('MajorVersion'), minor: n('MinorVersion'), patch: n('PatchVersion'), changelist: n('Changelist'), branch: typeof raw.BranchName === 'string' ? raw.BranchName : '' };
  return [version.major, version.minor, version.patch, version.changelist].some(Number.isNaN) ? null : version;
}

export const versionLabel = (v: EngineVersion) => `${v.major}.${v.minor}.${v.patch}`;
export const minorLabel = (v: EngineVersion) => `${v.major}.${v.minor}`;

/** Saída de `reg.exe query "HKLM\SOFTWARE\EpicGames\Unreal Engine" /s`: uma pasta por chave de versão. */
export function parseRegQuery(text: string): { key: string; dir: string }[] {
  const found: { key: string; dir: string }[] = [];
  let key = '';
  for (const line of text.split(/\r?\n/)) {
    const header = /^HKEY_[^\\]+\\.*\\Unreal Engine\\([^\\]+)$/i.exec(line.trim());
    if (header) key = header[1];
    else if (/^HKEY_/i.test(line.trim())) key = '';
    const value = /^\s+InstalledDirectory\s+REG_SZ\s+(.+?)\s*$/i.exec(line);
    if (value && key) found.push({ key, dir: value[1] });
  }
  return found;
}

/** `LauncherInstalled.dat`: as instalações que o Launcher conhece (engines têm `AppName` `UE_x.y`). */
export function parseLauncherInstalled(text: string): string[] {
  try {
    const list = (JSON.parse(text) as { InstallationList?: { InstallLocation?: unknown; AppName?: unknown }[] }).InstallationList ?? [];
    return list.filter((i) => typeof i.AppName === 'string' && /^UE_\d+\.\d+$/.test(i.AppName) && typeof i.InstallLocation === 'string').map((i) => i.InstallLocation as string);
  } catch {
    return [];
  }
}

export interface DetectDeps {
  explicit?: string;
  regQuery: () => string;
  launcherDat: () => string;
  scanRoots: string[];
  exists: (p: string) => boolean;
  read: (p: string) => string;
  list: (dir: string) => string[];
}

const norm = (p: string) => resolve(p).replace(/[\\/]+$/, '').toLowerCase();

export function inspectEngine(root: string, sources: EngineSource[], deps: Pick<DetectDeps, 'exists' | 'read'>): EngineCandidate {
  if (!deps.exists(root)) return { root, sources, status: 'ausente', missing: [], insights: false };
  const missing: string[] = (['version', 'editorCmd', 'ubt'] as const).map((k) => ENGINE_FILES[k]).filter((f) => !deps.exists(join(root, f)));
  const version = missing.includes(ENGINE_FILES.version) ? undefined : (parseBuildVersion(deps.read(join(root, ENGINE_FILES.version))) ?? undefined);
  if (!version && !missing.includes(ENGINE_FILES.version)) missing.push(`${ENGINE_FILES.version} (ilegível)`);
  return { root, sources, status: missing.length ? 'incompleta' : 'ok', version, missing, insights: deps.exists(join(root, ENGINE_FILES.insights)) };
}

export function detectEngines(deps: DetectDeps): EngineCandidate[] {
  const found = new Map<string, { root: string; sources: EngineSource[] }>();
  const add = (root: string, source: EngineSource) => {
    const key = norm(root);
    const entry = found.get(key) ?? { root: resolve(root), sources: [] };
    if (!entry.sources.includes(source)) entry.sources.push(source);
    found.set(key, entry);
  };
  if (deps.explicit) add(deps.explicit, 'explicita');
  for (const { dir } of parseRegQuery(deps.regQuery())) add(dir, 'registro');
  for (const dir of parseLauncherInstalled(deps.launcherDat())) add(dir, 'launcher');
  for (const base of deps.scanRoots) {
    if (!deps.exists(base)) continue;
    for (const name of deps.list(base)) if (/^UE_\d+\.\d+$/.test(name)) add(join(base, name), 'pasta');
  }
  return [...found.values()].map((e) => inspectEngine(e.root, e.sources, deps)).sort((a, b) => (b.version ? b.version.major * 1000 + b.version.minor : -1) - (a.version ? a.version.major * 1000 + a.version.minor : -1));
}

/** As fontes reais desta máquina. `reg.exe` é chamado sem shell e só com `query`. */
export function systemDetectDeps(explicit?: string): DetectDeps {
  const windows = process.platform === 'win32';
  const system = process.env.SystemRoot ?? 'C:\\Windows';
  const programData = process.env.ProgramData ?? 'C:\\ProgramData';
  const programFiles = process.env.ProgramFiles ?? 'C:\\Program Files';
  return {
    explicit,
    regQuery: () => {
      if (!windows) return '';
      const r = spawnSync(join(system, 'System32', 'reg.exe'), ['query', 'HKLM\\SOFTWARE\\EpicGames\\Unreal Engine', '/s'], { encoding: 'latin1', windowsHide: true, timeout: 10_000 });
      return r.status === 0 ? r.stdout : '';
    },
    launcherDat: () => {
      const file = join(programData, 'Epic', 'UnrealEngineLauncher', 'LauncherInstalled.dat');
      return existsSync(file) ? readFileSync(file, 'utf8') : '';
    },
    scanRoots: windows ? [join(programFiles, 'Epic Games')] : [],
    exists: existsSync,
    read: (p) => readFileSync(p, 'utf8'),
    list: (dir) => readdirSync(dir),
  };
}
