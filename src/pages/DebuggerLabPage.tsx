import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { GuideView } from '@/features/debugger/GuideView';
import { sameFiles, useDebug } from '@/features/debugger/debugStore';
import { Workbench } from '@/features/debugger/Workbench';
import NotFoundPage from '@/pages/NotFoundPage';
import { experimentPath, findEntry } from '@/workbenches/catalog';
import { breakpointLine, getProgram, programSubject, type LabProgram, type ProgramSource } from '@/workbenches/programs';
import { useWorkbench } from '@/workbenches/store';

/** Edições valem enquanto a página viver: não tocam rascunhos de exercícios nem de demonstrações. */
const edits = new Map<string, string>();

function ProgramWorkbench({ program, param, source }: { program: LabProgram; param: string; source: ProgramSource }) {
  const [version, setVersion] = useState(0);
  const key = (path: string) => `${program.id}?${param}/${path}`;
  const files = useMemo(() => source.files.map((f) => ({ path: f.path, content: edits.get(key(f.path)) ?? f.content })), [source, version]);
  const edited = files.some((f, i) => f.content !== source.files[i].content);
  const subject = useMemo(() => programSubject(program), [program]);
  const suggested = useMemo(() => (edited ? [] : source.breakpoints.map((b) => ({ file: b.file, line: breakpointLine(source, b) }))), [source, edited]);
  const entry = findEntry(program.experiment)!;
  const back = experimentPath(entry.bench.id, entry.entry.id);

  // Um término normal, observado nesta página, vira “resultado observado” do experimento.
  const status = useDebug((s) => s.status);
  const addRun = useWorkbench((s) => s.addRun);
  const [recorded, setRecorded] = useState<{ equal: boolean } | null>(null);
  useEffect(() => {
    const d = useDebug.getState();
    if (status.state !== 'finished' || !status.exit || !d.launched || !d.target || d.launched.subject.id !== subject.id) return;
    const changed = !sameFiles(d.launched, source.files);
    addRun({
      program: program.id,
      param,
      modality: 'debugger',
      stdout: d.console.filter((c) => c.stream === 'stdout').map((c) => c.text).join('').replace(/\r\n/g, '\n'),
      exitCode: status.exit.code,
      compiler: d.target.compiler,
      target: d.target.target,
      flags: d.target.flags.join(' '),
      edited: changed,
      at: Date.now(),
    });
    setRecorded({ equal: !changed });
  }, [status, addRun, param, program.id, source, subject.id]);
  useEffect(() => {
    if (status.state === 'running' || status.state === 'compiling') setRecorded(null);
  }, [status.state]);

  return (
    <Workbench
      subject={subject}
      back={{ to: back, label: 'Voltar ao experimento' }}
      files={files}
      onChange={(path, content) => {
        const original = source.files.find((f) => f.path === path)!.content;
        if (content === original) edits.delete(key(path));
        else edits.set(key(path), content);
        setVersion((v) => v + 1);
      }}
      onRestore={
        edited
          ? () => {
              source.files.forEach((f) => edits.delete(key(f.path)));
              setVersion((v) => v + 1);
            }
          : undefined
      }
      stdins={[{ label: 'Sem entrada', stdin: '' }]}
      suggested={suggested}
      guide={
        <>
          <p className="border-b border-line px-3 py-2 text-[0.84rem] text-muted">
            Programa do experimento{' '}
            <Link to={back} className="link">
              {entry.entry.title}
            </Link>
            .{' '}
            {recorded ? (
              <span role="status" className="text-ok">
                Saída registrada como resultado observado{recorded.equal ? '' : ' (código editado: sem comparação com o modelo)'}.{' '}
                <Link to={`${back}#execucao-real`} className="link">
                  Comparar com o modelo
                </Link>
              </span>
            ) : (
              'Quando o programa terminar, a saída vai para o experimento como resultado observado.'
            )}
          </p>
          <GuideView objective={program.objective} breakpoints={source.breakpoints.map((b) => ({ file: b.file, line: breakpointLine(source, b), why: b.why }))} observe={program.observe} questions={program.questions} />
        </>
      }
    />
  );
}

export default function DebuggerLabPage() {
  const { programId } = useParams();
  const [params] = useSearchParams();
  const program = getProgram(programId);
  const param = params.get('p') ?? program?.defaultParam ?? '';
  const source = useMemo(() => program?.build(param) ?? null, [program, param]);
  return program && source ? <ProgramWorkbench key={`${program.id}?${param}`} program={program} param={param} source={source} /> : <NotFoundPage />;
}
