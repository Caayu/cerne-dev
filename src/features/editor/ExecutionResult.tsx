import type { ReactNode } from 'react';
import { Check, TriangleAlert, X } from 'lucide-react';
import type { CaseResult, ExecutionReport } from '@/runtime/contract';
import { BUILD_LABEL, OUTCOME_HELP, OUTCOME_LABEL } from '@/runtime/labels';

const pre = 'overflow-auto rounded-sm border border-line bg-canvas px-3 py-2 font-mono whitespace-pre-wrap';

function Headline({ tone, icon, children }: { tone: 'ok' | 'warn' | 'danger' | 'fg'; icon?: ReactNode; children: ReactNode }) {
  const color = { ok: 'text-ok', warn: 'text-warn', danger: 'text-danger', fg: 'text-fg' }[tone];
  return (
    <p className={`flex items-start gap-1.5 text-[0.92rem] font-medium ${color}`}>
      {icon ? <span className="mt-0.5 shrink-0">{icon}</span> : null}
      <span>{children}</span>
    </p>
  );
}

/** Em uma frase: o que aconteceu de verdade e por onde começar a ler. */
function Verdict({ report }: { report: ExecutionReport }) {
  const fail = <X size={15} aria-hidden />;
  const alert = <TriangleAlert size={15} aria-hidden />;
  const { build, cases, status, origin } = report;
  if (status === 'cancelled') return <Headline tone="warn" icon={alert}>A execução foi cancelada antes de terminar.</Headline>;
  switch (build.status) {
    case 'compile-error':
      return <Headline tone="danger" icon={fail}>O build falhou na compilação. Leia a primeira mensagem: as seguintes costumam ser consequência dela.</Headline>;
    case 'link-error':
      return <Headline tone="danger" icon={fail}>O build falhou no linking: o código foi aceito pelo compilador, e o linker não conseguiu montar o executável.</Headline>;
    case 'build-error':
      return <Headline tone="danger" icon={fail}>O build falhou — veja se quem reclama é o compilador ou o linker. Leia a primeira mensagem: as seguintes costumam ser consequência dela.</Headline>;
    case 'timeout':
      return <Headline tone="danger" icon={fail}>O build não terminou dentro do limite de tempo. Nada foi executado.</Headline>;
  }
  if (status === 'passed') return <Headline tone="ok" icon={<Check size={15} aria-hidden />}>Compilou sem warnings e todos os casos executados terminaram com saída e código de retorno esperados.</Headline>;
  if (status === 'executed') return <Headline tone="fg">Compilou e executou. Há casos sem saída esperada, então não há aprovação.</Headline>;
  const finding = cases.find((c) => c.finding)?.finding;
  if (finding) return <Headline tone="danger" icon={fail}>{finding.tool} interrompeu o programa: <span className="font-mono">{finding.kind}</span>. A pilha de chamadas está em stderr.</Headline>;
  if (cases.some((c) => c.outcome === 'timeout')) return <Headline tone="danger" icon={fail}>Compilou, mas a execução excedeu o limite de tempo{origin === 'compiler-explorer' ? ' do sandbox' : ''}.</Headline>;
  if (cases.some((c) => c.outcome === 'output-limit')) return <Headline tone="danger" icon={fail}>Compilou, mas o programa escreveu mais do que o limite de saída e foi interrompido.</Headline>;
  const fell = cases.find((c) => c.outcome === 'crash');
  if (fell) return <Headline tone="danger" icon={fail}>Compilou, mas o processo foi derrubado{fell.termination ? <>: <span className="font-mono">{fell.termination}</span></> : null}. Rode com um sanitizer para localizar a causa.</Headline>;
  if (cases.every((c) => c.outcome === 'passed')) return <Headline tone="warn" icon={alert}>As saídas estão corretas, mas o build emitiu warnings; a verificação exige um build limpo.</Headline>;
  return <Headline tone="warn" icon={alert}>A verificação não passou em todos os critérios: confira a saída, warnings, código de retorno e os casos abaixo.</Headline>;
}

