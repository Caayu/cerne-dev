import { useMemo } from 'react';
import { ChevronDown, ChevronRight, MemoryStick } from 'lucide-react';
import type { Snapshot, VariableNode } from '@/debug/contract';
import { baselineFor, diffVariables, isPartial, NO_VARIABLE_DIFF, type VariableDiff } from '@/debug/diff';
import { DOUBT_TEXT, LEFT_UNKNOWN_TEXT, leftText, ROLE_TEXT, STATE_TEXT } from '@/debug/explain';
import { interpretationFor } from '@/debug/interpret';
import { Hint } from './parts';

/** Região de memória que uma variável permite abrir. */
export interface MemoryRequest {
  address: string;
  size: number | null;
  label: string;
  type: string;
}

interface Props {
  snapshot: Snapshot;
  history: Snapshot[];
  expanded: string[];
  selected: string | null;
  disabled: boolean;
  byteOrder: 'little' | 'big';
  onSelect: (key: string | null) => void;
  onExpand: (key: string) => void;
  onMemory: (request: MemoryRequest) => void;
}

const STATE_TONE: Partial<Record<VariableNode['state'], string>> = {
  pending: 'text-faint italic',
  'optimized-out': 'text-faint italic',
  unavailable: 'text-warn italic',
  unreadable: 'text-danger italic',
  null: 'text-violet',
  'bad-pointer': 'text-danger',
};

/** Cor do endereço segue o código da plataforma; o valor comum fica neutro. */
function Value({ node }: { node: VariableNode }) {
  const tone = STATE_TONE[node.state] ?? '';
  if (node.state === 'pending' || node.state === 'optimized-out' || node.state === 'unavailable' || node.state === 'unreadable') return <span className={tone}>{STATE_TEXT[node.state].label}</span>;
  return (
    <span className={tone}>
      {node.kind === 'reference' && node.target ? <span className="text-faint">→ </span> : null}
      {node.value ?? '…'}
      {node.state === 'bad-pointer' ? <span className="ml-1.5 italic">destino ilegível</span> : null}
    </span>
  );
}

function flatten(nodes: VariableNode[], depth = 0, out: { node: VariableNode; depth: number }[] = []): { node: VariableNode; depth: number }[] {
  for (const node of nodes) {
    out.push({ node, depth });
    if (node.children) flatten(node.children, depth + 1, out);
  }
  return out;
}

export function useVariableDiff(snapshot: Snapshot, history: Snapshot[]): { diff: VariableDiff; since: number | null } {
  return useMemo(() => {
    const baseline = baselineFor(history, snapshot, snapshot.view.level);
    return baseline ? { diff: diffVariables(baseline.view.variables.variables, snapshot.view.variables.variables, isPartial(snapshot.view.variables)), since: baseline.stop.n } : { diff: NO_VARIABLE_DIFF, since: null };
  }, [snapshot, history]);
}

