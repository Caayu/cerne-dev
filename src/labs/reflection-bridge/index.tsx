import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Badge, Segmented, Toggle } from '@/ui/primitives';
import { CodeBlock } from '@/ui/code/CodeBlock';
import { BlueprintGraph, type BpNode } from '@/ui/BlueprintGraph';
import { LabNarration, LabPanel, Legend, labColor } from '../shared/parts';
import {
  callPath,
  evaluate,
  fnById,
  fns,
  headerLines,
  isPropId,
  matchPreset,
  memberLineNumbers,
  nothingExposed,
  paletteNodes,
  presets,
  propById,
  props,
  withFn,
  withProp,
  type BodyOwner,
  type BpAccess,
  type CallStep,
  type ClassConfig,
  type Diagnostic,
  type EditKind,
  type Evaluation,
  type FnId,
  type FnSpec,
  type MemberId,
  type NodeShape,
  type PaletteNode,
  type PresetId,
  type PropId,
  type RuleSource,
  type Scope,
  type Visibility,
} from './sim';

/* ------------------------------ rótulos ------------------------------ */

const MEMBERS: { id: MemberId; label: string; kind: 'prop' | 'fn' }[] = [
  ...props.map((p) => ({ id: p.id as MemberId, label: p.name, kind: 'prop' as const })),
  ...fns.map((f) => ({ id: f.id as MemberId, label: `${f.name}()`, kind: 'fn' as const })),
];

const PRESET_OPTIONS: { value: PresetId | 'custom'; label: string; title?: string }[] = [
  { value: 'nothing', label: 'Nada exposto', title: 'C++ válido, invisível para a engine' },
  { value: 'everything', label: 'Tudo exposto', title: 'Tudo editável e gravável por qualquer grafo' },
  { value: 'designed', label: 'Fronteira projetada', title: 'Cada membro exposto apenas a quem precisa' },
];

const SOURCE_LABEL: Record<RuleSource, string> = {
  doc: 'documentação 5.8',
  observed: 'observado — confira no seu projeto',
  design: 'critério de projeto',
};

const NODE_LABEL: Record<NodeShape, string> = {
  none: 'não aparece',
  callable: 'nó com execução',
  pure: 'nó pure (sem execução)',
  event: 'nó de evento',
  override: 'função sobrescrevível',
};

const SIDE: Record<CallStep['side'], { label: string; tone: 'info' | 'teal' | 'violet' }> = {
  cpp: { label: 'C++', tone: 'info' },
  generated: { label: 'gerado', tone: 'teal' },
  vm: { label: 'VM', tone: 'violet' },
  blueprint: { label: 'grafo', tone: 'violet' },
};

/* ------------------------------ peças ------------------------------ */

function VisibilityCell({ value }: { value: Visibility }) {
  if (value === 'absent') return <span className="text-faint">não aparece</span>;
  if (value === 'readonly') return <span className="text-info">somente leitura</span>;
  return <span className="text-accent">editável</span>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="label w-20 shrink-0">{label}</span>
      {children}
    </div>
  );
}

function bodyOwner(body: BodyOwner, name: string): ReactNode {
  if (body === 'yours')
    return (
      <span className="text-info">
        você escreve <span className="font-mono">{name}</span>
      </span>
    );
  if (body === 'generated') return <span className="text-teal">o UHT gera; não há corpo seu</span>;
  return (
    <span>
      <span className="text-teal">o UHT gera</span>
      <span className="text-faint"> · </span>
      <span className="text-info">
        você escreve <span className="font-mono">{name}_Implementation</span>
      </span>
    </span>
  );
}

function DiagnosticCard({ d, memberLabel, onSelect }: { d: Diagnostic; memberLabel: string; onSelect: () => void }) {
  const tone =
    d.severity === 'error' ? 'border-danger/45 bg-danger-soft' : d.severity === 'warning' ? 'border-warn/45 bg-warn-soft' : 'border-line bg-raised';
  const word = d.severity === 'error' ? 'erro' : d.severity === 'warning' ? 'aviso' : 'nota';
  const wordColor = d.severity === 'error' ? 'text-danger' : d.severity === 'warning' ? 'text-warn' : 'text-faint';
  return (
    <li className={`rounded-sm border px-2.5 py-2 ${tone}`}>
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[0.82rem]">
        <span className={`label ${wordColor}`}>{word}</span>
        <button type="button" onClick={onSelect} className="font-mono text-[11.5px] text-fg underline decoration-line-strong underline-offset-2 hover:decoration-accent">
          {memberLabel}
        </button>
        <span className="text-fg">{d.title}</span>
      </p>
      <p className="mt-1 text-[0.8rem] leading-relaxed text-muted">{d.detail}</p>
      <p className="mt-1 text-2xs text-faint">origem da regra: {SOURCE_LABEL[d.source]}</p>
    </li>
  );
}

