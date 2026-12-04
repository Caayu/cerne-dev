import { useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bug, Check, Columns2, ExternalLink, Eye, Lightbulb, Play, TerminalSquare, TriangleAlert, Undo2 } from 'lucide-react';
import type { CodeExercise, ExerciseKind } from '@/content/schema';
import { baseline } from '@/content/baseline';
import { globalId } from '@/content/helpers';
import { useStore } from '@/storage/store';
import { CodeBlock, CopyButton } from '@/ui/code/CodeBlock';
import { Badge, Button } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { CodeEditor, DiffView } from './CodeEditor';
import type { ExecutionReport } from '@/runtime/contract';
import { explorerUrl } from './compilerExplorer';
import { createCompilerExplorerExecutor } from './compilerExplorerExecutor';
import { ExecutionResult } from './ExecutionResult';
import { exerciseRequest, exerciseSubject, matchReport, type ReportMatch } from './exerciseRequest';
import { useLatestRun } from './latestRun';
import { LocalReportResult, LocalRuntimePanel, type LocalReport } from './LocalRuntime';

const compilerExplorer = createCompilerExplorerExecutor();

const KIND: Record<ExerciseKind, string> = {
  implement: 'Implementar',
  debug: 'Depurar',
  review: 'Revisar',
  read: 'Ler',
  refactor: 'Refatorar',
  design: 'Projetar',
};

type RunState =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'done'; report: ExecutionReport; source: string }
  | { status: 'failed'; message: string };

/** Linhas do arquivo do editor citadas em erros e warnings. */
function diagnosticLines(report: ExecutionReport): number[] {
  return report.build.diagnostics.flatMap((d) => (d.severity !== 'note' && d.file === report.sources[0].path && d.line ? [d.line] : []));
}

