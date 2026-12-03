export type TraceStep = 0 | 1 | 2 | 3;
export function trace(initial: number, damage: number, step: TraceStep) {
  const health = step === 0 ? null : step === 1 ? initial : initial - damage;
  return { health, output: step === 3 ? String(initial - damage) : null };
}