/* ------------------------------ grafo ------------------------------ */

const GRAPH_W = 544;
const COLS = 3;
const NODE_W = 164;
const GAP = 14;

function nodeHeight(n: PaletteNode) {
  const head = n.kind === 'variable' ? 0 : 26 + (n.subtitle ? 14 : 0);
  return head + Math.max(n.inputs.length, n.outputs.length, 1) * 22 + 8;
}

/** Distribui os nós em colunas, sempre na coluna mais baixa, preservando a ordem de leitura. */
function layout(nodes: PaletteNode[]): { nodes: BpNode[]; height: number } {
  const tops = Array.from({ length: COLS }, () => GAP);
  const placed = nodes.map((n) => {
    const col = tops.indexOf(Math.min(...tops));
    const node: BpNode = { ...n, x: GAP + col * (NODE_W + GAP), y: tops[col], width: NODE_W };
    tops[col] += nodeHeight(n) + GAP;
    return node;
  });
  return { nodes: placed, height: Math.max(...tops, 80) };
}

function describeNodes(nodes: PaletteNode[]): string {
  if (!nodes.length) return 'Nenhum nó disponível.';
  const kind = (n: PaletteNode) =>
    n.kind === 'variable' ? 'leitura de variável' : n.kind === 'pure' ? 'nó pure, sem pinos de execução' : n.kind === 'event' ? 'evento ou função sobrescrevível' : 'nó com pinos de execução';
  return `Nós disponíveis no grafo: ${nodes.map((n) => `${n.kind === 'variable' ? 'Get ' : ''}${n.title}${n.title === 'Set' ? ` ${n.inputs[1]?.label ?? ''}` : ''} (${kind(n)})`).join('; ')}.`;
}

/* ------------------------------ controles ------------------------------ */

