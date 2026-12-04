/**
 * O que esta máquina é e em que condições está. Só leitura, sem privilégio: `sysctl` e `pmset` no macOS, CIM pelo
 * PowerShell no Windows, /proc no Linux. Nada pessoal: sem nome de host, usuário ou número de série.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { arch, cpus, loadavg, release, totalmem, version } from 'node:os';
import { join } from 'node:path';
import type { CoreGroup, Environment, Machine } from '../../src/performance/contract.ts';
import { runProcess } from '../process.ts';
import { baseEnv } from '../toolchains.ts';

export async function ask(command: string, args: string[], timeoutMs = 8_000): Promise<string> {
  if (!existsSync(command)) return '';
  const r = await runProcess({ command, args, cwd: process.platform === 'win32' ? (process.env.SystemRoot ?? 'C:\\Windows') : '/', env: baseEnv(), timeoutMs, maxOutputBytes: 256 * 1024 }).catch(() => null);
  return r && r.exitCode === 0 ? r.stdout : '';
}
export const powershell = (): string => join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
/** Comandos fixos: nenhum texto de fora chega ao PowerShell. */
export const askPowershell = (script: string): Promise<string> => ask(powershell(), ['-NoProfile', '-NonInteractive', '-Command', script], 15_000);

export interface Detected {
  os: Environment['os'];
  machine: Machine;
}

let detected: Promise<Detected> | null = null;
/** O hardware não muda enquanto o serviço vive. */
export const detectMachine = (): Promise<Detected> => (detected ??= detect());

async function detect(): Promise<Detected> {
  const base = { cpu: cpus()[0]?.model.trim() || 'processador não informado', arch: arch(), logicalCores: cpus().length, memoryBytes: totalmem() };
  let cpu = base.cpu;
  let physicalCores: number | null = null;
  let groups: CoreGroup[] = [];
  let cacheLineBytes: number | null = null;
  let name: string = process.platform;
  if (process.platform === 'darwin') {
    const values = parseSysctl(await ask('/usr/sbin/sysctl', ['machdep.cpu.brand_string', 'hw.physicalcpu', 'hw.cachelinesize', 'hw.perflevel0', 'hw.perflevel1', 'hw.nperflevels']));
    cpu = values['machdep.cpu.brand_string'] ?? cpu;
    physicalCores = number(values['hw.physicalcpu']);
    cacheLineBytes = number(values['hw.cachelinesize']);
    groups = groupsFromSysctl(values);
    const product = await ask('/usr/bin/sw_vers', ['-productVersion']);
    name = `macOS ${product.trim()}`.trim();
  } else if (process.platform === 'win32') {
    const rows = await askPowershell("Get-CimInstance Win32_Processor | ForEach-Object { 'core=' + $_.NumberOfCores; 'logical=' + $_.NumberOfLogicalProcessors; 'l2=' + $_.L2CacheSize; 'l3=' + $_.L3CacheSize; 'name=' + $_.Name }; 'os=' + (Get-CimInstance Win32_OperatingSystem).Caption");
    const values = Object.fromEntries(rows.split(/\r?\n/).filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
    cpu = values.name || cpu;
    physicalCores = number(values.core);
    name = values.os || version();
    if (physicalCores) groups = [{ name: 'núcleos', physical: physicalCores, logical: number(values.logical) ?? base.logicalCores }];
  } else {
    try {
      const info = readFileSync('/proc/cpuinfo', 'utf8');
      cpu = /^model name\s*:\s*(.+)$/m.exec(info)?.[1].trim() ?? cpu;
      const pairs = new Set([...info.matchAll(/^physical id\s*:\s*(\d+)[\s\S]*?^core id\s*:\s*(\d+)/gm)].map((m) => `${m[1]}/${m[2]}`));
      physicalCores = pairs.size || null;
      name = version();
    } catch {
      // Sem /proc legível, valem os valores do Node.
    }
  }
  const os = { platform: process.platform as string, release: release(), name };
  const fingerprint = createHash('sha256').update([cpu, base.arch, base.logicalCores, base.memoryBytes, os.platform].join('|')).digest('hex').slice(0, 16);
  return { os, machine: { ...base, cpu, physicalCores, groups, cacheLineBytes, fingerprint } };
}

export function parseSysctl(text: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const line of text.split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) values[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return values;
}
const number = (text: string | undefined): number | null => (text !== undefined && /^\d+$/.test(text) ? Number(text) : null);

/** Apple Silicon: perflevel0 é o grupo mais rápido. O nome é o que o próprio sistema informa. */
export function groupsFromSysctl(v: Record<string, string>): CoreGroup[] {
  const groups: CoreGroup[] = [];
  for (let i = 0; i < 4; i++) {
    const [physical, logical] = [number(v[`hw.perflevel${i}.physicalcpu`]), number(v[`hw.perflevel${i}.logicalcpu`])];
    if (physical === null || logical === null) break;
    const [l1d, l2] = [number(v[`hw.perflevel${i}.l1dcachesize`]), number(v[`hw.perflevel${i}.l2cachesize`])];
    groups.push({ name: v[`hw.perflevel${i}.name`] || `nível ${i}`, physical, logical, ...(l1d ? { l1dBytes: l1d } : {}), ...(l2 ? { l2Bytes: l2 } : {}) });
  }
  return groups;
}

/** Fatos do momento. Lidos antes de cada execução. */
export async function conditions(): Promise<Environment['conditions']> {
  const out: Environment['conditions'] = [];
  if (process.platform === 'darwin') {
    const battery = await ask('/usr/bin/pmset', ['-g', 'batt']);
    const source = /drawing from '([^']+)'/.exec(battery)?.[1];
    if (source) out.push({ label: 'Alimentação', value: /battery/i.test(source) ? 'Bateria' : 'Tomada' });
    const custom = await ask('/usr/bin/pmset', ['-g']);
    const low = /lowpowermode\s+(\d)/.exec(custom)?.[1];
    if (low !== undefined) out.push({ label: 'Modo de economia', value: low === '1' ? 'Sim' : 'Não' });
    const thermal = await ask('/usr/bin/pmset', ['-g', 'therm']);
    const limit = /CPU_Speed_Limit\s*=\s*(\d+)/.exec(thermal)?.[1];
    out.push({ label: 'Limite térmico registrado pelo sistema', value: limit ? `${limit}%` : /No thermal warning/i.test(thermal) ? 'Nenhum aviso' : 'Não informado' });
  } else if (process.platform === 'win32') {
    const scheme = /\(([^)]+)\)/.exec(await ask(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'powercfg.exe'), ['/getactivescheme']))?.[1];
    if (scheme) out.push({ label: 'Plano de energia', value: scheme });
  }
  if (process.platform !== 'win32') out.push({ label: 'Carga média do sistema (1 min)', value: loadavg()[0].toFixed(2) });
  return out;
}
