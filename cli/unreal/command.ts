import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { detectEngines, ENGINE_FILES, minorLabel, systemDetectDeps, versionLabel, type DetectDeps, type EngineCandidate, type EngineVersion } from './detect.ts';
import { automationPassed, option, parseAutomationIndex, parseTimerStatistics, quoteArg, sanitize, summarizeBuild } from './report.ts';
import { runTool, type ToolRequest, type ToolResult } from './run.ts';
import { findBundledDotnet, inspectToolchain, systemToolchainDeps, type ToolchainDeps } from './toolchain.ts';
import { prepareWorkspace, PROBE, PROJECT, uprojectPath, workspaceDir, WorkspaceError } from './workspace.ts';

/**
 * Cerne Unreal Bridge: detecta a engine instalada, prepara o projeto educacional numa pasta só da Cerne, compila o
 * módulo com o UnrealBuildTool, roda os testes de automação no editor sem janela e grava um trace lido pelo Unreal
 * Insights. Tudo de verdade, na engine desta máquina; o que não existe aqui sai como BLOQUEADO, nunca como aprovado.
 */

interface Io {
  out(line: string): void;
  err(line: string): void;
}

export const UNREAL_EXIT = { ok: 0, failed: 1, invalid: 2, blocked: 3, untrusted: 4 } as const;

/** Os testes do projeto educacional. Um teste a menos no relatório é reprovação, não omissão. */
export const BRIDGE_TESTS = ['Cerne.Bridge.Math.ViewCone', 'Cerne.Bridge.Math.Side', 'Cerne.Bridge.Actor.Components', 'Cerne.Bridge.Npc.Flow', 'Cerne.Bridge.Npc.Crowd'];
/** Chamadas de `ACerneGuard::Think` feitas pelos testes: 4 em Npc.Flow e 64 × 100 em Npc.Crowd. */
export const EXPECTED_THINK_EVENTS = 4 + 64 * 100;
export const THINK_TIMER = 'CerneGuard_Think';

export class UnrealError extends Error {
  exit: number;
  constructor(message: string, exit: number) {
    super(message);
    this.exit = exit;
  }
}

export interface UnrealDeps {
  detect: DetectDeps;
  toolchain: ToolchainDeps;
  /** Pasta da Cerne para projetos da ponte (uma subpasta por versão da engine). */
  workspaceBase: string;
  /** `unreal/CerneBridge` do repositório. */
  template: string;
  baselineMinor: string;
  run: (request: ToolRequest) => Promise<ToolResult>;
  now: () => Date;
}

export function defaultUnrealDeps(root: string, explicit: string | undefined, baselineMinor: string): UnrealDeps {
  const local = process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local');
  return {
    detect: systemDetectDeps(explicit),
    toolchain: systemToolchainDeps(),
    workspaceBase: join(local, 'Cerne', 'unreal'),
    template: join(root, 'unreal', PROJECT),
    baselineMinor,
    run: runTool,
    now: () => new Date(),
  };
}

/** A engine pedida (`--engine`), ou a da baseline, ou a mais nova completa. Uma versão diferente da baseline é dita. */
export function chooseEngine(candidates: EngineCandidate[], baselineMinor: string, explicit?: string): { engine: EngineCandidate & { version: EngineVersion }; matchesBaseline: boolean; baselineInstalled: boolean } {
  const usable = candidates.filter((c): c is EngineCandidate & { version: EngineVersion } => c.status === 'ok' && c.version !== undefined);
  const pick = explicit ? usable.find((c) => c.sources.includes('explicita')) : (usable.find((c) => minorLabel(c.version) === baselineMinor) ?? usable[0]);
  if (!pick) {
    const why = explicit ? `--engine ${explicit} não é uma instalação completa da Unreal Engine.` : 'Nenhuma instalação completa da Unreal Engine foi encontrada.';
    throw new UnrealError(`BLOQUEADO: ${why} A Cerne não instala nem baixa a engine.`, UNREAL_EXIT.blocked);
  }
  return { engine: pick, matchesBaseline: minorLabel(pick.version) === baselineMinor, baselineInstalled: usable.some((c) => minorLabel(c.version) === baselineMinor) };
}

