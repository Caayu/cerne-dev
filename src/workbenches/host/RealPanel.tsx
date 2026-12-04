import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bug, Download, Play, Upload } from 'lucide-react';
import { getDebugDemo } from '@/content/debugDemos';
import { compileAndRun } from '@/features/editor/compilerExplorer';
import { hostSystem, runCommand } from '@/features/editor/hostCommands';
import { useLatestRun } from '@/features/editor/latestRun';
import { DEFAULT_BUILD, DEFAULT_LIMITS } from '@/runtime/contract';
import { modalityOf } from '@/runtime/labels';
import { createManifest, fileStem } from '@/runtime/manifest';
import { hashSources, readReport } from '@/runtime/report';
import { CodeBlock, CopyButton } from '@/ui/code/CodeBlock';
import { Badge, Button } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { experimentPath } from '../catalog';
import { formatValue } from '../investigation';
import { compare, MODALITY, unpredicted, type ObservedRun } from '../observed';
import { expectationsFor, getProgram, programPath, programSubject, type LabProgram, type ProgramSource } from '../programs';
import { useWorkbench } from '../store';
import type { Experiment } from '../types';
import { ProvenanceTag } from './ProvenanceTag';

function Run({ run, source, compared }: { run: ObservedRun; source: ProgramSource; compared: boolean }) {
  const expected = expectationsFor(source, run.target);
  const rows = compare(expected, run.stdout);
  const extra = unpredicted(expected, run.stdout);
  const valid = compared && !run.edited && run.exitCode === 0;
  return (
    <article className="rounded-sm border border-line bg-canvas" data-run={run.modality}>
      <header className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-1.5 text-[0.8rem]">
        <ProvenanceTag kind="observed" />
        <span className="text-fg">{MODALITY[run.modality]}</span>
        <span className="font-mono text-2xs text-faint">
          {run.compiler} · {run.target} · {run.flags}
        </span>
        <time className="ml-auto text-2xs text-faint" dateTime={new Date(run.at).toISOString()}>
          {new Date(run.at).toLocaleTimeString('pt-BR')}
        </time>
      </header>
      {run.edited ? <p className="px-3 pt-2 text-[0.82rem] text-warn">O código executado foi editado: a saída é real, mas a comparação com o modelo não se aplica.</p> : null}
      {run.exitCode !== 0 ? <p className="px-3 pt-2 text-[0.82rem] text-danger">O programa não terminou com código 0 ({run.exitCode ?? 'sem código'}).</p> : null}
      {valid && rows.length ? (
        <table className="m-3 text-[0.82rem]">
          <thead>
            <tr className="text-left text-faint">
              <th className="pr-5 font-normal">Grandeza</th>
              <th className="pr-5 font-normal">Modelo</th>
              <th className="pr-5 font-normal">Observado</th>
              <th className="font-normal">Comparação</th>
            </tr>
          </thead>
          <tbody className="font-mono tabular">
            {rows.map((r) => (
              <tr key={r.key} data-verdict={r.verdict}>
                <td className="pr-5 font-sans text-muted">{r.label}</td>
                <td className="pr-5 text-teal">{formatValue(r.expected)}</td>
                <td className="pr-5 text-ok">{r.observed ?? '—'}</td>
                <td className={r.verdict === 'equal' ? 'text-muted' : 'text-warn'}>{r.verdict === 'equal' ? 'igual' : r.verdict === 'different' ? 'diferente' : 'não apareceu'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {valid && extra.length ? (
        <div className="px-3 pb-3 text-[0.82rem]">
          <p className="text-faint">Sem previsão do modelo:</p>
          <ul className="font-mono text-fg">
            {extra.map(([k, v]) => (
              <li key={k}>
                {k} = <span className="text-ok">{v}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <details className="border-t border-line px-3 py-1.5 text-[0.78rem]">
        <summary className="text-faint hover:text-fg">Saída completa</summary>
        <pre className="mt-1 font-mono whitespace-pre-wrap text-fg">{run.stdout || '(vazia)'}</pre>
      </details>
    </article>
  );
}

function ProgramCard({ program, param, why, experiment }: { program: LabProgram; param: string; why: string; experiment: string }) {
  const source = useMemo(() => program.build(param), [program, param]);
  const runs = useWorkbench((s) => s.runs);
  const addRun = useWorkbench((s) => s.addRun);
  const running = useLatestRun();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [exported, setExported] = useState(false);
  if (!source) return <p className="text-[0.84rem] text-warn">Este estado do experimento não pode ser traduzido em um programa (parâmetro fora da faixa).</p>;
  const mine = runs.filter((r) => r.program === program.id && r.param === param);
  const others = runs.filter((r) => r.program === program.id && r.param !== param).length;
  const subject = programSubject(program);
  const fileName = `${fileStem(subject.id)}.cerne.json`;

  const remote = async () => {
    const signal = running.begin();
    setBusy(true);
    setProblem(null);
    try {
      const r = await compileAndRun(source.files[0].content, '', signal);
      if (signal.aborted) return;
      if (!r.built || !r.executed) setProblem(r.built ? 'O serviço compilou, mas não executou o programa.' : `Não compilou: ${r.buildOutput}`);
      else if (r.timedOut) setProblem('A execução passou do tempo do serviço.');
      else addRun({ program: program.id, param, modality: 'compiler-explorer', stdout: r.stdout, exitCode: r.exitCode, compiler: r.compiler.name, target: 'x86-64 Linux', flags: r.flags, edited: false, at: Date.now() });
    } catch (err) {
      if (!signal.aborted) setProblem(`Sem resultado: ${(err as Error).message}`);
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  };
  const exportManifest = () => {
    const manifest = createManifest(subject, { files: source.files, build: DEFAULT_BUILD, cases: [{ label: 'Execução', stdin: '' }], limits: DEFAULT_LIMITS });
    const url = URL.createObjectURL(new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
  };
  const importReport = async (file: File) => {
    setProblem(null);
    try {
      const report = await readReport(file);
      if (report.origin !== 'cerne-runtime') throw new Error('O arquivo não foi produzido pelo Cerne Runtime.');
      if (report.subject.id !== subject.id) throw new Error(`O relatório é de “${report.subject.id}”, e este programa é “${subject.id}”.`);
      const first = report.cases[0];
      if (report.build.status !== 'ok' || !first || first.outcome === 'not-run') throw new Error('O relatório não contém uma execução.');
      const mineHash = await hashSources(source.files);
      const same = report.sources.length === mineHash.length && mineHash.every((m) => m.sha256 !== null && report.sources.some((s) => s.path === m.path && s.sha256 === m.sha256));
      const modality = modalityOf(report);
      if (modality === 'compiler-explorer') throw new Error('Este relatório não é de uma execução local.');
      addRun({ program: program.id, param, modality, stdout: first.stdout, exitCode: first.exitCode, compiler: report.toolchain.name, target: report.platform ?? 'plataforma não informada', flags: report.flags.compile.join(' '), edited: !same, at: Date.parse(report.producedAt) });
    } catch (err) {
      setProblem((err as Error).message);
    }
  };

  return (
    <div className="space-y-3" data-program={program.id}>
      <div>
        <h3 className="text-[0.96rem] font-medium text-fg">{program.title}</h3>
        <p className="mt-0.5 text-[0.86rem] text-muted">
          <RichText>{why}</RichText>
        </p>
      </div>
      <details>
        <summary className="text-[0.84rem] text-accent hover:text-accent-strong">Ver o código ({source.files.map((f) => f.path).join(', ')})</summary>
        {source.files.map((f) => (
          <CodeBlock key={f.path} code={f.content} title={f.path} lang="cpp" dense className="!my-2" />
        ))}
      </details>
      <div className="flex flex-wrap items-center gap-2">
        <Link to={programPath(program.id, param, program.defaultParam, experiment === program.experiment ? undefined : experiment)} className="inline-flex h-7 items-center gap-1.5 rounded-sm bg-accent px-2.5 text-[0.8rem] font-medium text-accent-ink hover:bg-accent-strong">
          <Bug size={13} aria-hidden /> Abrir no Debugger Workbench
        </Link>
        <Button size="sm" disabled={busy} onClick={() => void remote()} title="Envia este código ao Compiler Explorer (godbolt.org), que compila para x86-64 e executa">
          <Play size={13} aria-hidden /> {busy ? 'Compilando…' : 'Executar no Compiler Explorer'}
        </Button>
        <Button size="sm" variant="ghost" onClick={exportManifest}>
          <Download size={13} aria-hidden /> Exportar para o Cerne Runtime
        </Button>
        <Button size="sm" variant="ghost" onClick={() => input.current?.click()}>
          <Upload size={13} aria-hidden /> Importar relatório
        </Button>
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label={`Relatório do Cerne Runtime: ${program.title}`}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void importReport(file);
            e.target.value = '';
          }}
        />
      </div>
      {exported ? (
        <div className="flex items-start gap-2 rounded-sm border border-line bg-canvas px-3 py-2">
          <code className="min-w-0 flex-1 font-mono text-[0.76rem] break-all text-fg/90">{runCommand(hostSystem(navigator.userAgent), fileName, 'sandbox')}</code>
          <CopyButton text={runCommand(hostSystem(navigator.userAgent), fileName, 'sandbox')} label="Copiar o comando" />
        </div>
      ) : null}
      {problem ? (
        <p role="alert" className="text-[0.84rem] whitespace-pre-wrap text-danger">
          {problem}
        </p>
      ) : null}
      <div className="space-y-2" aria-live="polite">
        {mine.map((r) => (
          <Run key={`${r.modality}${r.target}${r.flags}${r.compiler}`} run={r} source={source} compared />
        ))}
        {!mine.length ? (
          <p className="text-[0.84rem] text-faint">
            Nada foi executado para este estado. {source.expected.length ? `O modelo prevê ${source.expected.length} valores, que continuam como ` : 'O modelo não prevê a saída deste programa; o que você esperar é '}
            <Badge tone="warn">hipótese não verificada</Badge>.{others ? ` Há ${others} execução(ões) para outros parâmetros.` : ''}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Laboratório → código → execução real → debugger → resultados observados. */
export function RealPanel({ experiment, state }: { experiment: Experiment<any>; state: object }) {
  const back = experimentPath(experiment.workbench, experiment.id);
  return (
    <section id="execucao-real" aria-label="Código e execução real" className="border-t border-line px-4 py-4">
      <h2 className="text-[1.02rem] font-semibold text-fg">Código e execução real</h2>
      <p className="mt-1 max-w-[46rem] text-[0.86rem] leading-relaxed text-muted">
        Os programas abaixo são compilados por compiladores de verdade, e só quando você pede. O que eles escrevem aparece como <em>observado</em>, separado do que o modelo calcula. Abrir um deles não muda rascunhos de exercícios.
      </p>
      {experiment.realNote ? (
        <p className="mt-2 max-w-[46rem] border-l-2 border-line-strong pl-3 text-[0.86rem] leading-relaxed text-muted">
          <RichText>{experiment.realNote}</RichText>
        </p>
      ) : null}
      <div className="mt-4 space-y-5 [&>*+*]:border-t [&>*+*]:border-line [&>*+*]:pt-5">
        {experiment.real.map((link) => {
          if (link.kind === 'program') {
            const program = getProgram(link.program)!;
            return <ProgramCard key={link.program} program={program} param={link.param ? link.param(state) : program.defaultParam} why={link.why} experiment={experiment.id} />;
          }
          const demo = getDebugDemo(link.demo)!;
          return (
            <div key={link.demo}>
              <Link to={`/debugger/${link.demo}?de=${encodeURIComponent(back)}`} className="inline-flex items-center gap-1.5 text-[0.94rem] font-medium text-accent hover:text-accent-strong">
                <Bug size={14} aria-hidden /> {demo.title}
              </Link>
              <p className="mt-0.5 text-[0.86rem] text-muted">
                Demonstração do Debugger Workbench. <RichText>{link.why}</RichText>
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
