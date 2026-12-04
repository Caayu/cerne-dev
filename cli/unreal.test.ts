import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { chooseEngine, otherVersionNotice, UnrealError } from './unreal/command.ts';
import { detectEngines, parseBuildVersion, parseLauncherInstalled, parseRegQuery, type DetectDeps } from './unreal/detect.ts';
import { automationPassed, option, parseAutomationIndex, parseTimerStatistics, quoteArg, sanitize, summarizeBuild } from './unreal/report.ts';
import { classifyMsvc, compareVersions, findBundledDotnet, inspectToolchain, parsePeProductVersion, parseSdkRules, stripJsonComments } from './unreal/toolchain.ts';
import { MARKER, prepareWorkspace, templateFiles } from './unreal/workspace.ts';

/** A ponte com a Unreal sem a Unreal: as partes puras, com entradas no formato que a engine produz. */

const BUILD_VERSION = JSON.stringify({ MajorVersion: 5, MinorVersion: 4, PatchVersion: 4, Changelist: 35576357, CompatibleChangelist: 33043543, IsLicenseeVersion: 0, IsPromotedBuild: 1, BranchName: '++UE5+Release-5.4' });

describe('detecção', () => {
  it('lê Build.version e recusa o que não tem número', () => {
    expect(parseBuildVersion(BUILD_VERSION)).toEqual({ major: 5, minor: 4, patch: 4, changelist: 35576357, branch: '++UE5+Release-5.4' });
    expect(parseBuildVersion('{"MajorVersion":5}')).toBeNull();
    expect(parseBuildVersion('não é json')).toBeNull();
  });

  it('lê a saída do reg.exe por chave de versão, ignorando o valor da raiz', () => {
    const text = ['', 'HKEY_LOCAL_MACHINE\\SOFTWARE\\EpicGames\\Unreal Engine', '    INSTALLDIR    REG_SZ    C:\\Program Files\\Epic Games\\', '', 'HKEY_LOCAL_MACHINE\\SOFTWARE\\EpicGames\\Unreal Engine\\5.3', '    InstalledDirectory    REG_SZ    C:\\Program Files\\Epic Games\\UE_5.3', ''].join('\r\n');
    expect(parseRegQuery(text)).toEqual([{ key: '5.3', dir: 'C:\\Program Files\\Epic Games\\UE_5.3' }]);
  });

  it('lê do Launcher só as engines', () => {
    const dat = JSON.stringify({ InstallationList: [{ InstallLocation: 'D:\\UE_5.8', AppName: 'UE_5.8' }, { InstallLocation: 'D:\\Fab\\Algo', AppName: 'AlgumPlugin' }] });
    expect(parseLauncherInstalled(dat)).toEqual(['D:\\UE_5.8']);
    expect(parseLauncherInstalled('')).toEqual([]);
  });

  it('junta as fontes, marca registro antigo como ausente e instalação sem binários como incompleta', () => {
    const files = new Set(['C:/E/UE_5.4', 'C:/E/UE_5.4/Engine/Build/Build.version', 'C:/E/UE_5.4/Engine/Binaries/Win64/UnrealEditor-Cmd.exe', 'C:/E/UE_5.4/Engine/Binaries/DotNET/UnrealBuildTool/UnrealBuildTool.exe', 'C:/E', 'C:/E/UE_5.5', 'C:/E/UE_5.5/Engine/Build/Build.version']);
    const key = (p: string) => p.replace(/\\/g, '/').replace(/^[a-z]:/i, (d) => d.toUpperCase());
    const deps: DetectDeps = {
      regQuery: () => 'HKEY_LOCAL_MACHINE\\SOFTWARE\\EpicGames\\Unreal Engine\\5.3\n    InstalledDirectory    REG_SZ    C:\\E\\UE_5.3\nHKEY_LOCAL_MACHINE\\SOFTWARE\\EpicGames\\Unreal Engine\\5.4\n    InstalledDirectory    REG_SZ    C:\\E\\UE_5.4\\\n',
      launcherDat: () => '',
      scanRoots: ['C:\\E'],
      exists: (p) => files.has(key(p)),
      read: (p) => (key(p).includes('UE_5.5') ? BUILD_VERSION.replace('"MinorVersion":4', '"MinorVersion":5') : BUILD_VERSION),
      list: () => ['UE_5.4', 'UE_5.5', 'Launcher'],
    };
    const found = detectEngines(deps);
    const byDir = Object.fromEntries(found.map((c) => [key(c.root).split('/').pop(), c]));
    expect(byDir['UE_5.4']).toMatchObject({ status: 'ok', sources: ['registro', 'pasta'], insights: false });
    expect(byDir['UE_5.3']).toMatchObject({ status: 'ausente' });
    expect(byDir['UE_5.5'].status).toBe('incompleta');
    expect(byDir['UE_5.5'].missing).toContain('Engine/Binaries/Win64/UnrealEditor-Cmd.exe');
  });
});

