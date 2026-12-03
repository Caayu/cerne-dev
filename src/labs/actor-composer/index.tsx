import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Anchor, Plus, Trash2 } from 'lucide-react';
import { Badge, Button, Segmented } from '@/ui/primitives';
import { CodeBlock } from '@/ui/code/CodeBlock';
import { LabNarration, LabPanel, Legend, labColor } from '../shared/parts';
import {
  addComponent,
  ancestors,
  attach,
  canAttach,
  canRemove,
  generateConstructor,
  generateHeader,
  getComp,
  isScene,
  KINDS,
  logicComponents,
  PRESETS,
  removeComponent,
  sceneOrder,
  setRelative,
  setRoot,
  worldTransform,
  type ActorState,
  type Comp,
  type ComponentKind,
  type PresetId,
  type Transform2D,
} from './sim';

const MAX_COMPONENTS = 9;
const VIEW = { x: -210, y: -135, w: 420, h: 270 };

type Notice = { tone: 'warn' | 'info' | 'ok'; title: string; text: string };
type AttachMode = 'relative' | 'world';
type CodeTab = 'cpp' | 'h';

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, ''));

/* ------------------------------ símbolos ------------------------------ */

function Glyph({ kind, color }: { kind: ComponentKind; color: string }) {
  const common = { stroke: color, strokeWidth: 1.5, fill: 'none', vectorEffect: 'non-scaling-stroke' as const };
  switch (kind) {
    case 'scene':
      return (
        <>
          <line x1={0} y1={0} x2={18} y2={0} {...common} />
          <line x1={0} y1={0} x2={0} y2={18} {...common} strokeDasharray="3 2" />
          <circle r={2.5} fill={color} />
        </>
      );
    case 'staticMesh':
      return (
        <>
          <rect x={-18} y={-10} width={36} height={20} rx={2} {...common} fill="var(--color-raised)" />
          <line x1={0} y1={0} x2={18} y2={0} {...common} />
        </>
      );
    case 'pointLight':
      return (
        <>
          <circle r={5} {...common} fill={color} fillOpacity={0.35} />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
            const r = (a * Math.PI) / 180;
            return <line key={a} x1={Math.cos(r) * 8} y1={Math.sin(r) * 8} x2={Math.cos(r) * 13} y2={Math.sin(r) * 13} {...common} />;
          })}
        </>
      );
    case 'sphere':
      return <circle r={20} {...common} strokeDasharray="4 3" />;
    case 'box':
      return <rect x={-20} y={-20} width={40} height={40} {...common} strokeDasharray="4 3" />;
    default:
      return null;
  }
}

