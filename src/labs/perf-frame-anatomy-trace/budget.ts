export interface FrameInput { targetFps:number; game:number; render:number; rhi:number; gpuPasses:number[]; }
/** Modelo idealizado: passes GPU sequenciais, estágios independentes sobrepostos em frames diferentes. */
export function frameBudget(input:FrameInput){
  const budget=1000/input.targetFps;
  const gpu=input.gpuPasses.reduce((a,b)=>a+b,0);
  const stages=[{name:'Game',time:input.game},{name:'Render',time:input.render},{name:'RHI',time:input.rhi},{name:'GPU',time:gpu}];
  const interval=Math.max(...stages.map(s=>s.time));
  return {budget,gpu,interval,fps:1000/interval,margin:budget-interval,serial:stages.reduce((s,v)=>s+v.time,0),limiting:stages.filter(s=>s.time===interval).map(s=>s.name)};
}
