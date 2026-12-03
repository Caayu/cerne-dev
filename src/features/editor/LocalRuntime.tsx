import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import type { CodeExercise } from '@/content/schema';
import type { ExecutionReport, SandboxInfo } from '@/runtime/contract';
import { MODALITY_LABEL, modalityOf } from '@/runtime/labels';
import { fileStem } from '@/runtime/manifest';
import { readReport } from '@/runtime/report';
import { InvalidDocument } from '@/runtime/validate';
import { CopyButton } from '@/ui/code/CodeBlock';
import { Badge, Button, Segmented } from '@/ui/primitives';
import { ExecutionResult } from './ExecutionResult';
import { exerciseManifest, exerciseSubject, matchReport, type ReportMatch } from './exerciseRequest';
import { HOST, hostSystem, runCommand } from './hostCommands';
import { useLatestRun } from './latestRun';

export interface LocalReport {
  report: ExecutionReport;
  fileName: string;
}

interface PanelProps {
  id: string;
  lessonId: string;
  exercise: CodeExercise;
  code: string;
  onReport: (report: LocalReport | null) => void;
}

const MAX_ISSUES = 6;

type Mode = 'sandbox' | 'native';

const MODES: { value: Mode; label: string; title: string }[] = [
  { value: 'sandbox', label: 'Cerne Sandbox · container', title: 'Compila e executa em um container Docker local restrito' },
  { value: 'native', label: 'Cerne Native · sem isolamento', title: 'Compila e executa na sua máquina, com as suas permissões' },
];

const PREPARE = ['node cli/cerne.mjs sandbox build', 'node cli/cerne.mjs sandbox doctor'];

function Command({ text, label }: { text: string; label: string }) {
  return (
    <div className="flex items-start gap-2 rounded-sm border border-line bg-canvas px-3 py-2">
      <code className="min-w-0 flex-1 font-mono text-[0.78rem] break-all text-fg/90">{text}</code>
      <CopyButton text={text} label={label} />
    </div>
  );
}

