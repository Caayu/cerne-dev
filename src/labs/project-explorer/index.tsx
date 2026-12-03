import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, ChevronDown, ChevronRight, File, Folder, FolderOpen, X } from 'lucide-react';
import { Badge, Button, Kbd, Segmented } from '@/ui/primitives';
import { LabNarration, LabPanel, Legend } from '../shared/parts';
import {
  ancestorsOf,
  findNode,
  flatten,
  gradeScenario,
  gradeVcs,
  natureLabel,
  navigate,
  scenarios,
  stageLabels,
  stageOrder,
  vcsItems,
  visibleRows,
  type Nature,
  type NavKey,
  type ProjectNode,
  type Scenario,
  type Stage,
} from './sim';

type Mode = 'explore' | 'vcs' | 'whatif';

/** Cores com o significado fixo dos laboratórios: teal = gerado por ferramenta. */
const NATURE_COLOR: Record<Nature, string> = {
  source: 'var(--color-fg)',
  derived: 'var(--color-teal)',
  local: 'var(--color-faint)',
};

const NATURE_TEXT: Record<Nature, string> = {
  source: 'text-fg',
  derived: 'text-teal',
  local: 'text-faint',
};

const NAV_KEYS: readonly string[] = ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'];

interface TreeState {
  focusId: string;
  expanded: Set<string>;
}

/* ------------------------------ explorar ------------------------------ */

function Tree({ state, onChange }: { state: TreeState; onChange: (next: TreeState) => void }) {
  const { focusId, expanded } = state;
  const rows = useMemo(() => visibleRows(expanded), [expanded]);
  const items = useRef(new Map<string, HTMLDivElement>());
  const moveFocus = useRef(false);

  // O foco do teclado acompanha o item selecionado só depois de uma tecla de
  // navegação — nunca ao montar o laboratório, para não roubar o foco da página.
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    items.current.get(focusId)?.focus();
  }, [focusId, expanded]);

  const toggled = (id: string) => {
    const next = new Set(expanded);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (NAV_KEYS.includes(e.key)) {
      e.preventDefault();
      moveFocus.current = true;
      onChange(navigate(expanded, focusId, e.key as NavKey));
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && findNode(focusId)?.children?.length) {
      e.preventDefault();
      onChange({ focusId, expanded: toggled(focusId) });
    }
  };

  return (
    <div role="tree" aria-label="Arquivos do projeto MyGame" onKeyDown={onKeyDown} className="font-mono text-[12px] leading-none">
      {rows.map(({ node, depth }) => {
        const hasChildren = Boolean(node.children?.length);
        const open = expanded.has(node.id);
        const active = node.id === focusId;
        const Icon = node.kind === 'file' ? File : open ? FolderOpen : Folder;
        return (
          <div
            key={node.id}
            ref={(el) => {
              if (el) items.current.set(node.id, el);
              else items.current.delete(node.id);
            }}
            role="treeitem"
            aria-level={depth + 1}
            aria-selected={active}
            aria-expanded={hasChildren ? open : undefined}
            tabIndex={active ? 0 : -1}
            title={node.id}
            onClick={() => onChange({ focusId: node.id, expanded: hasChildren ? toggled(node.id) : expanded })}
            style={{ paddingLeft: 4 + depth * 14 }}
            className={`flex h-7 cursor-pointer items-center gap-1.5 rounded-xs pr-2 outline-none focus-visible:ring-1 focus-visible:ring-accent ${
              active ? 'bg-accent-soft' : 'hover:bg-raised'
            }`}
          >
            <span className="flex w-3.5 shrink-0 justify-center text-faint" aria-hidden>
              {hasChildren ? open ? <ChevronDown size={12} /> : <ChevronRight size={12} /> : null}
            </span>
            <Icon size={13} className="shrink-0" style={{ color: NATURE_COLOR[node.nature] }} aria-hidden />
            <span className={`min-w-0 truncate ${NATURE_TEXT[node.nature]}`}>{node.name}</span>
            <span className="sr-only"> — {natureLabel[node.nature]}</span>
          </div>
        );
      })}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="label">{label}</dt>
      <dd className="mt-0.5 text-[0.86rem] leading-relaxed text-muted">{children}</dd>
    </div>
  );
}

function NatureBadge({ nature }: { nature: Nature }) {
  return (
    <Badge tone={nature === 'derived' ? 'teal' : 'neutral'} className={nature === 'source' ? '!text-fg' : ''}>
      {natureLabel[nature]}
    </Badge>
  );
}

