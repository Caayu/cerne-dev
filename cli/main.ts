import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { REPORT_FORMAT, SANITIZERS, UnsupportedError, type BuildConfig, type ExecutionReport, type Sanitizer } from '../src/runtime/contract.ts';
import { BUILD_LABEL, OUTCOME_LABEL } from '../src/runtime/labels.ts';
import { fileStem } from '../src/runtime/manifest.ts';
import { InvalidDocument } from '../src/runtime/validate.ts';
import { createLocalExecutor } from './localExecutor.ts';
import { loadProject } from './project.ts';
import { findToolchains, type LocalToolchain } from './toolchains.ts';

export const EXIT = { ok: 0, failed: 1, invalid: 2, unsupported: 3, untrusted: 4, cancelled: 130 } as const;

const USAGE = `Cerne Runtime — compila e executa C++ de verdade, na sua máquina.

  node cli/cerne.mjs doctor                    mostra o que está instalado
  node cli/cerne.mjs validate <manifesto>      confere o manifesto, sem compilar
  node cli/cerne.mjs run <manifesto> --trust-host-code [opções]

Opções de run:
  --trust-host-code       você confia neste código: ele roda sem isolamento, com as suas permissões
  --toolchain <família>   msvc, clang ou gcc (padrão: o primeiro que atende ao pedido)
  --sanitize <lista>      address, undefined ou address,undefined
  --assembly              grava o Assembly ao lado do relatório
  --out <arquivo.json>    destino do relatório

Saída: 0 aprovado ou executado · 1 reprovado · 2 manifesto ou uso inválido · 3 sem suporte · 4 sem confiança declarada · 130 cancelado`;

export interface Io {
  out: (line: string) => void;
  err: (line: string) => void;
}

class UsageError extends Error {}

/** O texto vem de programas e manifestos: não pode comandar o terminal. */
const printable = (text: string): string => text.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, '�');

const STATUS: Record<ExecutionReport['status'], string> = {
  passed: 'APROVADO — compilou sem warnings e todos os casos passaram',
  executed: 'EXECUTADO — há casos sem saída esperada, então não há aprovação',
  failed: 'REPROVADO',
  'build-failed': 'O BUILD FALHOU',
  cancelled: 'CANCELADO',
};

export function formatReport(r: ExecutionReport): string {
  const lines = [
    `${r.subject.id} — ${r.subject.title}`,
    `compilador  ${r.toolchain.name}`,
    `flags       ${[...r.flags.compile, ...(r.flags.link.length ? ['| link:', ...r.flags.link] : [])].join(' ')}`,
    `isolamento  nenhum: o programa rodou com as suas permissões`,
    `build       ${BUILD_LABEL[r.build.status]}${r.build.warnings ? ` · ${r.build.warnings} warning(s)` : ''} · ${r.build.durationMs} ms`,
  ];
  if (r.build.output) lines.push(...r.build.output.split('\n').map((l) => `  ${l}`));
  for (const c of r.cases) {
    const detail = c.finding ? `${c.finding.tool}: ${c.finding.kind}` : c.termination ? c.termination : c.outcome === 'nonzero-exit' ? `código ${c.exitCode}` : '';
    lines.push(`caso        ${c.outcome === 'passed' ? '[ok]' : '[--]'} ${c.label} — ${OUTCOME_LABEL[c.outcome]}${detail ? ` (${detail})` : ''}`);
    if (c.outcome === 'wrong-output') lines.push(`  esperado: ${JSON.stringify(c.expectedStdout)}`, `  obtido:   ${JSON.stringify(c.stdout)}`);
    else if (c.outcome !== 'passed' && c.stderr) lines.push(...c.stderr.split('\n').slice(0, 14).map((l) => `  ${l}`));
  }
  lines.push(`resultado   ${STATUS[r.status]}`);
  return printable(lines.join('\n'));
}

function sanitizersFrom(list: string | undefined, declared: Sanitizer[]): Sanitizer[] {
  if (list === undefined) return declared;
  const asked = list.split(',');
  const unknown = asked.find((s) => !(SANITIZERS as readonly string[]).includes(s));
  if (unknown !== undefined) throw new UsageError(`Sanitizer desconhecido: "${unknown}".`);
  // O que o manifesto pede nunca é retirado pela linha de comando.
  return SANITIZERS.filter((s) => asked.includes(s) || declared.includes(s));
}

async function chooseToolchain(family: string | undefined, build: BuildConfig): Promise<LocalToolchain> {
  if (family !== undefined && !['msvc', 'clang', 'gcc'].includes(family)) throw new UsageError(`Toolchain desconhecida: "${family}".`);
  const all = await findToolchains();
  const candidates = all.filter((t) => family === undefined || t.family === family);
  if (!candidates.length) throw new UnsupportedError(`Nenhum compilador C++ ${family ?? 'conhecido'} foi encontrado. Nada é instalado automaticamente; use o Compiler Explorer na plataforma ou instale uma toolchain.`);
  // Sem preferência declarada, vale o primeiro que atende; com preferência, o executor recusa o que ela não oferece.
  return candidates.find((t) => build.sanitizers.every((s) => t.sanitizers.includes(s))) ?? candidates[0];
}

