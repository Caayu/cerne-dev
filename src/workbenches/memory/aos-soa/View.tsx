import { LabPanel, Legend, labColor } from '@/labs/shared/parts';
import { Segmented } from '@/ui/primitives';
import { Controls, Pick, Slider } from '../../shared/controls';
import type { ViewProps } from '../../types';
import type { State } from './experiment';
import { evaluate, MEMBERS, totalBytes, type LayoutKind, type Pattern } from './model';

const MAX_LINES = 96;

export default function View({ state, set }: ViewProps<State>) {
  const r = evaluate(state);
  const total = totalBytes(state);
  const lineCount = Math.ceil(total / state.line);
  const shown = Math.min(lineCount, MAX_LINES);
  const unit = state.line / 16;
  const touched = new Uint8Array(shown * state.line);
  for (const a of r.accesses) for (let b = a.address; b < a.address + a.size; b++) if (b < touched.length) touched[b] = 1;
  const toggle = (name: string) => set({ used: MEMBERS.map((m) => m.name).filter((n) => (n === name ? !state.used.includes(n) : state.used.includes(n))) });
  return (
    <div className="space-y-3">
      <Controls>
        <Segmented<LayoutKind>
          label="Layout"
          value={state.layout}
          options={[
            { value: 'aos', label: 'AoS' },
            { value: 'soa', label: 'SoA' },
            { value: 'aosoa', label: 'Blocos (AoSoA)' },
          ]}
          onChange={(layout) => set({ layout })}
        />
        <Segmented<Pattern>
          label="Padrão de acesso"
          value={state.pattern}
          options={[
            { value: 'all', label: 'Todas as entidades' },
            { value: 'one', label: 'Uma entidade' },
          ]}
          onChange={(pattern) => set({ pattern })}
        />
        <Slider label="Entidades" value={state.count} min={0} max={256} onChange={(count) => set({ count, entity: Math.min(state.entity, Math.max(0, count - 1)) })} />
        {state.pattern === 'one' ? <Slider label="Qual entidade" value={state.entity} min={0} max={Math.max(0, state.count - 1)} onChange={(entity) => set({ entity })} /> : null}
        {state.layout === 'aosoa' ? <Pick label="Entidades por bloco" value={state.block} options={[1, 2, 4, 8, 16, 32].map((v) => ({ value: v, label: String(v) }))} onChange={(block) => set({ block })} /> : null}
        <Pick label="Linha de cache" value={state.line} options={[32, 64, 128].map((v) => ({ value: v, label: `${v} B` }))} onChange={(line) => set({ line })} />
        <fieldset className="flex flex-wrap gap-x-4 gap-y-1">
          <legend className="mb-0.5 text-[0.8rem] text-muted">Campos que o laço lê</legend>
          {MEMBERS.map((m) => (
            <label key={m.name} className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[0.78rem] text-fg">
              <input type="checkbox" checked={state.used.includes(m.name)} onChange={() => toggle(m.name)} className="accent-(--color-accent)" />
              {m.name} <span className="text-faint">{m.size} B</span>
            </label>
          ))}
        </fieldset>
      </Controls>
      <LabPanel title="Memória, uma faixa por linha de cache" aside={<span className="font-mono text-2xs text-muted">{lineCount} linhas · {total.toLocaleString('pt-BR')} B</span>}>
        <div className="grid grid-cols-2 gap-x-3 gap-y-[3px] sm:grid-cols-4 lg:grid-cols-6" role="img" aria-label={`${r.lines.size} de ${lineCount} linhas tocadas; ${r.useful} bytes úteis de ${r.loaded} trazidos`}>
          {Array.from({ length: shown }, (_, line) => (
            <div key={line} className="flex h-3 overflow-hidden rounded-[2px]" style={{ outline: r.lines.has(line) ? '1px solid var(--color-accent)' : '1px solid var(--color-line)' }} title={`linha ${line}: bytes ${line * state.line} a ${(line + 1) * state.line - 1}`}>
              {Array.from({ length: 16 }, (_, u) => {
                const from = line * state.line + u * unit;
                let hit = false;
                for (let b = from; b < from + unit; b++) if (touched[b]) hit = true;
                return <span key={u} className="flex-1" style={{ background: hit ? labColor.focus : r.lines.has(line) ? 'var(--color-accent-soft)' : 'transparent' }} />;
              })}
            </div>
          ))}
        </div>
        {lineCount > shown ? <p className="mt-1.5 text-2xs text-faint">Mostrando as primeiras {shown} de {lineCount} linhas; os números consideram todas.</p> : null}
        <div className="mt-2">
          <Legend
            items={[
              { color: labColor.focus, label: 'bytes que o laço lê' },
              { color: 'var(--color-accent-soft)', label: 'trazidos junto, sem uso neste laço' },
              { color: labColor.line, label: 'linha não tocada' },
            ]}
          />
        </div>
      </LabPanel>
    </div>
  );
}
