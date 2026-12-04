/**
 * Diagnóstico de capacidades: o que dá para medir NESTA máquina, com que ferramenta, e por que o resto não. Só observa:
 * não instala nada, não eleva privilégio e não altera configuração do sistema.
 */
import { existsSync, readdirSync } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';
import type { Capability } from '../../src/performance/contract.ts';
import { ask, askPowershell, detectMachine, type Detected } from './machine.ts';
import { canSampleStacks } from './profiler.ts';

/** O que foi observado; a tradução em estados é pura e testada. */
export interface Observed {
  platform: NodeJS.Platform;
  machine: Detected['machine'];
  sample: boolean;
  /** Versão do xctrace, ou null. */
  xctrace: string | null;
  dtrace: boolean;
  powermetrics: boolean;
  /** Ferramentas do Windows encontradas e se este processo está elevado. */
  windows: { wpr: boolean; wpa: boolean; xperf: boolean; vsdiagnostics: boolean; elevated: boolean } | null;
  perf: boolean;
  docker: boolean;
}

const onPath = (name: string): boolean => (process.env.PATH ?? process.env.Path ?? '').split(delimiter).some((d) => isAbsolute(d) && existsSync(join(d, name)));

function visualStudioHas(...parts: string[]): boolean {
  for (const root of [process.env.ProgramFiles, process.env['ProgramFiles(x86)']]) {
    if (!root) continue;
    const base = join(root, 'Microsoft Visual Studio');
    const list = (dir: string) => {
      try {
        return readdirSync(dir);
      } catch {
        return [];
      }
    };
    for (const v of list(base)) for (const e of list(join(base, v))) if (existsSync(join(base, v, e, ...parts))) return true;
  }
  return false;
}

