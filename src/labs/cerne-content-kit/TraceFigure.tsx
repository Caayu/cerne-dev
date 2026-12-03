export function TraceFigure({title,steps}:{title:string;steps:[string,string][]}) {
  return <div role="group" aria-label={title} className="my-3 space-y-2">
    <div className="text-sm font-semibold">{title}</div>
    <ol className="grid gap-2 sm:grid-cols-3">{steps.map(([state,why],i)=><li key={i} className="rounded-md border border-current/20 p-3"><div className="text-xs opacity-60">Estado {i+1}</div><div className="mt-1 font-mono text-sm break-words">{state}</div><p className="mt-2 text-sm opacity-80">{why}</p></li>)}</ol>
  </div>;
}