function Detail({ node }: { node: ProjectNode }) {
  return (
    <LabPanel title={node.kind === 'dir' ? 'Diretório' : 'Arquivo'} aside={<NatureBadge nature={node.nature} />}>
      <div aria-live="polite">
        <p className="font-mono text-[12.5px] break-all text-fg">{node.id}</p>
        <dl className="mt-2.5 space-y-2.5">
          <Field label="O que é">{node.role}</Field>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <Field label="Quem escreve">{node.writtenBy}</Field>
            <Field label="Quem lê">{node.readBy}</Field>
          </div>
          <Field label="Controle de versão">
            <strong className={node.versioned ? 'font-medium text-fg' : 'font-medium text-teal'}>{node.versioned ? 'Versionar.' : 'Ignorar.'}</strong>
            {node.vcsNote ? ` ${node.vcsNote}` : ''}
          </Field>
          <Field label={node.deletable ? 'Se você apagar (pode)' : 'Se você apagar (não pode)'}>{node.ifDeleted}</Field>
        </dl>
      </div>
    </LabPanel>
  );
}

function Explore({ state, onChange }: { state: TreeState; onChange: (next: TreeState) => void }) {
  const node = findNode(state.focusId) ?? flatten()[0];
  const allDirs = useMemo(() => flatten().filter((n) => n.children?.length).map((n) => n.id), []);
  return (
    <div className="grid gap-3 md:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
      <LabPanel
        title="MyGame/"
        aside={
          <button
            type="button"
            className="text-2xs text-faint hover:text-accent"
            onClick={() => onChange(state.expanded.size ? { focusId: ancestorsOf(state.focusId)[0] ?? state.focusId, expanded: new Set() } : { ...state, expanded: new Set(allDirs) })}
          >
            {state.expanded.size ? 'recolher tudo' : 'expandir tudo'}
          </button>
        }
      >
        <Tree state={state} onChange={onChange} />
        <p className="mt-2.5 flex flex-wrap items-center gap-1 border-t border-line pt-2 text-2xs text-faint">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd> percorrem · <Kbd>→</Kbd> abre · <Kbd>←</Kbd> fecha
        </p>
      </LabPanel>
      <Detail node={node} />
    </div>
  );
}

/* --------------------------- o que versionar? --------------------------- */

type VcsChoice = 'yes' | 'no' | '';

function VcsMode() {
  const [answers, setAnswers] = useState<Record<string, boolean | undefined>>({});
  const [checked, setChecked] = useState(false);
  const answered = vcsItems.filter((id) => answers[id] !== undefined).length;
  const result = useMemo(() => (checked ? gradeVcs(answers) : null), [checked, answers]);

  return (
    <div className="space-y-3">
      <LabPanel
        title="Você vai criar o repositório. O que entra?"
        aside={
          <span className="label tabular">
            {result ? `${result.score} de ${result.total} corretos` : `${answered} de ${vcsItems.length} classificados`}
          </span>
        }
      >
        <ul className="divide-y divide-line">
          {vcsItems.map((id) => {
            const value: VcsChoice = answers[id] === undefined ? '' : answers[id] ? 'yes' : 'no';
            const fb = result?.feedback.find((f) => f.id === id);
            return (
              <li key={id} className="grid items-center gap-x-3 gap-y-1.5 py-2 sm:grid-cols-[minmax(0,11rem)_auto_minmax(0,1fr)]">
                <span className="truncate font-mono text-[12.5px] text-fg">{id}</span>
                <span className={checked ? 'pointer-events-none opacity-70' : ''}>
                  <Segmented<VcsChoice>
                    label={`${id}: versionar ou ignorar`}
                    value={value}
                    onChange={(v) => {
                      if (!checked) setAnswers((a) => ({ ...a, [id]: v === 'yes' }));
                    }}
                    options={[
                      { value: 'yes', label: 'Versionar' },
                      { value: 'no', label: 'Ignorar' },
                    ]}
                  />
                </span>
                {fb ? (
                  <p className="flex min-w-0 items-start gap-1.5 text-[0.8rem] leading-relaxed text-muted">
                    {fb.correct ? (
                      <Check size={13} className="mt-1 shrink-0 text-ok" aria-label="correto" />
                    ) : (
                      <X size={13} className="mt-1 shrink-0 text-danger" aria-label={`incorreto: o esperado é ${fb.expected ? 'versionar' : 'ignorar'}`} />
                    )}
                    <span>{fb.reason}</span>
                  </p>
                ) : (
                  <span className="hidden sm:block" />
                )}
              </li>
            );
          })}
        </ul>
        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-line pt-2.5">
          {checked ? (
            <Button
              size="sm"
              onClick={() => {
                setAnswers({});
                setChecked(false);
              }}
            >
              Tentar de novo
            </Button>
          ) : (
            <Button size="sm" variant="primary" disabled={answered < vcsItems.length} onClick={() => setChecked(true)}>
              Conferir
            </Button>
          )}
          {!checked && answered < vcsItems.length ? <span className="text-2xs text-faint">Classifique os {vcsItems.length} itens para conferir.</span> : null}
        </div>
      </LabPanel>
      <div aria-live="polite">
        {result ? (
          <LabNarration tone={result.score === result.total ? 'ok' : 'warn'} title={result.score === result.total ? 'É exatamente o que um .gitignore de projeto Unreal codifica' : 'O critério é um só'}>
            Entra no repositório o que <strong className="text-fg">só uma pessoa consegue produzir</strong>. Fica de fora o que uma ferramenta reconstrói a partir
            disso (derivado) e o que só faz sentido na sua máquina (estado local). Versionar um derivado não é só desperdício de espaço: ele muda a cada build,
            gera conflitos que ninguém consegue resolver e pode mascarar um build quebrado.
          </LabNarration>
        ) : null}
      </div>
    </div>
  );
}

