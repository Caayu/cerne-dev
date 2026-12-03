import { execFile } from 'node:child_process';
import { join, sep } from 'node:path';

/** Intervalo em que um PID pertenceu a um processo iniciado por nós. */
export interface ProcessSpan {
  pid: number;
  startedAt: number;
  endedAt: number;
}

export interface ProcessRow {
  pid: number;
  parent: number;
  /** Criação, em microssegundos. Com o PID, identifica um processo: o PID sozinho é reaproveitado. */
  createdUs: number;
  name: string;
}

/** Auxiliares do próprio Windows, que terminam sozinhos. */
const SYSTEM_HELPERS = new Set(['conhost.exe', 'werfault.exe', 'werfaultsecure.exe']);
/** O relógio do Node e o que data a criação de processos no Windows divergem alguns milissegundos, nos dois sentidos. */
const CLOCK_SLACK_MS = 250;
const POWERSHELL_TIMEOUT_MS = 10_000;

/**
 * Candidatos a descendente dos intervalos dados, pais antes de filhos. É uma
 * heurística e só serve para procurar: o Windows mantém o PID do pai depois que
 * ele morre e o reaproveita em seguida. O que autoriza encerrar é
 * `terminateConfirmed`. Um elo intermediário já morto interrompe a busca.
 */
export function survivorsOf(spans: ProcessSpan[], rows: ProcessRow[]): ProcessRow[] {
  const known = new Set(spans.map((s) => s.pid));
  const owners = new Map(rows.map((r) => [r.pid, r]));
  const roots = rows.filter((r) => {
    const owner = owners.get(r.parent);
    // Os intervalos são de processos já terminados: quem responde pelo PID agora é outro.
    if (owner && r.createdUs >= owner.createdUs) return false;
    const createdAt = r.createdUs / 1000;
    return spans.some((s) => r.parent === s.pid && createdAt >= s.startedAt - CLOCK_SLACK_MS && createdAt <= s.endedAt + CLOCK_SLACK_MS);
  });
  const found = new Map<number, ProcessRow>();
  const queue = roots.filter((r) => r.pid !== process.pid);
  for (let row = queue.pop(); row; row = queue.pop()) {
    if (found.has(row.pid)) continue;
    const parent = row;
    found.set(row.pid, row);
    queue.push(...rows.filter((r) => r.parent === parent.pid && r.createdUs > parent.createdUs && !known.has(r.pid) && r.pid !== process.pid));
  }
  return [...found.values()].filter((r) => !SYSTEM_HELPERS.has(r.name.toLowerCase()));
}

/** Comandos fixos: nenhum dado do exercício chega ao PowerShell como texto de comando. */
const MICROSECONDS = 'function Us($t) { $t = $t - 621355968000000000; ($t - $t % 10) / 10 }; ';
const SNAPSHOT_COMMAND =
  MICROSECONDS +
  "Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,CreationDate,Name | Where-Object { $_.CreationDate } | ForEach-Object { '{0} {1} {2} {3}' -f $_.ProcessId, $_.ParentProcessId, (Us ([DateTimeOffset]$_.CreationDate).UtcTicks), $_.Name }";

/**
 * Abre um handle para cada alvo ANTES de conferi-lo: enquanto o handle existe, o
 * Windows não entrega o PID a outro processo, e a conferência e o encerramento
 * são do mesmo processo. Só encerra o que foi criado no instante esperado e, além
 * disso, executa um arquivo do workspace desta execução ou é filho, mais novo, de
 * um alvo já confirmado.
 */
const TERMINATE_COMMAND =
  MICROSECONDS +
  `
$pinned = @()
foreach ($item in $env:CERNE_TARGETS.Split(' ')) {
  $id, $created = $item.Split(':')
  $state = 'uncertain'; $process = $null
  try { $process = [Diagnostics.Process]::GetProcessById([int]$id) } catch { $state = 'gone' }
  if ($process) {
    try {
      $handle = $process.Handle
      if ($handle -and $process.HasExited) { $state = 'gone' }
      elseif ($handle -and $process.StartTime) {
        if ((Us $process.StartTime.ToUniversalTime().Ticks) -eq [long]$created) { $state = 'pinned' } else { $state = 'gone' }
      }
    } catch { }
  }
  $pinned += [pscustomobject]@{ Id = [int]$id; Created = [long]$created; Process = $process; State = $state }
}
$live = @($pinned | Where-Object { $_.State -eq 'pinned' })
$rows = @{}
if ($live.Count) {
  $filter = ($live | ForEach-Object { 'ProcessId=' + $_.Id }) -join ' OR '
  try { Get-CimInstance Win32_Process -Filter $filter -Property ProcessId,ParentProcessId,ExecutablePath -ErrorAction Stop | ForEach-Object { $rows[[int]$_.ProcessId] = $_ } } catch { }
}
$confirmed = @{}
foreach ($target in $live) {
  $row = $rows[$target.Id]
  $inside = $row -and $row.ExecutablePath -and $row.ExecutablePath.StartsWith($env:CERNE_WORKSPACE, [StringComparison]::OrdinalIgnoreCase)
  $parent = if ($row) { $confirmed[[int]$row.ParentProcessId] }
  if ($inside -or ($parent -and $target.Created -gt $parent)) { $confirmed[$target.Id] = $target.Created } else { $target.State = 'uncertain' }
}
foreach ($target in $live) {
  if ($target.State -ne 'pinned') { continue }
  try {
    $target.Process.Kill()
    if ($target.Process.WaitForExit(2000)) { $target.State = 'killed' } else { $target.State = 'uncertain' }
  } catch {
    $target.State = 'uncertain'
    try { if ($target.Process.HasExited) { $target.State = 'gone' } } catch { }
  }
}
$pinned | ForEach-Object { '{0} {1}' -f $_.Id, $_.State }
`;

