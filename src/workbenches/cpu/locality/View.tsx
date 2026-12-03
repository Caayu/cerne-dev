import { LabPanel, labColor } from '@/labs/shared/parts';
import { Controls, LineChart, Pick, Slider } from '../../shared/controls';
import type { ViewProps } from '../../types';
import { configOf, type State } from './experiment';
import { KERNELS, missRatio, SIZES, type Kernel } from './model';

const INFO: Record<Kernel, { label: string; color: string; code: string }> = {
  rows: { label: 'Soma por linhas', color: labColor.ok, code: 'for r, for c: total += m[r][c]' },
  columns: { label: 'Soma por colunas', color: labColor.danger, code: 'for c, for r: total += m[r][c]' },
  transpose: { label: 'Transposta direta', color: labColor.focus, code: 'for r, for c: t[c][r] = m[r][c]' },
  blocked: { label: 'Transposta em blocos', color: labColor.stack, code: 'for bloco, for r, for c: t[c][r] = m[r][c]' },
};

export default function View({ state, set }: ViewProps<State>) {
  const cfg = configOf(state);
  const percent = (v: number) => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
  return (
    <div className="space-y-3">
      <Controls>
        <Slider label="N" value={SIZES.indexOf(state.n)} min={0} max={SIZES.length - 1} format={(i) => `${SIZES[i]} × ${SIZES[i]}`} onChange={(i) => set({ n: SIZES[i] })} />
        <Pick label="Elemento" value={state.elem} options={[{ value: 4 as 4 | 8, label: 'float (4 B)' }, { value: 8 as 4 | 8, label: 'double (8 B)' }]} onChange={(elem) => set({ elem })} />
        <Pick label="Lado do bloco" value={state.block} options={[2, 4, 8, 16, 32, 64].map((v) => ({ value: v, label: String(v) }))} onChange={(block) => set({ block })} />
        <Pick label="Linha" value={state.line} options={[32, 64, 128].map((v) => ({ value: v, label: `${v} B` }))} onChange={(line) => set({ line })} />
        <Pick label="Conjuntos" value={state.sets} options={[1, 4, 8, 16, 32, 64].map((v) => ({ value: v, label: String(v) }))} onChange={(sets) => set({ sets })} />
        <Pick label="Ways" value={state.ways} options={[1, 2, 4, 8, 16].map((v) => ({ value: v, label: String(v) }))} onChange={(ways) => set({ ways })} />
      </Controls>
      <LabPanel title="Taxa de miss por tamanho da matriz">
        <LineChart
          series={KERNELS.filter((k) => state.shown.includes(k)).map((k) => ({ id: k, label: INFO[k].label, color: INFO[k].color, points: SIZES.map((x) => ({ x, y: missRatio(k, x, cfg) })) }))}
          xLabel="N (matriz N × N)"
          yLabel="fração dos acessos que falta"
          yMax={1}
          format={percent}
          mark={state.n}
        />
      </LabPanel>
      <fieldset className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
        <legend className="mb-1 text-[0.8rem] text-muted">Laços mostrados</legend>
        {KERNELS.map((k) => (
          <label key={k} className="flex cursor-pointer items-baseline gap-2 text-[0.84rem] text-fg">
            <input type="checkbox" checked={state.shown.includes(k)} onChange={() => set({ shown: KERNELS.filter((x) => (x === k ? !state.shown.includes(x) : state.shown.includes(x))) })} className="accent-(--color-accent)" />
            <span className="min-w-40">{INFO[k].label}</span>
            <code className="font-mono text-2xs text-muted">{INFO[k].code}</code>
          </label>
        ))}
      </fieldset>
    </div>
  );
}
