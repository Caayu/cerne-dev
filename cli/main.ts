import { basename, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { CancelledError, InfrastructureError, IsolationError, SANITIZERS, UnsupportedError, type BuildConfig, type ExecutionReport, type Sanitizer } from '../src/runtime/contract.ts';
import { BUILD_LABEL, OUTCOME_LABEL } from '../src/runtime/labels.ts';
import { fileStem } from '../src/runtime/manifest.ts';
import { InvalidDocument } from '../src/runtime/validate.ts';
import { createLocalExecutor } from './localExecutor.ts';
import { openOutput, OutputError } from './output.ts';
import { loadProject } from './project.ts';
import { benchCapabilities, benchList, benchRun, benchShow } from './bench/command.ts';
import { debugBuild, debugDoctor, debugServe } from './debugger/command.ts';
import { diagnose, listOwned, prepareEnvironment, removeOwned, selectOrphans } from './sandbox/environment.ts';
import { Docker, findDocker, inspectEngine } from './sandbox/docker.ts';
import { buildImage, locateImage } from './sandbox/image.ts';
import { createSandboxExecutor, type SandboxFamily } from './sandbox/sandboxExecutor.ts';
import { findToolchains, type LocalToolchain } from './toolchains.ts';
import { ContentError, contentAudit, contentCoverage, contentImport, contentInspect, contentInventory, contentValidate, contentVerify, defaultDeps, readPackage } from './content/command.ts';
import { StoreError } from './content/store.ts';
import { revisionExport, revisionImport, revisionInspect, revisionRevert, revisionValidate } from './content/revision.ts';
import { contentSchema } from './content/schema.ts';
import { REVISION_FORMAT } from '../src/content/revisions/format.ts';
import { defaultUnrealDeps, unrealBuild, unrealDetect, unrealDoctor, UnrealError, unrealProbe, unrealTest, unrealTrace } from './unreal/command.ts';
import { baseline } from '../src/content/baseline.ts';

export const EXIT = { ok: 0, failed: 1, invalid: 2, unsupported: 3, untrusted: 4, infrastructure: 5, isolation: 6, cancelled: 130 } as const;

const USAGE = `Cerne Runtime — compila e executa C++ de verdade, na sua máquina.

  node cli/cerne.mjs doctor                    mostra o que está instalado
  node cli/cerne.mjs validate <manifesto>      confere o manifesto, sem compilar
  node cli/cerne.mjs run <manifesto> --sandbox [opções]            Cerne Sandbox: container Docker restrito
  node cli/cerne.mjs run <manifesto> --trust-host-code [opções]    Cerne Native: sem isolamento

  node cli/cerne.mjs sandbox doctor            verifica o Docker, a imagem e o isolamento de verdade
  node cli/cerne.mjs sandbox build             constrói a imagem (baixa a base e os pacotes: só por este comando)
  node cli/cerne.mjs sandbox list              lista os containers criados pelo Runtime
  node cli/cerne.mjs sandbox clean [--all]     remove os containers órfãos do Runtime (e só eles)

  node cli/cerne.mjs debug serve [--port <n>] [--origin <url>]     serviço local dos Workbenches (loopback)
      --trust-host-code   permite benchmarks do Cerne Native, sem isolamento, autorizados um a um na interface
  node cli/cerne.mjs debug build               constrói a imagem de debugging sobre a do Sandbox (baixa o GDB)
  node cli/cerne.mjs debug doctor              verifica a imagem e o perfil de debugging em um container real

  node cli/cerne.mjs bench capabilities        o que dá para medir nesta máquina
  node cli/cerne.mjs bench list                experimentos do Performance Lab
  node cli/cerne.mjs bench run <experimento|pedido.json> --sandbox|--trust-host-code [--toolchain <f>] [--quick] [--out <arquivo>]
  node cli/cerne.mjs bench show <resultado.json>   confere e resume um resultado

  node cli/cerne.mjs content validate <pacote.json>     confere o pacote editorial contra a plataforma, sem compilar nem escrever
  node cli/cerne.mjs content inspect <pacote.json>      mostra o que o pacote traz, para a revisão editorial
  node cli/cerne.mjs content import <pacote.json> --sandbox|--trust-host-code [--dry-run]
                                               valida, compila o código do pacote de verdade, instala e roda a suíte de conteúdo
                                               e o typecheck; qualquer falha restaura o estado anterior (backup em .cerne/)
  node cli/cerne.mjs content verify             lock, arquivos instalados e módulo gerado coerentes; pacotes revalidados
  node cli/cerne.mjs content inventory [--out <arquivo.json>]   inventário de aulas, conceitos e pacotes
  node cli/cerne.mjs content coverage [--out <arquivo.json>]    cobertura por área, camada e conceito
  node cli/cerne.mjs content audit [--out <arquivo.json>]       rubrica estrutural de 100 pontos por aula (e um .md ao lado)
  node cli/cerne.mjs content export <aula…> [--out <pasta>] [--without <revisão>]  dossiê da aula para escrever uma revisão
  node cli/cerne.mjs content revert <revisão> [--dry-run]       retira uma revisão instalada (nada do aluno é apagado)
  node cli/cerne.mjs content schema [--out <pasta>]             JSON Schema dos formatos editoriais
                  (validate, inspect e import aceitam também uma revisão de aula: docs/editorial/REVISOES.md)

  node cli/cerne.mjs unreal detect [--engine <pasta>]   instalações da Unreal Engine nesta máquina (só lê)
  node cli/cerne.mjs unreal doctor [--engine <pasta>]   toolchain pelas regras da engine e o que a ponte consegue fazer aqui
  node cli/cerne.mjs unreal probe --trust-host-code [--engine <pasta>] [--out <evidência.json>]
                                               sem compilar: testes da própria engine com trace, lido pelo Insights
  node cli/cerne.mjs unreal build --trust-host-code [--engine <pasta>] [--out <evidência.json>]
                                               copia o projeto educacional para uma pasta só da Cerne e compila o módulo
  node cli/cerne.mjs unreal test --trust-host-code [--engine <pasta>] [--out <evidência.json>]
                                               testes de automação Cerne.Bridge no editor sem janela (-nullrhi)
  node cli/cerne.mjs unreal trace --trust-host-code [--engine <pasta>] [--out <evidência.json>]
                                               os mesmos testes com trace (cpu, frame), lido pelo Unreal Insights sem janela

Opções de run:
  --sandbox               compila e executa em um container Docker local, sem rede e sem privilégios
  --trust-host-code       você confia neste código: ele roda sem isolamento, com as suas permissões
  --toolchain <família>   sandbox: gcc (padrão) ou clang · native: msvc, clang ou gcc (padrão: o primeiro que atende)
  --sanitize <lista>      address, undefined ou address,undefined
  --assembly              grava o Assembly ao lado do relatório
  --out <arquivo.json>    destino do relatório

Opções de sandbox build:
  --snapshot <data|none>  snapshot do Ubuntu dos pacotes (padrão: o do Dockerfile); none = repositório corrente
  --proxy-from-env        repassa HTTP_PROXY/HTTPS_PROXY do terminal ao build

Saída: 0 aprovado ou executado · 1 reprovado · 2 manifesto ou uso inválido · 3 sem suporte (Docker ou imagem ausentes, por exemplo)
       4 sem modalidade escolhida · 5 falha de infraestrutura (Docker) · 6 isolamento não garantido, nada executado · 130 cancelado`;

export interface Io {
  out: (line: string) => void;
  err: (line: string) => void;
}

class UsageError extends Error {}

/** O runtime da Apple recusa `detect_leaks`: um programa com vazamento termina "limpo" no Native. */
const NO_LEAK_DETECTION = 'no macOS, o AddressSanitizer do Cerne Native não detecta vazamentos de memória (LeakSanitizer indisponível). Para vazamentos, use --sandbox.';

/** O texto vem de programas e manifestos: não pode comandar o terminal. */
const printable = (text: string): string => text.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, '�');