function CaseRow({ result }: { result: CaseResult }) {
  const tone = result.outcome === 'passed' ? 'text-ok' : result.outcome === 'not-run' ? 'text-muted' : 'text-warn';
  const facts = [
    result.finding ? `${result.finding.tool}: ${result.finding.kind}` : null,
    result.termination ?? null,
    result.exitCode !== null && result.exitCode !== 0 ? `código de saída ${result.exitCode}` : null,
  ].filter(Boolean);
  const help = OUTCOME_HELP[result.outcome];
  return (
    <li className="rounded border border-line p-2 text-sm">
      <p className={tone}>
        {result.label} — {OUTCOME_LABEL[result.outcome]}
        {result.durationMs !== null ? <span className="ml-2 text-2xs text-faint tabular">{result.durationMs} ms de processo</span> : null}
      </p>
      {facts.length ? <p className="mt-0.5 font-mono text-xs text-danger/90">{facts.join(' · ')}</p> : null}
      {result.outcome === 'not-run' ? null : (
        <pre className="font-mono text-xs break-words whitespace-pre-wrap">
          {`Entrada: ${result.stdin.trim() || '(vazia)'}\n${result.expectedStdout === undefined ? '' : `Esperado: ${result.expectedStdout.trim() || '(vazia)'}\n`}Obtido: ${result.stdout.trim() || '(vazia)'}`}
        </pre>
      )}
      {help && result.outcome !== 'not-run' ? <p className="mt-1 text-[0.8rem] text-muted">{help}</p> : null}
      {result.stderr && result.outcome !== 'not-run' ? (
        <details className="mt-1">
          <summary className="cursor-pointer text-2xs text-faint hover:text-fg">stderr deste caso</summary>
          <pre className={`${pre} mt-1 max-h-60 text-[0.76rem] text-danger/90`}>{result.stderr}</pre>
        </details>
      ) : null}
    </li>
  );
}

interface Props {
  report: ExecutionReport;
  /** Origem e avisos que dependem de quem mostra o relatório. */
  provenance: ReactNode;
  /** Mostra a lista de casos (um exercício de caso único mostra só a saída). */
  listCases: boolean;
  footer?: ReactNode;
}

/** Resultado de uma execução, qualquer que seja o executor. */
export function ExecutionResult({ report, provenance, listCases, footer }: Props) {
  const { build, cases, toolchain, flags } = report;
  const selected = cases.find((c) => c.outcome !== 'passed' && c.outcome !== 'not-run') ?? cases[0];
  const first = build.diagnostics.find((d) => d.severity === 'error') ?? build.diagnostics.find((d) => d.severity === 'warning');
  const failedExit = selected.exitCode !== null && selected.exitCode !== 0;

  return (
    <>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-raised/50 px-5 py-2 text-2xs text-faint">
        {provenance}
        <span className="font-mono">{toolchain.name}</span>
        <span className="font-mono">{[...flags.compile, ...(flags.link.length ? ['· link:', ...flags.link] : [])].join(' ')}</span>
      </p>
      <div className="space-y-3 px-5 py-4">
        <Verdict report={report} />

        {first ? (
          <p className="text-[0.88rem] text-fg/90">
            <span className="label mr-2">
              {first.severity === 'error' ? 'Primeiro erro' : 'Primeiro warning'} · {first.stage === 'link' ? 'linker' : 'compilador'}
            </span>
            {first.file ? <span className="mr-2 font-mono text-[0.8rem] text-muted">{[first.file, first.line, first.column].filter((x) => x !== undefined).join(':')}</span> : null}
            {first.code ? <span className="mr-2 font-mono text-[0.8rem] text-muted">{first.code}</span> : null}
            {first.message}
          </p>
        ) : null}

        {build.status !== 'ok' ? (
          <p className="text-sm text-muted">
            Nenhum dos casos ({cases.length}) foi executado: {BUILD_LABEL[build.status]}.
          </p>
        ) : listCases ? (
          <div role="group" aria-label="Casos de teste">
            <p className="mb-2 text-sm font-medium">
              {cases.filter((c) => c.outcome === 'passed').length}/{cases.length} casos com a saída esperada
            </p>
            <ul className="space-y-2">
              {cases.map((c) => (
                <CaseRow key={c.label} result={c} />
              ))}
            </ul>
          </div>
        ) : null}

        {build.output ? (
          <div>
            <p className="label mb-1">{build.status === 'ok' ? 'Warnings do compilador' : 'Saída do compilador / linker'}</p>
            <pre className={`${pre} max-h-72 text-[0.78rem] leading-relaxed text-fg/85`}>{build.output}</pre>
          </div>
        ) : null}

        {selected.outcome !== 'not-run' ? (
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <p className="label mb-1">
                Saída do seu programa (stdout)
                {failedExit ? <span className="ml-2 text-danger normal-case">código de saída {selected.exitCode}</span> : null}
                {selected.termination ? <span className="ml-2 text-danger normal-case">{selected.termination}</span> : null}
              </p>
              <pre className={`${pre} max-h-56 min-h-9 text-[0.8rem] text-fg/90`}>{selected.stdout || '(vazia)'}</pre>
            </div>
            {selected.expectedStdout !== undefined && selected.outcome !== 'passed' ? (
              <div>
                <p className="label mb-1">Saída esperada</p>
                <pre className={`${pre} max-h-56 min-h-9 text-[0.8rem] text-muted`}>{selected.expectedStdout || '(vazia)'}</pre>
              </div>
            ) : null}
            {selected.stderr ? (
              <div className="md:col-span-2">
                <p className="label mb-1">stderr</p>
                <pre className={`${pre} max-h-72 text-[0.78rem] text-danger/90`}>{selected.stderr}</pre>
              </div>
            ) : null}
          </div>
        ) : null}
        {footer}
      </div>
    </>
  );
}
