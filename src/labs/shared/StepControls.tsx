import { useCallback, useEffect, useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Pause, Play } from 'lucide-react';

export interface Stepper {
  index: number;
  length: number;
  playing: boolean;
  atStart: boolean;
  atEnd: boolean;
  go: (index: number) => void;
  next: () => void;
  prev: () => void;
  first: () => void;
  last: () => void;
  toggle: () => void;
}

/**
 * Controle de uma simulação em passos discretos: avançar, retroceder, ir a um
 * passo e reproduzir. O laboratório deriva TODO o estado visível do índice —
 * por isso retroceder é sempre exato.
 */
export function useStepper(length: number, intervalMs = 1100): Stepper {
  const [raw, setRaw] = useState(0);
  const [playing, setPlaying] = useState(false);
  const max = Math.max(0, length - 1);
  const index = Math.min(raw, max);

  const go = useCallback((i: number) => setRaw(Math.max(0, Math.min(max, i))), [max]);

  useEffect(() => {
    if (!playing) return;
    if (index >= max) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => setRaw(index + 1), intervalMs);
    return () => window.clearTimeout(id);
  }, [playing, index, max, intervalMs]);

  return {
    index,
    length,
    playing,
    atStart: index === 0,
    atEnd: index >= max,
    go,
    next: () => go(index + 1),
    prev: () => go(index - 1),
    first: () => go(0),
    last: () => go(max),
    toggle: () => {
      if (index >= max) setRaw(0);
      setPlaying((p) => !p);
    },
  };
}

function IconBtn({ onClick, disabled, label, children }: { onClick: () => void; disabled?: boolean; label: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="inline-flex h-7 w-7 items-center justify-center rounded-sm text-muted transition-colors hover:bg-hover hover:text-fg disabled:text-faint/40 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

/** `fromZero`: a posição 0 é “nada feito ainda”, e o contador mostra quantos passos já aconteceram. */
export function StepControls({ stepper, label = 'Passo', fromZero = false, className = '' }: { stepper: Stepper; label?: string; fromZero?: boolean; className?: string }) {
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepper.next();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepper.prev();
    } else if (e.key === 'Home') {
      e.preventDefault();
      stepper.first();
    } else if (e.key === 'End') {
      e.preventDefault();
      stepper.last();
    }
  };
  return (
    <div
      role="group"
      aria-label="Controles da simulação"
      onKeyDown={onKey}
      className={`flex flex-wrap items-center gap-2 rounded-sm border border-line bg-canvas px-1.5 py-1 ${className}`}
    >
      <div className="flex items-center">
        <IconBtn onClick={stepper.first} disabled={stepper.atStart} label="Voltar ao início">
          <ChevronsLeft size={15} />
        </IconBtn>
        <IconBtn onClick={stepper.prev} disabled={stepper.atStart} label="Passo anterior (←)">
          <ChevronLeft size={15} />
        </IconBtn>
        <button
          type="button"
          onClick={stepper.toggle}
          aria-label={stepper.playing ? 'Pausar' : 'Reproduzir'}
          title={stepper.playing ? 'Pausar' : 'Reproduzir'}
          className="mx-0.5 inline-flex h-7 w-7 items-center justify-center rounded-sm bg-hover text-fg transition-colors hover:bg-line-strong"
        >
          {stepper.playing ? <Pause size={13} /> : <Play size={13} />}
        </button>
        <IconBtn onClick={stepper.next} disabled={stepper.atEnd} label="Próximo passo (→)">
          <ChevronRight size={15} />
        </IconBtn>
        <IconBtn onClick={stepper.last} disabled={stepper.atEnd} label="Ir ao fim">
          <ChevronsRight size={15} />
        </IconBtn>
      </div>
      <input
        type="range"
        min={0}
        max={Math.max(0, stepper.length - 1)}
        value={stepper.index}
        onChange={(e) => stepper.go(Number(e.target.value))}
        aria-label={`${label} da simulação`}
        className="h-1 min-w-24 flex-1 cursor-pointer accent-(--color-accent)"
      />
      <span className="px-1 font-mono text-2xs text-muted tabular" aria-live="polite">
        {label.toLowerCase()} {stepper.index + (fromZero ? 0 : 1)}/{stepper.length - (fromZero ? 1 : 0)}
      </span>
    </div>
  );
}