/** O aviso de que se usa uma versão fora da baseline; só diz que a baseline falta quando ela falta mesmo. */
export const otherVersionNotice = (version: EngineVersion, baselineMinor: string, baselineInstalled: boolean) =>
  `Usando UE ${versionLabel(version)}; a baseline da Cerne é a ${baselineMinor}${baselineInstalled ? '' : ' (não instalada)'}. O resultado vale para ${minorLabel(version)}.`;

const describe = (c: EngineCandidate) =>
  `${c.status === 'ok' && c.version ? `UE ${versionLabel(c.version)} (CL ${c.version.changelist})` : c.status === 'ausente' ? 'pasta inexistente' : `incompleta: falta ${c.missing.join(', ')}`} · ${c.root} · fonte: ${c.sources.join(', ')}${c.status === 'ok' ? ` · Insights: ${c.insights ? 'sim' : 'não'}` : ''}`;

export function unrealDetect(deps: UnrealDeps, io: Io): number {
  const candidates = detectEngines(deps.detect);
  if (!candidates.length) {
    io.out('Nenhuma instalação da Unreal Engine encontrada (registro, Launcher e pasta Epic Games).');
    return UNREAL_EXIT.blocked;
  }
  for (const c of candidates) io.out(`${c.status === 'ok' ? '[ok]' : '[--]'} ${describe(c)}`);
  const ok = candidates.filter((c) => c.status === 'ok' && c.version);
  if (!ok.some((c) => c.version && minorLabel(c.version) === deps.baselineMinor)) io.out(`A baseline da Cerne é a ${deps.baselineMinor}, que não está instalada: evidências daqui valem para a versão usada, não para a baseline.`);
  return ok.length ? UNREAL_EXIT.ok : UNREAL_EXIT.blocked;
}

export function unrealDoctor(deps: UnrealDeps, explicit: string | undefined, io: Io): number {
  const { engine, matchesBaseline } = chooseEngine(detectEngines(deps.detect), deps.baselineMinor, explicit);
  io.out(`Engine: ${describe(engine)}`);
  if (!matchesBaseline) io.out(`  Diferente da baseline ${deps.baselineMinor}: o que for verificado aqui vale para ${minorLabel(engine.version)}.`);
  const tc = inspectToolchain(engine.root, deps.toolchain);
  if (!tc.rules) io.out(`  ${ENGINE_FILES.sdkConfig} ausente ou ilegível: sem as regras da engine para o toolchain.`);
  else io.out(`  Regras da engine: MSVC mínimo ${tc.rules.minimumMsvc}; banidas ${tc.rules.bannedMsvc.map((r) => r.join('–')).join(', ') || 'nenhuma'}; Windows SDK mínimo ${tc.rules.minimumWindowsSdk}`);
  for (const m of tc.msvc) io.out(`  MSVC ${m.version}${m.compiler ? ` · cl ${m.compiler}` : ''} (${m.product}): ${m.verdict}${m.registered ? '' : ' · não registrada na API de Setup'}`);
  if (tc.msvc.length) io.out('  (Faixas de Windows_SDK.json: banimento e mínimo pela versão do cl.exe, preferência pela pasta. Qual instalação usar quem decide é o UnrealBuildTool, e o log da compilação diz qual foi.)');
  if (!tc.msvc.length) io.out('  Nenhum MSVC encontrado (vswhere).');
  const sdks = tc.windowsSdks.filter((s) => s.ok);
  io.out(`  Windows SDK aceitos: ${sdks.map((s) => s.version).join(', ') || 'nenhum'}`);
  const accepted = tc.msvc.filter((m) => m.verdict === 'preferida' || m.verdict === 'suportada');
  const usable = accepted.some((m) => m.registered) && sdks.length > 0;
  if (accepted.length && !accepted.some((m) => m.registered))
    io.out('  Nenhuma dessas instalações está registrada na API de Setup do Visual Studio (o vswhere não lista nenhuma). O UnrealBuildTool só procura por essa API: sem o registro, ele responde "No Visual C++ installation was found". Reparar o registro é feito pelo Visual Studio Installer, fora da Cerne.');
  const dir = workspaceDir(deps.workspaceBase, engine.version);
  io.out(`Projeto da ponte: ${existsSync(uprojectPath(dir)) ? dir : `ainda não criado (${dir})`}`);
  io.out('Capacidades:');
  io.out(`  compilar módulo C++ ............ ${usable ? 'disponível' : 'BLOQUEADO (nenhum MSVC aceito pela engine e visível ao UnrealBuildTool, ou sem Windows SDK)'}`);
  io.out(`  testes do módulo (Cerne.Bridge)  ${usable ? 'disponível (UnrealEditor-Cmd, -nullrhi)' : 'BLOQUEADO (dependem da compilação)'}`);
  io.out(`  trace do módulo + Insights ..... ${usable && engine.insights ? 'disponível (canais cpu,frame; exportação sem janela)' : 'BLOQUEADO (dependem da compilação)'}`);
  io.out(`  sonda sem compilação ........... ${engine.insights ? 'disponível: `unreal probe` (automação da engine, trace e Insights num projeto só de conteúdo)' : 'automação disponível; Insights ausente'}`);
  io.out('  GPU, memória, rede, Mass ....... não cobertos pela ponte (editor sem RHI)');
  return usable ? UNREAL_EXIT.ok : UNREAL_EXIT.blocked;
}