describe('escolha da engine', () => {
  const ok = (minor: number, sources: ('pasta' | 'explicita')[] = ['pasta']) => ({ root: `C:\\UE_5.${minor}`, sources, status: 'ok' as const, version: { major: 5, minor, patch: 0, changelist: 1, branch: '' }, missing: [], insights: true });
  it('prefere a baseline; sem ela, a mais nova, e diz que não é a baseline', () => {
    expect(chooseEngine([ok(5), ok(8), ok(4)], '5.8').engine.root).toBe('C:\\UE_5.8');
    const r = chooseEngine([ok(5), ok(4)], '5.8');
    expect(r).toMatchObject({ engine: { root: 'C:\\UE_5.5' }, matchesBaseline: false });
  });
  it('--engine manda, e uma pasta que não é engine bloqueia em vez de cair em outra', () => {
    expect(chooseEngine([ok(8), ok(4, ['explicita'])], '5.8', 'C:\\UE_5.4').engine.root).toBe('C:\\UE_5.4');
    expect(() => chooseEngine([ok(8)], '5.8', 'C:\\outra')).toThrow(UnrealError);
    expect(() => chooseEngine([], '5.8')).toThrow(/BLOQUEADO/);
  });
  it('só diz que a baseline não está instalada quando ela falta mesmo', () => {
    const forced = chooseEngine([ok(8), ok(4, ['explicita'])], '5.8', 'C:\\UE_5.4');
    expect(forced).toMatchObject({ matchesBaseline: false, baselineInstalled: true });
    expect(otherVersionNotice(forced.engine.version, '5.8', forced.baselineInstalled)).not.toMatch(/não instalada/);
    const missing = chooseEngine([ok(4)], '5.8');
    expect(missing.baselineInstalled).toBe(false);
    expect(otherVersionNotice(missing.engine.version, '5.8', missing.baselineInstalled)).toMatch(/5\.8 \(não instalada\)/);
  });
});

describe('.NET que vem com a engine', () => {
  const root = join('C:', 'UE');
  const base = join(root, 'Engine', 'Binaries', 'ThirdParty', 'DotNet');
  const layout = (...hosts: [string, string][]) => {
    const files = new Set([base, ...hosts.map(([version, host]) => join(base, version, host, 'dotnet.exe'))]);
    return { exists: (p: string) => files.has(p), list: () => ['NET SDK.tps', ...hosts.map(([version]) => version)] };
  };

  it('acha o formato da 5.4 e o da 5.8', () => {
    expect(findBundledDotnet(root, 'x64', layout(['6.0.302', 'windows'])).dir).toBe(join(base, '6.0.302', 'windows'));
    expect(findBundledDotnet(root, 'x64', layout(['10.0', 'win-x64'])).dir).toBe(join(base, '10.0', 'win-x64'));
  });
  it('com mais de uma versão usa a maior que serve à arquitetura; sem nenhuma, não inventa caminho', () => {
    expect(findBundledDotnet(root, 'x64', layout(['8.0.300', 'win-x64'], ['10.0', 'win-x64'])).dir).toBe(join(base, '10.0', 'win-x64'));
    expect(findBundledDotnet(root, 'arm64', layout(['10.0', 'win-x64'])).dir).toBeUndefined();
    expect(findBundledDotnet(root, 'x64', { exists: () => false, list: () => [] })).toEqual({ base, dir: undefined });
  });
});

