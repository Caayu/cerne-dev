import { useState } from 'react';
import type { Control, Metric } from './types';
interface Props {controls:Control[];evaluate:(values:readonly number[])=>Metric[];}
function Metrics({metrics}:{metrics:Metric[]}){return <dl className="grid gap-2 sm:grid-cols-2">{metrics.map(([label,value])=><div key={label} className="min-w-0 rounded border border-line bg-canvas p-3"><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 break-words font-mono text-sm text-fg">{String(value)}</dd></div>)}</dl>;}
export function ModelFigure({controls,evaluate}:Props){return <div className="space-y-3"><div className="grid gap-2 sm:grid-cols-2">{controls.map(c=><div key={c.label} className="rounded border border-line p-2 text-sm"><span className="text-muted">{c.label}: </span><strong>{c.initial}</strong></div>)}</div><div className="text-sm text-accent">↓ Aplicar o modelo</div><Metrics metrics={evaluate(controls.map(c=>c.initial))}/></div>;}
export function ModelLab({controls,evaluate}:Props){
 const initial=()=>controls.map(c=>c.initial);const [values,setValues]=useState(initial);const [prediction,setPrediction]=useState('');const [observed,setObserved]=useState(false);
 const change=(i:number,v:number)=>{setValues(old=>old.map((x,j)=>i===j?v:x));setObserved(false);};
 return <section className="space-y-4"><p className="text-sm text-muted">Ajuste os parâmetros, faça uma previsão e revele os resultados calculados pelo modelo. Não é execução de C++ nem medição de hardware.</p>
 {controls.map((c,i)=><label key={c.label} className="block space-y-1 text-sm"><span>{c.label}: <strong>{values[i]}</strong></span><input type="range" min={c.min} max={c.max} step={1} value={values[i]} onChange={e=>change(i,Number(e.target.value))} className="block w-full accent-(--color-accent)" /></label>)}
 <label className="block text-sm">Sua previsão<textarea rows={3} value={prediction} onChange={e=>setPrediction(e.target.value)} className="mt-1 block w-full rounded border border-line bg-canvas p-2" /></label>
 <div className="flex flex-wrap gap-2"><button type="button" className="rounded border border-line px-3 py-2" onClick={()=>setObserved(true)}>Revelar resultados</button><button type="button" className="rounded border border-line px-3 py-2" onClick={()=>{setValues(initial());setPrediction('');setObserved(false);}}>Restaurar</button></div>
 <div aria-live="polite">{observed?<Metrics metrics={evaluate(values)}/>:<p className="text-sm text-muted">Resultados ainda ocultos.</p>}</div></section>;
}