export function ExerciseView({ lessonId, exercise, number }: { lessonId: string; exercise: CodeExercise; number: number }) {
  const id = globalId(lessonId, exercise.id);
  const draft = useStore((s) => s.drafts[id]);
  const record = useStore((s) => s.lessons[lessonId]?.exercises[exercise.id]);
  const setDraft = useStore((s) => s.setDraft);
  const recordExercise = useStore((s) => s.recordExercise);
  const noteAssist = useStore((s) => s.noteAssist);

  const code = draft ?? exercise.starter;
  const [hints, setHints] = useState(0);
  const [run, setRun] = useState<RunState>({ status: 'idle' });
  const [solution, setSolution] = useState<'hidden' | 'confirm' | 'shown'>('hidden');
  const [diff, setDiff] = useState(false);
  const [selfOpen, setSelfOpen] = useState(false);
  const compilation = useLatestRun();
  const [localOpen, setLocalOpen] = useState(false);
  const [local, setLocal] = useState<LocalReport | null>(null);
  const [match, setMatch] = useState<ReportMatch | null>(null);
  const localId = useId();

  const compilable = exercise.target === 'cpp';
  const changed = code !== exercise.starter;
  const criteria = record?.criteria ?? exercise.requirements.map(() => false);
  const verified = record?.status === 'verified';
  const selfDone = record?.status === 'self' && criteria.filter(Boolean).length >= exercise.requirements.length;

  // O relatório local só vale para o código que ele executou: confere a cada edição.
  useEffect(() => {
    let current = true;
    setMatch(null);
    if (local) void matchReport(lessonId, exercise, code, local.report).then((m) => current && setMatch(m));
    return () => {
      current = false;
    };
  }, [local, code, lessonId, exercise]);

  const flagged = useMemo(() => {
    if (run.status === 'done' && run.source === code) return diagnosticLines(run.report);
    return local && match?.sameSource ? diagnosticLines(local.report) : [];
  }, [run, code, local, match]);

  const compile = async () => {
    const signal = compilation.begin();
    setRun({ status: 'running' });
    try {
      const report = await compilerExplorer.run(exerciseSubject(lessonId, exercise), exerciseRequest(exercise, code), signal);
      if (signal.aborted) return;
      setRun({ status: 'done', report, source: code });
      recordExercise(lessonId, exercise.id, { status: report.status === 'passed' ? 'verified' : 'attempted', assist: { hints, solution: solution === 'shown' } });
    } catch (err) {
      if (signal.aborted) return;
      setRun({ status: 'failed', message: err instanceof Error ? err.message : String(err) });
      setSelfOpen(true);
    }
  };

  const cancel = () => {
    compilation.cancel();
    setRun({ status: 'idle' });
  };

  return (
    <article className="overflow-hidden rounded-lg border border-line bg-panel" aria-labelledby={`${id}-title`}>
      <header className="border-b border-line px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[0.8rem] text-faint tabular">{String(number).padStart(2, '0')}</span>
          <Badge>{KIND[exercise.kind]}</Badge>
          {compilable ? (
            <Badge tone="info">C++ padrão · compilação real disponível</Badge>
          ) : (
            <Badge tone="accent">Depende da Unreal instalada · não é compilado aqui</Badge>
          )}
          {verified ? (
            <Badge tone="ok">
              <Check size={11} aria-hidden /> Verificado por compilação
            </Badge>
          ) : selfDone ? (
            <Badge tone="warn">Autoavaliado · não verificado por compilador</Badge>
          ) : null}
        </div>
        <h4 id={`${id}-title`} className="mt-2 text-[1.08rem] font-semibold text-fg">
          {exercise.title}
        </h4>
        <p className="mt-1.5 max-w-[46rem] text-[0.96rem] leading-relaxed text-fg/90">
          <RichText>{exercise.prompt}</RichText>
        </p>
        <ul className="mt-3 max-w-[46rem] list-disc space-y-1 pl-5 text-[0.92rem] leading-relaxed text-muted marker:text-faint">
          {exercise.requirements.map((req, i) => (
            <li key={i}>
              <RichText>{req}</RichText>
            </li>
          ))}
        </ul>
        {exercise.expectedStdout !== undefined ? (
          <div className="mt-3 max-w-md">
            <p className="label mb-1">{exercise.testCases?.length ? `Casos públicos (${exercise.testCases.length})` : 'Saída esperada'}</p>
            {exercise.testCases?.length ? <div className="space-y-2">{exercise.testCases.map(c => <div key={c.label} className="rounded border border-line p-2 text-sm"><p>{c.label}</p><pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs">{`Entrada: ${c.stdin.trim() || '(vazia)'}\nSaída: ${c.expectedStdout.trim()}`}</pre></div>)}</div> : <pre className="overflow-x-auto rounded-sm border border-line bg-canvas px-3 py-2 font-mono text-[0.8rem] text-muted">{exercise.expectedStdout}</pre>}
          </div>
        ) : null}
      </header>

      <div className="flex flex-wrap items-center gap-1 border-b border-line bg-raised/50 px-2 py-1.5">
        {compilable ? (
          <Button variant="primary" size="sm" onClick={compile} disabled={run.status === 'running'} title="Envia o código do editor ao Compiler Explorer (godbolt.org), que compila e executa de verdade">
            <Play size={13} aria-hidden /> {run.status === 'running' ? 'Compilando…' : 'Compilar e executar'}
          </Button>
        ) : null}
        {compilable ? (
          <Button variant="ghost" size="sm" onClick={() => setLocalOpen((o) => !o)} aria-expanded={localOpen} aria-controls={localId} title="Exporta o exercício para o Cerne Runtime e importa o relatório da execução na sua máquina">
            <TerminalSquare size={13} aria-hidden /> Executar localmente
          </Button>
        ) : null}
        {compilable ? (
          <Link
            to={`/debugger/exercicio/${lessonId}/${exercise.id}`}
            className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-sm px-2.5 text-[0.8rem] whitespace-nowrap text-muted transition-colors hover:bg-hover hover:text-fg"
            title="Abre este código no Debugger Workbench. Nada é compilado até você pedir, e depurar não registra progresso"
          >
            <Bug size={13} aria-hidden /> Depurar
          </Link>
        ) : null}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            const next = Math.min(exercise.hints.length, hints + 1);
            setHints(next);
            // Registrado na hora (recarregar não apaga a ajuda usada), sem criar registro do exercício.
            noteAssist(lessonId, exercise.id, { hints: next, solution: solution === 'shown' });
          }}
          disabled={hints >= exercise.hints.length}
        >
          <Lightbulb size={13} aria-hidden /> {hints === 0 ? 'Dica' : hints < exercise.hints.length ? `Próxima dica (${hints}/${exercise.hints.length})` : `Dicas (${hints}/${exercise.hints.length})`}
        </Button>
        <Button variant="ghost" size="sm" disabled={!changed} onClick={() => setDraft(id, null)} title="Descarta suas alterações e volta ao código inicial">
          <Undo2 size={13} aria-hidden /> Restaurar original
        </Button>
        {solution === 'shown' ? (
          <Button variant="ghost" size="sm" onClick={() => setDiff((d) => !d)} aria-pressed={diff}>
            <Columns2 size={13} aria-hidden /> {diff ? 'Voltar ao editor' : 'Comparar com a solução'}
          </Button>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => setSolution('confirm')}>
            <Eye size={13} aria-hidden /> Ver solução
          </Button>
        )}
        <span className="ml-auto flex items-center gap-1">
          <CopyButton text={code} label="Copiar o código do editor" />
          {compilable ? (
            <a
              href={explorerUrl(code)}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex h-6 items-center gap-1.5 rounded-sm px-1.5 text-2xs text-faint transition-colors hover:bg-hover hover:text-fg"
              title="Abre este código no Compiler Explorer, onde é possível ver o Assembly gerado"
            >
              <ExternalLink size={12} aria-hidden /> Assembly
            </a>
          ) : null}
        </span>
      </div>

      {compilable && localOpen ? <LocalRuntimePanel id={localId} lessonId={lessonId} exercise={exercise} code={code} onReport={setLocal} /> : null}

      {solution === 'confirm' ? (
        <div className="flex flex-wrap items-center gap-3 border-b border-line bg-warn-soft px-5 py-3 text-[0.88rem] text-fg" role="alertdialog" aria-label="Confirmar exibição da solução">
          <TriangleAlert size={15} className="shrink-0 text-warn" aria-hidden />
          <p className="min-w-0 flex-1">
            Ler a solução não é praticar. Se ainda não tentou de verdade{exercise.hints.length > hints ? ' nem usou todas as dicas' : ''}, tente antes — depois reescreva a solução sem olhar e {compilable ? 'compile' : 'teste no seu projeto'}.
          </p>
          <Button
            size="sm"
            onClick={() => {
              setSolution('shown');
              noteAssist(lessonId, exercise.id, { hints, solution: true });
            }}
          >
            Mostrar mesmo assim
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSolution('hidden')}>
            Continuar tentando
          </Button>
        </div>
      ) : null}

      {hints > 0 ? (
        <ol className="space-y-1.5 border-b border-line px-5 py-3">
          {exercise.hints.slice(0, hints).map((hint, i) => (
            <li key={i} className="flex gap-2.5 text-[0.9rem] leading-relaxed text-fg/90">
              <span className="label mt-0.5 shrink-0 text-accent">Dica {i + 1}</span>
              <span>
                <RichText>{hint}</RichText>
              </span>
            </li>
          ))}
        </ol>
      ) : null}

      {diff && solution === 'shown' ? (
        <DiffView mine={code} reference={exercise.solution.code} />
      ) : (
        <CodeEditor value={code} onChange={(next) => setDraft(id, next === exercise.starter ? null : next)} flagged={flagged} label={`Editor: ${exercise.title}`} />
      )}
      <p className="border-t border-line px-3 py-1 text-2xs text-faint">
        Seu código é salvo neste navegador. No editor, <kbd className="font-mono">Tab</kbd> indenta; <kbd className="font-mono">Esc</kbd> e depois <kbd className="font-mono">Tab</kbd> sai do editor.
      </p>

      {run.status === 'running' ? (
        <p className="border-t border-line px-5 py-3 text-[0.86rem] text-muted" role="status">
          Enviando ao Compiler Explorer e aguardando compilação e execução…{' '}
          <button type="button" className="underline underline-offset-2 hover:text-fg" onClick={cancel}>
            Cancelar
          </button>
        </p>
      ) : null}

      {run.status === 'done' ? (
        <section className="border-t border-line" aria-label="Resultado da compilação">
          <ExecutionResult
            report={run.report}
            listCases={Boolean(exercise.testCases?.length)}
            provenance={
              <>
                <span className="label text-info">Compilação real</span>
                <span>via Compiler Explorer</span>
                {run.source !== code ? <span className="text-warn">o código foi editado depois desta execução</span> : null}
              </>
            }
            footer={<p className="text-2xs text-faint">{baseline.standaloneCompiler.note}</p>}
          />
        </section>
      ) : null}

      {local ? <LocalReportResult exercise={exercise} local={local} match={match} onClose={() => setLocal(null)} /> : null}

      {run.status === 'failed' ? (
        <div className="border-t border-line bg-warn-soft px-5 py-3 text-[0.88rem] text-fg" role="alert">
          <p className="font-medium text-warn">Verificação não concluída.</p>
          <p className="mt-0.5 text-muted">
            Não foi possível falar com o Compiler Explorer ({run.message}). Sem rede ou com o serviço fora do ar, o exercício só pode ser autoavaliado — ou executado na sua máquina, em “Executar localmente”.
          </p>
        </div>
      ) : null}

      {!compilable || selfOpen || record?.status === 'self' ? (
        <section className="border-t border-line px-5 py-4" aria-label="Autoavaliação">
          <p className="label mb-1 text-warn">Autoavaliação — nenhum compilador verifica isto aqui</p>
          <p className="mb-2.5 max-w-[46rem] text-[0.88rem] text-muted">
            {compilable
              ? 'Compile na sua máquina e marque apenas o que você verificou.'
              : `Este exercício usa a API da Unreal: copie o código para um projeto na Unreal Engine ${baseline.unreal.version}, compile lá e marque apenas o que você observou funcionando.`}
          </p>
          <ul className="space-y-1.5">
            {exercise.requirements.map((req, i) => (
              <li key={i}>
                <label className="flex cursor-pointer gap-2.5 text-[0.92rem] leading-relaxed text-fg">
                  <input
                    type="checkbox"
                    checked={Boolean(criteria[i])}
                    onChange={(e) => {
                      const next = exercise.requirements.map((_, k) => (k === i ? e.target.checked : Boolean(criteria[k])));
                      recordExercise(lessonId, exercise.id, { status: 'self', criteria: next });
                    }}
                    className="mt-1 h-3.5 w-3.5 shrink-0 accent-(--color-accent)"
                  />
                  <span>
                    <RichText plain>{req}</RichText>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {verified ? <p className="mt-2 text-[0.84rem] text-ok">Este exercício já foi verificado por compilação; a autoavaliação não substitui esse registro.</p> : null}
        </section>
      ) : compilable ? (
        <p className="border-t border-line px-5 py-2 text-[0.8rem] text-faint">
          Sem rede?{' '}
          <button type="button" className="underline underline-offset-2 hover:text-fg" onClick={() => setSelfOpen(true)}>
            Autoavaliar contra os requisitos
          </button>{' '}
          — fica registrado como não verificado.
        </p>
      ) : null}

      {solution === 'shown' ? (
        <section className="border-t border-line px-5 py-4" aria-label="Solução comentada">
          <p className="label mb-1 text-accent">Solução comentada</p>
          <p className="max-w-[46rem] text-[0.95rem] leading-relaxed text-fg/90">
            <RichText>{exercise.solution.explanation}</RichText>
          </p>
          <CodeBlock code={exercise.solution.code} context={compilable ? 'cpp-standard' : 'unreal'} title="solução" notes={exercise.solution.notes} />
          <Button variant="ghost" size="sm" onClick={() => { setSolution('hidden'); setDiff(false); }}>
            Ocultar solução
          </Button>
        </section>
      ) : null}
    </article>
  );
}