interface Prepared {
  engine: EngineCandidate & { version: EngineVersion };
  matchesBaseline: boolean;
  dir: string;
  uproject: string;
  runDir: string;
  paths: Record<string, string>;
}

async function prepare(deps: UnrealDeps, explicit: string | undefined, label: string, io: Io, project = PROJECT, template = deps.template): Promise<Prepared> {
  const { engine, matchesBaseline, baselineInstalled } = chooseEngine(detectEngines(deps.detect), deps.baselineMinor, explicit);
  if (!matchesBaseline) io.out(otherVersionNotice(engine.version, deps.baselineMinor, baselineInstalled));
  let ws: Awaited<ReturnType<typeof prepareWorkspace>>;
  try {
    ws = await prepareWorkspace(template, deps.workspaceBase, engine.version, project);
  } catch (err) {
    if (err instanceof WorkspaceError) throw new UnrealError(err.message, UNREAL_EXIT.invalid);
    throw err;
  }
  io.out(`Projeto: ${ws.dir} (${ws.outcome}, ${ws.files} arquivos do modelo)`);
  const stamp = deps.now().toISOString().replace(/[:.]/g, '-');
  const runDir = join(ws.dir, 'Saved', 'Cerne', `${label}-${stamp}`);
  await mkdir(runDir, { recursive: true });
  return { engine, matchesBaseline, dir: ws.dir, uproject: uprojectPath(ws.dir, project), runDir, paths: { PROJETO: ws.dir, ENGINE: engine.root, HOME: homedir(), LOCALAPPDATA: process.env.LOCALAPPDATA ?? '' } };
}

/** O UnrealBuildTool roda como o `Build.bat` da engine o roda: pelo .NET que vem com ela, sem o do sistema. */
function ubtCommand(engineRoot: string, deps: ToolchainDeps): { command: string; prefix: string[]; env: NodeJS.ProcessEnv; cwd: string } {
  const { base, dir: dotnetDir } = findBundledDotnet(engineRoot, process.arch, deps);
  if (!dotnetDir) throw new UnrealError(`BLOQUEADO: o .NET da engine não está em ${base}.`, UNREAL_EXIT.blocked);
  const ubtDll = join(engineRoot, 'Engine', 'Binaries', 'DotNET', 'UnrealBuildTool', 'UnrealBuildTool.dll');
  return {
    command: join(dotnetDir, 'dotnet.exe'),
    prefix: [quoteArg(ubtDll)],
    env: { ...process.env, DOTNET_ROOT: dotnetDir, DOTNET_MULTILEVEL_LOOKUP: '0', DOTNET_ROLL_FORWARD: 'LatestMajor', PATH: `${dotnetDir};${process.env.PATH ?? ''}` },
    cwd: join(engineRoot, 'Engine', 'Source'),
  };
}