function PropControls({ id, cfg, onChange }: { id: PropId; cfg: ClassConfig; onChange: (next: ClassConfig) => void }) {
  const c = cfg.props[id];
  const def = propById.get(id)!;
  const set = (patch: Parameters<typeof withProp>[2]) => onChange(withProp(cfg, id, patch));
  return (
    <div className="space-y-2.5">
      <p className="text-[0.82rem] leading-relaxed text-muted">{def.role.replace(/`/g, '')}</p>
      <Field label="Macro">
        <Toggle checked={c.reflected} onChange={(v) => set({ reflected: v })}>
          <span className="font-mono text-[0.78rem]">UPROPERTY</span>
        </Toggle>
      </Field>
      <Field label="Editor">
        <Segmented<EditKind>
          label={`Edição de ${def.name} no editor`}
          value={c.edit}
          onChange={(v) => set({ edit: v })}
          options={[
            { value: 'none', label: 'nenhum' },
            { value: 'visible', label: 'Visible', title: 'Aparece, mas não pode ser editada' },
            { value: 'edit', label: 'Edit', title: 'Aparece e pode ser editada' },
          ]}
        />
        {c.edit !== 'none' ? (
          <Segmented<Scope>
            label={`Onde ${def.name} aparece`}
            value={c.scope}
            onChange={(v) => set({ scope: v })}
            options={[
              { value: 'anywhere', label: 'Anywhere' },
              { value: 'defaults', label: 'DefaultsOnly', title: 'Só nos padrões da classe (arquétipos)' },
              { value: 'instance', label: 'InstanceOnly', title: 'Só em instâncias no level' },
            ]}
          />
        ) : null}
      </Field>
      <Field label="Blueprint">
        <Segmented<BpAccess>
          label={`Acesso de ${def.name} pelo Blueprint`}
          value={c.bp}
          onChange={(v) => set({ bp: v })}
          options={[
            { value: 'none', label: 'nenhum' },
            { value: 'readonly', label: 'ReadOnly', title: 'BlueprintReadOnly: só nó Get' },
            { value: 'readwrite', label: 'ReadWrite', title: 'BlueprintReadWrite: nós Get e Set' },
          ]}
        />
      </Field>
      <Field label="Acesso C++">
        <Segmented<'public' | 'private'>
          label={`Seção de ${def.name} na classe`}
          value={c.access}
          onChange={(v) => set({ access: v })}
          options={[
            { value: 'public', label: 'public' },
            { value: 'private', label: 'private' },
          ]}
        />
        <Toggle checked={c.allowPrivate} disabled={c.access !== 'private' || c.bp === 'none'} onChange={(v) => set({ allowPrivate: v })}>
          <span className="font-mono text-[0.78rem]">AllowPrivateAccess</span>
        </Toggle>
      </Field>
    </div>
  );
}

function FnControls({
  id,
  cfg,
  onChange,
  overridden,
  setOverridden,
}: {
  id: FnId;
  cfg: ClassConfig;
  onChange: (next: ClassConfig) => void;
  overridden: boolean;
  setOverridden: (v: boolean) => void;
}) {
  const c = cfg.fns[id];
  const def = fnById.get(id)!;
  const isEvent = c.spec === 'implementable' || c.spec === 'native';
  return (
    <div className="space-y-2.5">
      <p className="text-[0.82rem] leading-relaxed text-muted">{def.role}</p>
      <Field label="UFUNCTION">
        <Segmented<FnSpec>
          label={`Specifier de ${def.name}`}
          value={c.spec}
          onChange={(v) => onChange(withFn(cfg, id, { spec: v }))}
          options={[
            { value: 'none', label: 'sem macro' },
            { value: 'callable', label: 'Callable', title: 'BlueprintCallable' },
            { value: 'pure', label: 'Pure', title: 'BlueprintPure' },
            { value: 'implementable', label: 'ImplementableEvent', title: 'BlueprintImplementableEvent' },
            { value: 'native', label: 'NativeEvent', title: 'BlueprintNativeEvent' },
          ]}
        />
      </Field>
      <Field label="Assinatura">
        <Toggle checked={c.isConst} disabled={!def.constAllowed} onChange={(v) => onChange(withFn(cfg, id, { isConst: v }))}>
          <span className="font-mono text-[0.78rem]">const</span>
          {!def.constAllowed ? <span className="ml-1.5 text-2xs">(esta função existe para alterar o objeto)</span> : null}
        </Toggle>
      </Field>
      <Field label="Derivado">
        <Toggle checked={overridden && isEvent} disabled={!isEvent} onChange={setOverridden}>
          Blueprint implementa
        </Toggle>
      </Field>
    </div>
  );
}

/* ------------------------------ laboratório ------------------------------ */

export default function ReflectionBridgeLab() {
  const [cfg, setCfg] = useState<ClassConfig>(nothingExposed);
  const [selected, setSelected] = useState<MemberId>('openAngle');
  const [overridden, setOverridden] = useState(false);
  const memberRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const ev: Evaluation = useMemo(() => evaluate(cfg), [cfg]);
  const lines = useMemo(() => headerLines(cfg), [cfg]);
  const palette = useMemo(() => paletteNodes(ev), [ev]);
  const graph = useMemo(() => layout(palette), [palette]);
  const preset = matchPreset(cfg);
  const selectedIsProp = isPropId(selected);
  const memberLabel = (id: MemberId) => MEMBERS.find((m) => m.id === id)?.label ?? id;

  const onMemberKey = (e: KeyboardEvent) => {
    const i = MEMBERS.findIndex((m) => m.id === selected);
    let next = i;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (i + 1) % MEMBERS.length;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (i - 1 + MEMBERS.length) % MEMBERS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = MEMBERS.length - 1;
    else return;
    e.preventDefault();
    setSelected(MEMBERS[next].id);
    memberRefs.current[next]?.focus();
  };

  const selectedFn = selectedIsProp ? null : fnById.get(selected as FnId)!;
  const steps = selectedFn ? callPath(selectedFn, cfg.fns[selectedFn.id], overridden) : [];
  const errors = ev.diagnostics.filter((d) => d.severity === 'error');
  const s = ev.surface;

  return (
    <div className="space-y-3">
      <LabPanel title="Ponto de partida">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5">
          <Segmented<PresetId | 'custom'>
            label="Configuração da classe"
            value={preset ?? 'custom'}
            onChange={(v) => {
              if (v !== 'custom') setCfg(presets[v]);
            }}
            options={preset ? PRESET_OPTIONS : [...PRESET_OPTIONS, { value: 'custom', label: 'sua configuração' }]}
          />
          <dl className="flex flex-wrap gap-x-5 gap-y-1 text-[0.8rem] text-muted" aria-label="Superfície exposta">
            {[
              ['leitura', s.readable],
              ['escrita', s.writable],
              ['chamadas', s.callable],
              ['extensão', s.overridable],
              ['editáveis no editor', s.editableInEditor],
            ].map(([label, value]) => (
              <div key={label} className="flex items-baseline gap-1.5">
                <dt className="order-2">{label}</dt>
                <dd className="order-1 font-mono text-[0.95rem] text-fg tabular">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </LabPanel>

      <div className="grid gap-3 lg:grid-cols-2">
        {/* ---------------- lado do programador ---------------- */}
        <div className="min-w-0 space-y-3">
          <LabPanel title="Membro de ADoor">
            <div role="radiogroup" aria-label="Membro da classe" onKeyDown={onMemberKey} className="mb-3 flex flex-wrap gap-1">
              {MEMBERS.map((m, i) => {
                const active = m.id === selected;
                const hasError = errors.some((d) => d.member === m.id);
                return (
                  <button
                    key={m.id}
                    ref={(el) => {
                      memberRefs.current[i] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    onClick={() => setSelected(m.id)}
                    className={`rounded-sm border px-2 py-1 font-mono text-[11.5px] transition-colors ${
                      active ? 'border-accent bg-accent-soft text-fg' : 'border-line bg-canvas text-muted hover:border-line-strong hover:text-fg'
                    }`}
                  >
                    {m.label}
                    {hasError ? <span className="ml-1.5 text-danger" aria-label="com erro">!</span> : null}
                  </button>
                );
              })}
            </div>
            {selectedIsProp ? (
              <PropControls id={selected as PropId} cfg={cfg} onChange={setCfg} />
            ) : (
              <FnControls id={selected as FnId} cfg={cfg} onChange={setCfg} overridden={overridden} setOverridden={setOverridden} />
            )}
          </LabPanel>

          <CodeBlock dense code={lines.map((l) => l.text).join('\n')} title="Door.h — o que você escreve" context="unreal" highlight={memberLineNumbers(lines, selected)} className="!my-0" />
        </div>

        {/* ---------------- lado dos consumidores ---------------- */}
        <div className="min-w-0 space-y-3">
          {ev.blocked ? (
            <LabNarration tone="danger" title="O UHT recusaria este header">
              Com {errors.length === 1 ? 'o erro abaixo' : `os ${errors.length} erros abaixo`}, nenhum <code className="inline-code">.generated.h</code> é produzido e o
              compilador nem chega a rodar. Os painéis mostram o que a declaração <em>pretendia</em> expor.
            </LabNarration>
          ) : null}

          <LabPanel title="Painel Details e dados" className={ev.blocked ? 'opacity-60' : ''}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[26rem] border-collapse text-left text-[0.8rem]">
                <thead>
                  <tr className="text-faint">
                    <th scope="col" className="label pr-2 pb-1.5 font-normal">propriedade</th>
                    <th scope="col" className="label pr-2 pb-1.5 font-normal" title="Painel Details ao editar os padrões de um Blueprint derivado">Class Defaults</th>
                    <th scope="col" className="label pr-2 pb-1.5 font-normal" title="Painel Details de uma porta selecionada no level">instância</th>
                    <th scope="col" className="label pr-2 pb-1.5 font-normal">salva</th>
                    <th scope="col" className="label pb-1.5 font-normal" title="O que o garbage collector sabe sobre a referência">GC</th>
                  </tr>
                </thead>
                <tbody>
                  {props.map((p) => {
                    const o = ev.props[p.id];
                    return (
                      <tr key={p.id} className={`border-t border-line ${p.id === selected ? 'bg-accent-soft/60' : ''}`}>
                        <th scope="row" className="py-1.5 pr-2 font-mono text-[11.5px] font-normal text-fg">{p.name}</th>
                        <td className="py-1.5 pr-2"><VisibilityCell value={o.defaults} /></td>
                        <td className="py-1.5 pr-2"><VisibilityCell value={o.instance} /></td>
                        <td className="py-1.5 pr-2">{o.serialized ? <span className="text-ok">sim</span> : <span className="text-faint">não</span>}</td>
                        <td className="py-1.5">
                          {o.gc === 'tracked' ? <span className="text-ok">conhecida</span> : o.gc === 'invisible' ? <span className="text-danger">invisível</span> : <span className="text-faint">—</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </LabPanel>

          <LabPanel title="Nós que o designer encontra no grafo" aside={<span className="label">{palette.length}</span>} className={ev.blocked ? 'opacity-60' : ''}>
            {palette.length ? (
              <BlueprintGraph
                nodes={graph.nodes}
                wires={[]}
                width={GRAPH_W}
                height={graph.height}
                label={describeNodes(palette)}
                highlight={palette.filter((n) => n.member === selected).map((n) => n.id)}
              />
            ) : (
              <p className="py-3 text-[0.82rem] leading-relaxed text-muted">
                Nenhum. Para um Blueprint derivado, <span className="font-mono text-fg">ADoor</span> é uma caixa fechada: não há nada para ler, chamar ou implementar.
              </p>
            )}
            <table className="mt-2.5 w-full border-collapse text-left text-[0.8rem]">
              <caption className="sr-only">Como cada função aparece no grafo e quem escreve o seu corpo em C++</caption>
              <tbody>
                {fns.map((f) => {
                  const o = ev.fns[f.id];
                  return (
                    <tr key={f.id} className={`border-t border-line align-baseline ${f.id === selected ? 'bg-accent-soft/60' : ''}`}>
                      <th scope="row" className="py-1.5 pr-2 font-mono text-[11.5px] font-normal whitespace-nowrap text-fg">{f.name}()</th>
                      <td className={`py-1.5 pr-2 ${o.node === 'none' ? 'text-faint' : 'text-violet'}`}>{NODE_LABEL[o.node]}</td>
                      <td className="py-1.5">{bodyOwner(o.body, f.name)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </LabPanel>

          {selectedFn ? (
            <LabPanel title={`Caminho de uma chamada a ${selectedFn.name}()`}>
              <ol className="space-y-1.5">
                {steps.map((step, i) => (
                  <li key={i} className="flex items-baseline gap-2 text-[0.82rem] leading-relaxed text-muted">
                    <Badge tone={SIDE[step.side].tone} className="w-14 shrink-0 justify-center">
                      {SIDE[step.side].label}
                    </Badge>
                    <span className="min-w-0">{step.text}</span>
                  </li>
                ))}
              </ol>
            </LabPanel>
          ) : null}
        </div>
      </div>

      <LabPanel title="Diagnósticos" aside={<span className="label">{ev.diagnostics.length}</span>}>
        {ev.diagnostics.length ? (
          <ul className="grid gap-2 lg:grid-cols-2">
            {[...ev.diagnostics]
              .sort((a, b) => ['error', 'warning', 'info'].indexOf(a.severity) - ['error', 'warning', 'info'].indexOf(b.severity))
              .map((d, i) => (
                <DiagnosticCard key={`${d.member}-${i}`} d={d} memberLabel={memberLabel(d.member)} onSelect={() => setSelected(d.member)} />
              ))}
          </ul>
        ) : (
          <p className="text-[0.82rem] text-muted">Nada a apontar nesta configuração.</p>
        )}
      </LabPanel>

      <Legend
        items={[
          { color: labColor.stack, label: 'C++ que você escreve' },
          { color: labColor.static, label: 'gerado pelo UHT' },
          { color: labColor.heap, label: 'Blueprint e sua VM' },
          { color: labColor.focus, label: 'membro selecionado' },
          { color: labColor.danger, label: 'erro ou estado inválido' },
        ]}
      />

      <p className="sr-only" aria-live="polite">
        {memberLabel(selected)} selecionado. Superfície: {s.readable} de leitura, {s.writable} de escrita, {s.callable} chamadas, {s.overridable} pontos de extensão.{' '}
        {errors.length ? `${errors.length} erro(s) impedem a geração de código.` : 'Sem erros.'}
      </p>
    </div>
  );
}