describe('toolchain', () => {
  const SDK = `{
    "MinVersion": "10.0.18362.0",
    // comentário com "aspas" e uma URL: https://exemplo
    "PreferredVisualCppVersions": [
      "14.38.33130-14.38.99999", // VS2022 17.8.x
      "14.34.31933-14.34.99999" // VS2022 17.4.x
    ],
    "BannedVisualCppVersions": [
      "14.39.33519-14.39.99999" // ICE
    ],
    "MinimumVisualCppVersion": "14.34.31933"
  }`;
  it('lê o JSON com comentários da Epic', () => {
    expect(() => JSON.parse(stripJsonComments(SDK))).not.toThrow();
    expect(stripJsonComments('{"a": "x // y"}')).toBe('{"a": "x // y"}');
    expect(parseSdkRules(SDK)).toMatchObject({ minimumMsvc: '14.34.31933', minimumWindowsSdk: '10.0.18362.0', bannedMsvc: [['14.39.33519', '14.39.99999']] });
  });
  it('classifica como a engine classifica', () => {
    const rules = parseSdkRules(SDK)!;
    expect(classifyMsvc('14.38.33135', rules)).toBe('preferida');
    expect(classifyMsvc('14.44.35207', rules)).toBe('suportada');
    expect(classifyMsvc('14.39.33523', rules)).toBe('banida');
    expect(classifyMsvc('14.29.30133', rules)).toBe('abaixo-do-minimo');
    expect(compareVersions('10.0.22621.0', '10.0.18362.0')).toBeGreaterThan(0);
  });

  /** Um executável de mentira só com o bloco `VS_FIXEDFILEINFO`; arquivo e produto diferentes, como no `cl.exe`. */
  const peWithVersion = (major: number, minor: number, build: number) => {
    const info = Buffer.alloc(24);
    [0xfeef04bd, 0x00010000, (19 << 16) | minor, (build << 16) | 0, (major << 16) | minor, (build << 16) | 0].forEach((v, i) => info.writeUInt32LE(v >>> 0, i * 4));
    return Buffer.concat([Buffer.from('MZ outros bytes'), info]);
  };

  it('lê a ProductVersion do executável, não a versão do arquivo', () => {
    expect(parsePeProductVersion(peWithVersion(14, 44, 35230))).toBe('14.44.35230');
    expect(parsePeProductVersion(Buffer.from('sem bloco de versão'))).toBeNull();
    expect(parsePeProductVersion(peWithVersion(0, 0, 0))).toBeNull();
  });

  it('bane pela versão do cl.exe e prefere pela pasta, como o UnrealBuildTool (valores reais da 5.8)', () => {
    const root = join('C:', 'VS');
    const dir = join(root, 'VC', 'Tools', 'MSVC');
    const compilers: Record<string, string | null | undefined> = {
      '14.44.35207': '14.44.35230', // pasta dentro da faixa banida, compilador já fora dela
      '14.50.35717': '14.50.35740',
      '14.43.34808': null, // ilegível: vale a pasta
      '14.30.0': undefined, // sem cl.exe: o UnrealBuildTool não vê
    };
    const sdk = `{
      "MinVersion": "10.0.19041.0",
      "MinimumVisualCppVersion": "14.38.33130",
      "PreferredVisualCppVersions": ["14.50.35717-14.50.99999", "14.44.35207-14.44.99999"],
      "BannedVisualCppVersions": ["14.50.0-14.50.35722", "14.44.0-14.44.35210", "14.40.0-14.43.99999"]
    }`;
    const report = inspectToolchain(join('C:', 'UE'), {
      vsInstalls: () => [{ path: root, product: 'VS', registered: true }],
      exists: (p) => p === dir || p.endsWith('Windows_SDK.json'),
      list: () => Object.keys(compilers),
      read: () => sdk,
      compilerVersion: (toolset) => compilers[Object.keys(compilers).find((v) => toolset === join(dir, v))!],
      windowsKitsInclude: join('C:', 'Kits'),
    });
    expect(report.msvc.map((m) => [m.version, m.compiler, m.verdict])).toEqual([
      ['14.44.35207', '14.44.35230', 'preferida'],
      ['14.50.35717', '14.50.35740', 'preferida'],
      ['14.43.34808', null, 'banida'],
    ]);
  });
});

