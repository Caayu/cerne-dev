export interface TraceCase { title: string; code: string; steps: [string,string][]; output: string; }
export function visibleTrace(c: TraceCase, step: number) {
  const n = Math.min(c.steps.length, Math.max(0, Math.trunc(step)));
  return {steps: c.steps.slice(0,n),output: n===c.steps.length ? c.output : null};
}