function Viewport({
  state,
  selectedId,
  chain,
  onSelect,
}: {
  state: ActorState;
  selectedId: string;
  chain: Set<string>;
  onSelect: (id: string) => void;
}) {
  const items = sceneOrder(state).map(({ comp }) => ({ comp, world: worldTransform(state, comp.id)! }));
  const worldOf = (id: string) => items.find((i) => i.comp.id === id)?.world;
  const colorOf = (id: string) => (id === selectedId ? labColor.focus : chain.has(id) ? labColor.stack : labColor.muted);
  const grid: number[] = [];
  for (let v = -200; v <= 200; v += 50) grid.push(v);

  return (
    <svg
      viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
      className="block h-auto w-full rounded-xs bg-panel"
      role="group"
      aria-label="Vista de cima do Actor: cada símbolo é um componente de cena, desenhado no seu transform de mundo"
    >
      {grid.map((v) => (
        <g key={v}>
          <line x1={v} y1={VIEW.y} x2={v} y2={VIEW.y + VIEW.h} stroke="var(--color-line)" strokeWidth={v === 0 ? 1 : 0.5} />
          {v >= -100 && v <= 100 ? <line x1={VIEW.x} y1={v} x2={VIEW.x + VIEW.w} y2={v} stroke="var(--color-line)" strokeWidth={v === 0 ? 1 : 0.5} /> : null}
        </g>
      ))}
      <text x={VIEW.x + VIEW.w - 6} y={-5} textAnchor="end" fontSize={8.5} className="font-mono" fill="var(--color-faint)">
        +X (frente)
      </text>
      <text x={5} y={VIEW.y + VIEW.h - 6} fontSize={8.5} className="font-mono" fill="var(--color-faint)">
        +Y (direita)
      </text>
      <text x={5} y={-5} fontSize={8.5} className="font-mono" fill="var(--color-faint)">
        origem do mundo
      </text>

      {/* ligações de attachment: do pai para o filho */}
      {items.map(({ comp, world }) => {
        const parent = comp.parent ? worldOf(comp.parent) : undefined;
        if (!parent) return null;
        const hot = comp.id === selectedId || (chain.has(comp.id) && chain.has(comp.parent!));
        return (
          <line
            key={`link-${comp.id}`}
            x1={parent.x}
            y1={parent.y}
            x2={world.x}
            y2={world.y}
            stroke={hot ? labColor.stack : labColor.line}
            strokeWidth={hot ? 1.25 : 1}
            strokeDasharray="2 3"
          />
        );
      })}

      {items.map(({ comp, world }) => {
        const color = colorOf(comp.id);
        const selected = comp.id === selectedId;
        const onKey = (e: KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(comp.id);
          }
        };
        return (
          <g
            key={comp.id}
            role="button"
            tabIndex={0}
            aria-pressed={selected}
            aria-label={`${comp.name}, ${KINDS[comp.kind].className}, mundo X ${fmt(world.x)}, Y ${fmt(world.y)}, yaw ${fmt(world.yaw)} graus, escala ${fmt(world.scale)}`}
            onClick={() => onSelect(comp.id)}
            onKeyDown={onKey}
            className="cursor-pointer outline-none focus-visible:[&>circle.hit]:stroke-accent"
          >
            <g transform={`translate(${world.x} ${world.y}) rotate(${world.yaw}) scale(${world.scale})`}>
              <Glyph kind={comp.kind} color={color} />
            </g>
            <circle className="hit" cx={world.x} cy={world.y} r={13} fill="transparent" stroke="transparent" strokeWidth={1} strokeDasharray="2 2" />
            <text
              x={world.x}
              y={world.y - 15}
              textAnchor="middle"
              fontSize={9}
              className="font-mono"
              fill={selected ? labColor.focus : labColor.fg}
              paintOrder="stroke"
              stroke="var(--color-panel)"
              strokeWidth={3}
            >
              {comp.name}
              {comp.id === state.rootId ? ' (raiz)' : ''}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ------------------------------ painel de transform ------------------------------ */

const FIELDS: { key: keyof Transform2D; label: string; min: number; max: number; step: number; unit: string }[] = [
  { key: 'x', label: 'X', min: -150, max: 150, step: 5, unit: '' },
  { key: 'y', label: 'Y', min: -100, max: 100, step: 5, unit: '' },
  { key: 'yaw', label: 'Yaw', min: -175, max: 180, step: 5, unit: '°' },
  { key: 'scale', label: 'Escala', min: 0.25, max: 4, step: 0.25, unit: '×' },
];

function TransformEditor({
  comp,
  world,
  isRoot,
  onChange,
}: {
  comp: Comp;
  world: Transform2D;
  isRoot: boolean;
  onChange: (patch: Partial<Transform2D>) => void;
}) {
  return (
    <div>
      <div className="grid grid-cols-[3.2rem_minmax(0,1fr)_3.4rem_3.4rem] items-center gap-x-2 gap-y-1.5">
        <span />
        <span className="label">{isRoot ? 'relativo = Actor no mundo' : 'relativo ao pai'}</span>
        <span className="label text-right">rel.</span>
        <span className="label text-right">mundo</span>
        {FIELDS.map((f) => {
          const id = `tf-${comp.id}-${f.key}`;
          const changed = comp.rel[f.key] !== world[f.key];
          return (
            <div key={f.key} className="contents">
              <label htmlFor={id} className="font-mono text-[0.78rem] text-muted">
                {f.label}
              </label>
              <input
                id={id}
                type="range"
                min={f.min}
                max={f.max}
                step={f.step}
                value={comp.rel[f.key]}
                onChange={(e) => onChange({ [f.key]: Number(e.target.value) })}
                aria-valuetext={`${fmt(comp.rel[f.key])}${f.unit}`}
                className="h-4 w-full min-w-0 accent-[var(--color-accent)]"
              />
              <span className="text-right font-mono text-[0.78rem] text-fg tabular">
                {fmt(comp.rel[f.key])}
                {f.unit}
              </span>
              <span className={`text-right font-mono text-[0.78rem] tabular ${changed ? 'text-info' : 'text-faint'}`}>
                {fmt(world[f.key])}
                {f.unit}
              </span>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-[0.78rem] leading-relaxed text-faint">
        {isRoot
          ? 'O transform da raiz é o transform do Actor. Quem o define é quem coloca ou spawna o Actor no mundo — por isso ele não aparece no construtor.'
          : 'Você edita só a coluna "rel.". A coluna "mundo" é calculada: escala, depois rotação, depois translação de cada pai da cadeia. Em azul, os valores que diferem do relativo.'}
      </p>
    </div>
  );
}

/* ------------------------------ laboratório ------------------------------ */

function TreeButton({
  comp,
  depth,
  selected,
  inChain,
  isRoot,
  onSelect,
}: {
  comp: Comp;
  depth: number;
  selected: boolean;
  inChain: boolean;
  isRoot: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      style={{ paddingLeft: `${0.5 + depth * 0.85}rem` }}
      className={`flex w-full items-center gap-1.5 rounded-xs py-1 pr-1.5 text-left transition-colors ${
        selected ? 'bg-accent-soft text-fg' : 'text-muted hover:bg-hover hover:text-fg'
      }`}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ background: selected ? labColor.focus : inChain ? labColor.stack : labColor.line }}
        aria-hidden
      />
      <span className="min-w-0 flex-1 truncate font-mono text-[0.78rem]">{comp.name}</span>
      {isRoot ? <Badge tone="neutral">raiz</Badge> : null}
    </button>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <dt className="label shrink-0">{label}</dt>
      <dd className="min-w-0 truncate text-right font-mono text-[0.78rem] text-fg">{children}</dd>
    </div>
  );
}

export default function ActorComposerLab() {
  const [preset, setPreset] = useState<PresetId>('torch');
  const [state, setState] = useState<ActorState>(() => PRESETS.torch.build());
  const [selectedId, setSelectedId] = useState<string>('c1');
  const [mode, setMode] = useState<AttachMode>('relative');
  const [tab, setTab] = useState<CodeTab>('cpp');
  const [notice, setNotice] = useState<Notice | null>(null);

  const selected = getComp(state, selectedId) ?? getComp(state, state.rootId)!;
  const scene = sceneOrder(state);
  const logic = logicComponents(state);
  const world = worldTransform(state, selected.id);
  const info = KINDS[selected.kind];
  const isRoot = selected.id === state.rootId;
  const chain = useMemo(() => new Set([selected.id, ...ancestors(state, selected.id).map((c) => c.id)]), [state, selected.id]);
  const header = useMemo(() => generateHeader(state), [state]);
  const ctor = useMemo(() => generateConstructor(state), [state]);
  const shown = tab === 'cpp' ? ctor : header;
  const parent = selected.parent ? getComp(state, selected.parent) : undefined;
  const chainNames = [...ancestors(state, selected.id)].reverse().map((c) => c.name);

  const select = (id: string) => {
    setSelectedId(id);
    setNotice(null);
  };

  const loadPreset = (id: PresetId) => {
    const next = PRESETS[id].build();
    setPreset(id);
    setState(next);
    setSelectedId(next.rootId);
    setNotice(null);
  };

  const onAttach = (parentId: string) => {
    if (!parentId) return;
    const target = getComp(state, parentId)!;
    const verdict = canAttach(state, selected.id, parentId);
    if (!verdict.ok) {
      setNotice({ tone: 'warn', title: 'Attachment recusado', text: verdict.reason ?? '' });
      return;
    }
    const before = worldTransform(state, selected.id)!;
    const next = attach(state, selected.id, parentId, mode === 'world');
    const after = worldTransform(next, selected.id)!;
    setState(next);
    setNotice(
      mode === 'world'
        ? {
            tone: 'ok',
            title: `${selected.name} agora é filho de ${target.name} — sem sair do lugar`,
            text: `O transform de mundo foi preservado; o relativo foi recalculado para (${fmt(getComp(next, selected.id)!.rel.x)}, ${fmt(getComp(next, selected.id)!.rel.y)}). É a regra KeepWorldTransform.`,
          }
        : {
            tone: 'info',
            title: `${selected.name} agora é filho de ${target.name}`,
            text: `O relativo foi mantido e passou a ser interpretado no espaço de ${target.name}: o mundo foi de (${fmt(before.x)}, ${fmt(before.y)}) para (${fmt(after.x)}, ${fmt(after.y)}). É a regra KeepRelativeTransform.`,
          },
    );
  };

  const onMakeRoot = () => {
    if (!isScene(selected)) {
      setNotice({
        tone: 'warn',
        title: 'Não pode ser raiz',
        text: `${selected.name} deriva de UActorComponent e não tem transform. O RootComponent precisa ser um USceneComponent, porque é ele que dá posição ao Actor.`,
      });
      return;
    }
    const oldRoot = getComp(state, state.rootId)!;
    setState(setRoot(state, selected.id));
    setNotice({
      tone: 'ok',
      title: `${selected.name} é o novo RootComponent`,
      text: `${oldRoot.name} virou filho dele. Nada se moveu no mundo, mas a ordem do construtor mudou: a raiz é criada primeiro.`,
    });
  };

  const onRemove = () => {
    const verdict = canRemove(state, selected.id);
    if (!verdict.ok) {
      setNotice({ tone: 'warn', title: 'Remoção recusada', text: verdict.reason ?? '' });
      return;
    }
    const fallback = selected.parent ?? state.rootId;
    setState(removeComponent(state, selected.id));
    setSelectedId(fallback);
    setNotice(null);
  };

  const onAdd = (kind: ComponentKind) => {
    const result = addComponent(state, kind, isScene(selected) ? selected.id : undefined);
    setState(result.state);
    setSelectedId(result.id);
    setNotice(
      KINDS[kind].isScene
        ? null
        : {
            tone: 'info',
            title: 'Componente sem transform',
            text: 'Ele aparece na lista de baixo, fora da árvore: pertence ao Actor, mas não ocupa lugar no mundo. Repare que o construtor não gera SetupAttachment para ele.',
          },
    );
  };

  const full = state.components.length >= MAX_COMPONENTS;
  const targets = scene.map((s) => s.comp).filter((c) => c.id !== selected.id);

  return (
    <div className="@container space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <Segmented
          label="Actor de exemplo"
          value={preset}
          onChange={loadPreset}
          options={(Object.keys(PRESETS) as PresetId[]).map((id) => ({ value: id, label: PRESETS[id].label }))}
        />
        <p className="min-w-0 flex-1 basis-56 text-[0.8rem] leading-snug text-faint">
          <span className="font-mono text-muted">{state.className}</span> — {PRESETS[preset].describe}
        </p>
      </div>

      <div className="grid gap-3 @2xl:grid-cols-[13.5rem_minmax(0,1fr)]">
        <LabPanel title="Componentes" aside={<span className="label">{state.components.length}/{MAX_COMPONENTS}</span>}>
          <p className="label mb-1">hierarquia de attachment</p>
          <ul aria-label="Componentes de cena, em árvore">
            {scene.map(({ comp, depth }) => (
              <li key={comp.id}>
                <TreeButton
                  comp={comp}
                  depth={depth}
                  selected={comp.id === selected.id}
                  inChain={chain.has(comp.id)}
                  isRoot={comp.id === state.rootId}
                  onSelect={() => select(comp.id)}
                />
              </li>
            ))}
          </ul>
          <p className="label mt-3 mb-1">sem transform</p>
          {logic.length ? (
            <ul aria-label="Componentes de lógica, fora da hierarquia">
              {logic.map((comp) => (
                <li key={comp.id}>
                  <TreeButton comp={comp} depth={0} selected={comp.id === selected.id} inChain={false} isRoot={false} onSelect={() => select(comp.id)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-1 text-[0.78rem] text-faint">nenhum</p>
          )}
          <p className="label mt-3 mb-1.5">adicionar</p>
          <div className="flex flex-wrap gap-1">
            {(Object.keys(KINDS) as ComponentKind[]).map((kind) => (
              <button
                key={kind}
                type="button"
                disabled={full}
                onClick={() => onAdd(kind)}
                title={`${KINDS[kind].className}${KINDS[kind].isScene ? ` — anexado a ${isScene(selected) ? selected.name : getComp(state, state.rootId)!.name}` : ' — fora da hierarquia'}`}
                className="inline-flex h-6 items-center gap-1 rounded-xs border border-line px-1.5 font-mono text-[0.7rem] text-muted transition-colors hover:border-line-strong hover:text-fg disabled:text-faint/50 disabled:hover:border-line"
              >
                <Plus size={10} aria-hidden />
                {KINDS[kind].className.slice(1).replace('Component', '')}
              </button>
            ))}
          </div>
        </LabPanel>

        <LabPanel title="Mundo, visto de cima" aside={<span className="label">grade: 50 unidades</span>}>
          <Viewport state={state} selectedId={selected.id} chain={chain} onSelect={select} />
          <div className="mt-2">
            <Legend
              items={[
                { color: labColor.focus, label: 'componente selecionado' },
                { color: labColor.stack, label: 'pais cuja transformação ele herda' },
                { color: labColor.line, label: 'attachment (tracejado)' },
              ]}
            />
          </div>
        </LabPanel>
      </div>

      <div className="grid gap-3 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="min-w-0 space-y-3">
          <LabPanel title={`Selecionado: ${selected.name}`} aside={<Badge tone={info.isScene ? 'info' : 'neutral'}>{info.className}</Badge>}>
            <dl className="mb-2 divide-y divide-line">
              <Fact label="família">
                {info.isPrimitive ? 'UPrimitiveComponent' : info.isScene ? 'USceneComponent' : 'UActorComponent'}
              </Fact>
              <Fact label="tem transform">{info.isScene ? 'sim' : 'não'}</Fact>
              <Fact label="renderiza ou colide">{info.isPrimitive ? 'sim' : 'não'}</Fact>
              <Fact label="anexado a">{isRoot ? '— (é a raiz)' : parent ? parent.name : '— (fora da hierarquia)'}</Fact>
              {world && chainNames.length ? <Fact label="cadeia">{[...chainNames, selected.name].join(' → ')}</Fact> : null}
            </dl>

            {world ? (
              <TransformEditor comp={selected} world={world} isRoot={isRoot} onChange={(patch) => setState((s) => setRelative(s, selected.id, patch))} />
            ) : (
              <p className="text-[0.82rem] leading-relaxed text-muted">
                Este componente guarda dados e comportamento (aqui, a vida do Actor). Não há posição, rotação ou escala para editar — e nenhum custo de
                propagação de transform.
              </p>
            )}

            <div className="mt-3 space-y-2 border-t border-line pt-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="attach-target" className="label">
                  anexar a
                </label>
                <select
                  id="attach-target"
                  value=""
                  onChange={(e) => onAttach(e.target.value)}
                  className="h-7 min-w-0 flex-1 rounded-sm border border-line-strong bg-raised px-1.5 font-mono text-[0.78rem] text-fg"
                >
                  <option value="">escolher pai…</option>
                  {targets.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.id === selected.parent ? ' (pai atual)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <Segmented
                label="Regra de attachment"
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'relative', label: 'manter relativo', title: 'KeepRelativeTransform: os números relativos ficam; o componente pode pular' },
                  { value: 'world', label: 'manter posição de mundo', title: 'KeepWorldTransform: o componente fica onde está; o relativo é recalculado' },
                ]}
              />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={onMakeRoot} disabled={isRoot}>
                  <Anchor size={13} aria-hidden />
                  Tornar raiz
                </Button>
                <Button size="sm" variant="ghost" onClick={onRemove}>
                  <Trash2 size={13} aria-hidden />
                  Remover
                </Button>
              </div>
            </div>
          </LabPanel>
          {notice ? (
            <LabNarration tone={notice.tone} title={notice.title}>
              {notice.text}
            </LabNarration>
          ) : null}
        </div>

        <LabPanel
          title="Código que cria esta estrutura"
          aside={
            <Segmented
              label="Arquivo"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'cpp', label: `${state.className.slice(1)}.cpp` },
                { value: 'h', label: `${state.className.slice(1)}.h` },
              ]}
            />
          }
          className="[&>div:first-child]:h-auto [&>div:first-child]:min-h-7 [&>div:first-child]:flex-wrap [&>div:first-child]:py-1"
        >
          <CodeBlock dense code={shown.code} lang="cpp" context="unreal" highlight={shown.linesOf[selected.id] ?? []} className="!my-0" />
          <p className="mt-2 text-[0.78rem] leading-relaxed text-faint">
            As linhas destacadas são as de <span className="font-mono text-muted">{selected.name}</span>.{' '}
            {tab === 'cpp'
              ? 'Um pai é sempre criado antes dos filhos; só valores diferentes do padrão geram chamadas SetRelative….'
              : 'Cada componente é um membro TObjectPtr marcado com UPROPERTY; as classes entram por forward declaration.'}
          </p>
        </LabPanel>
      </div>

      <p className="sr-only" aria-live="polite">
        {selected.name} selecionado.{' '}
        {world ? `Transform de mundo: X ${fmt(world.x)}, Y ${fmt(world.y)}, yaw ${fmt(world.yaw)} graus, escala ${fmt(world.scale)}.` : 'Componente sem transform.'}
      </p>
    </div>
  );
}
