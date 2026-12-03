/**
 * Compilação REAL de C++ padrão, feita pelo Compiler Explorer (godbolt.org).
 *
 * - É um serviço externo, gratuito e sem autenticação. O código do editor é
 *   enviado para lá somente quando o aluno clica em compilar.
 * - A execução acontece no sandbox do próprio serviço, com limites de tempo e
 *   sem acesso a rede ou ao sistema de arquivos do aluno.
 * - Sem conexão, a plataforma continua funcionando: os exercícios caem para
 *   autoavaliação contra os requisitos. Nunca simulamos um resultado.
 */

const API = 'https://godbolt.org/api';
export const COMPILER_FLAGS = '-std=c++20 -O1 -Wall -Wextra -pthread -fdiagnostics-color=never';

export interface CompilerInfo {
  id: string;
  name: string;
}

export interface RunResult {
  compiler: CompilerInfo;
  flags: string;
  /** A compilação e o linking terminaram sem erros. */
  built: boolean;
  /** Saída do compilador e do linker (erros e warnings). */
  buildOutput: string;
  /** O programa chegou a ser executado. */
  executed: boolean;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
}

interface ApiLine {
  text: string;
}

interface ApiCompiler {
  id: string;
  name: string;
  semver?: string;
}

const ANSI = /\u001b\[[0-9;]*[A-Za-z]/g;

function joinLines(lines: ApiLine[] | undefined): string {
  return (lines ?? [])
    .map((l) => l.text.replace(ANSI, ''))
    .join('\n')
    .trimEnd();
}

function versionKey(name: string): number[] {
  const m = name.match(/(\d+)\.(\d+)(?:\.(\d+))?/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)] : [0, 0, 0];
}

let compilerPromise: Promise<CompilerInfo> | null = null;

/** Escolhe a versão estável mais recente do GCC para x86-64 disponível no serviço. */
export function pickCompiler(): Promise<CompilerInfo> {
  compilerPromise ??= (async () => {
    const res = await fetch(`${API}/compilers/c++?fields=id,name,semver`, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Compiler Explorer respondeu ${res.status} ao listar compiladores`);
    const all = (await res.json()) as ApiCompiler[];
    const gcc = all.filter((c) => /^x86-64 gcc \d+\.\d+(\.\d+)?$/.test(c.name));
    if (!gcc.length) throw new Error('Nenhum GCC x86-64 disponível no Compiler Explorer');
    gcc.sort((a, b) => {
      const [x, y] = [versionKey(a.name), versionKey(b.name)];
      return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
    });
    return { id: gcc[0].id, name: gcc[0].name };
  })().catch((err) => {
    compilerPromise = null;
    throw err;
  });
  return compilerPromise;
}

export async function compileAndRun(source: string, stdin = '', signal?: AbortSignal): Promise<RunResult> {
  const compiler = await pickCompiler();
  const res = await fetch(`${API}/compiler/${compiler.id}/compile`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      source,
      lang: 'c++',
      allowStoreCodeDebug: false,
      options: {
        userArguments: COMPILER_FLAGS,
        compilerOptions: { executorRequest: true },
        filters: { execute: true },
        executeParameters: { args: [], stdin },
      },
    }),
  });
  if (!res.ok) throw new Error(`Compiler Explorer respondeu ${res.status}`);
  const data = (await res.json()) as {
    code: number;
    didExecute?: boolean;
    timedOut?: boolean;
    stdout?: ApiLine[];
    stderr?: ApiLine[];
    buildResult?: { code: number; stdout?: ApiLine[]; stderr?: ApiLine[] };
  };
  const built = data.buildResult ? data.buildResult.code === 0 : Boolean(data.didExecute);
  const executed = Boolean(data.didExecute);
  const out = joinLines(data.stdout);
  return {
    compiler,
    flags: COMPILER_FLAGS,
    built,
    buildOutput: [joinLines(data.buildResult?.stdout), joinLines(data.buildResult?.stderr)].filter(Boolean).join('\n'),
    executed,
    stdout: executed && (data.stdout?.length ?? 0) > 0 ? `${out}\n` : '',
    stderr: executed ? joinLines(data.stderr) : '',
    exitCode: executed ? data.code : null,
    timedOut: Boolean(data.timedOut),
  };
}

/** Compara saídas ignorando espaços no fim das linhas e linhas vazias finais. */
export function sameOutput(actual: string, expected: string): boolean {
  const norm = (s: string) =>
    s
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((l) => l.trimEnd())
      .join('\n')
      .trimEnd();
  return norm(actual) === norm(expected);
}

/** Link para abrir o código no Compiler Explorer (para ver o Assembly gerado, por exemplo). */
export function explorerUrl(source: string, compilerId = 'g142'): string {
  const state = {
    sessions: [
      {
        id: 1,
        language: 'c++',
        source,
        compilers: [{ id: compilerId, options: '-std=c++20 -O1 -Wall -Wextra -pthread' }],
        executors: [{ compiler: { id: compilerId, options: '-std=c++20 -O1 -Wall -Wextra -pthread' } }],
      },
    ],
  };
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return `https://godbolt.org/clientstate/${encodeURIComponent(btoa(binary))}`;
}
