import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import type { CodeExercise } from '@/content/schema';
import type { ExecutionReport } from '@/runtime/contract';
import { fileStem } from '@/runtime/manifest';
import { readReport } from '@/runtime/report';
import { InvalidDocument } from '@/runtime/validate';
import { CopyButton } from '@/ui/code/CodeBlock';
import { Button } from '@/ui/primitives';
import { ExecutionResult } from './ExecutionResult';
import { exerciseManifest, exerciseSubject, matchReport, type ReportMatch } from './exerciseRequest';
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

/** Exporta o exercício para o CLI e importa o relatório. O navegador não executa nada na máquina. */
export function LocalRuntimePanel({ id, lessonId, exercise, code, onReport }: PanelProps) {
  const input = useRef<HTMLInputElement>(null);
  const importing = useLatestRun();
  const [exported, setExported] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);

  const subject = exerciseSubject(lessonId, exercise);
  const fileName = `${fileStem(subject.id)}.cerne.json`;
  const reportName = `${fileStem(subject.id)}.cerne-report.json`;
  const command = `node cli/cerne.mjs run "$HOME\\Downloads\\${fileName}" --trust-host-code`;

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
      <p className="max-w-[46rem] text-muted">
        O Cerne Runtime compila com o MSVC, Clang ou GCC já instalado na sua máquina e executa todos os casos. O programa roda <strong className="font-medium text-warn">sem isolamento, com as suas permissões</strong>: use só com código que você
        escreveu ou leu por inteiro. Para código de terceiros, use o Compiler Explorer.
      </p>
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
        <p className="mb-1 text-muted">Na pasta do projeto, no PowerShell (ajuste o caminho se o navegador salvou em outro lugar):</p>
        <div className="flex items-start gap-2 rounded-sm border border-line bg-canvas px-3 py-2">
          <code className="min-w-0 flex-1 font-mono text-[0.78rem] break-all text-fg/90">{command}</code>
          <CopyButton text={command} label="Copiar o comando" />
        </div>
        <p className="mt-1 text-2xs text-faint">
          O relatório é gravado na pasta do projeto como <span className="font-mono">{reportName}</span>. Acrescente <span className="font-mono">--sanitize address</span> para instrumentar com AddressSanitizer ou{' '}
          <span className="font-mono">--assembly</span> para gravar o Assembly.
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

export function LocalReportResult({ exercise, local, match, onClose }: ResultProps) {
  const { report, fileName } = local;
  return (
    <section className="border-t border-line" aria-label="Relatório local importado">
      <ExecutionResult
        report={report}
        listCases={Boolean(exercise.testCases?.length) || report.cases.length > 1}
        provenance={
          <>
            <span className="label text-warn">Relatório local importado</span>
            <span className="font-mono">{fileName}</span>
            <span>Cerne Runtime{report.platform ? ` · ${report.platform}` : ''} · sem isolamento</span>
            <time dateTime={report.producedAt}>{new Date(report.producedAt).toLocaleString('pt-BR')}</time>
            {match?.sameSource === false ? <span className="text-warn">executou um código diferente do que está no editor</span> : null}
            {match?.sameSource === null ? <span className="text-warn">não foi possível conferir se o código é o do editor</span> : null}
          </>
        }
        footer={
          <div className="space-y-1.5 text-[0.84rem] text-muted">
            {match?.missingCases.length ? <p className="text-warn">Casos públicos do exercício ausentes ou alterados neste relatório: {match.missingCases.join('; ')}.</p> : null}
            {report.artifacts.length ? <p>Assembly gravado ao lado do relatório: {report.artifacts.map((a) => `${a.source} → ${a.file}`).join(', ')}.</p> : null}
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
