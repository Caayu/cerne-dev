import { useEffect, useMemo, useState } from 'react';
import { ADDRESS, type MemoryRead } from '@/debug/contract';
import { diffMemory } from '@/debug/diff';
import { regionText } from '@/debug/explain';
import { INTERPRETATION_INFO, INTERPRETATIONS, interpret, interpretationFor } from '@/debug/interpret';
import { Button, Segmented } from '@/ui/primitives';
import { Hint, Note } from './parts';
import type { MemoryRequest } from './VariablesPanel';

interface Props {
  memory: MemoryRead | null;
  previous: MemoryRead | null;
  /** Objeto que originou a leitura, quando veio de uma variável. */
  subject: MemoryRequest | null;
  byteOrder: 'little' | 'big';
  disabled: boolean;
  /** Endereços úteis do ponto atual (ponteiro de pilha, por exemplo). */
  shortcuts: { label: string; address: string }[];
  onRead: (address: string, count: number, subject: MemoryRequest | null) => void;
}

const COUNTS = ['16', '32', '64', '128', '256', '512'] as const;
const PER_ROW = 8;

export function MemoryPanel({ memory, previous, subject, byteOrder, disabled, shortcuts, onRead }: Props) {
  const [text, setText] = useState('');
  const [count, setCount] = useState<(typeof COUNTS)[number]>('64');
  const [base, setBase] = useState<'hex' | 'dec'>('hex');
  const [selected, setSelected] = useState(0);
  const changed = useMemo(() => diffMemory(previous, memory), [previous, memory]);

  useEffect(() => {
    if (memory) setText(memory.address);
    setSelected(0);
  }, [memory?.address]);

  const valid = ADDRESS.test(text.trim().toLowerCase());
  const region = memory ? regionText(memory.region) : null;
  const extent = subject && memory && subject.address === memory.address ? (subject.size ?? 0) : 0;
  const matching = subject && extent ? interpretationFor(subject.type, subject.size) : null;
  const unreadable = memory?.bytes.filter((b) => b === null).length ?? 0;

  return (
    <div className="flex min-h-full flex-col">
      <form
        className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && !disabled) onRead(text.trim().toLowerCase(), Number(count), null);
        }}
      >
        <label className="flex items-center gap-1.5 text-[0.76rem] text-muted">
          Endereço
          <input value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} placeholder="0x…" aria-invalid={text !== '' && !valid} className="h-6 w-40 rounded-xs border border-line-strong bg-canvas px-1.5 font-mono text-[0.76rem] text-fg aria-invalid:border-danger" />
        </label>
        <label className="flex items-center gap-1.5 text-[0.76rem] text-muted">
          Bytes
          <select
            value={count}
            onChange={(e) => {
              const next = e.target.value as typeof count;
              setCount(next);
              if (memory && !disabled) onRead(memory.address, Number(next), subject);
            }}
            className="h-6 rounded-xs border border-line-strong bg-canvas px-1 font-mono text-[0.76rem] text-fg"
          >
            {COUNTS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <Button size="sm" type="submit" disabled={!valid || disabled}>
          Ler
        </Button>
        {shortcuts.map((s) => (
          <button key={s.label} type="button" disabled={disabled} className="font-mono text-[0.74rem] text-info underline underline-offset-2 hover:text-fg disabled:text-faint" title={s.address} onClick={() => onRead(s.address, Number(count), null)}>
            {s.label}
          </button>
        ))}
        <span className="ml-auto">
          <Segmented label="Base dos bytes" value={base} onChange={setBase} options={[{ value: 'hex', label: 'hex' }, { value: 'dec', label: 'dec' }]} />
        </span>
      </form>

      {!memory ? (
        <Hint>Escolha “Ver a memória” em uma variável, um ponteiro ou um atalho acima, ou digite um endereço. O GDB lê do processo pausado; nada é alterado.</Hint>
      ) : (
        <>
          <p className="px-3 pt-1.5 text-[0.76rem] text-muted">
            {subject && extent ? (
              <>
                <span className="font-mono text-fg">{subject.label}</span> ocupa {extent} {extent === 1 ? 'byte' : 'bytes'} a partir daqui ·{' '}
              </>
            ) : null}
            <span className="font-mono text-teal" title={region!.explain}>{region!.label}</span>
            {memory.region ? <span className="text-faint"> {memory.region.permissions} (segundo /proc/pid/maps)</span> : null}
            {changed.size ? <span className="text-accent"> · {changed.size} {changed.size === 1 ? 'byte mudou' : 'bytes mudaram'} desde a parada anterior</span> : null}
          </p>
          <p className="px-3 text-2xs text-faint">{region!.explain}</p>
          <div className="overflow-x-auto px-3 py-1.5">
            <table className="border-collapse font-mono text-[0.76rem] leading-5" aria-label="Bytes lidos">
              <tbody>
                {Array.from({ length: Math.ceil(memory.bytes.length / PER_ROW) }, (_, row) => {
                  const start = row * PER_ROW;
                  const line = memory.bytes.slice(start, start + PER_ROW);
                  return (
                    <tr key={row}>
                      <th scope="row" className="pr-3 text-right font-normal text-faint">
                        {`0x${(BigInt(memory.address) + BigInt(start)).toString(16)}`}
                      </th>
                      {line.map((b, i) => {
                        const at = start + i;
                        const was = changed.get(at);
                        return (
                          <td key={i} className={i === 4 ? 'pl-2' : ''}>
                            <button
                              type="button"
                              onClick={() => setSelected(at)}
                              aria-pressed={selected === at}
                              aria-label={`byte +${at}: ${b === null ? 'ilegível' : b}`}
                              title={`+${at}${was !== undefined ? ` · antes: ${was.toString(16).padStart(2, '0')}` : ''}${b === null ? ' · ilegível' : ''}`}
                              className={`w-full rounded-xs px-1 text-center ${selected === at ? 'outline outline-accent' : ''} ${was !== undefined ? 'bg-accent-soft text-accent-strong' : at < extent ? 'bg-info-soft text-info' : b === null ? 'text-danger' : b === 0 ? 'text-faint' : 'text-fg'}`}
                            >
                              {b === null ? '??' : base === 'hex' ? b.toString(16).padStart(2, '0') : String(b).padStart(3, ' ')}
                            </button>
                          </td>
                        );
                      })}
                      <td className="pl-3 whitespace-pre text-faint" aria-hidden>
                        {line.map((b) => (b !== null && b >= 32 && b < 127 ? String.fromCharCode(b) : '·')).join('')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {unreadable ? <p className="mt-1 text-2xs text-danger">{unreadable} {unreadable === 1 ? 'byte não pôde' : 'bytes não puderam'} ser lidos{memory.message ? ` (GDB: ${memory.message})` : ''}. “??” não é um valor.</p> : null}
          </div>
          <div className="border-t border-line px-3 py-1.5">
            <p className="label mb-1">
              A partir do byte +{selected} <span className="tracking-normal normal-case">({`0x${(BigInt(memory.address) + BigInt(selected)).toString(16)}`})</span>
            </p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 font-mono text-[0.74rem] leading-5 sm:grid-cols-[auto_1fr_auto_1fr]">
              {INTERPRETATIONS.map((as) => {
                const value = interpret(memory.bytes, selected, as, byteOrder);
                const fits = as === matching && selected === 0;
                return (
                  <div key={as} className="contents">
                    <dt className={fits ? 'text-accent' : 'text-faint'}>{INTERPRETATION_INFO[as].label}</dt>
                    <dd className={`truncate ${fits ? 'text-accent-strong' : value === null ? 'text-faint italic' : 'text-fg'}`}>{value ?? 'faltam bytes'}</dd>
                  </div>
                );
              })}
            </dl>
          </div>
          <div className="mt-auto">
            <Note title="Como ler isto">
              <p>
                A memória guarda só bytes. Quem diz que quatro deles são um <code className="inline-code">int</code> ou um <code className="inline-code">float</code> é o tipo usado para lê-los: por isso os mesmos bytes têm tantas leituras acima, e só {matching ? `a destacada (${INTERPRETATION_INFO[matching].label}) corresponde ao tipo declarado` : 'a do tipo declarado faz sentido'}.
              </p>
              <p>Este alvo é {byteOrder === 'little' ? 'little-endian: o byte menos significativo fica no menor endereço' : 'big-endian: o byte mais significativo fica no menor endereço'}. Um ponteiro é um endereço guardado em 8 bytes: lê-lo e ir até lá é a indireção. Uma referência, quando ocupa memória, também guarda um endereço, mas a linguagem só a deixa ser usada como o objeto.</p>
            </Note>
          </div>
        </>
      )}
    </div>
  );
}