describe('saídas da engine', () => {
  it('resume o log do UnrealBuildTool', () => {
    const log = ['Using Visual Studio 2022 14.44.35207 toolchain (C:\\VS\\VC\\Tools\\MSVC\\14.44.35207) and Windows 10.0.22621.0 SDK (C:\\Kits\\10).', '[1/4] Compile [x64] CerneGuard.cpp', 'C:\\P\\CerneGuard.cpp(12): warning C4996: algo obsoleto', 'C:\\P\\X.cpp(3): error C2065: identificador não declarado', 'Result: Failed (OtherCompilationError)'].join('\r\n');
    const s = summarizeBuild(log);
    expect(s.toolchain).toMatch(/14\.44\.35207/);
    expect(s.warnings).toHaveLength(1);
    expect(s.errors).toEqual(['C:\\P\\X.cpp(3): error C2065: identificador não declarado']);
    expect(summarizeBuild('Target is up to date\r\nResult: Succeeded').upToDate).toBe(true);
    expect(s.blocked).toBeUndefined();
  });

  it('sem Visual Studio visível ao UnrealBuildTool é BLOQUEIO do ambiente, não erro do código (saída real da 5.4)', () => {
    const log = ['Creating makefile for CerneBridgeEditor (no existing makefile)', 'No Visual C++ installation was found. Please download and install Visual Studio 2022 with C++ components.', 'Total execution time: 5.49 seconds', 'Visual Studio 2022 x64 must be installed in order to build this target.'].join('\r\n');
    const s = summarizeBuild(log);
    expect(s.blocked).toBe('No Visual C++ installation was found. Please download and install Visual Studio 2022 with C++ components. Visual Studio 2022 x64 must be installed in order to build this target.');
    expect(s.errors).toEqual([]);
  });

  it('lê o index.json da automação e exige todos os testes pedidos em Success', () => {
    const index = `\uFEFF${JSON.stringify({ succeeded: 1, succeededWithWarnings: 0, failed: 1, notRun: 0, tests: [{ testDisplayName: 'ViewCone', fullTestPath: 'Cerne.Bridge.Math.ViewCone', state: 'Success', entries: [], warnings: 0, errors: 0 }, { testDisplayName: 'Flow', fullTestPath: 'Cerne.Bridge.Npc.Flow', state: 'Fail', entries: [{ event: { type: 'Error', message: 'esperado Chase' } }, { event: { type: 'Info', message: 'x' } }], warnings: 0, errors: 1 }] })}`;
    const s = parseAutomationIndex(index)!;
    expect(s.tests[1].messages).toEqual(['Error: esperado Chase']);
    const v = automationPassed(s, ['Cerne.Bridge.Math.ViewCone', 'Cerne.Bridge.Npc.Flow', 'Cerne.Bridge.Npc.Crowd']);
    expect(v.ok).toBe(false);
    expect(v.problems).toEqual(['Cerne.Bridge.Npc.Flow: Fail — Error: esperado Chase', 'Cerne.Bridge.Npc.Crowd: não rodou']);
    expect(automationPassed(s, ['Cerne.Bridge.Math.ViewCone']).ok).toBe(false);
    expect(parseAutomationIndex('{}')).toBeNull();
  });

  it('lê o CSV do Insights pelo cabeçalho, com campos entre aspas', () => {
    const csv = 'Name,Count,"Incl, total"\r\nCerneGuard_Think,6404,0.5\r\n';
    expect(parseTimerStatistics(csv)).toEqual({ columns: ['Name', 'Count', 'Incl, total'], rows: [{ Name: 'CerneGuard_Think', Count: '6404', 'Incl, total': '0.5' }] });
  });

  it('troca caminhos pessoais por marcadores, nas três grafias', () => {
    const paths = { PROJETO: 'C:\\Users\\aluno\\AppData\\Local\\Cerne\\unreal\\5.4\\CerneBridge', HOME: 'C:\\Users\\aluno' };
    const text = 'C:\\Users\\aluno\\AppData\\Local\\Cerne\\unreal\\5.4\\CerneBridge\\x.cpp | c:/users/aluno/y | "C:\\\\Users\\\\aluno\\\\z"';
    expect(sanitize(text, paths)).toBe('<PROJETO>\\x.cpp | <HOME>/y | "<HOME>\\\\z"');
  });

  it('monta argumentos para a linha crua da engine e recusa aspas vindas de fora', () => {
    expect(option('-ExecCmds', 'Automation RunTests Cerne.Bridge;Quit')).toBe('-ExecCmds="Automation RunTests Cerne.Bridge;Quit"');
    expect(option('-tracefile', 'C:\\a\\b.utrace')).toBe('-tracefile=C:\\a\\b.utrace');
    expect(quoteArg('C:\\Program Files\\x.uproject')).toBe('"C:\\Program Files\\x.uproject"');
    expect(() => quoteArg('a" -x')).toThrow();
  });
});

