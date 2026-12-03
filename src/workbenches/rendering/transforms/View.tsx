import { LabPanel, Legend, labColor } from '@/labs/shared/parts';
import { Segmented } from '@/ui/primitives';
import { Controls, Slider } from '../../shared/controls';
import type { ViewProps } from '../../types';
import { apply, type Mat4, type Vec3, type Vec4 } from '../math';
import type { State } from './experiment';
import { clipNear, CUBE, EDGES, HEIGHT, toPixel, transform, WIDTH, type Order } from './model';

const n2 = (x: number) => (Math.round(x * 100) / 100 || 0).toLocaleString('pt-BR');

function Matrix({ name, m }: { name: string; m: Mat4 }) {
  return (
    <figure className="min-w-0">
      <figcaption className="mb-1 text-2xs text-muted">{name}</figcaption>
      <table className="w-full border-x border-line-strong font-mono text-2xs" aria-label={`Matriz ${name}`}>
        <tbody>
          {[0, 1, 2, 3].map((r) => (
            <tr key={r}>
              {[0, 1, 2, 3].map((c) => (
                <td key={c} className={`px-1.5 py-0.5 text-right tabular ${Math.abs(m[r * 4 + c]) < 0.005 ? 'text-faint' : 'text-fg'}`}>{n2(m[r * 4 + c])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export default function View({ state, set }: ViewProps<State>) {
  const t = transform(state);
  const vec = (key: 'position' | 'size' | 'camera', i: number) => (v: number) => set({ [key]: state[key].map((x, k) => (k === i ? v : x)) as Vec3 });
  const clips = CUBE.map((v) => apply(t.projection, apply(t.view, apply(t.model, [...v, 1]))));
  const top = CUBE.map((v) => apply(t.model, [...v, 1]));
  // Vista de cima: 20 unidades de mundo em cada eixo, −Z para cima.
  const plan = ([x, , z]: Vec4 | Vec3): { x: number; y: number } => ({ x: 100 + x * 7, y: 120 + z * 7 });
  const ray = (deg: number) => {
    const a = ((state.yaw + deg) * Math.PI) / 180;
    return plan([state.camera[0] - Math.sin(a) * 14, 0, state.camera[2] - Math.cos(a) * 14]);
  };
  const fovX = (Math.atan(Math.tan((state.fov * Math.PI) / 360) * (WIDTH / HEIGHT)) * 180) / Math.PI;
  const cam = plan(state.camera);
  const rows: [string, readonly number[], string][] = [
    ['Local', [...state.vertex, 1], 'como foi modelado'],
    ['World = M · local', t.world, 'no mundo'],
    ['View = V · world', t.eye, 'visto da câmera'],
    ['Clip = P · view', t.clip, 'antes da divisão'],
    ...(t.ndc ? ([['NDC = clip ÷ w', t.ndc, 'depois da divisão']] as [string, readonly number[], string][]) : []),
  ];
  return (
    <div className="space-y-3">
      <Controls label="Objeto">
        {(['x', 'y', 'z'] as const).map((axis, i) => (
          <Slider key={axis} label={`Posição ${axis}`} value={state.position[i]} min={i === 2 ? -12 : -6} max={i === 2 ? 8 : 6} step={0.5} onChange={vec('position', i)} />
        ))}
        <Slider label="Rotação Y" value={state.turn} min={-180} max={180} step={15} unit="°" onChange={(turn) => set({ turn })} />
        {(['x', 'y', 'z'] as const).map((axis, i) => (
          <Slider key={axis} label={`Escala ${axis}`} value={state.size[i]} min={0.5} max={3} step={0.5} onChange={vec('size', i)} />
        ))}
        <Segmented<Order>
          label="Ordem das matrizes do objeto"
          value={state.order}
          options={[
            { value: 'TRS', label: 'T · R · S' },
            { value: 'RTS', label: 'R · T · S' },
            { value: 'TSR', label: 'T · S · R' },
          ]}
          onChange={(order) => set({ order })}
        />
      </Controls>
      <Controls label="Câmera">
        {(['x', 'y', 'z'] as const).map((axis, i) => (
          <Slider key={axis} label={`Câmera ${axis}`} value={state.camera[i]} min={-6} max={6} step={0.5} onChange={vec('camera', i)} />
        ))}
        <Slider label="Yaw" value={state.yaw} min={-90} max={90} step={5} unit="°" onChange={(yaw) => set({ yaw })} />
        <Slider label="Pitch" value={state.pitch} min={-60} max={60} step={5} unit="°" onChange={(pitch) => set({ pitch })} />
        <Slider label="Fov vertical" value={state.fov} min={20} max={110} step={5} unit="°" onChange={(fov) => set({ fov })} />
        <Slider label="Near" value={state.near} min={0.1} max={5} step={0.1} onChange={(near) => set({ near })} />
        <Slider label="Far" value={state.far} min={10} max={200} step={10} onChange={(far) => set({ far })} />
      </Controls>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <LabPanel title="Tela · 320 × 180 pixels">
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="block h-auto w-full rounded-xs border border-line-strong" role="img" aria-label={t.pixel ? `Vértice no pixel ${n2(t.pixel.x)}, ${n2(t.pixel.y)}${t.inside ? '' : ', fora do frustum'}` : 'Vértice atrás da câmera'}>
            <line x1={WIDTH / 2} x2={WIDTH / 2} y1="0" y2={HEIGHT} stroke="var(--color-line)" />
            <line x1="0" x2={WIDTH} y1={HEIGHT / 2} y2={HEIGHT / 2} stroke="var(--color-line)" />
            {EDGES.map(([a, b]) => {
              const seg = clipNear(clips[a], clips[b]);
              if (!seg) return null;
              const p = toPixel(seg[0]);
              const q = toPixel(seg[1]);
              return <line key={`${a}-${b}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={labColor.stack} strokeWidth="1.2" />;
            })}
            {CUBE.map((v, i) =>
              clips[i][3] > 0 ? (
                <circle key={i} cx={toPixel(clips[i]).x} cy={toPixel(clips[i]).y} r={v.join() === state.vertex.join() ? 4 : 2.5} fill={v.join() === state.vertex.join() ? labColor.focus : labColor.stack} className="cursor-pointer" onClick={() => set({ vertex: v })}>
                  <title>{`vértice (${v.join(', ')})`}</title>
                </circle>
              ) : null,
            )}
            {t.pixel ? <circle cx={t.pixel.x} cy={t.pixel.y} r="4" fill="none" stroke={t.inside ? labColor.focus : labColor.danger} strokeWidth="1.5" /> : null}
          </svg>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-2xs text-faint">Vértice local:</span>
            {[...CUBE, [1, 0, 0] as Vec3].map((v) => (
              <button key={v.join()} type="button" aria-pressed={v.join() === state.vertex.join()} onClick={() => set({ vertex: v })} className={`rounded-xs border px-1.5 font-mono text-2xs ${v.join() === state.vertex.join() ? 'border-accent bg-accent-soft text-fg' : 'border-line text-muted hover:text-fg'}`}>
                {v.join(', ')}
              </button>
            ))}
          </div>
        </LabPanel>
        <LabPanel title="Mundo, visto de cima">
          <svg viewBox="0 0 200 200" className="block h-auto w-full" role="img" aria-label={`Objeto em x ${n2(state.position[0])}, z ${n2(state.position[2])}; câmera em x ${n2(state.camera[0])}, z ${n2(state.camera[2])}, yaw ${state.yaw} graus`}>
            <line x1="100" x2="100" y1="0" y2="200" stroke="var(--color-line)" />
            <line x1="0" x2="200" y1="120" y2="120" stroke="var(--color-line)" />
            <text x="192" y="116" fontSize="9" textAnchor="end" fill="var(--color-faint)">+X</text>
            <text x="104" y="10" fontSize="9" fill="var(--color-faint)">−Z</text>
            <path d={`M${ray(fovX).x} ${ray(fovX).y} L${cam.x} ${cam.y} L${ray(-fovX).x} ${ray(-fovX).y}`} fill="none" stroke={labColor.static} strokeDasharray="4 3" />
            <circle cx={cam.x} cy={cam.y} r="4" fill={labColor.static} />
            {EDGES.map(([a, b]) => (
              <line key={`${a}-${b}`} x1={plan(top[a]).x} y1={plan(top[a]).y} x2={plan(top[b]).x} y2={plan(top[b]).y} stroke={labColor.stack} />
            ))}
            <circle cx={plan(t.world).x} cy={plan(t.world).y} r="3.5" fill={labColor.focus} />
          </svg>
          <Legend
            items={[
              { color: labColor.stack, label: 'objeto' },
              { color: labColor.focus, label: 'vértice' },
              { color: labColor.static, label: 'câmera e fov' },
            ]}
          />
        </LabPanel>
      </div>
      <LabPanel title="O vértice em cada espaço">
        <table className="w-full font-mono text-[0.78rem]">
          <tbody>
            {rows.map(([name, v, note]) => (
              <tr key={name} className="border-b border-line last:border-0">
                <th scope="row" className="py-1 pr-3 text-left font-normal text-muted">{name}</th>
                {['x', 'y', 'z', 'w'].map((axis, i) => (
                  <td key={axis} className="w-20 text-right text-fg tabular">{i < v.length ? n2(v[i]) : ''}</td>
                ))}
                <td className="pl-4 font-sans text-2xs text-faint">{note}</td>
              </tr>
            ))}
            {t.ndc ? null : (
              <tr>
                <th scope="row" className="py-1 pr-3 text-left font-normal text-danger">NDC</th>
                <td colSpan={5} className="font-sans text-[0.8rem] text-danger">w ≤ 0: o vértice está no plano da câmera ou atrás dele, e precisa ser recortado antes da divisão.</td>
              </tr>
            )}
          </tbody>
        </table>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <Matrix name="M (objeto)" m={t.model} />
          <Matrix name="V (câmera)" m={t.view} />
          <Matrix name="P (projeção)" m={t.projection} />
        </div>
      </LabPanel>
    </div>
  );
}
