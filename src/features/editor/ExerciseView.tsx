import { useMemo, useRef, useState } from 'react';
import { Check, Columns2, ExternalLink, Eye, Lightbulb, Play, TriangleAlert, Undo2, X } from 'lucide-react';
import type { CodeExercise, ExerciseKind } from '@/content/schema';
import { baseline } from '@/content/baseline';
import { globalId } from '@/content/helpers';
import { useStore } from '@/storage/store';
import { CodeBlock, CopyButton } from '@/ui/code/CodeBlock';
import { Badge, Button } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { CodeEditor, DiffView } from './CodeEditor';
import { explorerUrl, type RunResult } from './compilerExplorer';
import { runExerciseCases, allCasesPassed, type ExerciseCaseRun } from './exerciseCases';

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
  | { status: 'done'; result: RunResult; source: string; cases: ExerciseCaseRun[]; selected: ExerciseCaseRun }
  | { status: 'failed'; message: string };

/** Linhas citadas pelo compilador em mensagens `<source>:LINHA:COLUNA: error|warning`. */
function diagnosticLines(output: string): number[] {
  return [...output.matchAll(/<source>:(\d+):\d+: (?:fatal )?(?:error|warning)/g)].map((m) => Number(m[1]));
}

export function ExerciseView({ lessonId, exercise, number }: { lessonId: string; exercise: CodeExercise; number: number }) {
  const id = globalId(lessonId, exercise.id);
  const draft = useStore((s) => s.drafts[id]);
  const record = useStore((s) => s.lessons[lessonId]?.exercises[exercise.id]);
  const setDraft = useStore((s) => s.setDraft);
  const recordExercise = useStore((s) => s.recordExercise);

  const code = draft ?? exercise.starter;
  const [hints, setHints] = useState(0);
  const [run, setRun] = useState<RunState>({ status: 'idle' });
  const [solution, setSolution] = useState<'hidden' | 'confirm' | 'shown'>('hidden');
  const [diff, setDiff] = useState(false);
  const [selfOpen, setSelfOpen] = useState(false);
  const abort = useRef<AbortController | null>(null);

  const compilable = exercise.target === 'cpp';
  const changed = code !== exercise.starter;
  const criteria = record?.criteria ?? exercise.requirements.map(() => false);
  const verified = record?.status === 'verified';
  const selfDone = record?.status === 'self' && criteria.filter(Boolean).length >= exercise.requirements.length;

  const flagged = useMemo(() => (run.status === 'done' && run.source === code ? diagnosticLines(run.result.buildOutput) : []), [run, code]);

  const compile = async () => {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setRun({ status: 'running' });
    try {
      const cases = await runExerciseCases(exercise, code, controller.signal);
      if (controller.signal.aborted) return;
      const selected = cases.find((c) => !c.passed) ?? cases[0];
      if (!selected) throw new Error('Nenhum caso foi executado');
      setRun({ status: 'done', result: selected.result, source: code, cases, selected });
      const ok = allCasesPassed(exercise, cases);
      recordExercise(lessonId, exercise.id, { status: ok ? 'verified' : 'attempted' });
    } catch (err) {
      if (controller.signal.aborted) return;
      setRun({ status: 'failed', message: err instanceof Error ? err.message : String(err) });
      setSelfOpen(true);
    }
  };

  const outputMatches = run.status === 'done' && allCasesPassed(exercise, run.cases);
  const selectedExpected = run.status === 'done' ? run.selected.test.expectedStdout : exercise.expectedStdout;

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
        <Button variant="ghost" size="sm" onClick={() => setHints((h) => Math.min(exercise.hints.length, h + 1))} disabled={hints >= exercise.hints.length}>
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

      {solution === 'confirm' ? (
        <div className="flex flex-wrap items-center gap-3 border-b border-line bg-warn-soft px-5 py-3 text-[0.88rem] text-fg" role="alertdialog" aria-label="Confirmar exibição da solução">
          <TriangleAlert size={15} className="shrink-0 text-warn" aria-hidden />
          <p className="min-w-0 flex-1">
            Ler a solução não é praticar. Se ainda não tentou de verdade{exercise.hints.length > hints ? ' nem usou todas as dicas' : ''}, tente antes — depois reescreva a solução sem olhar e {compilable ? 'compile' : 'teste no seu projeto'}.
          </p>
          <Button size="sm" onClick={() => setSolution('shown')}>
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
          Enviando ao Compiler Explorer e aguardando compilação e execução…
        </p>
      ) : null}

      {run.status === 'done' ? (
        <section className="border-t border-line" aria-label="Resultado da compilação">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-raised/50 px-5 py-2 text-2xs text-faint">
            <span className="label text-info">Compilação real</span>
            <span className="font-mono">{run.result.compiler.name}</span>
            <span className="font-mono">{run.result.flags}</span>
            <span>via Compiler Explorer</span>
            {run.source !== code ? <span className="text-warn">o código foi editado depois desta execução</span> : null}
          </p>
          <div className="space-y-3 px-5 py-4">
            {!run.result.built ? (
              <p className="flex items-center gap-1.5 text-[0.92rem] font-medium text-danger">
                <X size={15} aria-hidden /> O build falhou — veja se quem reclama é o compilador ou o linker. Leia a primeira mensagem: as seguintes costumam ser consequência dela.
              </p>
            ) : run.result.timedOut ? (
              <p className="text-[0.92rem] font-medium text-danger">Compilou, mas a execução excedeu o limite de tempo do sandbox.</p>
            ) : outputMatches ? (
              <p className="flex items-center gap-1.5 text-[0.92rem] font-medium text-ok">
                <Check size={15} aria-hidden /> Compilou sem warnings e todos os casos executados terminaram com saída e código de retorno esperados.
              </p>
            ) : exercise.expectedStdout !== undefined ? (
              <p className="flex items-center gap-1.5 text-[0.92rem] font-medium text-warn">
                <TriangleAlert size={15} aria-hidden /> A verificação não passou em todos os critérios: confira a saída, warnings, código de retorno e os casos abaixo.
              </p>
            ) : (
              <p className="text-[0.92rem] font-medium text-fg">Compilou e executou.</p>
            )}

            {exercise.testCases?.length ? <div className="space-y-2" aria-label="Casos de teste"><p className="text-sm font-medium">{run.cases.filter(c => c.passed).length}/{exercise.testCases.length} casos aprovados</p>{run.cases.map(c => <div key={c.test.label} className="rounded border border-line p-2 text-sm"><p className={c.passed ? 'text-ok' : 'text-warn'}>{c.test.label} — {c.passed ? 'Aprovado' : 'Não aprovado'}</p><pre className="whitespace-pre-wrap break-words font-mono text-xs">{`Entrada: ${c.test.stdin.trim() || '(vazia)'}\nEsperado: ${c.test.expectedStdout.trim()}\nObtido: ${c.result.stdout.trim() || '(vazia)'}`}</pre></div>)}{run.cases.length < exercise.testCases.length ? <p className="text-sm text-muted">Casos restantes não executados porque o build falhou.</p> : null}</div> : null}
            {run.result.buildOutput ? (
              <div>
                <p className="label mb-1">{run.result.built ? 'Warnings do compilador' : 'Saída do compilador / linker'}</p>
                <pre className="max-h-72 overflow-auto rounded-sm border border-line bg-canvas px-3 py-2 font-mono text-[0.78rem] leading-relaxed whitespace-pre-wrap text-fg/85">{run.result.buildOutput}</pre>
              </div>
            ) : null}

            {run.result.executed ? (
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <p className="label mb-1">
                    Saída do seu programa (stdout){run.result.exitCode !== null && run.result.exitCode !== 0 ? <span className="ml-2 text-danger normal-case">código de saída {run.result.exitCode}</span> : null}
                  </p>
                  <pre className="max-h-56 min-h-9 overflow-auto rounded-sm border border-line bg-canvas px-3 py-2 font-mono text-[0.8rem] whitespace-pre-wrap text-fg/90">{run.result.stdout || '(vazia)'}</pre>
                </div>
                {exercise.expectedStdout !== undefined && !outputMatches ? (
                  <div>
                    <p className="label mb-1">Saída esperada</p>
                    <pre className="max-h-56 min-h-9 overflow-auto rounded-sm border border-line bg-canvas px-3 py-2 font-mono text-[0.8rem] whitespace-pre-wrap text-muted">{selectedExpected}</pre>
                  </div>
                ) : null}
                {run.result.stderr ? (
                  <div className="md:col-span-2">
                    <p className="label mb-1">stderr</p>
                    <pre className="max-h-40 overflow-auto rounded-sm border border-line bg-canvas px-3 py-2 font-mono text-[0.78rem] whitespace-pre-wrap text-danger/90">{run.result.stderr}</pre>
                  </div>
                ) : null}
              </div>
            ) : null}
            <p className="text-2xs text-faint">{baseline.standaloneCompiler.note}</p>
          </div>
        </section>
      ) : null}

      {run.status === 'failed' ? (
        <div className="border-t border-line bg-warn-soft px-5 py-3 text-[0.88rem] text-fg" role="alert">
          <p className="font-medium text-warn">Verificação não concluída.</p>
          <p className="mt-0.5 text-muted">
            Não foi possível falar com o Compiler Explorer ({run.message}). Sem rede ou com o serviço fora do ar, o exercício só pode ser autoavaliado — ou compilado na sua máquina.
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
