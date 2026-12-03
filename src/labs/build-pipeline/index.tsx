import { useMemo, useState, type KeyboardEvent } from 'react';
import { ArrowRight, Check, Minus, X } from 'lucide-react';
import { Segmented, Toggle } from '@/ui/primitives';
import { CodeBlock } from '@/ui/code/CodeBlock';
import { highlightLines } from '@/ui/code/highlight';
import { LabNarration, LabPanel } from '../shared/parts';
import {
  changedLines,
  defaultConfig,
  objectName,
  preprocess,
  simulateBuild,
  sources,
  units,
  type BuildConfig,
  type BuildResult,
  type Diagnostic,
  type FileName,
  type StageStatus,
  type Sym,
  type Unit,
} from './sim';

type Stage = 'sources' | 'preprocess' | 'compile' | 'link';

const STAGES: { id: Stage; label: string; produces: string }[] = [
  { id: 'sources', label: 'Fontes', produces: '.h e .cpp' },
  { id: 'preprocess', label: 'Pré-processamento', produces: 'translation units' },
  { id: 'compile', label: 'Compilação', produces: 'object files' },
  { id: 'link', label: 'Linking', produces: 'executável' },
];

const ORIGIN_COLOR: Record<FileName, string> = {
  'damage.h': 'var(--color-teal)',
  'combat.h': 'var(--color-violet)',
  'main.cpp': 'var(--color-info)',
  'combat.cpp': 'var(--color-info)',
  'damage.cpp': 'var(--color-info)',
};

function StatusDot({ status }: { status: StageStatus }) {
  if (status === 'ok') return <Check size={12} className="text-ok" aria-label="sem erros" />;
  if (status === 'error') return <X size={12} className="text-danger" aria-label="com erro" />;
  return <Minus size={12} className="text-faint" aria-label="não executada" />;
}

function DiagnosticCard({ d }: { d: Diagnostic }) {
  return (
    <div className="rounded-sm border border-danger/40 bg-danger-soft px-2.5 py-2">
      <p className="font-mono text-[11.5px] leading-snug break-words text-danger">
        <span className="text-faint">{d.where}: </span>
        {d.message}
      </p>
      <p className="mt-1.5 text-[0.8rem] leading-relaxed text-muted">{d.why}</p>
    </div>
  );
}

