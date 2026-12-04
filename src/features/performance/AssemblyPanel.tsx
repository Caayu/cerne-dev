import { useMemo, useState } from 'react';
import { normalized, totals } from '@/performance/assembly';
import { FAILURE_LABEL, type BenchResult, type Inspection, type VariantResult } from '@/performance/contract';
import { CodeBlock } from '@/ui/code/CodeBlock';
import { Pick } from '@/workbenches/shared/controls';
import { DataTable } from './charts';
import { integer, size } from './format';

const REMARK_LABEL = { applied: 'aplicada', missed: 'não aplicada', analysis: 'análise' } as const;

function Listing({ result, variant, line, onLine }: { result: BenchResult; variant: VariantResult; line: number | null; onLine: (n: number | null) => void }) {
  const i = variant.inspection;
  const [view, setView] = useState<'asm' | 'codigo' | 'relatorio'>('asm');
  const files = result.config.variants.find((v) => v.id === variant.id)!.files;
  const source = files.find((f) => f.path === 'variant.cpp')!.content;
  if (!i) return <p className="p-3 text-[0.84rem] text-muted">Não há Assembly desta variante{variant.status === 'ok' ? ': a inspeção não foi pedida ou o compilador não a concluiu' : `: ${variant.message ?? FAILURE_LABEL[variant.status]}`}.</p>;
  const t = totals(i);
  return (
    <div className="min-w-0">
      <dl className="flex flex-wrap gap-x-5 gap-y-1 border-b border-line px-3 py-2 text-[0.78rem] text-muted">
        {[
          ['Código do objeto', i.codeBytes === null ? 'não lido' : size(i.codeBytes)],
          ['Funções', integer(t.functions)],
          ['Instruções escritas', integer(t.instructions)],
          ['Vetoriais', integer(t.vector)],
          ['Desvios', integer(t.branches)],
        ].map(([k, v]) => (
          <div key={k} className="flex gap-1.5">
            <dt>{k}</dt>
            <dd className="font-mono text-fg">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex gap-1 border-b border-line px-2 py-1" role="tablist" aria-label={`Visões de ${variant.label}`}>
        {(
          [
            ['asm', 'Assembly'],
            ['codigo', 'C++'],
            ['relatorio', `Relatório do compilador (${i.remarks.length})`],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)} className={`rounded-xs px-2 py-0.5 text-[0.78rem] ${view === id ? 'bg-hover text-fg' : 'text-muted hover:text-fg'}`}>
            {label}
          </button>
        ))}
      </div>
      {view === 'codigo' ? <CodeBlock code={source.trimEnd()} title="variant.cpp" lang="cpp" dense highlight={line ? [line] : []} className="!my-0 rounded-none border-0" /> : null}
      {view === 'relatorio' ? (
        i.remarks.length ? (
          <div className="p-2">
            <DataTable label="Relatório de otimização" head={['Linha', 'Passe', 'Resultado', 'Mensagem do compilador']} rows={i.remarks.map((r) => [r.line === null ? '—' : String(r.line), r.pass, REMARK_LABEL[r.kind], r.message])} />
            <p className="mt-1 text-2xs text-faint">Fonte: {i.remarksSource}. É o que o compilador relatou; nem toda otimização é relatada.</p>
          </div>
        ) : (
          <p className="p-3 text-[0.84rem] text-muted">O compilador não relatou nada sobre variant.cpp. Fonte consultada: {i.remarksSource ?? 'nenhuma'}.</p>
        )
      ) : null}
      {view === 'asm' ? (
        <div className="max-h-[34rem] overflow-auto py-2" tabIndex={0} role="region" aria-label={`Assembly de ${variant.label}`}>
          {i.functions.map((f) => (
            <section key={f.symbol} aria-label={`Função ${f.name}`} className="mb-3">
              <p className="px-3 font-mono text-[0.75rem] text-accent-strong" title={f.symbol}>
                {f.name} <span className="text-faint">· {f.instructions} instruções</span>
              </p>
              <ol className="font-mono text-[0.74rem] leading-[1.55]">
                {f.body.map((b, k) =>
                  b.label ? (
                    <li key={k} className="px-3 pl-12 text-violet">
                      {b.text}
                    </li>
                  ) : (
                    <li key={k} className={`flex gap-3 px-3 ${b.line !== null && b.line === line ? 'bg-accent/12' : ''}`}>
                      {b.line === null ? (
                        <span className="w-6 shrink-0" />
                      ) : (
                        <button type="button" onClick={() => onLine(b.line === line ? null : b.line)} className="w-6 shrink-0 text-right text-faint hover:text-accent" aria-label={`Linha ${b.line} de variant.cpp`} aria-pressed={b.line === line}>
                          {b.line}
                        </button>
                      )}
                      <span className="whitespace-pre text-fg">{b.text}</span>
                    </li>
                  ),
                )}
              </ol>
            </section>
          ))}
          {i.truncated ? <p className="px-3 text-2xs text-warn">A listagem foi cortada no tamanho máximo.</p> : null}
        </div>
      ) : null}
      <p className="border-t border-line px-3 py-1.5 font-mono text-2xs break-all text-faint">{i.flags.join(' ')}</p>
    </div>
  );
}

const same = (a: Inspection | null | undefined, b: Inspection | null | undefined): boolean | null => (a && b ? normalized(a) === normalized(b) : null);

/** Assembly de duas variantes, lado a lado, com as linhas do C++ que as geraram. */
export function AssemblyPanel({ result }: { result: BenchResult }) {
  const list = result.variants;
  const [left, setLeft] = useState(result.config.baseline);
  const [right, setRight] = useState(list.find((v) => v.id !== result.config.baseline && v.inspection)?.id ?? list[0].id);
  const [line, setLine] = useState<number | null>(null);
  const [a, b] = [list.find((v) => v.id === left) ?? list[0], list.find((v) => v.id === right) ?? list[0]];
  const equal = useMemo(() => same(a.inspection, b.inspection), [a, b]);
  const options = list.map((v) => ({ value: v.id, label: v.label }));
  const e = result.environment;
  return (
    <div data-panel="assembly">
      <p className="mb-2 max-w-[52rem] text-[0.82rem] leading-relaxed text-muted">
        Assembly que <span className="text-fg">{e.toolchain.name}</span> emitiu para {e.toolchain.target ?? e.machine.arch}, com as flags da variante e <code className="inline-code">-g1</code> para as linhas. Contagens são do texto: <strong className="font-medium text-fg">menos instruções não significa mais rápido</strong>, e o
        custo de cada uma depende do processador e dos dados.
      </p>
      <div className="mb-2 flex flex-wrap items-end gap-3">
        <Pick label="À esquerda" value={left} options={options} onChange={setLeft} />
        <Pick label="À direita" value={right} options={options} onChange={setRight} />
        {equal !== null && left !== right ? (
          <p role="status" className={`text-[0.82rem] ${equal ? 'text-ok' : 'text-muted'}`}>
            {equal ? 'O compilador gerou o mesmo código para as duas (a menos dos nomes de rótulos).' : 'O código gerado é diferente.'}
          </p>
        ) : null}
      </div>
      <div className="grid gap-px overflow-hidden rounded-md border border-line bg-line lg:grid-cols-2">
        {[a, b].map((v, k) => (
          <section key={`${k}${v.id}`} className="min-w-0 bg-panel" aria-label={v.label}>
            <h4 className="border-b border-line bg-raised/60 px-3 py-1.5 text-[0.84rem] font-medium text-fg">{v.label}</h4>
            <Listing result={result} variant={v} line={line} onLine={setLine} />
          </section>
        ))}
      </div>
    </div>
  );
}