export async function observe(): Promise<Observed> {
  const { machine } = await detectMachine();
  const base: Observed = { platform: process.platform, machine, sample: canSampleStacks(), xctrace: null, dtrace: false, powermetrics: false, windows: null, perf: false, docker: onPath(process.platform === 'win32' ? 'docker.exe' : 'docker') };
  if (process.platform === 'darwin') {
    const version = /xctrace version ([^\n]+)/.exec(await ask('/usr/bin/xcrun', ['xctrace', 'version'], 20_000))?.[1]?.trim() ?? null;
    return { ...base, xctrace: version, dtrace: existsSync('/usr/sbin/dtrace'), powermetrics: existsSync('/usr/bin/powermetrics') };
  }
  if (process.platform === 'win32') {
    const system = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32');
    const kit = join(process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', 'Windows Kits', '10', 'Windows Performance Toolkit');
    const elevated = (await askPowershell('([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)')).trim() === 'True';
    return { ...base, windows: { wpr: existsSync(join(system, 'wpr.exe')) || existsSync(join(kit, 'wpr.exe')), wpa: existsSync(join(kit, 'wpa.exe')), xperf: existsSync(join(kit, 'xperf.exe')), vsdiagnostics: visualStudioHas('Team Tools', 'DiagnosticsHub', 'Collector', 'VSDiagnostics.exe'), elevated } };
  }
  return { ...base, perf: onPath('perf') };
}

export function capabilitiesFrom(o: Observed): Capability[] {
  const mac = o.platform === 'darwin';
  const win = o.platform === 'win32';
  const apple = mac && o.machine.arch === 'arm64';
  const list: Capability[] = [];
  const add = (id: string, label: string, status: Capability['status'], source: string | null, detail: string) => list.push({ id, label, status, source, detail });

  add('wall', 'Tempo de parede', 'available', 'std::chrono::steady_clock', 'Relógio monotônico, lido antes e depois de cada lote. O passo e o custo de leitura são medidos no início de cada execução.');
  add('cpu-time', 'Tempo de CPU por amostra', win ? 'unavailable' : 'available', win ? 'GetProcessTimes' : 'getrusage', win ? 'No Windows o tempo de CPU do processo avança no passo do escalonador (da ordem de 15 ms), maior que uma amostra típica. Não é registrado.' : 'Soma de todas as threads do processo, com passo de 1 µs.');
  add('instructions', 'Instruções executadas', apple ? 'available' : 'unavailable', apple ? 'proc_pid_rusage (RUSAGE_INFO_V6)' : null, apple ? 'Contador do processo inteiro, sem privilégio. Inclui o pouco que a moldura executa entre as leituras.' : win ? 'O Windows não oferece a um processo comum o contador de instruções; pelo ETW (WPR com contadores), exige elevação.' : 'Sem API usada aqui nesta plataforma.');
  add('cycles', 'Ciclos', apple ? 'available' : 'unavailable', apple ? 'proc_pid_rusage (RUSAGE_INFO_V6)' : null, apple ? 'Ciclos do processo, com a parcela nos núcleos de desempenho. IPC é derivado destas duas contagens reais.' : win ? 'QueryProcessCycleTime conta tempo em unidades do TSC, não ciclos do núcleo: não é apresentado como ciclos nem usado para IPC.' : 'Sem API usada aqui nesta plataforma.');
  add('faults', 'Page faults e trocas involuntárias', 'available', win ? 'GetProcessMemoryInfo (só page faults)' : 'getrusage', win ? 'Trocas de contexto involuntárias não são informadas ao próprio processo.' : 'Por amostra; mostram interferência do sistema.');
  add('rss', 'Memória residente de pico', 'available', win ? 'GetProcessMemoryInfo' : 'getrusage', 'Do processo inteiro, incluindo a preparação dos dados.');
  add('cache', 'Cache misses (L1/L2/LLC)', 'not-measured', mac && o.xctrace ? 'Instruments (CPU Counters)' : null, mac && o.xctrace ? 'A Cerne não mede. O modelo CPU Counters do Instruments, aberto por você, configura os eventos que o processador expõe.' : win ? 'A Cerne não mede. Exige ferramenta do fabricante ou contadores pelo ETW com elevação.' : 'A Cerne não mede.');
  add('branches', 'Erros de previsão de desvio', 'not-measured', mac && o.xctrace ? 'Instruments (CPU Counters)' : null, 'A Cerne não mede e não estima.');
  add('bandwidth', 'Tráfego físico de memória', 'not-measured', null, 'Os bytes mostrados são lógicos: o que o programa pede. Prefetch, escrita com alocação e linhas inteiras movem mais do que isso.');
  add('ports', 'Utilização de unidades de execução', 'not-measured', null, 'Não é inferida do Assembly.');
  add('energy', 'Energia e frequência dos núcleos', mac && o.powermetrics ? 'unavailable' : 'not-measured', mac && o.powermetrics ? 'powermetrics' : null, mac && o.powermetrics ? 'A ferramenta existe, mas só executa como root. A Cerne não eleva privilégio.' : 'A Cerne não mede.');

  if (mac) {
    add('stacks', 'Amostragem de pilha integrada', o.sample ? 'available' : 'unavailable', '/usr/bin/sample', o.sample ? 'Fluxo integrado: observa por alguns segundos o processo do benchmark (do próprio usuário), sem privilégio, e mostra funções e linhas.' : 'A ferramenta não foi encontrada.');
    add('time-profiler', 'Instruments · Time Profiler', o.xctrace ? 'available' : 'unavailable', o.xctrace ? `xctrace ${o.xctrace}` : null, o.xctrace ? 'Gravação externa, por comando seu: xcrun xctrace record --template "Time Profiler". O arquivo .trace guarda nomes do dispositivo e do usuário; por isso não é importado nem anexado a resultados.' : 'Vem com o Xcode, que não foi encontrado.');
    add('counters-instrument', 'Instruments · CPU Counters', o.xctrace ? 'available' : 'unavailable', o.xctrace ? `xctrace ${o.xctrace}` : null, o.xctrace ? 'Gravação externa. Os eventos dependem do processador.' : 'Vem com o Xcode, que não foi encontrado.');
    add('dtrace', 'DTrace', o.dtrace ? 'unavailable' : 'unsupported', o.dtrace ? '/usr/sbin/dtrace' : null, 'Exige root e, com o System Integrity Protection ativo, não observa programas do sistema. A Cerne não altera essas proteções.');
  }
  if (win) {
    const w = o.windows ?? { wpr: false, wpa: false, xperf: false, vsdiagnostics: false, elevated: false };
    add('stacks', 'Amostragem de pilha integrada', 'unsupported', null, 'No Windows, a amostragem de CPU do kernel (ETW) exige um terminal elevado. A Cerne não pede elevação: use WPR por conta própria e abra no WPA.');
    add('etw', 'ETW · Windows Performance Recorder', w.wpr ? (w.elevated ? 'available' : 'unavailable') : 'unavailable', w.wpr ? 'wpr.exe' : null, w.wpr ? (w.elevated ? 'Este processo está elevado: wpr -start CPU … wpr -stop arquivo.etl, por comando seu.' : 'Instalado, mas a gravação de CPU pede um terminal de administrador, que você abre se quiser.') : 'wpr.exe não foi encontrado.');
    add('wpa', 'Windows Performance Analyzer', w.wpa ? 'available' : 'unavailable', w.wpa ? 'wpa.exe' : null, w.wpa ? 'Abre gravações .etl, com símbolos e pilhas.' : 'Faz parte do Windows Performance Toolkit (Windows ADK ou SDK), que não foi encontrado.');
    add('xperf', 'xperf', w.xperf ? (w.elevated ? 'available' : 'unavailable') : 'unavailable', w.xperf ? 'xperf.exe' : null, w.xperf ? 'A gravação de eventos do kernel exige elevação.' : 'Não encontrado.');
    add('vs-profiler', 'Profiler do Visual Studio (linha de comando)', w.vsdiagnostics ? 'available' : 'unavailable', w.vsdiagnostics ? 'VSDiagnostics.exe' : null, w.vsdiagnostics ? 'Coleta externa, por comando seu: VSDiagnostics start/stop com o agente de uso de CPU. Pode pedir elevação conforme a coleta.' : 'Não encontrado.');
  }
  if (!mac && !win) add('stacks', 'Amostragem de pilha integrada', 'unsupported', o.perf ? 'perf' : null, 'O Performance Lab não integra uma ferramenta de amostragem no Linux.');
  add('sandbox-counters', 'Contadores no Cerne Sandbox', 'unsupported', null, 'O container não tem acesso à PMU, e o perfil de seccomp não permite perf_event_open. Nada é afrouxado para medir.');
  add('gpu', 'GPU', 'not-measured', null, 'Profiling de GPU e Unreal Insights pertencem a fases futuras.');
  return list;
}

let cached: Promise<Capability[]> | null = null;
export const capabilities = (): Promise<Capability[]> => (cached ??= observe().then(capabilitiesFrom));