/** Só sobrescreve um arquivo que seja um relatório do próprio Runtime. */
async function ensureWritable(path: string): Promise<void> {
  let existing: string;
  try {
    existing = await readFile(path, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return;
    throw new UsageError(`Não é possível gravar em ${path}: ${(err as Error).message}`);
  }
  try {
    if ((JSON.parse(existing) as { format?: unknown }).format === REPORT_FORMAT) return;
  } catch {
    // Não é JSON: cai na recusa abaixo.
  }
  throw new UsageError(`${path} já existe e não é um relatório do Cerne Runtime; escolha outro --out.`);
}

async function run(manifestPath: string, options: Record<string, string | boolean | undefined>, io: Io, signal: AbortSignal): Promise<number> {
  const { subject, request } = await loadProject(manifestPath);
  request.build = { ...request.build, sanitizers: sanitizersFrom(options.sanitize as string | undefined, request.build.sanitizers), assembly: request.build.assembly || options.assembly === true };

  if (options['trust-host-code'] !== true) {
    io.err(
      printable(
        [
          `Nada foi compilado nem executado: ${subject.id} — ${subject.title}`,
          ...request.files.map((f) => `  ${f.path} (${Buffer.byteLength(f.content)} bytes)`),
          '',
          'O Cerne Runtime não tem execução isolada nesta versão. C++ compilado roda com as suas permissões: pode ler,',
          'alterar e apagar seus arquivos e usar a rede. Pasta temporária, tempo limite e validação não são um sandbox.',
          '',
          '- Código que você escreveu ou leu por inteiro: repita o comando com --trust-host-code.',
          '- Código de terceiros: não execute aqui. Use o Compiler Explorer, que roda no sandbox do serviço.',
        ].join('\n'),
      ),
    );
    return EXIT.untrusted;
  }

  const stem = fileStem(subject.id);
  const out = resolve(typeof options.out === 'string' ? options.out : `${stem}.cerne-report.json`);
  if (!out.endsWith('.json')) throw new UsageError('--out deve terminar em .json.');
  await ensureWritable(out);
  const artifactsDir = out.replace(/\.json$/, '-artifacts');

  const toolchain = await chooseToolchain(options.toolchain as string | undefined, request.build);
  io.err('AVISO: executando sem isolamento, com as suas permissões, porque você declarou confiar neste código.');
  const executor = createLocalExecutor({
    toolchain,
    onArtifact: async (file, content) => {
      await mkdir(artifactsDir, { recursive: true });
      await writeFile(join(artifactsDir, file), content);
    },
  });
  const report = await executor.run(subject, request, signal);
  await writeFile(out, `${JSON.stringify(report, null, 2)}\n`);
  io.out(formatReport(report));
  io.out(`relatório   ${out}`);
  if (report.artifacts.length) io.out(`assembly    ${artifactsDir} (${report.artifacts.map((a) => `${a.source} → ${basename(a.file)}`).join(', ')})`);
  return report.status === 'passed' || report.status === 'executed' ? EXIT.ok : report.status === 'cancelled' ? EXIT.cancelled : EXIT.failed;
}

async function doctor(io: Io): Promise<number> {
  const toolchains = await findToolchains();
  if (!toolchains.length) io.out('compiladores: nenhum encontrado (Visual Studio com C++, LLVM ou g++ no PATH)');
  for (const t of toolchains) io.out(printable(`${t.family.padEnd(6)} ${t.name}\n       ${t.compiler}\n       sanitizers declarados: ${t.sanitizers.join(', ') || 'nenhum'} (cada uso é confirmado com um defeito de controle)`));
  io.out('isolamento: não implementado nesta versão — só código em que você confia, com --trust-host-code');
  return toolchains.length ? EXIT.ok : EXIT.unsupported;
}

export async function main(argv: string[], io: Io, signal: AbortSignal): Promise<number> {
  try {
    const { values, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      strict: true,
      options: {
        'trust-host-code': { type: 'boolean' },
        toolchain: { type: 'string' },
        sanitize: { type: 'string' },
        assembly: { type: 'boolean' },
        out: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
    });
    const [command, target, ...rest] = positionals;
    if (values.help || command === undefined) {
      io.out(USAGE);
      return values.help ? EXIT.ok : EXIT.invalid;
    }
    if (command === 'doctor' && target === undefined) return await doctor(io);
    if ((command === 'validate' || command === 'run') && target !== undefined && !rest.length) {
      if (command === 'run') return await run(target, values, io, signal);
      const { subject, request } = await loadProject(target);
      io.out(printable(`Manifesto válido: ${subject.id} · ${request.files.length} arquivo(s) · ${request.cases.length} caso(s)`));
      return EXIT.ok;
    }
    throw new UsageError('Comando não reconhecido.');
  } catch (err) {
    if (err instanceof InvalidDocument) {
      io.err(printable(['Documento inválido:', ...err.issues.map((i) => `  ${i.path ? `${i.path}: ` : ''}${i.message}`)].join('\n')));
      return EXIT.invalid;
    }
    if (err instanceof UnsupportedError) {
      io.err(printable(err.message));
      return EXIT.unsupported;
    }
    if (err instanceof UsageError || (err as NodeJS.ErrnoException).code?.startsWith('ERR_PARSE_ARGS')) {
      io.err(printable(`${(err as Error).message}\n\n${USAGE}`));
      return EXIT.invalid;
    }
    throw err;
  }
}