const progress = (io: Io) => (line: string) => {
  if (/\bwarning (C|LNK)\d{4}\b|\berror (C|LNK)\d{4}\b|^\[\d+\/\d+\]|Result:|Total execution time|Test Completed|Automation Test|Error:/.test(line)) io.out(`  ${line.trim()}`);
};

async function writeEvidence(file: string | undefined, prepared: Prepared, data: Record<string, unknown>, io: Io): Promise<void> {
  const body = {
    format: 'cerne-unreal-evidence',
    version: 1,
    engine: { version: versionLabel(prepared.engine.version), changelist: prepared.engine.version.changelist, branch: prepared.engine.version.branch, matchesBaseline: prepared.matchesBaseline },
    host: { platform: process.platform, arch: process.arch },
    ...data,
  };
  const text = sanitize(`${JSON.stringify(body, null, 2)}\n`, prepared.paths);
  await writeFile(join(prepared.runDir, 'evidence.json'), text);
  if (file) {
    await writeFile(resolve(file), text);
    io.out(`Evidência (caminhos substituídos por marcadores): ${resolve(file)}`);
  }
}

async function build(prepared: Prepared, deps: UnrealDeps, io: Io, signal?: AbortSignal) {
  const ubt = ubtCommand(prepared.engine.root, deps.toolchain);
  io.out('Compilando CerneBridgeEditor Win64 Development com o UnrealBuildTool…');
  const result = await deps.run({
    command: ubt.command,
    args: [...ubt.prefix, `${PROJECT}Editor`, 'Win64', 'Development', option('-Project', prepared.uproject), '-WaitMutex', '-NoHotReloadFromIDE'],
    cwd: ubt.cwd,
    env: ubt.env,
    logFile: join(prepared.runDir, 'build.log'),
    timeoutMs: 60 * 60_000,
    signal,
    onLine: progress(io),
  });
  const summary = summarizeBuild(result.output);
  const ok = result.exitCode === 0 && !result.timedOut && !result.cancelled && summary.errors.length === 0;
  return { ok, result, summary };
}

export async function unrealBuild(deps: UnrealDeps, options: { engine?: string; trusted: boolean; out?: string }, io: Io, signal?: AbortSignal): Promise<number> {
  if (!options.trusted) throw new UnrealError('A compilação roda o UnrealBuildTool e o compilador na sua máquina, sem isolamento: confirme com --trust-host-code.', UNREAL_EXIT.untrusted);
  const prepared = await prepare(deps, options.engine, 'build', io);
  const { ok, result, summary } = await build(prepared, deps, io, signal);
  if (summary.blocked) {
    io.out(`BLOQUEADO pelo ambiente, não pelo código: ${summary.blocked}`);
    io.out('  Rode `unreal doctor`: o UnrealBuildTool só acha o Visual Studio pela API de Setup. Nada foi compilado.');
    await writeEvidence(options.out, prepared, { kind: 'build', ok: false, blocked: summary.blocked, exitCode: result.exitCode, durationMs: result.durationMs, errors: summary.errors }, io);
    return UNREAL_EXIT.blocked;
  }
  io.out(ok ? `Compilação aprovada em ${(result.durationMs / 1000).toFixed(1)} s · ${summary.warnings.length} warning(s)` : `Compilação reprovada (código ${result.exitCode}${result.timedOut ? ', tempo esgotado' : ''}${result.cancelled ? ', cancelada' : ''}) · ${summary.errors.length} erro(s)`);
  for (const e of summary.errors.slice(0, 20)) io.out(`  ${sanitize(e, prepared.paths)}`);
  await writeEvidence(options.out, prepared, { kind: 'build', ok, exitCode: result.exitCode, durationMs: result.durationMs, toolchain: summary.toolchain, upToDate: summary.upToDate, warnings: summary.warnings, errors: summary.errors, log: 'Saved/Cerne/<execução>/build.log (fica na máquina)' }, io);
  return ok ? UNREAL_EXIT.ok : UNREAL_EXIT.failed;
}

