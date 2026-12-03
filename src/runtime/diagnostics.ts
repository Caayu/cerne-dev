import type { BuildStatus, Diagnostic, Sanitizer, SanitizerFinding } from './contract.ts';

const ANSI = /\u001b\[[0-9;]*[A-Za-z]/g;

// caminho:linha:coluna: severidade: mensagem (GCC e Clang)
const GNU = /^(.+?):(\d+):(?:(\d+):)? (fatal error|error|warning|note): (.*)$/;
// caminho(linha[,coluna]): severidade CÓDIGO: mensagem (MSVC)
const MSVC = /^\s*(.+?)\((\d+)(?:,(\d+))?\)\s*: (fatal error|error|warning|note)(?: ([A-Z]+\d+))?: (.*)$/;
// Mensagens do linker. As do GNU ld não têm severidade.
const LINK_MSVC = /^(?:(.+?) : )?(fatal error|error|warning) (LNK\d+): (.*)$/;
const LINK_LLD = /^(?:ld\.)?lld(?:-link)?: (error|warning): (.*)$/;
const LINK_GNU = /(undefined reference to .*|multiple definition of .*)$/;
const LINK_DRIVER = /^(?:collect2: error: ld returned .*|clang(?:\+\+)?: error: linker command failed.*)$/;

const severityOf = (text: string): Diagnostic['severity'] => (text === 'fatal error' ? 'error' : (text as Diagnostic['severity']));

/**
 * Lê as mensagens conhecidas de GCC, Clang, MSVC e linkers. O que não é
 * reconhecido continua na saída bruta do build; nada é inferido.
 */
export function parseDiagnostics(output: string): Diagnostic[] {
  const found: Diagnostic[] = [];
  for (const raw of output.replace(ANSI, '').split(/\r?\n/)) {
    const line = raw.trimEnd();
    let m: RegExpMatchArray | null;
    if ((m = line.match(LINK_MSVC))) {
      found.push({ stage: 'link', severity: severityOf(m[2]), code: m[3], message: m[4], ...(m[1] ? { file: m[1].trim() } : {}) });
    } else if ((m = line.match(LINK_LLD))) {
      found.push({ stage: 'link', severity: severityOf(m[1]), message: m[2] });
    } else if (LINK_DRIVER.test(line)) {
      found.push({ stage: 'link', severity: 'error', message: line });
    } else if ((m = line.match(GNU))) {
      const code = m[5].match(/ \[(-W[^\]]+)\]$/);
      found.push({
        stage: 'compile',
        severity: severityOf(m[4]),
        file: m[1],
        line: Number(m[2]),
        ...(m[3] ? { column: Number(m[3]) } : {}),
        ...(code ? { code: code[1] } : {}),
        message: code ? m[5].slice(0, code.index) : m[5],
      });
    } else if ((m = line.match(MSVC))) {
      found.push({ stage: 'compile', severity: severityOf(m[4]), file: m[1], line: Number(m[2]), ...(m[3] ? { column: Number(m[3]) } : {}), ...(m[5] ? { code: m[5] } : {}), message: m[6] });
    } else if ((m = line.match(LINK_GNU))) {
      found.push({ stage: 'link', severity: 'error', message: m[1] });
    }
  }
  return found;
}

/**
 * Etapa em que um build falhou, quando só se tem a saída combinada (Compiler
 * Explorer). Sem mensagem reconhecida, a etapa fica indeterminada.
 */
export function failedStage(diagnostics: Diagnostic[]): Extract<BuildStatus, 'compile-error' | 'link-error' | 'build-error'> {
  const errors = diagnostics.filter((d) => d.severity === 'error');
  if (errors.some((d) => d.stage === 'compile')) return 'compile-error';
  return errors.length ? 'link-error' : 'build-error';
}

/** Achado de sanitizer em stderr. Só vale se o binário foi instrumentado: um programa comum pode imprimir o mesmo texto. */
export function sanitizerFinding(stderr: string, enabled: Sanitizer[]): SanitizerFinding | undefined {
  if (enabled.includes('address')) {
    const m = stderr.match(/==\d+==\s*ERROR: (AddressSanitizer|LeakSanitizer): (attempting (?:double-free|free on address which was not malloc\(\)-ed)|detected memory leaks|[\w-]+)/);
    if (m) return { tool: m[1] as SanitizerFinding['tool'], kind: m[2].replace(/^attempting /, '') };
  }
  if (enabled.includes('undefined')) {
    const m = stderr.match(/:\d+:\d+: runtime error: (.*)/);
    if (m) return { tool: 'UndefinedBehaviorSanitizer', kind: m[1].trim().slice(0, 500) };
  }
  return undefined;
}

/** NTSTATUS com que o Windows encerra um processo que falhou. */
const NTSTATUS: Record<number, string> = {
  0x80000003: 'STATUS_BREAKPOINT',
  0xc0000005: 'STATUS_ACCESS_VIOLATION',
  0xc000001d: 'STATUS_ILLEGAL_INSTRUCTION',
  0xc0000094: 'STATUS_INTEGER_DIVIDE_BY_ZERO',
  0xc00000fd: 'STATUS_STACK_OVERFLOW',
  0xc0000135: 'STATUS_DLL_NOT_FOUND',
  0xc0000139: 'STATUS_ENTRYPOINT_NOT_FOUND',
  0xc0000374: 'STATUS_HEAP_CORRUPTION',
  0xc0000409: 'STATUS_STACK_BUFFER_OVERRUN',
};

/** Nome da falha no Windows; códigos de erro (0xC…) sem nome conhecido saem em hexadecimal. */
export function windowsTermination(exitCode: number | null): string | undefined {
  if (exitCode === null) return undefined;
  const code = exitCode >>> 0;
  return NTSTATUS[code] ?? (code >= 0xc0000000 && code < 0xd0000000 ? `0x${code.toString(16).toUpperCase()}` : undefined);
}