/** Exporta o exercício para o CLI e importa o relatório. O navegador não executa nada na máquina. */
export function LocalRuntimePanel({ id, lessonId, exercise, code, onReport }: PanelProps) {
  const input = useRef<HTMLInputElement>(null);
  const importing = useLatestRun();
  const [exported, setExported] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [mode, setMode] = useState<Mode>('sandbox');

  const subject = exerciseSubject(lessonId, exercise);
  const fileName = `${fileStem(subject.id)}.cerne.json`;
  const reportName = `${fileStem(subject.id)}.cerne-report.json`;
  const system = hostSystem(navigator.userAgent);
  const command = runCommand(system, fileName, mode);

  const download = () => {
    const manifest = exerciseManifest(lessonId, exercise, code);
    const url = URL.createObjectURL(new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
  };

  const read = async (file: File) => {
    const signal = importing.begin();
    setProblems([]);
    try {
      const report = await readReport(file);
      // Recusa relatórios de outro exercício ou de outra origem.
      await matchReport(lessonId, exercise, code, report);
      // Outro arquivo foi escolhido, ou o painel foi fechado, enquanto este era lido.
      if (signal.aborted) return;
      onReport({ report, fileName: file.name });
    } catch (err) {
      if (signal.aborted) return;
      onReport(null);
      if (err instanceof InvalidDocument) {
        const all = err.issues.map((i) => (i.path ? `${i.path}: ${i.message}` : i.message));
        setProblems(all.length > MAX_ISSUES ? [...all.slice(0, MAX_ISSUES), `… e mais ${all.length - MAX_ISSUES} problema(s)`] : all);
      } else setProblems([err instanceof Error ? err.message : String(err)]);
    }
  };

  return (
    <section id={id} className="space-y-3 border-b border-line px-5 py-4 text-[0.88rem]" aria-label="Execução local com o Cerne Runtime">
      <ul className="grid max-w-[52rem] gap-x-6 gap-y-1 text-[0.82rem] text-muted md:grid-cols-3" aria-label="Modalidades de execução">
        <li>
          <span className="label mr-1.5 text-info">{MODALITY_LABEL['compiler-explorer']}</span>remoto: o botão “Compilar e executar” envia o código ao serviço.
        </li>
        <li>
          <span className="label mr-1.5 text-teal">{MODALITY_LABEL['cerne-sandbox']}</span>local, em container Docker restrito.
        </li>
        <li>
          <span className="label mr-1.5 text-warn">{MODALITY_LABEL['cerne-native']}</span>local, sem isolamento: só código seu.
        </li>
      </ul>
      <Segmented label="Modalidade de execução local" options={MODES} value={mode} onChange={setMode} />
      {mode === 'sandbox' ? (
        <div className="max-w-[46rem] space-y-1.5 text-muted">
          <p>
            Compila <strong className="font-medium text-fg">e</strong> executa dentro de um container Docker local: sem rede, sem root nem capabilities, sistema de arquivos raiz somente leitura, filtro seccomp, limites de CPU, memória e processos, e nenhum arquivo ou
            pasta seu montado. Se alguma dessas proteções não puder ser aplicada, a execução é recusada — nunca há reserva nativa.
          </p>
          <p className="text-2xs text-faint">
            Container reduz o risco, mas não é uma garantia absoluta contra código malicioso (ele compartilha o kernel do host). Exige {HOST[system].docker} e a imagem preparada, uma vez:
          </p>
          {PREPARE.map((c) => (
            <Command key={c} text={c} label={`Copiar: ${c}`} />
          ))}
          <p className="text-2xs text-faint">
            <span className="font-mono">sandbox build</span> baixa a imagem-base e os pacotes (único passo que usa a rede); <span className="font-mono">sandbox doctor</span> confere o Docker e o isolamento de verdade.
          </p>
        </div>
      ) : (
        <p className="max-w-[46rem] text-muted">
          O Cerne Native compila com o MSVC, Clang ou GCC já instalado na sua máquina e executa todos os casos. O programa roda <strong className="font-medium text-warn">sem isolamento, com as suas permissões</strong>: use só com código que você escreveu ou leu
          por inteiro. Para código de terceiros, use o Cerne Sandbox ou o Compiler Explorer.
          {system === 'macos' ? ' No macOS, o AddressSanitizer do Native não detecta vazamentos de memória; o Sandbox detecta.' : ''}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={download}>
          <Download size={13} aria-hidden /> Exportar exercício
        </Button>
        <Button size="sm" onClick={() => input.current?.click()}>
          <Upload size={13} aria-hidden /> Importar relatório
        </Button>
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="Arquivo de relatório do Cerne Runtime"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void read(file);
            e.target.value = '';
          }}
        />
        {exported ? (
          <span className="text-muted" role="status">
            Exportado com o código atual do editor: <span className="font-mono text-[0.8rem]">{fileName}</span>
          </span>
        ) : null}
      </div>
      <div>
        <p className="mb-1 text-muted">Na pasta do projeto, {HOST[system].shell} (ajuste o caminho se o navegador salvou em outro lugar):</p>
        <Command text={command} label="Copiar o comando" />
        <p className="mt-1 text-2xs text-faint">
          O relatório é gravado na pasta do projeto como <span className="font-mono">{reportName}</span>. Acrescente <span className="font-mono">--sanitize address</span> (ou <span className="font-mono">undefined</span>) para instrumentar com sanitizers,{' '}
          <span className="font-mono">--assembly</span> para gravar o Assembly{mode === 'sandbox' ? <> ou <span className="font-mono">--toolchain clang</span> para usar o Clang em vez do GCC</> : null}.
        </p>
      </div>
      {problems.length ? (
        <div role="alert" className="text-danger">
          <p className="font-medium">O relatório não foi importado.</p>
          <ul className="mt-1 list-disc pl-5 marker:text-faint">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

interface ResultProps {
  exercise: CodeExercise;
  local: LocalReport;
  match: ReportMatch | null;
  onClose: () => void;
}

const mib = (n: number) => `${Math.round(n / 1024 / 1024)} MiB`;

/** O que o relatório declara sobre o ambiente de isolamento. Declaração do arquivo importado, não verificação da plataforma. */
function SandboxDetails({ info, build }: { info: SandboxInfo; build: ExecutionReport['flags'] }) {
  const rows: [string, string][] = [
    ['Engine', info.engine],
    ['Imagem', `${info.image.reference} · ${info.image.id}`],
    ['Contexto da imagem', `sha256 ${info.image.contextHash}`],
    ['Seccomp', `${info.seccomp.profile} · sha256 ${info.seccomp.sha256}`],
    ['Usuário', info.user],
    ['Build', `${info.build.cpus} CPU · ${mib(info.build.memoryBytes)} · ${info.build.pids} processos · ${mib(info.build.tmpfsBytes)} de tmpfs`],
    ['Cada caso', `${info.run.cpus} CPU · ${mib(info.run.memoryBytes)} · ${info.run.pids} processos · ${mib(info.run.tmpfsBytes)} de tmpfs`],
    ['Lido de dentro do container', `uid ${info.observed.uid} · capabilities ${info.observed.capEff} · no-new-privileges ${info.observed.noNewPrivs ? 'ativo' : 'inativo'} · seccomp modo ${info.observed.seccompMode} · interfaces de rede ativas além de lo: ${info.observed.foreignInterfaces}`],
    ['Execução', info.runId],
    ['Flags do compilador', [...build.compile, ...(build.link.length ? ['| link:', ...build.link] : [])].join(' ')],
  ];
  return (
    <details className="rounded-sm border border-line bg-canvas px-3 py-2" open>
      <summary className="cursor-pointer text-[0.86rem] font-medium text-fg">Ambiente de execução</summary>
      <dl className="mt-2 grid gap-x-4 gap-y-1 text-[0.8rem] md:grid-cols-[11rem_1fr]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-faint">{k}</dt>
            <dd className="font-mono break-all text-fg/90">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-2xs text-faint">
        Declarações do arquivo importado: a plataforma confere que são coerentes entre si, mas não as autentica. Container não é garantia absoluta de isolamento.
      </p>
    </details>
  );
}

export function LocalReportResult({ exercise, local, match, onClose }: ResultProps) {
  const { report, fileName } = local;
  const modality = modalityOf(report);
  const sandboxed = modality === 'cerne-sandbox';
  return (
    <section className="border-t border-line" aria-label="Relatório local importado">
      <ExecutionResult
        report={report}
        listCases={Boolean(exercise.testCases?.length) || report.cases.length > 1}
        provenance={
          <>
            <span className={`label ${sandboxed ? 'text-teal' : 'text-warn'}`}>Relatório local importado</span>
            <Badge tone={sandboxed ? 'teal' : 'warn'}>{MODALITY_LABEL[modality]}</Badge>
            <span className="font-mono">{fileName}</span>
            <span>
              {report.platform ? `${report.platform} · ` : ''}
              {sandboxed ? 'container Docker restrito' : 'sem isolamento'}
            </span>
            <time dateTime={report.producedAt}>{new Date(report.producedAt).toLocaleString('pt-BR')}</time>
            {match?.sameSource === false ? <span className="text-warn">executou um código diferente do que está no editor</span> : null}
            {match?.sameSource === null ? <span className="text-warn">não foi possível conferir se o código é o do editor</span> : null}
          </>
        }
        footer={
          <div className="space-y-2 text-[0.84rem] text-muted">
            {report.sandbox ? <SandboxDetails info={report.sandbox} build={report.flags} /> : null}
            {match?.missingCases.length ? <p className="text-warn">Casos públicos do exercício ausentes ou alterados neste relatório: {match.missingCases.join('; ')}.</p> : null}
            {report.artifacts.length ? <p>Assembly gravado ao lado do relatório: {report.artifacts.map((a) => `${a.source} → ${a.file}`).join(', ')}{report.platform ? ` (alvo ${report.platform})` : ''}.</p> : null}
            <p>
              Este arquivo foi fornecido por você e não é um atestado: ele não marca o exercício como verificado nem conta como domínio, e some ao sair da página.{' '}
              <button type="button" className="underline underline-offset-2 hover:text-fg" onClick={onClose}>
                Fechar relatório
              </button>
            </p>
          </div>
        }
      />
    </section>
  );
}