const moduleBinary = (dir: string) => join(dir, 'Binaries', 'Win64', `UnrealEditor-${PROJECT}.dll`);

async function automation(prepared: Prepared, deps: UnrealDeps, filter: string, expected: string[], trace: string | undefined, io: Io, signal?: AbortSignal) {
  const editor = join(prepared.engine.root, ENGINE_FILES.editorCmd);
  const reportDir = join(prepared.runDir, 'automation');
  await mkdir(reportDir, { recursive: true });
  io.out(`Rodando ${expected.length} teste(s) de automação (${filter}) no editor sem janela${trace ? ', com trace' : ''}…`);
  const result = await deps.run({
    command: editor,
    args: [
      quoteArg(prepared.uproject),
      option('-ExecCmds', `Automation RunTests ${filter};Quit`),
      '-unattended',
      '-nullrhi',
      '-nosplash',
      '-nosound',
      '-nopause',
      '-stdout',
      '-FullStdOutLogOutput',
      option('-ReportExportPath', reportDir),
      ...(trace ? ['-trace=cpu,frame', option('-tracefile', trace)] : []),
    ],
    cwd: prepared.dir,
    env: { ...process.env },
    logFile: join(prepared.runDir, 'editor.log'),
    timeoutMs: 30 * 60_000,
    signal,
    onLine: progress(io),
  });
  const indexFile = join(reportDir, 'index.json');
  const summary = existsSync(indexFile) ? parseAutomationIndex(await readFile(indexFile, 'utf8')) : null;
  const verdict = summary ? automationPassed(summary, expected) : { ok: false, problems: ['index.json não foi gerado'] };
  return { result, summary, verdict: { ok: verdict.ok && result.exitCode === 0 && !result.timedOut && !result.cancelled, problems: verdict.problems } };
}

export async function unrealTest(deps: UnrealDeps, options: { engine?: string; trusted: boolean; out?: string }, io: Io, signal?: AbortSignal): Promise<number> {
  if (!options.trusted) throw new UnrealError('Os testes rodam o editor da Unreal e o módulo compilado na sua máquina, sem isolamento: confirme com --trust-host-code.', UNREAL_EXIT.untrusted);
  const prepared = await prepare(deps, options.engine, 'test', io);
  if (!existsSync(moduleBinary(prepared.dir))) throw new UnrealError('O módulo ainda não foi compilado: rode `unreal build --trust-host-code` antes.', UNREAL_EXIT.invalid);
  const { result, summary, verdict } = await automation(prepared, deps, 'Cerne.Bridge', BRIDGE_TESTS, undefined, io, signal);
  for (const t of summary?.tests ?? []) io.out(`  [${t.state === 'Success' ? 'ok' : '--'}] ${t.path}${t.messages.length ? ` — ${t.messages.join(' | ')}` : ''}`);
  for (const p of verdict.problems) io.out(`  ${p}`);
  io.out(verdict.ok ? `Testes aprovados: ${summary?.succeeded ?? 0} de ${BRIDGE_TESTS.length}` : `Testes reprovados (editor saiu com ${result.exitCode}).`);
  await writeEvidence(options.out, prepared, { kind: 'automation', ok: verdict.ok, exitCode: result.exitCode, durationMs: result.durationMs, expected: BRIDGE_TESTS, summary, problems: verdict.problems }, io);
  return verdict.ok ? UNREAL_EXIT.ok : UNREAL_EXIT.failed;
}

