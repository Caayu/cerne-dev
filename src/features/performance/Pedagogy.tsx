import { useState, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { comparePoint, VERDICT_LABEL } from '@/performance/analysis';
import { MINE } from '@/performance/experiments/request';
import type { PerformanceExperiment } from '@/performance/experiments/types';
import type { BenchResult } from '@/performance/contract';
import { useStore } from '@/storage/store';
import { Button } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { experimentPath, findEntry } from '@/workbenches/catalog';
import { ratio } from './format';
import type { HistoryEntry } from './history';
import { draftKey } from './setup';

/** Texto curto demais para ser uma explicação. */
export const MIN_TEXT = 60;

/** Rascunho de texto: fica no navegador e não conta como estudo, prática nem domínio. */
function Writing({ experiment, part, label, rows = 3 }: { experiment: PerformanceExperiment; part: string; label: string; rows?: number }) {
  const key = draftKey(experiment, part);
  const saved = useStore((s) => s.drafts[key]) ?? '';
  const setDraft = useStore((s) => s.setDraft);
  return (
    <textarea
      value={saved}
      rows={rows}
      aria-label={label}
      placeholder={label}
      data-draft={part}
      onChange={(e) => setDraft(key, e.target.value || null)}
      className="mt-1.5 block w-full rounded-sm border border-line-strong bg-canvas px-2.5 py-1.5 text-[0.84rem] leading-relaxed text-fg placeholder:text-faint"
    />
  );
}

function Stage({ label, done, children }: { label: string; done: boolean; children: ReactNode }) {
  return (
    <li className={`relative border-l pb-4 pl-4 ${done ? 'border-ok/50' : 'border-line'}`} data-stage={label} data-done={done}>
      <span className={`absolute top-0.5 -left-[7px] flex h-3.5 w-3.5 items-center justify-center rounded-full border bg-panel ${done ? 'border-ok text-ok' : 'border-line-strong'}`}>{done ? <Check size={9} aria-hidden /> : null}</span>
      <p className="label">
        {label}
        {done ? <span className="sr-only"> (feito)</span> : null}
      </p>
      <div className="pt-1 text-[0.86rem] leading-relaxed text-muted">{children}</div>
    </li>
  );
}

export interface Evidence {
  result: BenchResult | null;
  /** Medições deste experimento guardadas no histórico, da mais nova para a mais antiga. */
  runs: HistoryEntry[];
  edited: boolean;
}

/** Prever → implementar → medir → analisar → otimizar → medir novamente → explicar. Nada aqui julga nem pontua. */
export function Pedagogy({ experiment: e, evidence: { result, runs, edited } }: { experiment: PerformanceExperiment; evidence: Evidence }) {
  const drafts = useStore((s) => s.drafts);
  const setDraft = useStore((s) => s.setDraft);
  const [revealed, setRevealed] = useState(false);
  const get = (part: string) => drafts[draftKey(e, part)] ?? '';
  const prediction = get('previsao');
  const measured = result !== null && result.points.length > 0;
  const local = runs.filter((r) => r.origin === 'local');
  const mineMeasured = measured && result.variants.some((v) => v.id === MINE && v.status === 'ok');
  const explanation = get('explicacao');
  const canReveal = measured && explanation.trim().length >= MIN_TEXT;
  return (
    <ol className="p-4" aria-label="Roteiro da investigação">
      <Stage label="1 · Prever" done={prediction !== ''}>
        <p className="text-fg">
          <RichText plain>{e.predict.ask}</RichText>
        </p>
        <div role="radiogroup" aria-label="Previsão" className="mt-1.5 space-y-1">
          {e.predict.options.map((o) => (
            <label key={o} className={`flex cursor-pointer items-start gap-2 rounded-sm border px-2.5 py-1.5 text-[0.83rem] leading-snug ${prediction === o ? 'border-accent/60 bg-accent-soft text-fg' : 'border-line hover:border-line-strong hover:text-fg'}`}>
              <input type="radio" name={`previsao-${e.id}`} checked={prediction === o} onChange={() => setDraft(draftKey(e, 'previsao'), o)} className="mt-0.5 accent-(--color-accent)" />
              <span>
                <RichText plain>{o}</RichText>
              </span>
            </label>
          ))}
        </div>
        <Writing experiment={e} part="porque" label="Por quê? Em que mecanismo você está se apoiando?" rows={2} />
        {measured && !prediction ? <p className="mt-1 text-2xs text-warn">Você já mediu sem registrar previsão: escrever depois não mede o seu modelo mental.</p> : null}
      </Stage>
      <Stage label="2 · Implementar" done={edited}>
        <RichText plain>{e.task}</RichText>
        <p className="mt-1 text-2xs text-faint">No editor “Sua variante”. Sem IA: o exercício é seu.</p>
      </Stage>
      <Stage label="3 · Medir" done={measured}>
        {measured ? (
          <>
            Medido em {new Date(result.producedAt).toLocaleString('pt-BR')}. {mineMeasured ? 'A sua variante foi conferida contra a referência e entrou na comparação.' : 'A sua variante não está neste resultado, ou não passou na conferência.'}
          </>
        ) : (
          'Confira a configuração e meça. Nenhuma medição começa sozinha.'
        )}
      </Stage>
      <Stage label="4 · Analisar" done={get('analise').trim().length >= MIN_TEXT}>
        <ul className="list-disc space-y-1 pl-4">
          {e.analyze.map((q) => (
            <li key={q}>
              <RichText plain>{q}</RichText>
            </li>
          ))}
        </ul>
        <Writing experiment={e} part="analise" label="O que os dados sustentam, e o que não sustentam?" rows={4} />
      </Stage>
      <Stage label="5 · Otimizar" done={get('hipotese').trim().length >= MIN_TEXT}>
        <p>Escreva a hipótese antes de mudar o código: o que vai mudar, por que mecanismo, e que resultado a derrubaria.</p>
        <Writing experiment={e} part="hipotese" label="Hipótese e o que a refutaria" />
      </Stage>
      <Stage label="6 · Medir novamente" done={local.length >= 2}>
        {local.length >= 2 ? `${local.length} medições deste experimento neste navegador. Compare em “Outra execução”; para afirmar uma diferença, meça as duas versões na mesma execução.` : 'Meça de novo depois da mudança, com a mesma seed e as mesmas condições.'}
      </Stage>
      <Stage label="7 · Explicar" done={explanation.trim().length >= MIN_TEXT}>
        <RichText plain>{e.explain}</RichText>
        <Writing experiment={e} part="explicacao" label="Sua explicação, separando o que foi medido do que é hipótese" rows={5} />
        {canReveal ? (
          <Button size="sm" className="mt-2" aria-expanded={revealed} onClick={() => setRevealed((r) => !r)}>
            {revealed ? 'Esconder a discussão' : 'Comparar com a discussão'}
          </Button>
        ) : (
          <p className="mt-1 text-2xs text-faint">A discussão abre depois de medir e escrever a sua explicação ({MIN_TEXT} caracteres ou mais).</p>
        )}
        {canReveal && revealed ? (
          <div className="mt-2 space-y-2 rounded-sm border border-line bg-raised/50 px-3 py-2" data-discussion>
            <p className="text-[0.8rem] text-fg">
              Sua previsão: <em>{prediction || 'não registrada'}</em>. Medido:{' '}
              {comparePoint(result, 0)
                .filter((c) => c.verdict !== 'baseline')
                .map((c) => `${result.variants.find((v) => v.id === c.variant)!.label}, ${VERDICT_LABEL[c.verdict]}${c.speedup ? ` (${ratio(c.speedup.value)})` : ''}`)
                .join('; ')}
              .
            </p>
            {e.discussion.map((d) => (
              <p key={d} className="text-[0.82rem]">
                <RichText plain>{d}</RichText>
              </p>
            ))}
          </div>
        ) : null}
      </Stage>
      {e.models?.length ? (
        <li className="border-t border-line pt-3 text-[0.82rem] text-muted">
          <p className="label mb-1">Modelos da Fase 2</p>
          <ul className="space-y-1">
            {e.models.map((m) => {
              const found = findEntry(m.id);
              return found ? (
                <li key={m.id}>
                  <Link className="link" to={experimentPath(found.bench.id, found.entry.id)}>
                    {found.entry.title}
                  </Link>
                  : {m.why}
                </li>
              ) : null;
            })}
          </ul>
        </li>
      ) : null}
    </ol>
  );
}
