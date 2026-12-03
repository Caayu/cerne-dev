import { useState } from 'react';
import { trace, type TraceStep } from './sim';
export default function IntroTrace() {
  const [initial, setInitial] = useState(100);
  const [damage, setDamage] = useState(25);
  const [step, setStep] = useState<TraceStep>(0);
  const state = trace(initial, damage, step);
  const lines = [`int health = ${initial};`, `health = health - ${damage};`, 'std::cout << health << "\\n";'];
  return <div className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1"><span>Vida inicial: {initial}</span><input className="block w-full accent-amber-500" type="range" min={0} max={100} value={initial} onChange={e => {setInitial(Number(e.target.value));setStep(0);}} /></label>
      <label className="space-y-1"><span>Dano: {damage}</span><input className="block w-full accent-amber-500" type="range" min={0} max={100} value={damage} onChange={e => {setDamage(Number(e.target.value));setStep(0);}} /></label>
    </div>
    <div className="rounded-md border border-current/20 p-3 font-mono text-sm overflow-x-auto">
      {lines.map((line, i) => <div key={i} aria-current={step === i+1 ? 'step' : undefined} className={`p-1.5 whitespace-pre ${step === i+1 ? 'bg-amber-500/15 text-amber-300' : 'opacity-80'}`}><span className="mr-3 opacity-60">{i+1}</span>{line}</div>)}
    </div>
    <div className="grid gap-3 sm:grid-cols-2" aria-live="polite">
      <div className="rounded-md border border-current/20 p-3"><div className="text-sm opacity-70">Valor de health</div><div className="font-mono text-lg">{state.health ?? 'Ainda não inicializado'}</div></div>
      <div className="rounded-md border border-current/20 p-3"><div className="text-sm opacity-70">Saída textual</div><div className="font-mono text-lg">{state.output ?? 'Nenhuma saída'}</div></div>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <button className="rounded border border-current/30 px-3 py-2 disabled:opacity-40" disabled={step===0} onClick={()=>setStep(s=>Math.max(0,s-1) as TraceStep)}>Voltar</button>
      <button className="rounded border border-current/30 px-3 py-2 disabled:opacity-40" disabled={step===3} onClick={()=>setStep(s=>Math.min(3,s+1) as TraceStep)}>Avançar</button>
      <button className="rounded border border-current/30 px-3 py-2" onClick={()=>setStep(0)}>Reiniciar</button>
      <span className="text-sm opacity-70">Passo {step} de 3</span>
    </div>
    <p className="text-sm opacity-70">Simulação de instruções dentro de main. Nenhum compilador foi executado.</p>
  </div>;
}
