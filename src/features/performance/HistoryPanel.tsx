import { useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import { MODALITY_LABEL, type BenchResult } from '@/performance/contract';
import { getExperiment } from '@/performance/experiments';
import { Badge, Button, EmptyState } from '@/ui/primitives';
import { size } from './format';
import { exportBundle, HISTORY_LIMITS, loadResult, parseImport, removeResult, saveResult, type HistoryEntry } from './history';
import { saveFile, resultFileName } from './Results';
import { usePerf } from './store';
import { serializeResult } from '@/performance/validate';

export const performancePath = (subjectId: string): string => {
  const e = getExperiment(subjectId.replace(/^performance\//, ''));
  return e ? `/performance/${e.lab}/${e.id}` : '/performance/historico';
};

export const describe = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/** Importar um resultado ou um histórico. O arquivo é validado e recalculado; nada é executado. */
export function ImportButton({ subject, onImported }: { subject?: string; onImported?: (results: BenchResult[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const read = async (file: File) => {
    setMessage(null);
    try {
      if (file.size > HISTORY_LIMITS.bundleBytes) throw new Error('O arquivo é grande demais.');
      const results = parseImport(await file.text());
      const other = subject ? results.filter((r) => r.config.subject.id !== subject) : [];
      if (other.length && other.length === results.length) throw new Error(`O arquivo é de outro experimento: ${other[0].config.subject.title}. Importe-o pelo histórico.`);
      let added = 0;
      let duplicates = 0;
      let removed = 0;
      for (const r of results) {
        const o = await saveResult(r, 'imported', file.name);
        if (o.duplicate) duplicates++;
        else added++;
        removed += o.removed;
      }
      await usePerf.getState().refreshHistory();
      const parts = [`${added} resultado(s) importado(s)`, ...(duplicates ? [`${duplicates} já estava(m) no histórico`] : []), ...(removed ? [`${removed} antigo(s) saíram para caber`] : [])];
      setMessage({ ok: true, text: `${parts.join('; ')}.` });
      onImported?.(results);
    } catch (err) {
      setMessage({ ok: false, text: describe(err) });
    }
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button size="sm" onClick={() => input.current?.click()}>
        <Upload size={13} aria-hidden /> Importar resultado
      </Button>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        className="sr-only"
        tabIndex={-1}
        aria-label="Arquivo de resultado de benchmark"
        data-import
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void read(file);
        }}
      />
      {message ? (
        <span role="status" className={`max-w-xl text-[0.8rem] ${message.ok ? 'text-ok' : 'text-danger'}`}>
          {message.text}
        </span>
      ) : null}
    </span>
  );
}

export function HistoryList({ entries, subject }: { entries: HistoryEntry[]; subject?: string }) {
  const refresh = usePerf((s) => s.refreshHistory);
  const open = usePerf((s) => s.open);
  const [problem, setProblem] = useState<string | null>(null);
  if (!entries.length) return <EmptyState title="Nenhum resultado guardado">Medições concluídas entram aqui, com todas as amostras. Nada disso altera o seu progresso.</EmptyState>;
  const save = async (h: HistoryEntry) => {
    try {
      const r = await loadResult(h.id);
      if (r) saveFile(resultFileName(r), serializeResult(r));
    } catch (err) {
      setProblem(describe(err));
    }
  };
  return (
    <>
      {problem ? <p className="mb-2 text-[0.84rem] text-danger">{problem}</p> : null}
      <ul className="divide-y divide-line overflow-hidden rounded-md border border-line bg-panel" data-list="historico">
        {entries.map((h) => (
          <li key={h.id} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3 py-2 text-[0.83rem]" data-entry={h.id} data-origin={h.origin}>
            <span className="min-w-60 flex-1">
              <span className="flex flex-wrap items-center gap-2 text-fg">
                {subject ? new Date(h.producedAt).toLocaleString('pt-BR') : h.subject.title}
                {h.origin === 'imported' ? <Badge tone="info">importado</Badge> : null}
              </span>
              <span className="block text-[0.78rem] text-faint">
                {subject ? '' : `${new Date(h.producedAt).toLocaleString('pt-BR')} · `}
                {h.cpu} · {h.os} · {MODALITY_LABEL[h.modality]} · {h.toolchain} · {h.variants.length} variantes, {h.points} ponto(s) · {size(h.bytes)}
              </span>
            </span>
            <span className="flex gap-1.5">
              {subject ? (
                <Button size="sm" onClick={() => void open(h.id, 'shown')}>
                  Abrir
                </Button>
              ) : (
                <Link to={performancePath(h.subject.id)} onClick={() => void open(h.id, 'shown')} className="inline-flex h-7 items-center rounded-sm border border-line-strong bg-raised px-2.5 text-[0.8rem] text-fg hover:bg-hover">
                  Abrir
                </Link>
              )}
              <Button size="sm" variant="ghost" onClick={() => void save(h)} aria-label={`Exportar ${h.subject.title}`}>
                <Download size={13} aria-hidden />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Apagar ${h.subject.title} do histórico`}
                onClick={() => {
                  if (window.confirm('Apagar este resultado do histórico? As amostras não podem ser recuperadas, a não ser de um arquivo exportado.')) void removeResult(h.id).then(refresh);
                }}
              >
                <Trash2 size={13} aria-hidden />
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

export function ExportAll({ disabled }: { disabled: boolean }) {
  return (
    <Button size="sm" disabled={disabled} onClick={() => void exportBundle().then((text) => saveFile(`cerne-benchmarks-${new Date().toISOString().slice(0, 10)}.json`, text))}>
      <Download size={13} aria-hidden /> Exportar todos
    </Button>
  );
}