/** Analisa um .utrace no Unreal Insights sem janela e exporta as estatísticas por timer em CSV. */
async function insightsExport(prepared: Prepared, deps: UnrealDeps, traceFile: string, csv: string, timers: string | undefined, signal?: AbortSignal) {
  // O comando de exportação vai dentro de -ExecOnAnalysisCompleteCmd="…": o caminho não pode ter espaço.
  if (/\s/.test(csv)) throw new UnrealError(`O caminho do projeto tem espaço (${prepared.dir}); a exportação do Insights não aceita aspas dentro do comando.`, UNREAL_EXIT.blocked);
  const result = await deps.run({
    command: join(prepared.engine.root, ENGINE_FILES.insights),
    args: [option('-OpenTraceFile', traceFile), '-AutoQuit', '-NoUI', option('-ExecOnAnalysisCompleteCmd', `TimingInsights.ExportTimerStatistics ${csv}${timers ? ` -timers=${timers}` : ''}`), option('-ABSLOG', join(prepared.runDir, 'insights.log'))],
    cwd: prepared.runDir,
    env: { ...process.env },
    logFile: join(prepared.runDir, 'insights-stdout.log'),
    timeoutMs: 15 * 60_000,
    signal,
  });
  const stats = existsSync(csv) ? parseTimerStatistics(await readFile(csv, 'utf8')) : { columns: [], rows: [] };
  return { result, stats };
}

/** Testes da própria engine (presentes no editor Development) que a sonda roda: rápidos, sem mundo e sem RHI. */
export const PROBE_FILTER = 'System.Core.Math.Evaluate';
export const PROBE_TESTS = ['Valid Expressions', 'Valid Expressions With Whitespaces', 'Valid Grouped Expressions', 'Invalid Expressions'].map((t) => `${PROBE_FILTER}.${t}`);

/**
 * Sonda sem compilação: um projeto só de conteúdo, os testes de automação da engine com trace, e o Insights lendo o trace.
 * Verifica a cadeia editor → automação → relatório → trace → Insights → CSV nesta máquina, independente do compilador.
 * Não verifica o código da Cerne: isso é `build`, `test` e `trace`.
 */
export async function unrealProbe(deps: UnrealDeps, options: { engine?: string; trusted: boolean; out?: string }, io: Io, signal?: AbortSignal): Promise<number> {
  if (!options.trusted) throw new UnrealError('A sonda roda o editor da Unreal e o Unreal Insights na sua máquina, sem isolamento: confirme com --trust-host-code.', UNREAL_EXIT.untrusted);
  const prepared = await prepare(deps, options.engine, 'probe', io, PROBE, join(deps.template, '..', PROBE));
  const traceFile = join(prepared.runDir, 'probe.utrace');
  const { result: run, summary, verdict } = await automation(prepared, deps, PROBE_FILTER, PROBE_TESTS, prepared.engine.insights ? traceFile : undefined, io, signal);
  for (const t of summary?.tests ?? []) io.out(`  [${t.state === 'Success' ? 'ok' : '--'}] ${t.path}`);
  for (const p of verdict.problems) io.out(`  ${p}`);
  const traced = existsSync(traceFile);
  let insights: { exit: number | null; columns: string[]; timers: number } | null = null;
  if (verdict.ok && traced) {
    io.out('Analisando o trace no Unreal Insights (sem janela)…');
    const { result, stats } = await insightsExport(prepared, deps, traceFile, join(prepared.runDir, 'timer-statistics.csv'), undefined, signal);
    insights = { exit: result.exitCode, columns: stats.columns, timers: stats.rows.length };
    io.out(`Insights: código ${result.exitCode}; ${stats.rows.length} timer(s) exportado(s); colunas: ${stats.columns.join(', ') || 'nenhuma'}`);
  }
  const ok = verdict.ok && traced && insights !== null && insights.exit === 0 && insights.timers > 0;
  io.out(ok ? 'Sonda aprovada: automação, relatório, trace e Insights funcionam nesta máquina.' : `Sonda reprovada (editor saiu com ${run.exitCode}; trace ${traced ? 'gravado' : 'não gravado'}).`);
  await writeEvidence(options.out, prepared, { kind: 'probe', ok, exitCode: run.exitCode, durationMs: run.durationMs, filter: PROBE_FILTER, expected: PROBE_TESTS, summary, problems: verdict.problems, traceWritten: traced, insights, note: 'Testes da engine num projeto sem módulo: verifica a cadeia de ferramentas, não o código da Cerne.' }, io);
  return ok ? UNREAL_EXIT.ok : UNREAL_EXIT.failed;
}

