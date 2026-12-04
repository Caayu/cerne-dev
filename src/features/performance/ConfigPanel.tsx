import { useId, useState } from 'react';
import { ISAS, MODALITIES, MODALITY_LABEL, ORDERS, BENCH_LIMITS, type BenchConfig, type BenchStatus, type VariantBuild } from '@/performance/contract';
import { buildOf, MINE, toolchainBuilds, type Choices } from '@/performance/experiments/request';
import type { PerformanceExperiment } from '@/performance/experiments/types';
import { Badge, Segmented, Toggle } from '@/ui/primitives';
import { RichText } from '@/ui/RichText';
import { Pick } from '@/workbenches/shared/controls';
import { NumberField } from './parts';
import { estimate, moveTo, placeOf } from './setup';
import { AXIS_LABEL } from './view';

/** Tudo o que define a medição, com valores que o serviço aceita. Mudar algo aqui nunca executa nada. */
export function ConfigPanel({ experiment: e, status, choices: c, config, onChange, disabled }: { experiment: PerformanceExperiment; status: BenchStatus; choices: Choices; config: BenchConfig; onChange: (c: Choices) => void; disabled: boolean }) {
  const [advanced, setAdvanced] = useState(false);
  const id = useId();
  const place = placeOf(status, c.modality);
  const tool = place.toolchains.find((t) => t.family === c.toolchain) ?? place.toolchains[0];
  const set = (patch: Partial<Choices>) => onChange({ ...c, ...patch });
  const plan = (patch: Partial<Choices['plan']>) => set({ plan: { ...c.plan, ...patch } });
  const cost = estimate(config);
  const options = [...e.variants.map((v) => ({ id: v.id, label: v.label, summary: v.summary, control: v.control ?? false, requires: v.requires ?? [] })), { id: MINE, label: 'Sua variante', summary: 'O código do editor abaixo.', control: false, requires: [] }];
  const toggle = (vid: string, on: boolean) => {
    const variants = on ? [...c.variants, vid] : c.variants.filter((x) => x !== vid);
    set({ variants, baseline: variants.includes(c.baseline) ? c.baseline : (variants[0] ?? c.baseline) });
  };
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-4" aria-label="Configuração da medição">
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <div>
          <p className="mb-0.5 text-[0.8rem] text-muted">Onde executar</p>
          <Segmented label="Onde executar" value={c.modality} onChange={(m) => onChange(moveTo(c, status, m, e))} options={MODALITIES.map((m) => ({ value: m, label: MODALITY_LABEL[m], title: m === 'native' ? 'Na máquina, sem isolamento' : 'Em container Docker restrito' }))} />
        </div>
        {place.toolchains.length ? <Pick label="Compilador" value={tool?.family ?? c.toolchain} options={place.toolchains.map((t) => ({ value: t.family, label: t.name.length > 48 ? `${t.name.slice(0, 46)}…` : t.name }))} onChange={(toolchain) => set({ toolchain, builds: toolchainBuilds(e, toolchain), optimization: 'O2' })} /> : null}
        {tool ? <Pick label="Otimização" value={c.optimization} options={tool.optimizations.map((o) => ({ value: o.level, label: o.flag }))} onChange={(optimization) => set({ optimization })} /> : null}
      </div>
      {c.modality === 'sandbox' ? (
        <p className="text-[0.79rem] leading-relaxed text-faint">
          No Sandbox o programa roda em Linux, dentro da máquina virtual do Docker quando o sistema é macOS ou Windows, com cota de {place.maxThreads} CPU(s) e sem contadores do processador. Serve para comparar variantes entre si; não compare com o Native.
        </p>
      ) : null}
      {!place.ok && place.problem ? <p className="rounded-sm border border-warn/35 bg-warn-soft px-3 py-2 text-[0.82rem] whitespace-pre-line text-fg">{place.problem}</p> : null}

      <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <Pick label={e.n.label} value={c.n} options={e.n.options.map((o) => ({ value: o.value, label: o.label }))} onChange={(n) => set({ n })} />
        {e.arg ? <Pick label={e.arg.label} value={c.arg} options={e.arg.options.map((o) => ({ value: o.value, label: o.label }))} onChange={(arg) => set({ arg })} /> : null}
        {e.threads ? <NumberField label="Threads" value={c.threads} min={1} max={Math.max(1, place.maxThreads)} onChange={(threads) => set({ threads })} title={e.threads.help} unit={`de ${place.maxThreads}`} /> : null}
        <NumberField label="Seed da entrada" value={c.seed} min={0} max={0xffffffff} onChange={(seed) => set({ seed })} title="A mesma seed reproduz a mesma entrada, em qualquer máquina" />
        <Pick
          label="Varrer"
          value={c.axis ?? 'nada'}
          options={[{ value: 'nada', label: 'Um ponto só' }, ...e.sweeps.map((a) => ({ value: a as string, label: a === 'arg' ? (e.arg?.label ?? AXIS_LABEL.arg) : AXIS_LABEL[a] }))]}
          onChange={(a) => set({ axis: a === 'nada' ? null : (a as Choices['axis']) })}
        />
      </div>
      <p className="text-[0.79rem] leading-relaxed text-faint">
        {e.n.help} {e.arg?.help} {e.threads?.help}
      </p>

      <div>
        <p className="mb-1 text-[0.84rem] font-medium text-fg" id={`${id}v`}>
          Variantes
        </p>
        <ul className="divide-y divide-line rounded-md border border-line" aria-labelledby={`${id}v`}>
          {options.map((v) => {
            const on = c.variants.includes(v.id);
            const b = buildOf(e, v.id, c);
            const change = (patch: Partial<VariantBuild>) => set({ builds: { ...c.builds, [v.id]: { ...c.builds[v.id], ...patch } } });
            return (
              <li key={v.id} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3 py-2" data-choose={v.id}>
                <label className="flex min-w-56 flex-1 cursor-pointer items-start gap-2 text-[0.85rem]">
                  <input type="checkbox" checked={on} disabled={!on && c.variants.length >= BENCH_LIMITS.variants} onChange={(ev) => toggle(v.id, ev.target.checked)} className="mt-1 accent-(--color-accent)" />
                  <span className="min-w-0">
                    <span className="text-fg">{v.label}</span> {v.control ? <Badge>controle A/A</Badge> : null} {v.requires.length ? <Badge tone="info">{v.requires.join(', ')}</Badge> : null}
                    <span className="block text-[0.79rem] leading-snug text-faint">
                      <RichText plain>{v.summary}</RichText>
                    </span>
                  </span>
                </label>
                {on && tool ? (
                  <span className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1.5 text-[0.79rem] text-muted">
                      <input type="radio" name={`${id}base`} checked={c.baseline === v.id} onChange={() => set({ baseline: v.id })} className="accent-(--color-accent)" aria-label={`Usar ${v.label} como linha de base`} /> linha de base
                    </label>
                    <select aria-label={`Otimização de ${v.label}`} value={b.optimization} onChange={(ev) => change({ optimization: ev.target.value as VariantBuild['optimization'] })} className="h-6 rounded-sm border border-line-strong bg-canvas px-1 font-mono text-[0.76rem] text-fg">
                      {tool.optimizations.map((o) => (
                        <option key={o.level} value={o.level}>
                          {o.flag}
                        </option>
                      ))}
                      {tool.optimizations.some((o) => o.level === b.optimization) ? null : <option value={b.optimization}>{b.optimization} (não existe neste compilador)</option>}
                    </select>
                    {tool.canDisableVectorizer ? (
                      <Toggle checked={b.vectorize} onChange={(vectorize) => change({ vectorize })}>
                        vetorizar
                      </Toggle>
                    ) : null}
                    {/x86|x64|amd64/i.test(tool.target ?? '') || tool.family === 'msvc' ? (
                      <select aria-label={`Instruções de ${v.label}`} value={b.isa} onChange={(ev) => change({ isa: ev.target.value as VariantBuild['isa'] })} className="h-6 rounded-sm border border-line-strong bg-canvas px-1 font-mono text-[0.76rem] text-fg">
                        {ISAS.map((i) => (
                          <option key={i} value={i}>
                            {i === 'baseline' ? 'alvo padrão' : 'AVX2'}
                          </option>
                        ))}
                      </select>
                    ) : null}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <button type="button" aria-expanded={advanced} onClick={() => setAdvanced((a) => !a)} className="text-[0.82rem] text-muted underline decoration-dotted underline-offset-2 hover:text-fg">
          {advanced ? 'Esconder o plano de medição' : 'Plano de medição: aquecimento, rodadas, iterações e prazos'}
        </button>
        {advanced ? (
          <div className="mt-2 flex flex-wrap items-end gap-x-5 gap-y-3 rounded-sm border border-line bg-raised/50 px-3 py-2.5">
            <NumberField label="Rodadas" value={c.plan.rounds} min={1} max={BENCH_LIMITS.rounds} onChange={(rounds) => plan({ rounds })} title="Processos novos por variante e ponto. Intervalos pedem pelo menos 6." />
            <NumberField label="Amostras por processo" value={c.plan.samples} min={1} max={BENCH_LIMITS.samplesPerProcess} onChange={(samples) => plan({ samples })} title="Lotes cronometrados em cada processo" />
            <NumberField label="Aquecimento" value={c.plan.warmupMs} min={0} max={BENCH_LIMITS.warmupMs} onChange={(warmupMs) => plan({ warmupMs })} unit="ms" title="Executado antes e descartado" />
            <NumberField label="Região mínima" value={c.plan.minRegionMs} min={0.01} max={BENCH_LIMITS.minRegionMs} step={0.1} onChange={(minRegionMs) => plan({ minRegionMs })} unit="ms" title="Duração mínima de cada lote; define as iterações quando elas são calibradas" />
            <NumberField label="Iterações por lote" value={c.plan.iterations} min={0} max={BENCH_LIMITS.iterations} onChange={(iterations) => plan({ iterations })} title="0: calibradas para atingir a região mínima" unit="0 = calibrar" />
            <Pick label="Ordem" value={c.plan.order} options={ORDERS.map((o) => ({ value: o, label: o === 'random' ? 'Sorteada' : 'Alternada (A B, B A)' }))} onChange={(order) => plan({ order })} />
            <NumberField label="Seed da ordem" value={c.plan.orderSeed} min={0} max={0xffffffff} onChange={(orderSeed) => plan({ orderSeed })} />
            <NumberField label="Prazo total" value={c.totalTimeoutMs / 1000} min={1} max={BENCH_LIMITS.totalTimeoutMs / 1000} onChange={(s) => set({ totalTimeoutMs: s * 1000 })} unit="s" />
            <Toggle checked={c.inspect} onChange={(inspect) => set({ inspect })}>
              gerar Assembly depois
            </Toggle>
          </div>
        ) : null}
      </div>
      <p className="text-[0.82rem] text-muted" data-estimate>
        {config.points.length} ponto(s) × {config.variants.length} variante(s) × {c.plan.rounds} rodadas, mais a calibração: {cost.processes} processos e pelo menos {cost.seconds.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} s, além da compilação.
      </p>
    </fieldset>
  );
}
