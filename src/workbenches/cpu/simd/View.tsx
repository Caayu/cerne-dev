import { LabNarration, LabPanel, Legend, labColor } from '@/labs/shared/parts';
import { StepControls } from '@/labs/shared/StepControls';
import { Segmented, Toggle } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { Controls, Pick, Slider, useStateStepper } from '../../shared/controls';
import type { ViewProps } from '../../types';
import type { State } from './experiment';
import { damageOf, hpOf, ISAS, lanes, run, type Isa, type Tail } from './model';

export default function View({ state, set }: ViewProps<State>) {
  const r = run(state);
  const isa = ISAS[state.isa];
  const w = lanes(state.isa);
  const stepper = useStateStepper(r.ops.length + 1, state.step, (step) => set({ step }), 500);
  const op = r.ops[stepper.index - 1];
  const now = Array.from({ length: state.n }, (_, i) => hpOf(i));
  r.ops.slice(0, stepper.index).forEach((o) => o.after.forEach((v, k) => o.from + k < state.n && (now[o.from + k] = v)));
  const inOp = (i: number) => op && i >= op.from && i < op.from + op.count;
  return (
    <div className="space-y-3">
      <Controls>
        <Segmented<Isa>
          label="Extensão"
          value={state.isa}
          options={[
            { value: 'neon', label: 'NEON · AArch64' },
            { value: 'sse', label: 'SSE · x86-64' },
            { value: 'avx', label: 'AVX · x86-64' },
          ]}
          onChange={(v) => set({ isa: v })}
        />
        <Slider label="Elementos" value={state.n} min={0} max={40} onChange={(n) => set({ n, step: 0 })} />
        <Pick<Tail>
          label="Resto"
          value={state.tail}
          options={[
            { value: 'scalar', label: 'Laço escalar' },
            { value: 'overlap', label: 'Último vetor sobreposto' },
            { value: 'past', label: 'Vetor além do fim' },
          ]}
          onChange={(tail) => set({ tail })}
        />
        <Toggle checked={state.padded} onChange={(padded) => set({ padded })}>
          Buffer com folga
        </Toggle>
        <Segmented
          label="Layout"
          value={state.layout}
          options={[
            { value: 'soa', label: 'SoA' },
            { value: 'aos', label: 'AoS' },
          ]}
          onChange={(layout) => set({ layout })}
        />
        <Slider label="Início na linha de 64 B" value={state.shift} min={0} max={15} unit="floats" onChange={(shift) => set({ shift })} />
      </Controls>
      <StepControls fromZero stepper={stepper} label="Operação" />
      <LabPanel title={state.layout === 'soa' ? 'hp[] contíguo' : 'npc[i].hp, um a cada 16 bytes'} aside={<span className="font-mono text-2xs text-muted">{isa.register} · {w} lanes de float</span>}>
        <div className="flex flex-wrap gap-0.5 font-mono text-2xs" role="img" aria-label={now.map((v, i) => `hp ${i}: ${v}`).join(', ')}>
          {now.map((v, i) => {
            const late = stepper.atEnd && r.wrong.includes(i);
            const boundary = state.layout === 'soa' && (state.shift + i) % 16 === 0;
            return (
              <span
                key={i}
                className={`w-11 rounded-[2px] px-1 py-0.5 text-center ${boundary ? 'border-l-2 border-teal' : 'border-l-2 border-transparent'}`}
                style={{ background: late ? 'var(--color-danger-soft)' : inOp(i) ? (op.kind === 'vector' ? 'var(--color-accent-soft)' : 'var(--color-info-soft)') : 'var(--color-raised)' }}
                title={`elemento ${i}${boundary ? ' · começa uma linha de 64 B' : ''}`}
              >
                <span className="block text-faint">{i}</span>
                <span className={late ? 'text-danger' : 'text-fg'}>{v}</span>
              </span>
            );
          })}
          {op && op.outside ? (
            <span className="rounded-[2px] border border-dashed border-danger px-1.5 py-0.5 text-danger" title="posições depois do último elemento">
              +{op.outside}
              <span className="block">{state.padded ? 'folga' : 'fora'}</span>
            </span>
          ) : null}
          {!state.n ? <span className="text-faint">Nenhum elemento.</span> : null}
        </div>
        <div className="mt-2">
          <Legend
            items={[
              { color: labColor.focus, label: 'operação vetorial atual' },
              { color: labColor.stack, label: 'operação escalar atual' },
              { color: labColor.static, label: 'início de linha de 64 B (SoA)' },
              { color: labColor.danger, label: 'diferente da versão escalar' },
            ]}
          />
        </div>
      </LabPanel>
      {op ? (
        <LabPanel title={op.kind === 'vector' ? `Lanes de ${isa.sub}` : 'Subtração escalar'}>
          <table className="font-mono text-[0.78rem]">
            <tbody>
              {[
                ['hp', op.before],
                ['dmg', op.before.map((_, k) => (op.from + k < state.n ? damageOf(op.from + k) : 0))],
                ['hp − dmg', op.after],
              ].map(([label, values]) => (
                <tr key={label as string}>
                  <th scope="row" className="pr-4 text-left font-normal text-faint">{label as string}</th>
                  {(values as number[]).map((v, k) => (
                    <td key={k} className={`w-14 border border-line px-2 py-0.5 text-right tabular ${op.from + k >= state.n ? 'text-faint' : 'text-fg'}`}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </LabPanel>
      ) : null}
      <LabNarration tone={r.outOfBounds || (stepper.atEnd && r.wrong.length) ? 'danger' : op ? 'info' : 'neutral'}>
        <RichText plain>
          {!op
            ? `Versão vetorial de \`hp[i] -= dmg[i]\`: \`${isa.load}\`, \`${isa.sub}\`, \`${isa.store}\`. As contagens abaixo são do laço inteiro.`
            : [
                op.kind === 'vector' ? `Elementos ${op.from} a ${op.from + op.count - 1} em uma instrução.` : `Elemento ${op.from}, sozinho.`,
                op.repeated ? `${op.repeated} já tinha(m) sido processado(s): o dano é aplicado de novo.` : '',
                op.outside ? (state.padded ? `${op.outside} lane(s) caem na folga do buffer: o programa pode escrevê-la.` : `${op.outside} lane(s) estão fora do buffer: em C++ é **comportamento indefinido**. Os valores mostrados são só do modelo.`) : '',
                op.crosses ? 'Este acesso ocupa duas linhas de 64 B.' : '',
              ]
                .filter(Boolean)
                .join(' ')}
        </RichText>
      </LabNarration>
    </div>
  );
}