export async function unrealTrace(deps: UnrealDeps, options: { engine?: string; trusted: boolean; out?: string }, io: Io, signal?: AbortSignal): Promise<number> {
  if (!options.trusted) throw new UnrealError('O trace roda o editor da Unreal e o Unreal Insights na sua máquina, sem isolamento: confirme com --trust-host-code.', UNREAL_EXIT.untrusted);
  const prepared = await prepare(deps, options.engine, 'trace', io);
  if (!prepared.engine.insights) throw new UnrealError(`BLOQUEADO: ${ENGINE_FILES.insights} não existe nesta instalação.`, UNREAL_EXIT.blocked);
  if (!existsSync(moduleBinary(prepared.dir))) throw new UnrealError('O módulo ainda não foi compilado: rode `unreal build --trust-host-code` antes.', UNREAL_EXIT.invalid);
  const traceFile = join(prepared.runDir, 'cerne-bridge.utrace');
  const csv = join(prepared.runDir, 'timer-statistics.csv');
  const { result: run, verdict } = await automation(prepared, deps, 'Cerne.Bridge', BRIDGE_TESTS, traceFile, io, signal);
  if (!verdict.ok || !existsSync(traceFile)) {
    io.out(`Os testes com trace não passaram ou o arquivo .utrace não foi gravado: ${verdict.problems.join('; ') || `código ${run.exitCode}`}`);
    await writeEvidence(options.out, prepared, { kind: 'trace', ok: false, stage: 'automation', exitCode: run.exitCode, problems: verdict.problems, traceWritten: existsSync(traceFile) }, io);
    return UNREAL_EXIT.failed;
  }
  io.out('Analisando o trace no Unreal Insights (sem janela)…');
  const { result: insights, stats } = await insightsExport(prepared, deps, traceFile, csv, THINK_TIMER, signal);
  const nameColumn = stats.columns.find((c) => /^(Name|TimerName)$/i.test(c));
  const countColumn = stats.columns.find((c) => /^Count$/i.test(c));
  const row = nameColumn ? stats.rows.find((r) => r[nameColumn] === THINK_TIMER) : undefined;
  const count = row && countColumn ? Number(row[countColumn]) : undefined;
  const ok = insights.exitCode === 0 && count === EXPECTED_THINK_EVENTS;
  io.out(row ? `${THINK_TIMER}: ${count} evento(s) no trace; esperados ${EXPECTED_THINK_EVENTS} (chamadas feitas pelos testes).` : `${THINK_TIMER} não apareceu na exportação (colunas: ${stats.columns.join(', ') || 'nenhuma'}).`);
  if (row) io.out(`  Linha exportada, como o Insights a gravou: ${JSON.stringify(row)}`);
  await writeEvidence(options.out, prepared, { kind: 'trace', ok, channels: ['cpu', 'frame'], insightsExit: insights.exitCode, expectedEvents: EXPECTED_THINK_EVENTS, columns: stats.columns, row: row ?? null, note: 'Uma execução no editor sem RHI; os tempos da linha são desta máquina, não um benchmark.' }, io);
  return ok ? UNREAL_EXIT.ok : UNREAL_EXIT.failed;
}