/* -------------------------------- e se…? -------------------------------- */

interface Attempt {
  stages: Stage[];
  outcome: number | null;
  checked: boolean;
}

const EMPTY: Attempt = { stages: [], outcome: null, checked: false };

function StageVerdict({ scenario, stage, picked }: { scenario: Scenario; stage: Stage; picked: boolean }) {
  const required = scenario.stages.includes(stage);
  const optional = scenario.optional?.includes(stage) ?? false;
  if (optional) return <span className="text-2xs text-faint">depende do seu fluxo de trabalho</span>;
  if (required && picked) return <Check size={13} className="text-ok" aria-label="correto: acontece" />;
  if (required) return <span className="text-2xs text-danger">faltou: acontece</span>;
  if (picked) return <span className="text-2xs text-danger">não acontece</span>;
  return null;
}

function WhatIf({ onReveal }: { onReveal: (id: string) => void }) {
  const [currentId, setCurrentId] = useState(scenarios[0].id);
  const [attempts, setAttempts] = useState<Record<string, Attempt>>({});
  const scenario = scenarios.find((s) => s.id === currentId) ?? scenarios[0];
  const attempt = attempts[scenario.id] ?? EMPTY;
  const update = (patch: Partial<Attempt>) => setAttempts((a) => ({ ...a, [scenario.id]: { ...(a[scenario.id] ?? EMPTY), ...patch } }));
  const grade = attempt.checked ? gradeScenario(scenario.id, attempt.stages, attempt.outcome) : null;
  const solved = (s: Scenario) => {
    const a = attempts[s.id];
    if (!a?.checked) return null;
    const g = gradeScenario(s.id, a.stages, a.outcome);
    return g.stagesCorrect && g.outcomeCorrect;
  };

  return (
    <div className="grid gap-3 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
      <LabPanel title="Cenários">
        <ul className="space-y-0.5">
          {scenarios.map((s) => {
            const active = s.id === scenario.id;
            const state = solved(s);
            return (
              <li key={s.id}>
                <button
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => setCurrentId(s.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xs px-2 py-1.5 text-left text-[0.84rem] leading-snug transition-colors ${
                    active ? 'bg-accent-soft text-fg' : 'text-muted hover:bg-raised hover:text-fg'
                  }`}
                >
                  <span className="min-w-0">{s.title}</span>
                  {state === true ? <Check size={13} className="shrink-0 text-ok" aria-label="resolvido" /> : null}
                  {state === false ? <X size={13} className="shrink-0 text-danger" aria-label="conferido, com erro" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </LabPanel>

      <div className="min-w-0 space-y-3">
        <LabPanel title={scenario.title}>
          <p className="text-[0.9rem] leading-relaxed text-fg">{scenario.situation}</p>

          <fieldset className="mt-3" disabled={attempt.checked}>
            <legend className="label mb-1">1 · Quais etapas acontecem?</legend>
            <ul>
              {stageOrder.map((stage) => {
                const picked = attempt.stages.includes(stage);
                return (
                  <li key={stage} className="flex flex-wrap items-center justify-between gap-x-3 py-1">
                    <label className="flex min-w-0 cursor-pointer items-center gap-2 text-[0.86rem] text-muted has-[:checked]:text-fg has-[:disabled]:cursor-default">
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 shrink-0 accent-accent"
                        checked={picked}
                        onChange={() => update({ stages: picked ? attempt.stages.filter((s) => s !== stage) : [...attempt.stages, stage] })}
                      />
                      {stageLabels[stage]}
                    </label>
                    {attempt.checked ? <StageVerdict scenario={scenario} stage={stage} picked={picked} /> : null}
                  </li>
                );
              })}
            </ul>
          </fieldset>

          <fieldset className="mt-3" disabled={attempt.checked}>
            <legend className="label mb-1">2 · O que você observa?</legend>
            <ul className="space-y-1">
              {scenario.outcomes.map((text, i) => {
                const chosen = attempt.outcome === i;
                const reveal = attempt.checked && (i === scenario.correctOutcome || chosen);
                const right = i === scenario.correctOutcome;
                return (
                  <li key={i}>
                    <label
                      className={`flex cursor-pointer items-start gap-2 rounded-xs border px-2.5 py-2 text-[0.86rem] leading-relaxed has-[:disabled]:cursor-default ${
                        reveal ? (right ? 'border-ok/50 text-fg' : 'border-danger/50 text-fg') : chosen ? 'border-accent/60 text-fg' : 'border-line text-muted'
                      }`}
                    >
                      <input type="radio" name={`outcome-${scenario.id}`} className="mt-1 h-3.5 w-3.5 shrink-0 accent-accent" checked={chosen} onChange={() => update({ outcome: i })} />
                      <span className="min-w-0 flex-1">{text}</span>
                      {reveal ? right ? <Check size={13} className="mt-1 shrink-0 text-ok" aria-label="desfecho correto" /> : <X size={13} className="mt-1 shrink-0 text-danger" aria-label="desfecho incorreto" /> : null}
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {attempt.checked ? (
              <Button size="sm" onClick={() => update({ ...EMPTY })}>
                Tentar de novo
              </Button>
            ) : (
              <Button size="sm" variant="primary" disabled={attempt.outcome === null || attempt.stages.length === 0} onClick={() => update({ checked: true })}>
                Conferir
              </Button>
            )}
            {!attempt.checked ? <span className="text-2xs text-faint">Decida antes de conferir: a previsão é o exercício.</span> : null}
          </div>
        </LabPanel>

        <div aria-live="polite" className="space-y-3">
          {grade ? (
            <>
              <LabNarration
                tone={grade.stagesCorrect && grade.outcomeCorrect ? 'ok' : 'warn'}
                title={
                  grade.stagesCorrect && grade.outcomeCorrect
                    ? 'Etapas e desfecho corretos'
                    : grade.outcomeCorrect
                      ? 'Desfecho correto; reveja as etapas'
                      : grade.stagesCorrect
                        ? 'Etapas corretas; reveja o desfecho'
                        : 'Reveja as etapas e o desfecho'
                }
              >
                {scenario.explanation}
              </LabNarration>
              <LabPanel title="Arquivos envolvidos">
                <ul className="flex flex-wrap gap-1.5">
                  {scenario.touches.map((id) => {
                    const node = findNode(id);
                    if (!node) return null;
                    return (
                      <li key={id}>
                        <button
                          type="button"
                          onClick={() => onReveal(id)}
                          title="Ver na árvore do projeto"
                          className={`max-w-full truncate rounded-xs border border-line px-2 py-1 font-mono text-[11.5px] hover:border-line-strong hover:bg-raised ${NATURE_TEXT[node.nature]}`}
                        >
                          {id}
                          <span className="sr-only"> — {natureLabel[node.nature]}; ver na árvore</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </LabPanel>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ laboratório ------------------------------ */

export default function ProjectExplorerLab() {
  const [mode, setMode] = useState<Mode>('explore');
  const [tree, setTree] = useState<TreeState>({ focusId: 'MyGame.uproject', expanded: new Set() });

  const reveal = (id: string) => {
    setTree((t) => ({ focusId: id, expanded: new Set([...t.expanded, ...ancestorsOf(id)]) }));
    setMode('explore');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Segmented<Mode>
          label="Modo do laboratório"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'explore', label: 'Explorar', title: 'Percorrer a árvore e ver a procedência de cada item' },
            { value: 'vcs', label: 'O que versionar?', title: 'Classificar o que entra no controle de versão' },
            { value: 'whatif', label: 'E se…?', title: 'Prever o que cada mudança aciona no build' },
          ]}
        />
        <Legend
          items={[
            { color: NATURE_COLOR.source, label: 'fonte: escrito por pessoas' },
            { color: NATURE_COLOR.derived, label: 'derivado: gerado por ferramenta' },
            { color: NATURE_COLOR.local, label: 'estado local da máquina' },
          ]}
        />
      </div>
      {mode === 'explore' ? <Explore state={tree} onChange={setTree} /> : null}
      {mode === 'vcs' ? <VcsMode /> : null}
      {mode === 'whatif' ? <WhatIf onReveal={reveal} /> : null}
    </div>
  );
}
