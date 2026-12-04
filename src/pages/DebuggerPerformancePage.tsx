import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Workbench } from '@/features/debugger/Workbench';
import { codeKey } from '@/features/performance/setup';
import NotFoundPage from '@/pages/NotFoundPage';
import { getExperiment, subjectId } from '@/performance/experiments';
import { MINE, starterFiles, sharedFiles, variantFiles } from '@/performance/experiments/request';
import type { PerformanceExperiment } from '@/performance/experiments/types';
import { HARNESS_FILES, harnessInput } from '@/performance/harness';
import { useStore } from '@/storage/store';

/** Edições valem enquanto a página viver; o rascunho da sua variante só muda na página do experimento. */
const edits = new Map<string, string>();

function Program({ experiment: e, variant }: { experiment: PerformanceExperiment; variant: string }) {
  const drafts = useStore((s) => s.drafts);
  const [version, setVersion] = useState(0);
  const key = (path: string) => `${e.id}/${variant}/${path}`;
  const original = useMemo(() => {
    const own = variant === MINE ? starterFiles(e).map((f) => ({ path: f.path, content: drafts[codeKey(e, f.path)] ?? f.content })) : variantFiles(e, variant);
    // variant.cpp primeiro: é o que se quer ver.
    return [...own.filter((f) => f.path === 'variant.cpp'), ...own.filter((f) => f.path !== 'variant.cpp'), ...sharedFiles(e), ...HARNESS_FILES];
  }, [e, variant, drafts]);
  const files = useMemo(() => original.map((f) => ({ path: f.path, content: edits.get(key(f.path)) ?? f.content })), [original, version]);
  const edited = files.some((f, i) => f.content !== original[i].content);
  // Uma chamada por lote e sem prazo: o tempo parado em um breakpoint não é do programa.
  const input = (n: number) =>
    harnessInput({ mode: 'measure', n, threads: e.threads ? Math.min(2, e.defaults.threads ?? 1) : 1, arg: e.defaults.arg ?? 0, seed: e.defaults.seed ?? 1, samples: 1, iterations: 1, warmupMs: 0, minRegionMs: 0.01, deadlineMs: 0, memoryBytes: 0, tolerance: e.tolerance });
  const label = variant === MINE ? 'Sua variante' : e.variants.find((v) => v.id === variant)!.label;
  return (
    <Workbench
      subject={{ id: `${subjectId(e)}-${variant}`, title: `${e.title}: ${label}` }}
      back={{ to: `/performance/${e.lab}/${e.id}`, label: 'Voltar ao experimento' }}
      files={files}
      onChange={(path, content) => {
        if (content === original.find((f) => f.path === path)!.content) edits.delete(key(path));
        else edits.set(key(path), content);
        setVersion((v) => v + 1);
      }}
      onRestore={
        edited
          ? () => {
              original.forEach((f) => edits.delete(key(f.path)));
              setVersion((v) => v + 1);
            }
          : undefined
      }
      stdins={e.n.options.slice(0, 2).map((o) => ({ label: `n = ${o.label}`, stdin: input(o.value) }))}
      guide={
        <div className="space-y-2 px-3 py-3 text-[0.84rem] leading-relaxed text-muted">
          <p>
            <strong className="font-medium text-fg">O debugger não mede.</strong> Ele compila com outras flags, para o programa a cada parada e desliga o paralelismo do tempo real. Use-o para confirmar se a variante está correta e o que ela faz com os dados; meça no experimento.
          </p>
          <p>
            A entrada é a do protocolo da moldura, com a menor entrada do experimento, uma chamada por lote e sem prazo. Ponha um breakpoint em <code className="inline-code">kernel</code>, em variant.cpp: a moldura chama duas vezes para conferir, uma para medir e mais duas para conferir de novo.
          </p>
        </div>
      }
    />
  );
}

export default function DebuggerPerformancePage() {
  const { experimentId, variantId } = useParams();
  const e = getExperiment(experimentId);
  const ok = e && variantId && (variantId === MINE || e.variants.some((v) => v.id === variantId));
  return ok ? <Program key={`${e.id}/${variantId}`} experiment={e} variant={variantId} /> : <NotFoundPage />;
}