describe('projeto da ponte', () => {
  let base: string;
  let template: string;
  const engine = { major: 5, minor: 4, patch: 4, changelist: 1, branch: '' };
  beforeEach(async () => {
    base = await mkdtemp(join(tmpdir(), 'cerne-unreal-'));
    template = join(base, 'modelo');
    await mkdir(join(template, 'Source'), { recursive: true });
    await writeFile(join(template, 'CerneBridge.uproject'), '{"EngineAssociation": "{{ENGINE}}"}');
    await writeFile(join(template, 'Source', 'A.cpp'), 'int a;');
  });
  afterEach(() => rm(base, { recursive: true, force: true }));

  it('cria com marcador e associação da engine usada; repetir não muda nada; mudar o modelo atualiza', async () => {
    const ws = join(base, 'ws');
    const first = await prepareWorkspace(template, ws, engine);
    expect(first.outcome).toBe('criado');
    expect(await readFile(join(first.dir, 'CerneBridge.uproject'), 'utf8')).toBe('{"EngineAssociation": "5.4"}');
    expect(existsSync(join(first.dir, MARKER))).toBe(true);
    expect((await prepareWorkspace(template, ws, engine)).outcome).toBe('sem-mudancas');
    await writeFile(join(template, 'Source', 'A.cpp'), 'int b;');
    expect((await prepareWorkspace(template, ws, engine)).outcome).toBe('atualizado');
    expect(await templateFiles(template)).toEqual(['CerneBridge.uproject', 'Source/A.cpp']);
  });

  it('uma pasta existente sem marcador nunca é tocada', async () => {
    const ws = join(base, 'ws');
    const dir = join(ws, '5.4', 'CerneBridge');
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, 'CerneBridge.uproject'), 'projeto pessoal');
    await expect(prepareWorkspace(template, ws, engine)).rejects.toThrow(/não foi criada pela Cerne/);
    expect(await readFile(join(dir, 'CerneBridge.uproject'), 'utf8')).toBe('projeto pessoal');
  });
});