function SymbolRow({ sym }: { sym: Sym }) {
  const defined = sym.kind === 'defined';
  return (
    <li className="flex items-baseline gap-2 py-1">
      <span
        className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] font-mono text-[10px] font-semibold ${
          defined ? 'bg-ok/20 text-ok' : 'bg-warn/20 text-warn'
        }`}
        title={defined ? (sym.inline ? 'definido (inline / weak)' : 'definido neste object file') : 'indefinido: precisa vir de outro object file'}
      >
        {defined ? (sym.inline ? 'W' : 'T') : 'U'}
      </span>
      <span className="min-w-0">
        <span className="block font-mono text-[12px] text-fg">{sym.name}</span>
        <span className="block font-mono text-[10.5px] text-faint">{sym.mangled}</span>
      </span>
    </li>
  );
}

/* ------------------------------ estágios ------------------------------ */

function SourcesStage({ cfg }: { cfg: BuildConfig }) {
  const files = sources(cfg);
  const changed = changedLines(cfg);
  const order: FileName[] = ['damage.h', 'combat.h', 'main.cpp', 'combat.cpp', 'damage.cpp'];
  return (
    <div className="grid gap-x-3 md:grid-cols-2 xl:grid-cols-3">
      {order.map((name) => {
        const excluded = name === 'damage.cpp' && !cfg.linkDamageCpp;
        return (
          <div key={name} className={excluded ? 'opacity-45' : ''}>
            <CodeBlock
              dense
              code={files[name].join('\n')}
              title={excluded ? `${name} — fora do build` : name}
              highlight={[...changed[name]]}
              className="!my-1.5"
            />
          </div>
        );
      })}
    </div>
  );
}

function PreprocessStage({ cfg }: { cfg: BuildConfig }) {
  const [unit, setUnit] = useState<Unit>('main.cpp');
  const lines = useMemo(() => preprocess(cfg, unit), [cfg, unit]);
  const real = lines.filter((l) => !l.marker);
  const fromHeaders = real.filter((l) => l.origin.endsWith('.h') && l.text.trim() !== '').length;
  const tokens = useMemo(() => highlightLines(lines.map((l) => l.text).join('\n'), 'cpp'), [lines]);

  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_15rem]">
      <LabPanel
        title={`Translation unit de ${unit}`}
        aside={
          <Segmented label="Translation unit" value={unit} onChange={setUnit} options={units.map((u) => ({ value: u, label: u }))} />
        }
      >
        <pre className="overflow-x-auto font-mono text-[12px] leading-[1.7]">
          {lines.map((line, i) => (
            <div key={i} className="flex whitespace-pre">
              <span className="mr-2.5 w-[5.5rem] shrink-0 truncate border-r-2 pr-2 text-right text-[10.5px]" style={{ borderColor: ORIGIN_COLOR[line.origin], color: ORIGIN_COLOR[line.origin] }}>
                {line.marker === 'skip' ? '' : line.origin}
              </span>
              <span className={line.marker ? 'text-faint italic' : ''}>
                {line.marker ? line.text : tokens[i]?.length ? tokens[i].map((t, k) => (t.cls ? <span key={k} className={t.cls}>{t.text}</span> : t.text)) : '​'}
              </span>
            </div>
          ))}
        </pre>
      </LabPanel>
      <div className="space-y-3">
        <LabNarration tone="info" title="O compilador recebe isto — e só isto">
          Nenhuma diretiva <code className="inline-code">#include</code> sobrou: cada uma foi trocada pelo texto do arquivo. A faixa à esquerda mostra de onde veio
          cada linha.
        </LabNarration>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-line bg-line text-center">
          <div className="bg-canvas px-2 py-2.5">
            <dt className="label">linhas na TU</dt>
            <dd className="mt-1 font-mono text-lg text-fg tabular">{real.filter((l) => l.text.trim() !== '').length}</dd>
          </div>
          <div className="bg-canvas px-2 py-2.5">
            <dt className="label">vindas de headers</dt>
            <dd className="mt-1 font-mono text-lg text-fg tabular">{fromHeaders}</dd>
          </div>
        </dl>
        <p className="text-[0.8rem] leading-relaxed text-faint">
          Em um projeto real, um <code className="inline-code">#include &lt;iostream&gt;</code> sozinho cola dezenas de milhares de linhas em cada TU.
        </p>
      </div>
    </div>
  );
}

function CompileStage({ result }: { result: BuildResult }) {
  return (
    <div className="grid gap-3 lg:grid-cols-3">
      {result.objects.map((obj) => (
        <LabPanel
          key={obj.unit}
          title={`${obj.unit} → ${obj.name}`}
          aside={!obj.included ? <span className="label">fora do build</span> : <StatusDot status={obj.errors.length ? 'error' : 'ok'} />}
          className={obj.included ? '' : 'opacity-45'}
        >
          {!obj.included ? (
            <p className="text-[0.82rem] text-muted">Este arquivo não foi entregue ao compilador. Nenhum object file é gerado.</p>
          ) : obj.errors.length ? (
            <div className="space-y-2">
              {obj.errors.map((e, i) => (
                <DiagnosticCard key={i} d={e} />
              ))}
              <p className="text-[0.8rem] text-faint">Com erro de compilação, {obj.name} não é gerado.</p>
            </div>
          ) : (
            <>
              <p className="label mb-1">tabela de símbolos</p>
              <ul className="divide-y divide-line">
                {obj.symbols.map((s) => (
                  <SymbolRow key={s.mangled + s.kind} sym={s} />
                ))}
              </ul>
            </>
          )}
        </LabPanel>
      ))}
      <p className="text-[0.8rem] leading-relaxed text-faint lg:col-span-3">
        <span className="font-mono text-ok">T</span> definido aqui · <span className="font-mono text-ok">W</span> definido como inline (fraco: pode haver cópias) ·{' '}
        <span className="font-mono text-warn">U</span> usado aqui, definido em outro lugar. Cada translation unit foi compilada sem saber que as outras existem.
      </p>
    </div>
  );
}

function LinkStage({ result }: { result: BuildResult }) {
  const { link } = result;
  if (!link.ran) {
    return (
      <LabNarration tone="warn" title="O linker não foi executado">
        {link.skippedBecause} Volte a <strong className="text-fg">Compilação</strong> para ver o erro.
      </LabNarration>
    );
  }
  return (
    <div className="grid gap-3 lg:grid-cols-[1.25fr_1fr]">
      <LabPanel title="Resolução de símbolos">
        {link.resolutions.length === 0 ? (
          <p className="text-[0.82rem] text-muted">Nenhum object file tem símbolos indefinidos.</p>
        ) : (
          <ul className="space-y-1.5">
            {link.resolutions.map((r, i) => (
              <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-sm bg-raised px-2.5 py-2 font-mono text-[12px]">
                <span className="text-info">{r.from}</span>
                <span className="text-faint">precisa de</span>
                <span className="text-fg">{r.symbol.name}</span>
                <ArrowRight size={13} className={r.to ? 'text-ok' : 'text-danger'} aria-hidden />
                {r.to ? <span className="text-ok">definido em {r.to}</span> : <span className="text-danger">ninguém define</span>}
              </li>
            ))}
          </ul>
        )}
        {link.merged.map((m) => (
          <p key={m.symbol.mangled} className="mt-2.5 rounded-sm border border-line px-2.5 py-2 text-[0.82rem] leading-relaxed text-muted">
            <span className="font-mono text-fg">{m.symbol.name}</span> está definido em {m.objects.join(', ')}. Por ser <code className="inline-code">inline</code>, o
            linker mantém uma cópia e descarta as demais.
          </p>
        ))}
        {link.unused.map((u) => (
          <p key={u.symbol.mangled} className="mt-2.5 rounded-sm border border-line px-2.5 py-2 text-[0.82rem] leading-relaxed text-muted">
            <span className="font-mono text-fg">{u.symbol.name}</span> ({u.object}) está definido, mas nada o referencia. Isso não é erro — é uma pista.
          </p>
        ))}
      </LabPanel>
      <div className="space-y-2">
        {link.errors.map((e, i) => (
          <DiagnosticCard key={i} d={e} />
        ))}
        {link.output ? (
          <LabNarration tone="ok" title={`${link.output} gerado`}>
            Todas as referências foram conectadas a exatamente uma definição. O ponto de entrada é <code className="inline-code">main</code>, em main.o.
          </LabNarration>
        ) : (
          <p className="text-[0.8rem] leading-relaxed text-faint">
            Repare: o erro cita um <em>object file</em> e um <em>símbolo</em>, nunca uma linha do seu .cpp. É assim que se reconhece um erro de linking.
          </p>
        )}
      </div>
    </div>
  );
}

/* ------------------------------ laboratório ------------------------------ */

export default function BuildPipelineLab() {
  const [cfg, setCfg] = useState<BuildConfig>(defaultConfig);
  const [stage, setStage] = useState<Stage>('sources');
  const result = useMemo(() => simulateBuild(cfg), [cfg]);
  const set = (patch: Partial<BuildConfig>) => setCfg((c) => ({ ...c, ...patch }));
  const statusOf = (s: Stage): StageStatus => (s === 'sources' ? 'ok' : result.status[s]);
  const pristine = JSON.stringify(cfg) === JSON.stringify(defaultConfig);

  const onTabKey = (e: KeyboardEvent) => {
    const i = STAGES.findIndex((s) => s.id === stage);
    if (e.key === 'ArrowRight' && i < STAGES.length - 1) setStage(STAGES[i + 1].id);
    if (e.key === 'ArrowLeft' && i > 0) setStage(STAGES[i - 1].id);
  };

  const failing = result.status.compile === 'error' ? 'compile' : result.status.link === 'error' ? 'link' : null;

  return (
    <div className="space-y-3">
      <LabPanel
        title="Altere o projeto"
        aside={
          !pristine ? (
            <button type="button" onClick={() => setCfg(defaultConfig)} className="text-2xs text-faint hover:text-accent">
              restaurar padrão
            </button>
          ) : null
        }
      >
        <div className="flex flex-wrap gap-x-6 gap-y-2.5">
          <Toggle checked={cfg.guards} onChange={(v) => set({ guards: v })}>
            Include guards (<code className="font-mono text-[0.78rem]">#pragma once</code>)
          </Toggle>
          <Toggle checked={cfg.linkDamageCpp} onChange={(v) => set({ linkDamageCpp: v })}>
            damage.cpp no build
          </Toggle>
          <Toggle checked={cfg.signatureMismatch} onChange={(v) => set({ signatureMismatch: v })}>
            Assinatura divergente em damage.cpp
          </Toggle>
          <Toggle checked={cfg.defInHeader} onChange={(v) => set({ defInHeader: v, inlineDef: v ? cfg.inlineDef : false })}>
            Definir <code className="font-mono text-[0.78rem]">applyArmor</code> no header
          </Toggle>
          <Toggle checked={cfg.inlineDef} disabled={!cfg.defInHeader} onChange={(v) => set({ inlineDef: v })}>
            …como <code className="font-mono text-[0.78rem]">inline</code>
          </Toggle>
        </div>
      </LabPanel>

      <div role="tablist" aria-label="Etapas do build" onKeyDown={onTabKey} className="flex flex-wrap items-stretch gap-1">
        {STAGES.map((s, i) => {
          const active = s.id === stage;
          const status = statusOf(s.id);
          return (
            <div key={s.id} className="flex flex-1 items-center gap-1">
              <button
                type="button"
                role="tab"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onClick={() => setStage(s.id)}
                className={`flex min-w-36 flex-1 flex-col items-start rounded-sm border px-3 py-2 text-left transition-colors ${
                  active ? 'border-accent bg-accent-soft' : 'border-line bg-canvas hover:border-line-strong hover:bg-raised'
                }`}
              >
                <span className="flex w-full items-center justify-between gap-2">
                  <span className={`text-[0.86rem] font-medium ${active ? 'text-fg' : 'text-muted'}`}>
                    <span className="mr-1.5 font-mono text-2xs text-faint">{i + 1}</span>
                    {s.label}
                  </span>
                  <StatusDot status={status} />
                </span>
                <span className="mt-0.5 text-2xs text-faint">produz {s.produces}</span>
              </button>
              {i < STAGES.length - 1 ? <ArrowRight size={14} className="hidden shrink-0 text-faint sm:block" aria-hidden /> : null}
            </div>
          );
        })}
      </div>

      {failing && failing !== stage ? (
        <p className="text-[0.82rem] text-muted">
          O build falha em{' '}
          <button type="button" onClick={() => setStage(failing)} className="text-danger underline underline-offset-2">
            {failing === 'compile' ? 'Compilação' : 'Linking'}
          </button>
          . {failing === 'link' ? 'Note que a compilação passou: cada arquivo, sozinho, está correto.' : ''}
        </p>
      ) : null}

      <div role="tabpanel" aria-label={STAGES.find((s) => s.id === stage)?.label}>
        {stage === 'sources' ? <SourcesStage cfg={cfg} /> : null}
        {stage === 'preprocess' ? <PreprocessStage cfg={cfg} /> : null}
        {stage === 'compile' ? <CompileStage result={result} /> : null}
        {stage === 'link' ? <LinkStage result={result} /> : null}
      </div>
      <p className="sr-only" aria-live="polite">
        {objectName('main.cpp')} — estado do build: compilação {result.status.compile}, linking {result.status.link}.
      </p>
    </div>
  );
}