const STATUS: Record<ExecutionReport['status'], string> = {
  passed: 'APROVADO — compilou sem warnings e todos os casos passaram',
  executed: 'EXECUTADO — há casos sem saída esperada, então não há aprovação',
  failed: 'REPROVADO',
  'build-failed': 'O BUILD FALHOU',
  cancelled: 'CANCELADO',
};

function isolationLines(r: ExecutionReport): string[] {
  const sb = r.sandbox;
  if (r.isolation !== 'container' || !sb) return ['isolamento  nenhum: o programa rodou com as suas permissões'];
  const mib = (n: number) => `${Math.round(n / 1024 / 1024)} MiB`;
  return [
    `isolamento  container Docker restrito (${sb.engine}) · execução ${sb.runId}`,
    `imagem      ${sb.image.reference} · ${sb.image.id}`,
    `proteções   usuário ${sb.user} · sem rede · sem capabilities · no-new-privileges · seccomp ${sb.seccomp.profile} · raiz somente leitura`,
    `observado   uid ${sb.observed.uid} · capabilities ${sb.observed.capEff} · seccomp modo ${sb.observed.seccompMode} · interfaces de rede ativas além de lo: ${sb.observed.foreignInterfaces}`,
    `limites     build ${sb.build.cpus} CPU, ${mib(sb.build.memoryBytes)}, ${sb.build.pids} processos · casos ${sb.run.cpus} CPU, ${mib(sb.run.memoryBytes)}, ${sb.run.pids} processos`,
  ];
}

