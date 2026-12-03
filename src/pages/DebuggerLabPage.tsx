import { useEffect, useMemo, useRef, useState } from 'react';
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

function ProgramWorkbench({ program, param, source, from }: { program: LabProgram; param: string; source: ProgramSource; from: string | null }) {
  const [version, setVersion] = useState(0);
  const key = (path: string) => `${program.id}?${param}/${path}`;
  const files = useMemo(() => source.files.map((f) => ({ path: f.path, content: edits.get(key(f.path)) ?? f.content })), [source, version]);
  const edited = files.some((f, i) => f.content !== source.files[i].content);
  const subject = useMemo(() => programSubject(program), [program]);
  const suggested = useMemo(() => (edited ? [] : source.breakpoints.map((b) => ({ file: b.file, line: breakpointLine(source, b) }))), [source, edited]);
  const entry = (from !== null ? findEntry(from) : undefined) ?? findEntry(program.experiment)!;
  const back = experimentPath(entry.bench.id, entry.entry.id);

  // Só vale uma execução que esteve viva nesta página: o fim de uma sessão anterior, de outro parâmetro, não é daqui.
  const live = useRef(false);
  // Um término normal, observado nesta página, vira “resultado observado” do experimento.
  const status = useDebug((s) => s.status);
  const output = useDebug((s) => s.console);
  const addRun = useWorkbench((s) => s.addRun);
  const [recorded, setRecorded] = useState<{ equal: boolean } | null>(null);
  useEffect(() => {
    const d = useDebug.getState();
    if (status.state === 'ready' || status.state === 'running' || status.state === 'paused') live.current = true;
    if (!live.current) return;
    if (status.state !== 'finished' || !status.exit || !d.launched || !d.target || d.launched.subject.id !== subject.id) return;
    const launched = d.launched;
    const target = d.target;
    const exit = status.exit;
    const changed = !sameFiles(launched, source.files);
    // Sessão aberta com outro parâmetro deste programa: a saída não pertence a esta página.
    if (changed && !sameFiles(launched, files)) return;
    // O fim chega pelo GDB e a saída pela ponte, por caminhos separados: espera a saída assentar. Se ainda vier
    // mais, registra de novo (a mesma execução substitui a anterior).
    const timer = setTimeout(() => {
      addRun({
        program: program.id,
        param,
        modality: 'debugger',
        stdout: output.filter((c) => c.stream === 'stdout').map((c) => c.text).join('').replace(/\r\n/g, '\n'),
        exitCode: exit.code,
        compiler: target.compiler,
        target: target.target,
        flags: target.flags.join(' '),
        edited: changed,
        at: Date.now(),
      });
      setRecorded({ equal: !changed });
    }, 200);
    return () => clearTimeout(timer);
  }, [status, output, addRun, param, program.id, source, files, subject.id]);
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
  return program && source ? <ProgramWorkbench key={`${program.id}?${param}`} program={program} param={param} source={source} from={params.get('de')} /> : <NotFoundPage />;
}