export function VariablesPanel({ snapshot, history, expanded, selected, disabled, byteOrder, onSelect, onExpand, onMemory }: Props) {
  const { view } = snapshot;
  const { diff, since } = useVariableDiff(snapshot, history);
  const rows = useMemo(() => flatten(view.variables.variables), [view.variables]);
  const chosen = rows.find((r) => r.node.key === selected)?.node ?? null;

  if (!view.variables.available) return <Hint>Este frame é de código sem informação de debug (uma biblioteca do sistema): o GDB não conhece as variáveis dele.</Hint>;
  if (!rows.length && !diff.left.length) return <Hint>Esta função não tem parâmetros nem variáveis locais neste ponto.</Hint>;

  return (
    <div className="flex min-h-full flex-col">
      <table className="w-full table-fixed border-collapse font-mono text-[0.76rem] leading-5">
        <thead className="sr-only">
          <tr>
            <th>Nome</th>
            <th>Valor</th>
            <th>Tipo</th>
          </tr>
        </thead>
        <colgroup>
          <col className="w-[32%]" />
          <col className="w-[42%]" />
          <col />
        </colgroup>
        <tbody>
          {rows.map(({ node, depth }) => {
            const changed = diff.changed.get(node.key);
            const fresh = diff.initialized.has(node.key);
            const isOpen = expanded.includes(node.key);
            const active = node.key === selected;
            const quiet = node.role === 'synthetic' || node.role === 'artificial';
            return (
              <tr key={node.key} className={`group border-b border-line/50 align-top ${active ? 'bg-hover' : changed || fresh ? 'bg-accent-soft' : 'hover:bg-hover/50'} ${quiet ? 'opacity-60' : ''}`}>
                <td className="truncate py-px pr-1" style={{ paddingLeft: `${0.35 + depth * 0.85}rem` }}>
                  {node.expandable ? (
                    <button type="button" disabled={disabled} onClick={() => onExpand(node.key)} aria-expanded={isOpen} aria-label={`${isOpen ? 'Recolher' : 'Expandir'} ${node.name}`} className="mr-0.5 inline-flex h-4 w-4 items-center justify-center align-[-3px] text-faint hover:text-fg">
                      {isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                    </button>
                  ) : (
                    <span className="mr-0.5 inline-block w-4" />
                  )}
                  <button type="button" onClick={() => onSelect(active ? null : node.key)} aria-pressed={active} className={`max-w-[calc(100%-1.4rem)] truncate text-left align-bottom hover:underline ${node.role === 'argument' ? 'text-info' : node.role === 'static' ? 'text-teal' : 'text-fg'} ${node.state === 'pending' ? 'text-faint' : ''}`} title={`${node.name} — ${ROLE_TEXT[node.role]}${node.shadowed ? ', encoberta por outra de mesmo nome' : ''}`}>
                    {node.name}
                  </button>
                </td>
                <td className="truncate px-1 py-px" title={changed ? `antes: ${changed.before ?? '(sem valor)'}` : (node.value ?? undefined)}>
                  {changed || fresh ? <span className="mr-1 text-accent" title={fresh ? 'recebeu valor desde a última parada neste frame' : `antes: ${changed?.before ?? '(sem valor)'}`}>●</span> : null}
                  <Value node={node} />
                  {node.doubt ? <span className="ml-1.5 text-warn" title={DOUBT_TEXT[node.doubt]}>⚠</span> : null}
                  {node.truncated ? <span className="ml-1.5 text-faint">(parcial)</span> : null}
                </td>
                <td className="truncate px-1 py-px text-faint" title={node.type}>
                  <span className="flex items-center">
                    <span className="min-w-0 flex-1 truncate">{node.type}</span>
                    {node.address ? (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onMemory({ address: node.address!, size: node.size, label: node.name, type: node.type })}
                        className="ml-1 shrink-0 text-faint opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-fg"
                        title={`Ver os bytes em ${node.address}`}
                        aria-label={`Ver a memória de ${node.name}`}
                      >
                        <MemoryStick size={12} />
                      </button>
                    ) : null}
                  </span>
                </td>
              </tr>
            );
          })}
          {diff.left.map((node) => (
            <tr key={`left-${node.key}`} className="border-b border-line/50 opacity-60">
              <td className="truncate py-px pl-[1.4rem] text-faint line-through">{node.name}</td>
              <td className="px-1 py-px text-faint italic" title={leftText(node)}>
                fora de escopo
              </td>
              <td className="truncate px-1 py-px text-faint">{node.type}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {view.variables.truncated ? <Hint>A lista foi cortada: há nós demais abertos.</Hint> : null}
      {diff.leftUnknown ? <Hint>{LEFT_UNKNOWN_TEXT}</Hint> : null}
      {chosen ? <Details node={chosen} byteOrder={byteOrder} changed={diff.changed.get(chosen.key)?.before} onMemory={onMemory} disabled={disabled} /> : null}
      <p className="mt-auto px-3 py-1 text-2xs text-faint">{since !== null ? `● mudou desde a parada #${since}, a última neste frame` : 'Primeira parada observada neste frame'}</p>
    </div>
  );
}

function Details({ node, byteOrder, changed, onMemory, disabled }: { node: VariableNode; byteOrder: Props['byteOrder']; changed: string | null | undefined; onMemory: Props['onMemory']; disabled: boolean }) {
  const pairs = node.bytes?.match(/../g) ?? [];
  const numeric = interpretationFor(node.type, node.size);
  const little = byteOrder === 'little' && pairs.length > 1 && numeric !== null && numeric !== 'pointer';
  return (
    <div className="border-y border-line bg-raised/50 px-3 py-2 text-[0.78rem] leading-relaxed">
      <p className="font-mono text-fg">
        {node.name} <span className="text-faint">: {node.type}</span>
      </p>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 font-mono text-[0.74rem]">
        {node.address ? (
          <>
            <dt className="text-faint">{node.kind === 'reference' ? 'refere-se a' : 'endereço'}</dt>
            <dd>
              <button type="button" disabled={disabled} className="text-info underline underline-offset-2 hover:text-fg" onClick={() => onMemory({ address: node.address!, size: node.size, label: node.name, type: node.type })}>
                {node.address}
              </button>
            </dd>
          </>
        ) : null}
        {node.kind === 'pointer' && node.target && node.state === 'ok' ? (
          <>
            <dt className="text-faint">aponta para</dt>
            <dd>
              <button type="button" disabled={disabled} className="text-violet underline underline-offset-2 hover:text-fg" onClick={() => onMemory({ address: node.target!, size: null, label: `*${node.name}`, type: node.type.replace(/\s*\*\s*(const)?$/, '') })}>
                {node.target}
              </button>
            </dd>
          </>
        ) : null}
        {node.size !== null ? (
          <>
            <dt className="text-faint">sizeof</dt>
            <dd>{node.size} {node.size === 1 ? 'byte' : 'bytes'}</dd>
          </>
        ) : null}
        {pairs.length ? (
          <>
            <dt className="text-faint">bytes</dt>
            <dd>{pairs.join(' ')}</dd>
          </>
        ) : null}
        {changed !== undefined ? (
          <>
            <dt className="text-faint">antes</dt>
            <dd>{changed ?? '(sem valor)'}</dd>
          </>
        ) : null}
      </dl>
      <p className="mt-1 text-muted">{STATE_TEXT[node.state].explain}</p>
      {node.doubt ? <p className="mt-1 text-warn">{DOUBT_TEXT[node.doubt]}</p> : null}
      {node.kind === 'reference' ? <p className="mt-1 text-muted">Uma referência é outro nome para um objeto: o valor, o tamanho e o endereço acima são os do objeto a que ela se refere.</p> : null}
      {little ? (
        <p className="mt-1 text-muted">
          Ordem dos bytes do alvo: little-endian — o byte menos significativo fica no menor endereço, então {pairs.join(' ')} lê-se 0x{[...pairs].reverse().join('')}.
        </p>
      ) : null}
      {node.detail ? <p className="mt-1 font-mono text-2xs text-faint">GDB: {node.detail}</p> : null}
    </div>
  );
}