export function parseSnapshot(text: string): ProcessRow[] {
  return text.split(/\r?\n/).flatMap((line) => {
    const m = line.match(/^(\d+) (\d+) (\d+) (.*)$/);
    return m ? [{ pid: Number(m[1]), parent: Number(m[2]), createdUs: Number(m[3]), name: m[4] }] : [];
  });
}

function powershell(command: string, extra: Record<string, string> = {}): Promise<string> {
  const root = process.env.SystemRoot ?? 'C:\\Windows';
  const exe = join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const env = { SystemRoot: root, PATH: join(root, 'System32'), ...extra };
  return new Promise((resolve, reject) => {
    execFile(
      exe,
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Restricted', '-Command', command],
      { env, windowsHide: true, timeout: POWERSHELL_TIMEOUT_MS, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout) => (err ? reject(err) : resolve(stdout)),
    );
  });
}

export async function snapshot(): Promise<ProcessRow[]> {
  const rows = parseSnapshot(await powershell(SNAPSHOT_COMMAND));
  // Uma lista sem este próprio processo não é uma lista confiável.
  if (!rows.some((r) => r.pid === process.pid)) throw new Error('lista de processos incompleta');
  return rows;
}

/** `uncertain`: existe um processo com essa identidade, mas não há prova de que seja nosso, ou ele resistiu. */
export type Termination = 'killed' | 'gone' | 'uncertain';

/** Encerra só o que puder ser confirmado; o resto volta como incerto. Os alvos vêm com pais antes de filhos. */
export async function terminateConfirmed(targets: Pick<ProcessRow, 'pid' | 'createdUs'>[], workspace: string): Promise<Map<number, Termination>> {
  const result = new Map<number, Termination>(targets.map((t) => [t.pid, 'uncertain']));
  if (!targets.length || !workspace) return result;
  try {
    const out = await powershell(TERMINATE_COMMAND, {
      CERNE_TARGETS: targets.map((t) => `${t.pid}:${t.createdUs}`).join(' '),
      CERNE_WORKSPACE: workspace.endsWith(sep) ? workspace : workspace + sep,
    });
    for (const line of out.split(/\r?\n/)) {
      const m = line.match(/^(\d+) (killed|gone|uncertain)$/);
      if (m && result.has(Number(m[1]))) result.set(Number(m[1]), m[2] as Termination);
    }
  } catch {
    // Sem resposta completa, nada pode ser afirmado.
  }
  return result;
}

export interface SweepResult {
  killed: ProcessRow[];
  /** Parecem ter sido deixados pelo programa, mas a identidade não pôde ser confirmada: continuam em execução. */
  unconfirmed: ProcessRow[];
  /** A verificação não pôde ser concluída. */
  incomplete: boolean;
}

/**
 * Procura o que sobrou de programas já terminados e encerra o que for confirmado.
 * Melhor esforço, só no Windows: em POSIX o grupo de processos é encerrado assim
 * que o programa termina. Não é isolamento.
 */
export async function sweepDescendants(spans: ProcessSpan[], workspace: string): Promise<SweepResult> {
  const killed: ProcessRow[] = [];
  const unconfirmed: ProcessRow[] = [];
  if (process.platform !== 'win32' || !spans.length) return { killed, unconfirmed, incomplete: false };
  const key = (r: ProcessRow) => `${r.pid}:${r.createdUs}`;
  const handled = new Set<string>();
  try {
    // Repete enquanto houver novidade: um sobrevivente pode criar outro no meio da varredura.
    for (let round = 0; round < 3; round++) {
      const ended = killed.map((k) => ({ pid: k.pid, startedAt: k.createdUs / 1000, endedAt: Date.now() }));
      const fresh = survivorsOf([...spans, ...ended], await snapshot()).filter((r) => !handled.has(key(r)));
      if (!fresh.length) return { killed, unconfirmed, incomplete: false };
      const results = await terminateConfirmed(fresh, workspace);
      for (const row of fresh) {
        handled.add(key(row));
        const state = results.get(row.pid);
        if (state === 'killed') killed.push(row);
        else if (state !== 'gone') unconfirmed.push(row);
      }
    }
  } catch {
    // Sem a lista de processos não há como afirmar que nada sobrou.
  }
  return { killed, unconfirmed, incomplete: true };
}
