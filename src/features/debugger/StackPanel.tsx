import { useMemo } from 'react';
import type { Snapshot } from '@/debug/contract';
import { diffSnapshots, frameIdentity } from '@/debug/diff';
import { Note } from './parts';

interface Props {
  snapshot: Snapshot;
  previous: Snapshot | null;
  disabled: boolean;
  onSelect: (level: number) => void;
}

export function StackPanel({ snapshot, previous, disabled, onSelect }: Props) {
  const diff = useMemo(() => (previous ? diffSnapshots(previous, snapshot) : null), [previous, snapshot]);
  const created = new Set(diff?.comparable ? diff.created.map((f) => frameIdentity(snapshot, f.level)) : []);
  return (
    <div className="flex min-h-full flex-col">
      <ol className="font-mono text-[0.76rem]" aria-label="Frames, do mais recente para o mais antigo">
        {snapshot.frames.map((frame) => {
          const active = frame.level === snapshot.view.level;
          const fresh = created.has(frameIdentity(snapshot, frame.level));
          return (
            <li key={frame.level} className="border-b border-line/50">
              <button
                type="button"
                disabled={disabled}
                aria-current={active ? 'true' : undefined}
                onClick={() => onSelect(frame.level)}
                className={`flex w-full items-baseline gap-2 px-2 py-0.5 text-left focus-visible:outline-offset-[-2px] ${active ? 'bg-hover' : 'hover:bg-hover/50'} ${frame.level === 0 ? 'border-l-2 border-accent' : active ? 'border-l-2 border-info' : 'border-l-2 border-transparent'}`}
              >
                <span className="w-5 shrink-0 text-right text-faint tabular">{frame.level}</span>
                <span className="min-w-0 flex-1 truncate">
                  <span className={frame.file ? 'text-fg' : 'text-faint'}>{frame.func}</span>
                  <span className="text-faint">({frame.args.map((a) => `${a.name}=${a.value ?? '…'}`).join(', ')})</span>
                  {fresh ? <span className="ml-1.5 text-accent" title="Frame criado desde a parada anterior">novo</span> : null}
                </span>
                <span className="shrink-0 text-faint">{frame.file ? `${frame.file}:${frame.line}` : (frame.module?.split('/').at(-1) ?? 'sem fonte')}</span>
                <span className="hidden shrink-0 text-faint 2xl:inline">{frame.address}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {snapshot.depth > snapshot.frames.length ? (
        <p className="px-3 py-1 text-2xs text-faint">
          … mais {snapshot.depth - snapshot.frames.length} frames ({snapshot.depth >= 2000 ? 'a contagem parou em 2000' : `${snapshot.depth} no total`})
        </p>
      ) : null}
      {diff?.comparable && diff.removed.length ? <p className="px-3 py-1 text-2xs text-faint">Removidos desde a parada #{previous!.stop.n}: {diff.removed.map((f) => f.func).join(', ')}</p> : null}
      <div className="mt-auto">
        <Note title="O que esta lista mostra">
          <p>
            Cada linha é uma chamada em andamento que o GDB reconstruiu a partir dos registradores, da memória e da informação de debug. O frame 0 é o que está executando; os outros esperam a chamada acima retornar. Selecionar um frame não executa nada.
          </p>
          <p>É uma lista de chamadas, não um desenho da memória: o tamanho e a disposição de cada frame na pilha são decididos pelo compilador. Duas chamadas seguidas feitas do mesmo ponto têm a mesma identidade aqui.</p>
        </Note>
      </div>
    </div>
  );
}