export function formatReport(r: ExecutionReport): string {
  const lines = [
    `${r.subject.id} — ${r.subject.title}`,
    `compilador  ${r.toolchain.name}`,
    `flags       ${[...r.flags.compile, ...(r.flags.link.length ? ['| link:', ...r.flags.link] : [])].join(' ')}`,
    ...isolationLines(r),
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

async function chooseToolchain(family: string | undefined, build: BuildConfig, signal: AbortSignal): Promise<LocalToolchain> {
  if (family !== undefined && !['msvc', 'clang', 'gcc'].includes(family)) throw new UsageError(`Toolchain desconhecida: "${family}".`);
  const all = await findToolchains(signal);
  if (signal.aborted) throw new CancelledError('Cancelado antes de compilar: nada foi executado nem gravado.');
  const candidates = all.filter((t) => family === undefined || t.family === family);
  if (!candidates.length) throw new UnsupportedError(`Nenhum compilador C++ ${family ?? 'conhecido'} foi encontrado. Nada é instalado automaticamente; use o Compiler Explorer na plataforma ou instale uma toolchain.`);
  // Sem preferência declarada, vale o primeiro que atende; com preferência, o executor recusa o que ela não oferece.
  return candidates.find((t) => build.sanitizers.every((s) => t.sanitizers.includes(s))) ?? candidates[0];
}

async function nativeExecutor(family: string | undefined, build: BuildConfig, output: Awaited<ReturnType<typeof openOutput>>, io: Io, signal: AbortSignal) {
  const toolchain = await chooseToolchain(family, build, signal);
  io.err('AVISO: executando sem isolamento, com as suas permissões, porque você declarou confiar neste código.');
  if (process.platform === 'darwin' && build.sanitizers.includes('address')) io.err(`AVISO: ${NO_LEAK_DETECTION}`);
  return createLocalExecutor({ toolchain, onArtifact: output.writeArtifact, onNotice: (message) => io.err(printable(`AVISO: ${message}`)) });
}

/** Sem Docker, sem imagem ou sem proteção disponível, a execução é recusada: nunca há reserva nativa. */
async function sandboxExecutor(family: string | undefined, output: Awaited<ReturnType<typeof openOutput>>, io: Io, signal: AbortSignal) {
  if (family !== undefined && family !== 'gcc' && family !== 'clang') {
    if (['msvc'].includes(family)) throw new UnsupportedError('O Cerne Sandbox usa containers Linux: só há gcc e clang. O MSVC existe apenas no Cerne Native (--trust-host-code).');
    throw new UsageError(`Toolchain desconhecida: "${family}".`);
  }
  const env = await prepareEnvironment(signal);
  if (signal.aborted) throw new CancelledError('Cancelado antes de compilar: nada foi executado nem gravado.');
  io.err(`Cerne Sandbox: ${env.image.reference} (${env.image.id.slice(0, 19)}…) em ${env.engine.os}/${env.engine.arch}, Docker ${env.engine.serverVersion}.`);
  return createSandboxExecutor({ env, family: (family ?? 'gcc') as SandboxFamily, onArtifact: output.writeArtifact, onNotice: (message) => io.err(printable(`AVISO: ${message}`)) });
}

async function run(manifestPath: string, options: Record<string, unknown>, io: Io, signal: AbortSignal): Promise<number> {
  const { subject, request } = await loadProject(manifestPath);
  request.build = { ...request.build, sanitizers: sanitizersFrom(options.sanitize as string | undefined, request.build.sanitizers), assembly: request.build.assembly || options.assembly === true };

  const sandbox = options.sandbox === true;
  const native = options['trust-host-code'] === true;
  if (sandbox && native) throw new UsageError('Escolha uma modalidade: --sandbox (container) ou --trust-host-code (sem isolamento), não as duas.');
  if (!sandbox && !native) {
    io.err(
      printable(
        [
          `Nada foi compilado nem executado: ${subject.id} — ${subject.title}`,
          ...request.files.map((f) => `  ${f.path} (${Buffer.byteLength(f.content)} bytes)`),
          '',
          'Escolha como executar:',
          '- --sandbox: compila e executa em um container Docker restrito (sem rede, sem root, sem acesso aos seus arquivos).',
          '  Exige o Docker e a imagem preparada: node cli/cerne.mjs sandbox doctor',
          '- --trust-host-code: Cerne Native, sem isolamento. O programa roda com as suas permissões: pode ler, alterar e apagar',
          '  seus arquivos e usar a rede. Só para código que você escreveu ou leu por inteiro.',
          '- Código de terceiros: use --sandbox ou o Compiler Explorer. Nunca --trust-host-code.',
        ].join('\n'),
      ),
    );
    return EXIT.untrusted;
  }

  const stem = fileStem(subject.id);
  const out = resolve(typeof options.out === 'string' ? options.out : `${stem}.cerne-report.json`);
  const output = await openOutput(out, request.build.assembly);

  const executor = sandbox ? await sandboxExecutor(options.toolchain as string | undefined, output, io, signal) : await nativeExecutor(options.toolchain as string | undefined, request.build, output, io, signal);
  const report = await executor.run(subject, request, signal);
  // O resultado aparece mesmo que a gravação falhe.
  io.out(formatReport(report));
  await output.writeReport(report);
  io.out(`relatório   ${out}`);
  if (report.artifacts.length) io.out(`assembly    ${output.directory} (${report.artifacts.map((a) => `${a.source} → ${basename(a.file)}`).join(', ')}) · alvo ${report.platform}`);
  return report.status === 'passed' || report.status === 'executed' ? EXIT.ok : report.status === 'cancelled' ? EXIT.cancelled : EXIT.failed;
}

async function doctor(io: Io): Promise<number> {
  const toolchains = await findToolchains();
  if (!toolchains.length) io.out('compiladores: nenhum encontrado (Visual Studio com C++, LLVM ou g++ no PATH)');
  for (const t of toolchains) io.out(printable(`${t.family.padEnd(6)} ${t.name}\n       ${t.compiler}\n       sanitizers declarados: ${t.sanitizers.join(', ') || 'nenhum'} (cada uso é confirmado com um defeito de controle)`));
  io.out('Cerne Native (--trust-host-code): sem isolamento; só para código em que você confia.');
  if (process.platform === 'darwin') io.out(`  limitação: ${NO_LEAK_DETECTION}`);
  const docker = findDocker();
  io.out(docker ? 'Cerne Sandbox (--sandbox): Docker encontrado; rode `sandbox doctor` para a verificação completa.' : 'Cerne Sandbox (--sandbox): indisponível — o comando docker não está no PATH.');
  return toolchains.length || docker ? EXIT.ok : EXIT.unsupported;
}

async function sandboxCommand(action: string | undefined, options: Record<string, unknown>, io: Io, signal: AbortSignal): Promise<number> {
  if (action === 'doctor') return (await diagnose((line) => io.out(printable(line)), signal)) ? EXIT.ok : EXIT.unsupported;
  const path = findDocker();
  if (!path) throw new UnsupportedError('O comando `docker` não está no PATH. Instale o Docker Desktop ou o Docker Engine; a Cerne não instala nada por conta própria.');
  const docker = new Docker(path);
  if (action === 'build') {
    await inspectEngine(docker, signal);
    const snapshot = options.snapshot as string | undefined;
    if (snapshot !== undefined && snapshot !== 'none' && !/^\d{8}T\d{6}Z$/.test(snapshot)) throw new UsageError('--snapshot deve ser AAAAMMDDTHHMMSSZ ou none.');
    io.err('Construindo a imagem do Cerne Sandbox: o Docker vai baixar a imagem-base e os pacotes (rede) — este é o único comando que faz isso.');
    const code = await buildImage(docker, { snapshot, proxyFromEnv: options['proxy-from-env'] === true, signal });
    if (code !== 0) throw new InfrastructureError(`docker build terminou com código ${code}.`);
    const image = await locateImage(docker, signal);
    io.out(printable(`imagem pronta: ${image.reference}\nid: ${image.id}\nsnapshot dos pacotes: ${image.snapshot}\nConfira com: node cli/cerne.mjs sandbox doctor`));
    return EXIT.ok;
  }
  if (action === 'list' || action === 'clean') {
    await inspectEngine(docker, signal);
    const owned = await listOwned(docker);
    const { remove, keep } = selectOrphans(owned, Date.now(), action === 'clean' && options.all === true);
    if (action === 'list') {
      if (!owned.length) io.out('Nenhum container criado pelo Runtime.');
      for (const c of owned) io.out(printable(`${c.name}  ${c.state}  execução ${c.runId}  prazo ${new Date(c.expires).toISOString()}  ${remove.includes(c) ? 'ÓRFÃO' : 'em uso'}`));
      return EXIT.ok;
    }
    const { removed, failed } = await removeOwned(docker, remove);
    io.out(`${removed} container(s) do Runtime removido(s); ${keep.length} em uso mantido(s). Containers de outros projetos não são tocados.`);
    for (const f of failed) io.err(printable(`não removido: ${f}`));
    return failed.length ? EXIT.infrastructure : EXIT.ok;
  }
  throw new UsageError('Comando de sandbox não reconhecido (doctor, build, list, clean).');
}

async function debugCommand(action: string, options: Record<string, unknown>, io: Io, signal: AbortSignal): Promise<number> {
  const path = findDocker();
  // O serviço abre sem Docker: os benchmarks nativos não dependem dele.
  if (!path && action !== 'serve') throw new UnsupportedError('O comando `docker` não está no PATH. Instale o Docker Desktop ou o Docker Engine; a Cerne não instala nada por conta própria.');
  const docker = path ? new Docker(path) : null;
  if (action === 'build') await debugBuild(docker!, options['proxy-from-env'] === true, io, signal);
  else if (action === 'doctor') await debugDoctor(io, signal);
  else if (action === 'serve') {
    const port = options.port === undefined ? undefined : Number(options.port);
    if (port !== undefined && !(Number.isInteger(port) && port >= 1024 && port <= 65_535)) throw new UsageError('--port deve ser um inteiro de 1024 a 65535.');
    const origins = (options.origin as string[] | undefined) ?? [];
    const bad = origins.find((o) => !/^http:\/\/(?:localhost|127\.0\.0\.1):\d{2,5}$/.test(o));
    if (bad !== undefined) throw new UsageError(`--origin precisa ser um endereço local, como http://localhost:5173 (recebido: ${bad}).`);
    await debugServe(docker, { port, origins, allowNative: options['trust-host-code'] === true }, io, signal);
  } else throw new UsageError('Comando de debug não reconhecido (serve, build, doctor).');
  return EXIT.ok;
}

async function unrealCommand(action: string | undefined, rest: string[], options: Record<string, unknown>, io: Io, signal: AbortSignal): Promise<number> {
  const safe: Io = { out: (l) => io.out(printable(l)), err: (l) => io.err(printable(l)) };
  const engine = typeof options.engine === 'string' ? options.engine : undefined;
  const deps = defaultUnrealDeps(process.cwd(), engine, baseline.unreal.version);
  const run = { engine, trusted: options['trust-host-code'] === true, out: typeof options.out === 'string' ? options.out : undefined };
  if (rest.length) throw new UsageError('Comando de unreal não recebe argumentos posicionais.');
  if (process.platform !== 'win32' && action !== 'detect') {
    safe.err('BLOQUEADO: a ponte com a Unreal só foi implementada e verificada no Windows x64.');
    return 3;
  }
  try {
    if (action === 'detect') return unrealDetect(deps, safe);
    if (action === 'doctor') return unrealDoctor(deps, engine, safe);
    if (action === 'build') return await unrealBuild(deps, run, safe, signal);
    if (action === 'test') return await unrealTest(deps, run, safe, signal);
    if (action === 'trace') return await unrealTrace(deps, run, safe, signal);
    if (action === 'probe') return await unrealProbe(deps, run, safe, signal);
  } catch (err) {
    if (err instanceof UnrealError) {
      safe.err(err.message);
      return err.exit;
    }
    throw err;
  }
  throw new UsageError('Comando de unreal não reconhecido (detect, doctor, probe, build, test, trace).');
}

/** Só para escolher o comando; quem lê e valida de verdade é o próprio comando, que também relata o erro de leitura. */
async function formatOf(path: string): Promise<unknown> {
  try {
    return ((await readPackage(path)).raw as { format?: unknown } | null)?.format;
  } catch {
    return undefined;
  }
}

async function contentCommand(action: string | undefined, rest: string[], options: Record<string, unknown>, io: Io, signal: AbortSignal): Promise<number> {
  const safe: Io = { out: (l) => io.out(printable(l)), err: (l) => io.err(printable(l)) };
  const sandbox = options.sandbox === true;
  const native = options['trust-host-code'] === true;
  if (sandbox && native) throw new UsageError('Escolha uma modalidade: --sandbox (container) ou --trust-host-code (sem isolamento), não as duas.');
  // O import compila o código do pacote; a modalidade é escolha explícita, como em `run`.
  const noFiles = { directory: '', writeArtifact: async () => {}, writeReport: async () => {} };
  const executor = sandbox
    ? () => sandboxExecutor(options.toolchain as string | undefined, noFiles, safe, signal)
    : native
      ? () => nativeExecutor(options.toolchain as string | undefined, { standard: 'c++20', optimization: 'O1', sanitizers: [], assembly: false }, noFiles, safe, signal)
      : undefined;
  const deps = defaultDeps(process.cwd(), executor);
  const out = typeof options.out === 'string' ? options.out : undefined;
  const without = typeof options.without === 'string' ? options.without : undefined;
  const dryRun = options['dry-run'] === true;
  try {
    // O campo `format` do arquivo diz se é um pacote (aula nova) ou uma revisão (aula escrita em TypeScript).
    const revision = (action === 'validate' || action === 'inspect' || action === 'import') && rest.length === 1 && (await formatOf(rest[0])) === REVISION_FORMAT;
    if (revision && action === 'validate') return await revisionValidate(rest[0], deps, safe);
    if (revision && action === 'inspect') return await revisionInspect(rest[0], deps, safe);
    if (revision && action === 'import') return await revisionImport(rest[0], { dryRun }, deps, safe, signal);
    if (action === 'export' && rest.length) return await revisionExport(rest, { out, without }, deps, safe);
    if (action === 'revert' && rest.length === 1) return await revisionRevert(rest[0], { dryRun }, deps, safe, signal);
    if (action === 'schema' && !rest.length) return await contentSchema(out, deps.root, safe);
    if (action === 'validate' && rest.length === 1) return await contentValidate(rest[0], deps, safe);
    if (action === 'inspect' && rest.length === 1) return await contentInspect(rest[0], deps, safe);
    if (action === 'import' && rest.length === 1) return await contentImport(rest[0], { dryRun }, deps, safe, signal);
    if (action === 'verify' && !rest.length) return await contentVerify(deps, safe);
    if (action === 'inventory' && !rest.length) return await contentInventory(out, deps, safe);
    if (action === 'coverage' && !rest.length) return await contentCoverage(out, deps, safe);
    if (action === 'audit' && !rest.length) return await contentAudit(out, deps, safe);
  } catch (err) {
    if (err instanceof ContentError) {
      safe.err(err.message);
      return err.exit;
    }
    if (err instanceof StoreError) {
      safe.err(err.message);
      return EXIT.failed;
    }
    throw err;
  }
  throw new UsageError('Comando de content não reconhecido (validate, inspect, import, verify, inventory, coverage, audit, export, revert, schema).');
}

export async function main(argv: string[], io: Io, signal: AbortSignal): Promise<number> {
  try {
    const { values, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      strict: true,
      options: {
        'trust-host-code': { type: 'boolean' },
        sandbox: { type: 'boolean' },
        snapshot: { type: 'string' },
        'proxy-from-env': { type: 'boolean' },
        all: { type: 'boolean' },
        toolchain: { type: 'string' },
        sanitize: { type: 'string' },
        assembly: { type: 'boolean' },
        quick: { type: 'boolean' },
        'dry-run': { type: 'boolean' },
        out: { type: 'string' },
        port: { type: 'string' },
        origin: { type: 'string', multiple: true },
        without: { type: 'string' },
        engine: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
    });
    const [command, target, ...rest] = positionals;
    if (values.help || command === undefined) {
      io.out(USAGE);
      return values.help ? EXIT.ok : EXIT.invalid;
    }
    if (command === 'doctor' && target === undefined) return await doctor(io);
    if (command === 'sandbox' && target !== undefined && !rest.length) return await sandboxCommand(target, values, io, signal);
    if (command === 'debug' && target !== undefined && !rest.length) return await debugCommand(target, values, io, signal);
    if (command === 'bench') {
      const safe: Io = { out: (l) => io.out(printable(l)), err: (l) => io.err(printable(l)) };
      if (target === 'capabilities' && !rest.length) return await benchCapabilities(safe), EXIT.ok;
      if (target === 'list' && !rest.length) return benchList(safe), EXIT.ok;
      if (target === 'show' && rest.length === 1) return await benchShow(rest[0], safe), EXIT.ok;
      if (target === 'run' && rest.length === 1) return await benchRun(rest[0], { sandbox: values.sandbox === true, native: values['trust-host-code'] === true, toolchain: values.toolchain, quick: values.quick === true, out: values.out }, safe, signal);
      throw new UsageError('Comando de bench não reconhecido (capabilities, list, run, show).');
    }
    if (command === 'content') return await contentCommand(target, rest, values, io, signal);
    if (command === 'unreal') return await unrealCommand(target, rest, values, io, signal);
    if ((command === 'validate' || command === 'run') && target !== undefined && !rest.length) {
      if (command === 'run') return await run(target, values, io, signal);
      const { subject, request } = await loadProject(target);
      io.out(printable(`Manifesto válido: ${subject.id} · ${request.files.length} arquivo(s) · ${request.cases.length} caso(s)`));
      return EXIT.ok;
    }
    throw new UsageError('Comando não reconhecido.');
  } catch (err) {
    // Um Ctrl+C durante a preparação derruba a operação em curso: é cancelamento, não falha do Docker.
    if (signal.aborted && (err instanceof InfrastructureError || err instanceof UnsupportedError || err instanceof IsolationError)) {
      io.err('Cancelado: nenhum relatório foi produzido.');
      return EXIT.cancelled;
    }
    if (err instanceof InvalidDocument) {
      io.err(printable(['Documento inválido:', ...err.issues.map((i) => `  ${i.path ? `${i.path}: ` : ''}${i.message}`)].join('\n')));
      return EXIT.invalid;
    }
    if (err instanceof UnsupportedError) {
      io.err(printable(err.message));
      return EXIT.unsupported;
    }
    if (err instanceof OutputError) {
      io.err(printable(err.message));
      return EXIT.invalid;
    }
    if (err instanceof CancelledError) {
      io.err(err.message);
      return EXIT.cancelled;
    }
    if (err instanceof InfrastructureError) {
      io.err(printable(`Falha de infraestrutura (o Docker ou o sistema, não o seu código): ${err.message}\nNenhum relatório foi produzido.`));
      return EXIT.infrastructure;
    }
    if (err instanceof IsolationError) {
      io.err(printable(`Isolamento não garantido: ${err.message}\nNão há execução nativa de reserva.`));
      return EXIT.isolation;
    }
    if (err instanceof UsageError || (err as NodeJS.ErrnoException).code?.startsWith('ERR_PARSE_ARGS')) {
      io.err(printable(`${(err as Error).message}\n\n${USAGE}`));
      return EXIT.invalid;
    }
    throw err;
  }
}
