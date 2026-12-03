import { execFile } from 'node:child_process';
import { join } from 'node:path';

/** Intervalo em que um PID pertenceu a um processo iniciado por nós. */
export interface ProcessSpan {
  pid: number;
  startedAt: number;
  endedAt: number;
}

export interface ProcessRow {
  pid: number;
  parent: number;
  createdAt: number;
  name: string;
}

/** Auxiliares do próprio Windows, que terminam sozinhos. */
const SYSTEM_HELPERS = new Set(['conhost.exe', 'werfault.exe', 'werfaultsecure.exe']);
/** O relógio do Node e o que data a criação de processos no Windows divergem alguns milissegundos, nos dois sentidos. */
const CLOCK_SLACK_MS = 250;
const SNAPSHOT_TIMEOUT_MS = 10_000;

/**
 * Processos vivos que descendem dos intervalos dados. O Windows mantém o PID do
 * pai depois que ele morre e o reaproveita em seguida: só conta o que foi criado
 * enquanto o PID era nosso, e nunca o que é filho do dono atual do mesmo PID.
 * Um elo intermediário já morto interrompe a busca.
 */
export function survivorsOf(spans: ProcessSpan[], rows: ProcessRow[]): ProcessRow[] {
  const known = new Set(spans.map((s) => s.pid));
  const owners = new Map(rows.map((r) => [r.pid, r]));
  const roots = rows.filter((r) => {
    const owner = owners.get(r.parent);
    // Os intervalos são de processos já terminados: quem responde pelo PID agora é outro.
    if (owner && r.createdAt >= owner.createdAt) return false;
    return spans.some((s) => r.parent === s.pid && r.createdAt >= s.startedAt - CLOCK_SLACK_MS && r.createdAt <= s.endedAt + CLOCK_SLACK_MS);
  });
  const found = new Map<number, ProcessRow>();
  const queue = roots.filter((r) => r.pid !== process.pid);
  for (let row = queue.pop(); row; row = queue.pop()) {
    if (found.has(row.pid)) continue;
    const parent = row;
    found.set(row.pid, row);
    queue.push(...rows.filter((r) => r.parent === parent.pid && r.createdAt >= parent.createdAt && !known.has(r.pid) && r.pid !== process.pid));
  }
  return [...found.values()].filter((r) => !SYSTEM_HELPERS.has(r.name.toLowerCase()));
}

/** Comando fixo: nenhum dado do exercício chega ao PowerShell. */
const SNAPSHOT_COMMAND =
  "Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,CreationDate,Name | Where-Object { $_.CreationDate } | ForEach-Object { '{0} {1} {2} {3}' -f $_.ProcessId, $_.ParentProcessId, ([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds(), $_.Name }";

export function parseSnapshot(text: string): ProcessRow[] {
  return text.split(/\r?\n/).flatMap((line) => {
    const m = line.match(/^(\d+) (\d+) (\d+) (.*)$/);
    return m ? [{ pid: Number(m[1]), parent: Number(m[2]), createdAt: Number(m[3]), name: m[4] }] : [];
  });
}

function snapshot(): Promise<ProcessRow[]> {
  const root = process.env.SystemRoot ?? 'C:\\Windows';
  const powershell = join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const env = { SystemRoot: root, PATH: join(root, 'System32') };
  return new Promise((resolve, reject) => {
    execFile(
      powershell,
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Restricted', '-Command', SNAPSHOT_COMMAND],
      { env, windowsHide: true, timeout: SNAPSHOT_TIMEOUT_MS, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout) => {
        const rows = err ? [] : parseSnapshot(stdout);
        // Uma lista sem este próprio processo não é uma lista confiável.
        if (rows.some((r) => r.pid === process.pid)) resolve(rows);
        else reject(err ?? new Error('lista de processos incompleta'));
      },
    );
  });
}

export interface SweepResult {
  killed: ProcessRow[];
  /** A verificação não pôde ser feita, ou algo resistiu a ela. */
  incomplete: boolean;
}

/**
 * Encerra o que sobrou de programas já terminados. Melhor esforço, só no Windows:
 * em POSIX o grupo de processos é encerrado assim que o programa termina. Não é
 * isolamento — um neto cujo pai intermediário já morreu não é encontrado.
 */
export async function sweepDescendants(spans: ProcessSpan[]): Promise<SweepResult> {
  const killed = new Map<number, ProcessRow>();
  if (process.platform !== 'win32' || !spans.length) return { killed: [], incomplete: false };
  try {
    // Repete enquanto houver o que encerrar: um sobrevivente pode criar outro no meio da varredura.
    for (let round = 0; round < 3; round++) {
      const alive = survivorsOf([...spans, ...[...killed.values()].map((k) => ({ pid: k.pid, startedAt: k.createdAt, endedAt: Date.now() }))], await snapshot());
      if (!alive.length) return { killed: [...killed.values()], incomplete: false };
      for (const row of alive) {
        try {
          process.kill(row.pid, 'SIGKILL');
        } catch {
          // Já terminou, ou o sistema recusou: a próxima volta confere.
        }
        killed.set(row.pid, row);
      }
    }
  } catch {
    // Sem a lista de processos não há como afirmar que nada sobrou.
  }
  return { killed: [...killed.values()], incomplete: true };
}
