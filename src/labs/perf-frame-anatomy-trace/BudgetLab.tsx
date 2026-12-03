import { useState } from 'react';
import { frameBudget } from './budget';
const defaults=[.5,3,2,1,4,1.5,1.5,.5];
const names=['Preparação / skinning','Depth e base pass','Sombras','Iluminação direta','Iluminação indireta e reflexos','Transparências e volumetria','Reconstrução e pós','Interface e outros'];
const fmt=(v:number)=>v.toFixed(2).replace('.',',');
export function BudgetLab(){
 const [targetFps,setTarget]=useState(60);const [game,setGame]=useState(6);const [render,setRender]=useState(4);const [rhi,setRhi]=useState(2);const [gpuPasses,setPasses]=useState(defaults);
 const r=frameBudget({targetFps,game,render,rhi,gpuPasses});
 return <div className="space-y-4 rounded-md border border-current/20 p-4">
  <h3 className="font-semibold">Simulador de orçamento de frame</h3>
  <p className="text-sm opacity-80">Ajuste os custos em milissegundos. O modelo não representa medição da Unreal: soma passes GPU sequenciais e supõe sobreposição ideal entre estágios.</p>
  <label className="block space-y-1"><span>Meta de FPS</span><select className="block w-full border border-current/30 bg-transparent p-2" value={targetFps} onChange={e=>setTarget(Number(e.target.value))}>{[30,40,60,120].map(v=><option className="bg-neutral-900 text-neutral-100" key={v} value={v}>{v} FPS</option>)}</select></label>
  <div className="grid gap-3 sm:grid-cols-3">{([{name:'Game Thread',value:game,set:setGame},{name:'Render Thread',value:render,set:setRender},{name:'RHI',value:rhi,set:setRhi}]).map(s=><label key={s.name} className="block text-sm">{s.name}: {fmt(s.value)} ms<input className="block w-full accent-amber-500" type="range" min={.5} max={40} step={.5} value={s.value} onChange={e=>s.set(Number(e.target.value))}/></label>)}</div>
  <div className="space-y-3"><h4 className="text-sm font-semibold">Passes hipotéticos da GPU</h4>{names.map((n,i)=><label key={n} className="block text-sm">{n}: {fmt(gpuPasses[i]!)} ms<input className="block w-full accent-amber-500" type="range" min={.1} max={12} step={.1} value={gpuPasses[i]} onChange={e=>setPasses(old=>old.map((v,j)=>i===j?Number(e.target.value):v))}/></label>)}</div>
  <div aria-live="polite" className="grid gap-2 sm:grid-cols-2">{[['Orçamento',fmt(r.budget)+' ms'],['GPU total',fmt(r.gpu)+' ms'],['Intervalo ideal',fmt(r.interval)+' ms'],['FPS ideal sem limite',fmt(r.fps)],['Margem',fmt(r.margin)+' ms'],['Soma serial (não é latência medida)',fmt(r.serial)+' ms'],['Limitante',r.limiting.join(' / ')]].map(([k,v])=><div key={k} className="rounded border border-current/20 p-2"><div className="text-xs opacity-70">{k}</div><div className="font-mono">{v}</div></div>)}</div>
  <p className="text-sm">Experimente elevar Game Thread a 24 ms e reduzir sombras. Por que o FPS ideal permanece limitado? Depois retorne a CPU ao padrão e aumente sombras até exceder o orçamento.</p>
  <button type="button" className="rounded border border-current/30 px-3 py-2" onClick={()=>{setTarget(60);setGame(6);setRender(4);setRhi(2);setPasses([...defaults]);}}>Restaurar cenário</button>
 </div>;
}
