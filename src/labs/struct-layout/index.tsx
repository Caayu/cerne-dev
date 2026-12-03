import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { Button, Kbd } from '@/ui/primitives';
import { CodeBlock } from '@/ui/code/CodeBlock';
import { LabNarration, LabPanel } from '../shared/parts';
import {
  FIELD_TYPES,
  PRESETS,
  computeLayout,
  fieldType,
  formatBytes,
  move,
  sanitizeName,
  sortByAlignment,
  toCpp,
  withKeys,
  type FieldType,
  type Layout,
  type Member,
  type Segment,
} from './sim';

const MAX_MEMBERS = 12;
const CACHE_LINE = 64;
const COLS = 8;

const STRUCT_NAME: Record<string, string> = {
  'enemy-bad': 'EnemyState',
  'enemy-good': 'EnemyState',
  sandwich: 'Sample',
  transform: 'Projectile',
};

/** Rótulo curto do tipo para a interface (o código gerado usa o nome completo). */
function shortType(id: FieldType): string {
  return fieldType(id).cpp.replace('std::', '');
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function displayName(m: Member, index: number): string {
  return sanitizeName(m.name, `campo${index + 1}`);
}

/* ------------------------------ mapa de bytes ------------------------------ */

interface Chunk {
  segment: Segment;
  /** Coluna inicial (0–7) e quantidade de bytes deste pedaço na linha. */
  col: number;
  span: number;
  /** Primeiro pedaço do segmento: é onde o rótulo aparece. */
  first: boolean;
}

function rowsOf(layout: Layout): Chunk[][] {
  const rows: Chunk[][] = Array.from({ length: Math.ceil(layout.size / COLS) }, () => []);
  for (const segment of layout.segments) {
    let offset = segment.offset;
    const end = segment.offset + segment.size;
    while (offset < end) {
      const row = Math.floor(offset / COLS);
      const col = offset % COLS;
      const span = Math.min(end - offset, COLS - col);
      rows[row].push({ segment, col, span, first: offset === segment.offset });
      offset += span;
    }
  }
  return rows;
}

const HATCH = 'repeating-linear-gradient(135deg, transparent 0 4px, var(--color-line-strong) 4px 5px)';

function ByteMap({
  layout,
  members,
  active,
  onActive,
}: {
  layout: Layout;
  members: Member[];
  active: string | null;
  onActive: (key: string | null) => void;
}) {
  const rows = useMemo(() => rowsOf(layout), [layout]);
  const summary = layout.segments
    .map((s) =>
      s.kind === 'member'
        ? `${displayName(members[s.member!], s.member!)}: offset ${s.offset}, ${plural(s.size, 'byte', 'bytes')}`
        : `padding: offset ${s.offset}, ${plural(s.size, 'byte', 'bytes')}`,
    )
    .join('; ');

  return (
    <div role="img" aria-label={`Mapa de bytes do struct, 8 bytes por linha. ${summary}. Tamanho total: ${layout.size} bytes.`}>
      <div className="grid grid-cols-[1.75rem_repeat(8,minmax(0,1fr))] gap-[2px] font-mono text-[10px] text-faint" aria-hidden>
        <span />
        {Array.from({ length: COLS }, (_, i) => (
          <span key={i} className="text-center">
            +{i}
          </span>
        ))}
      </div>
      <div className="mt-1 space-y-[2px]" aria-hidden>
        {rows.map((chunks, r) => (
          <div key={r} className="grid grid-cols-[1.75rem_repeat(8,minmax(0,1fr))] gap-[2px]">
            <span className="self-center pr-1 text-right font-mono text-[10px] text-faint">{r * COLS}</span>
            {chunks.map((c) => {
              const s = c.segment;
              const style = { gridColumn: `${c.col + 2} / span ${c.span}` };
              if (s.kind === 'padding') {
                const causedByActive = s.member !== undefined && members[s.member]?.key === active;
                return (
                  <div
                    key={`${s.offset}-${c.col}`}
                    style={{ ...style, backgroundImage: HATCH }}
                    title={`padding: ${plural(s.size, 'byte', 'bytes')} a partir do offset ${s.offset}`}
                    className={`flex h-8 items-center justify-center rounded-[3px] border border-dashed font-mono text-[10px] ${
                      causedByActive ? 'border-accent/70 text-accent' : 'border-line-strong text-faint'
                    }`}
                  >
                    {c.first ? <span className="rounded-[2px] bg-canvas px-1">{c.span >= 2 ? `pad ${s.size}` : s.size}</span> : null}
                  </div>
                );
              }
              const m = members[s.member!];
              const isActive = m.key === active;
              return (
                <div
                  key={`${s.offset}-${c.col}`}
                  style={style}
                  title={`${displayName(m, s.member!)}: offset ${s.offset}, ${plural(s.size, 'byte', 'bytes')}`}
                  onMouseEnter={() => onActive(m.key)}
                  onMouseLeave={() => onActive(null)}
                  className={`flex h-8 min-w-0 items-center rounded-[3px] border px-1 font-mono text-[11px] transition-colors ${
                    isActive ? 'border-accent bg-accent-soft text-accent-strong' : 'border-line-strong bg-raised text-fg'
                  }`}
                >
                  <span className="truncate">{c.first ? displayName(m, s.member!) : '…'}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-4 rounded-[2px] border border-line-strong bg-raised" aria-hidden />
          dados de um membro
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-4 rounded-[2px] border border-dashed border-line-strong" style={{ backgroundImage: HATCH }} aria-hidden />
          padding: bytes reservados, sem dado
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-4 rounded-[2px] border border-accent bg-accent-soft" aria-hidden />
          membro em foco
        </span>
      </div>
    </div>
  );
}

/* ------------------------------ explicação do padding ------------------------------ */

function PaddingNotes({ layout, members }: { layout: Layout; members: Member[] }) {
  const paddings = layout.segments.filter((s) => s.kind === 'padding');

  if (members.length === 0) {
    return (
      <LabNarration title="Struct sem membros">
        Mesmo vazio, um struct ocupa 1 byte em C++: dois objetos diferentes precisam ter endereços diferentes. Adicione membros para ver o layout.
      </LabNarration>
    );
  }
  if (paddings.length === 0) {
    return (
      <LabNarration tone="ok" title="Nenhum byte de padding">
        Cada membro já começa em um offset múltiplo do próprio alinhamento, e o tamanho total ({layout.size}) é múltiplo do alinhamento do struct ({layout.align}).
      </LabNarration>
    );
  }
  return (
    <LabNarration tone="warn" title={`${plural(layout.padding, 'byte', 'bytes')} de padding — de onde vêm`}>
      <ul className="space-y-1">
        {paddings.map((p) => {
          if (p.reason === 'tail') {
            return (
              <li key={`tail-${p.offset}`}>
                <strong className="text-fg">{plural(p.size, 'byte', 'bytes')} no fim:</strong> os membros terminam no offset {p.offset}, mas o tamanho do struct precisa
                ser múltiplo do seu alinhamento ({layout.align}). O próximo múltiplo é {layout.size}. Sem isso, o segundo elemento de um array começaria desalinhado.
              </li>
            );
          }
          const m = members[p.member!];
          const t = fieldType(m.type);
          return (
            <li key={`before-${p.offset}`}>
              <strong className="text-fg">
                {plural(p.size, 'byte', 'bytes')} antes de <code className="inline-code">{displayName(m, p.member!)}</code>:
              </strong>{' '}
              o membro anterior termina no offset {p.offset}, que não é múltiplo de {t.align} (alinhamento de{' '}
              <code className="inline-code">{shortType(m.type)}</code>). O próximo múltiplo é {p.offset + p.size}.
            </li>
          );
        })}
      </ul>
    </LabNarration>
  );
}

/* ------------------------------ números ------------------------------ */

function Stat({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="min-w-0 rounded-sm border border-line bg-canvas px-2.5 py-2">
      <dt className="label">{label}</dt>
      <dd className="mt-0.5 font-mono text-[1rem] text-fg">{children}</dd>
      {hint ? <p className="mt-0.5 text-2xs leading-snug text-muted">{hint}</p> : null}
    </div>
  );
}

function IconButton({ label, disabled, onClick, children, focusId }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode; focusId: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      data-focus={focusId}
      className="inline-flex h-7 w-6 shrink-0 items-center justify-center rounded-sm text-muted transition-colors hover:bg-hover hover:text-fg disabled:text-faint/40 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

/* ------------------------------ laboratório ------------------------------ */

const FIELD_CLASS = 'h-7 min-w-0 rounded-sm border border-line-strong bg-canvas px-1.5 font-mono text-[12px] text-fg outline-none focus:border-accent';

export default function StructLayoutLab() {
  const [members, setMembers] = useState<Member[]>(() => withKeys(PRESETS[0].members));
  const [structName, setStructName] = useState(STRUCT_NAME[PRESETS[0].id]);
  const [presetId, setPresetId] = useState<string | null>(PRESETS[0].id);
  const [count, setCount] = useState(100_000);
  const [newType, setNewType] = useState<FieldType>('bool');
  const [active, setActive] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const focusAfter = useRef<string | null>(null);

  const layout = useMemo(() => computeLayout(members), [members]);
  const sortedSize = useMemo(() => computeLayout(sortByAlignment(members)).size, [members]);
  const named = useMemo(() => members.map((m, i) => ({ ...m, name: displayName(m, i) })), [members]);
  const cpp = useMemo(() => toCpp(structName, named, layout), [structName, named, layout]);

  // Reordenar move nós do DOM; devolve o foco ao controle que o usuário estava usando.
  useEffect(() => {
    if (!focusAfter.current) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-focus="${focusAfter.current}"]`);
    focusAfter.current = null;
    if (el && !(el as HTMLButtonElement).disabled) el.focus();
    else listRef.current?.querySelector<HTMLElement>('input')?.focus();
  }, [members]);

  const edit = (next: Member[]) => {
    setMembers(next);
    setPresetId(null);
  };

  const moveMember = (index: number, delta: -1 | 1, focusId: string) => {
    const next = move(members, index, delta);
    if (next === members) return;
    focusAfter.current = focusId;
    edit(next);
  };

  const onRowKey = (e: KeyboardEvent<HTMLDivElement>, index: number, key: string) => {
    if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const target = (e.target as HTMLElement).getAttribute('data-focus') ?? `${key}:name`;
    moveMember(index, e.key === 'ArrowUp' ? -1 : 1, target);
  };

  const loadPreset = (id: string) => {
    const preset = PRESETS.find((p) => p.id === id)!;
    setMembers(withKeys(preset.members));
    setStructName(STRUCT_NAME[id] ?? 'Sample');
    setPresetId(id);
    setActive(null);
  };

  const addMember = () => {
    if (members.length >= MAX_MEMBERS) return;
    const used = new Set(members.map((m) => m.name));
    let n = members.length + 1;
    while (used.has(`campo${n}`)) n++;
    edit([...members, ...withKeys([{ name: `campo${n}`, type: newType }])]);
  };

  const total = layout.size * count;
  const perLine = Math.floor(CACHE_LINE / layout.size);
  const paddingShare = Math.round((layout.padding / layout.size) * 100);
  const canImprove = sortedSize < layout.size;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5" role="group" aria-label="Exemplos prontos">
        <span className="label mr-1">Exemplos</span>
        {PRESETS.map((p) => (
          <Button key={p.id} size="sm" variant={presetId === p.id ? 'secondary' : 'ghost'} aria-pressed={presetId === p.id} onClick={() => loadPreset(p.id)}>
            {p.label}
          </Button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <LabPanel
          title="Membros, na ordem de declaração"
          aside={
            <span className="hidden items-center gap-1 text-2xs text-faint sm:flex">
              <Kbd>Alt</Kbd>
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd> move
            </span>
          }
        >
          <div ref={listRef}>
            <div className="mb-1 flex items-center gap-1.5 font-mono text-[10px] text-faint" aria-hidden>
              <span className="min-w-0 flex-1">nome</span>
              <span className="w-[5.75rem]">tipo</span>
              <span className="w-7 text-right" title="tamanho em bytes">
                tam.
              </span>
              <span className="w-7 text-right" title="alinhamento exigido">
                alin.
              </span>
              <span className="w-8 text-right">offset</span>
              <span className="w-[4.5rem]" />
            </div>
            <ol className="space-y-1">
              {members.map((m, i) => {
                const t = fieldType(m.type);
                const label = displayName(m, i);
                const isActive = active === m.key;
                return (
                  <li key={m.key}>
                    <div
                      onKeyDown={(e) => onRowKey(e, i, m.key)}
                      onFocus={() => setActive(m.key)}
                      onBlur={() => setActive(null)}
                      onMouseEnter={() => setActive(m.key)}
                      onMouseLeave={() => setActive(null)}
                      className={`flex items-center gap-1.5 rounded-sm border-l-2 pl-1 ${isActive ? 'border-accent' : 'border-transparent'}`}
                    >
                      <input
                        value={m.name}
                        onChange={(e) => edit(members.map((x) => (x.key === m.key ? { ...x, name: e.target.value.replace(/[^A-Za-z0-9_]/g, '').slice(0, 14) } : x)))}
                        aria-label={`Nome do membro ${i + 1}`}
                        data-focus={`${m.key}:name`}
                        spellCheck={false}
                        autoComplete="off"
                        className={`${FIELD_CLASS} w-0 flex-1`}
                      />
                      <select
                        value={m.type}
                        onChange={(e) => edit(members.map((x) => (x.key === m.key ? { ...x, type: e.target.value as FieldType } : x)))}
                        aria-label={`Tipo de ${label}`}
                        data-focus={`${m.key}:type`}
                        className={`${FIELD_CLASS} w-[5.75rem]`}
                      >
                        {FIELD_TYPES.map((ft) => (
                          <option key={ft.id} value={ft.id}>
                            {shortType(ft.id)}
                          </option>
                        ))}
                      </select>
                      <span className="w-7 text-right font-mono text-[11.5px] text-muted" aria-label={`tamanho ${t.size}`}>
                        {t.size}
                      </span>
                      <span className="w-7 text-right font-mono text-[11.5px] text-muted" aria-label={`alinhamento ${t.align}`}>
                        {t.align}
                      </span>
                      <span className="w-8 text-right font-mono text-[11.5px] text-fg" aria-label={`offset ${layout.offsets[i]}`}>
                        {layout.offsets[i]}
                      </span>
                      <span className="flex w-[4.5rem] shrink-0">
                        <IconButton label={`Mover ${label} para cima`} disabled={i === 0} onClick={() => moveMember(i, -1, `${m.key}:up`)} focusId={`${m.key}:up`}>
                          <ArrowUp size={13} aria-hidden />
                        </IconButton>
                        <IconButton
                          label={`Mover ${label} para baixo`}
                          disabled={i === members.length - 1}
                          onClick={() => moveMember(i, 1, `${m.key}:down`)}
                          focusId={`${m.key}:down`}
                        >
                          <ArrowDown size={13} aria-hidden />
                        </IconButton>
                        <IconButton label={`Remover ${label}`} onClick={() => edit(members.filter((x) => x.key !== m.key))} focusId={`${m.key}:remove`}>
                          <X size={13} aria-hidden />
                        </IconButton>
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
            {members.length === 0 ? <p className="py-2 text-[0.82rem] text-faint">Nenhum membro.</p> : null}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
            <select value={newType} onChange={(e) => setNewType(e.target.value as FieldType)} aria-label="Tipo do novo membro" className={`${FIELD_CLASS} w-[7.5rem]`}>
              {FIELD_TYPES.map((ft) => (
                <option key={ft.id} value={ft.id}>
                  {shortType(ft.id)} · {ft.size} B
                </option>
              ))}
            </select>
            <Button size="sm" onClick={addMember} disabled={members.length >= MAX_MEMBERS}>
              Adicionar membro
            </Button>
            <Button size="sm" variant={canImprove ? 'primary' : 'secondary'} disabled={!canImprove} onClick={() => edit(sortByAlignment(members))}>
              Ordenar por alinhamento
            </Button>
          </div>
          <p className="mt-2 text-2xs leading-snug text-faint">
            {canImprove
              ? `Com os mesmos membros em ordem decrescente de alinhamento, o struct teria ${sortedSize} bytes.`
              : 'Ordenar por alinhamento decrescente não reduziria o tamanho deste struct.'}
            {fieldType(newType).hint ? ` ${shortType(newType)}: ${fieldType(newType).hint}.` : ''}
          </p>
        </LabPanel>

        <LabPanel title="Mapa de bytes" aside={<span className="font-mono text-[11.5px] text-muted">sizeof = {layout.size}</span>}>
          <ByteMap layout={layout} members={members} active={active} onActive={setActive} />
        </LabPanel>
      </div>

      <dl className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label="sizeof" hint={`${layout.data} de dados + ${layout.padding} de padding`}>
          {layout.size} <span className="text-[0.75rem] text-muted">bytes</span>
        </Stat>
        <Stat label="alignof" hint="o maior alinhamento entre os membros">
          {layout.align}
        </Stat>
        <Stat label="padding" hint={layout.padding === 0 ? 'nenhum byte desperdiçado' : 'do tamanho não guarda dado algum'}>
          {paddingShare}%
        </Stat>
        <Stat
          label="por linha de cache (64 B)"
          hint={perLine >= 1 ? 'instâncias inteiras, em um array contíguo' : `cada instância ocupa ${Math.ceil(layout.size / CACHE_LINE)} linhas`}
        >
          {perLine >= 1 ? perLine : '< 1'}
        </Stat>
      </dl>

      <div className="flex flex-wrap items-end gap-x-4 gap-y-2 rounded-sm border border-line bg-canvas px-2.5 py-2">
        <label className="flex flex-col gap-1">
          <span className="label">Instâncias</span>
          <input
            type="number"
            min={1}
            max={10_000_000}
            step={1000}
            value={count}
            onChange={(e) => {
              const n = Math.floor(Number(e.target.value));
              setCount(Number.isFinite(n) ? Math.max(1, Math.min(10_000_000, n)) : 1);
            }}
            className={`${FIELD_CLASS} w-32`}
          />
        </label>
        <p className="min-w-0 flex-1 pb-1 text-[0.86rem] leading-relaxed text-muted" aria-live="polite">
          {count.toLocaleString('pt-BR')} × {layout.size} B = <span className="font-mono text-fg">{formatBytes(total)}</span>
          {layout.padding > 0 ? (
            <>
              , dos quais <span className="font-mono text-fg">{formatBytes(layout.padding * count)}</span> são padding
            </>
          ) : null}
          {canImprove ? (
            <>
              . Reordenado: <span className="font-mono text-fg">{formatBytes(sortedSize * count)}</span>
            </>
          ) : null}
          .
        </p>
      </div>

      <PaddingNotes layout={layout} members={members} />

      <CodeBlock code={cpp} title="o struct que você montou" context="cpp-standard" dense className="my-0!" />
    </div>
  );
}
