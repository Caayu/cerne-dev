/**
 * Leitura do que as ferramentas da engine produzem (log do UnrealBuildTool, `index.json` da automação, CSV do Unreal
 * Insights) e saneamento antes de virar evidência versionada. Puro: testado com saídas reais gravadas.
 */

export interface BuildSummary {
  /** Linha em que o UnrealBuildTool diz qual toolchain usou, quando aparece. */
  toolchain?: string;
  warnings: string[];
  errors: string[];
  upToDate: boolean;
  /** O UnrealBuildTool não achou o ambiente (não é defeito do código): a compilação fica BLOQUEADA. */
  blocked?: string;
}

/** Mensagens do UnrealBuildTool 5.4 que dizem que falta o ambiente, não que o código está errado. */
const ENVIRONMENT_MISSING = [/No Visual C\+\+ installation was found[^\r\n]*/, /Visual Studio 2022 x64 must be installed in order to build this target[^\r\n]*/, /Unable to find (?:a )?valid Windows SDK[^\r\n]*/i];

/** Diagnósticos do MSVC (`warning C4996:`, `error C2065:`) e do linker (`LNK2019`), e erros do próprio UBT. */
export function summarizeBuild(output: string): BuildSummary {
  const lines = output.split(/\r?\n/);
  const toolchain = lines.find((l) => /Using .*toolchain/i.test(l))?.trim();
  const warnings = lines.filter((l) => /\bwarning (C|LNK)\d{4}\b/.test(l)).map((l) => l.trim());
  const errors = lines.filter((l) => /\b(fatal )?error (C|LNK)\d{4}\b|^ERROR:|: error:/.test(l.trim())).map((l) => l.trim());
  const blocked = ENVIRONMENT_MISSING.map((re) => re.exec(output)?.[0].trim()).filter((m): m is string => !!m);
  return { toolchain, warnings: [...new Set(warnings)], errors: [...new Set(errors)], upToDate: lines.some((l) => /Target is up to date/i.test(l)), ...(blocked.length ? { blocked: blocked.join(' ') } : {}) };
}

export interface AutomationTest {
  name: string;
  path: string;
  state: string;
  warnings: number;
  errors: number;
  messages: string[];
}

export interface AutomationSummary {
  succeeded: number;
  succeededWithWarnings: number;
  failed: number;
  notRun: number;
  tests: AutomationTest[];
}

/** `index.json` de `-ReportExportPath` (serializado de `FAutomatedTestPassResults`; propriedades em camelCase). */
export function parseAutomationIndex(text: string): AutomationSummary | null {
  let raw: Record<string, unknown>;
  try {
    // O arquivo pode vir com BOM.
    raw = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    return null;
  }
  const n = (v: unknown) => (typeof v === 'number' ? v : 0);
  if (!Array.isArray(raw.tests)) return null;
  const tests = (raw.tests as Record<string, unknown>[]).map((t) => ({
    name: String(t.testDisplayName ?? ''),
    path: String(t.fullTestPath ?? ''),
    state: String(t.state ?? ''),
    warnings: n(t.warnings),
    errors: n(t.errors),
    messages: Array.isArray(t.entries)
      ? (t.entries as { event?: { type?: unknown; message?: unknown } }[])
          .filter((e) => e.event && e.event.type !== 'Info')
          .map((e) => `${String(e.event?.type)}: ${String(e.event?.message)}`)
      : [],
  }));
  return { succeeded: n(raw.succeeded), succeededWithWarnings: n(raw.succeededWithWarnings), failed: n(raw.failed), notRun: n(raw.notRun), tests };
}

/** Aprovado só se todo teste pedido rodou, terminou em `Success` e nenhum falhou. */
export function automationPassed(summary: AutomationSummary, expected: string[]): { ok: boolean; problems: string[] } {
  const problems: string[] = [];
  for (const path of expected) {
    const test = summary.tests.find((t) => t.path === path);
    if (!test) problems.push(`${path}: não rodou`);
    else if (test.state !== 'Success') problems.push(`${path}: ${test.state}${test.messages.length ? ` — ${test.messages.join(' | ')}` : ''}`);
  }
  if (summary.failed > 0 && !problems.length) problems.push(`${summary.failed} teste(s) reprovado(s)`);
  return { ok: problems.length === 0, problems };
}

/** CSV de `TimingInsights.ExportTimerStatistics`: cabeçalho na primeira linha; colunas achadas pelo nome. */
export function parseTimerStatistics(csv: string): { columns: string[]; rows: Record<string, string>[] } {
  const lines = csv.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.length);
  if (!lines.length) return { columns: [], rows: [] };
  const split = (l: string) => {
    const out: string[] = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < l.length; i++) {
      const c = l[i];
      if (quoted) {
        if (c === '"' && l[i + 1] === '"') (cur += '"'), i++;
        else if (c === '"') quoted = false;
        else cur += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') out.push(cur), (cur = '');
      else cur += c;
    }
    out.push(cur);
    return out;
  };
  const columns = split(lines[0]);
  return { columns, rows: lines.slice(1).map((l) => Object.fromEntries(split(l).map((v, i) => [columns[i] ?? `col${i}`, v]))) };
}

/**
 * Troca caminhos desta máquina por marcadores antes de gravar evidência: nenhum nome de usuário nem pasta pessoal vai
 * para o repositório. Os mais longos primeiro, para que a pasta do projeto não vire `<HOME>\...`.
 */
export function sanitize(text: string, paths: Record<string, string | undefined>): string {
  const entries = Object.entries(paths)
    .filter((e): e is [string, string] => typeof e[1] === 'string' && e[1].length > 3)
    .flatMap(([label, p]) => {
      const back = p.replace(/\//g, '\\').replace(/\\+$/, '');
      const fwd = back.replace(/\\/g, '/');
      const esc = back.replace(/\\/g, '\\\\');
      return [back, fwd, esc].map((v) => [label, v] as const);
    })
    .sort((a, b) => b[1].length - a[1].length);
  let out = text;
  for (const [label, p] of entries) out = out.split(p).join(`<${label}>`).replace(new RegExp(escapeRegExp(p), 'gi'), `<${label}>`);
  return out;
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Junta argumentos para `windowsVerbatimArguments`: a engine lê `-Opcao="valor com espaço"` do texto cru da linha. */
export function quoteArg(value: string): string {
  if (value.includes('"')) throw new Error(`Argumento com aspas não é aceito: ${value}`);
  return /\s/.test(value) ? `"${value}"` : value;
}
export function option(name: string, value: string): string {
  if (value.includes('"')) throw new Error(`Valor com aspas não é aceito em ${name}`);
  return /\s/.test(value) ? `${name}="${value}"` : `${name}=${value}`;
}
