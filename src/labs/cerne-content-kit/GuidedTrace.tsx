import { useState } from 'react';
import { CodeBlock } from '@/ui/code/CodeBlock';
import { visibleTrace, type TraceCase } from './model';
export function GuidedTrace({cases}:{cases:TraceCase[]}) {
  const [index,setIndex]=useState(0); const [step,setStep]=useState(0); const [prediction,setPrediction]=useState('');
  const current=cases[index]!; const shown=visibleTrace(current,step); const end=step===current.steps.length;
  function choose(i:number){setIndex(i);setStep(0);setPrediction('');}
  return <div className="space-y-4" onKeyDown={e=>{if(e.target instanceof HTMLButtonElement){if(e.key==='ArrowRight'){e.preventDefault();setStep(s=>Math.min(current.steps.length,s+1));} if(e.key==='ArrowLeft'){e.preventDefault();setStep(s=>Math.max(0,s-1));}}}}>
    <label className="block space-y-1"><span className="text-sm">Caso de estudo</span><select className="block w-full rounded border border-current/30 bg-transparent p-2 text-sm" value={index} onChange={e=>choose(Number(e.target.value))}>{cases.map((c,i)=><option key={i} value={i} className="bg-neutral-900 text-neutral-100">{c.title}</option>)}</select></label>
    <CodeBlock code={current.code.trimEnd()} context="cpp-standard" title="exemplo completo" className="!my-0" />
    <label className="block space-y-1"><span className="text-sm">Sua previsão de saída (antes de avançar)</span><textarea rows={3} value={prediction} onChange={e=>setPrediction(e.target.value)} className="block w-full rounded border border-current/30 bg-transparent p-2 font-mono text-sm" /></label>
    <div className="flex flex-wrap items-center gap-2"><button type="button" disabled={step===0} className="rounded border border-current/30 px-3 py-2 disabled:opacity-40" onClick={()=>setStep(s=>Math.max(0,s-1))}>Voltar</button><button type="button" disabled={end} className="rounded border border-current/30 px-3 py-2 disabled:opacity-40" onClick={()=>setStep(s=>Math.min(current.steps.length,s+1))}>Avançar</button><button type="button" className="rounded border border-current/30 px-3 py-2" onClick={()=>setStep(0)}>Reiniciar</button><span className="text-sm opacity-70">Passo {step} / {current.steps.length}</span></div>
    <div aria-live="polite" className="space-y-2">{shown.steps.length===0?<p className="text-sm opacity-70">Preveja o primeiro estado e avance.</p>:shown.steps.map(([state,why],i)=><div key={i} className="rounded-md border border-current/20 p-3"><div className="font-mono text-sm">{state}</div><p className="mt-1 text-sm opacity-80">{why}</p></div>)}{shown.output!==null&&<div className="rounded-md border border-current/30 p-3"><div className="text-sm font-semibold">Saída esperada (verificada no toolchain)</div><pre className="mt-2 font-mono text-sm whitespace-pre-wrap">{shown.output}</pre>{prediction.trim()&&<p className="mt-2 text-sm">{prediction.trim()===shown.output.trim()?'Sua previsão textual coincide. Explique por quê.':'Compare sua previsão com a saída esperada e explique a diferença.'}</p>}</div>}</div>
    <p className="text-xs opacity-70">Rastreamento guiado de casos finitos; o laboratório não executa um compilador. As setas do teclado funcionam com foco nos botões.</p>
  </div>;
}
