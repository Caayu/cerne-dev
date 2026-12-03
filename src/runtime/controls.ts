import type { Sanitizer } from './contract.ts';

/** Defeitos propositais: um sanitizer só é usado depois de acusar o seu. */
export const POSITIVE_CONTROL: Record<Sanitizer, string> = {
  address: 'int main() { int* p = new int(1); delete p; volatile int* q = p; return *q; }\n',
  undefined: 'int main() { volatile int x = 2147483647; x = x + 1; return 0; }\n',
};

/** O que se observou ao tentar o controle: o build que falhou, ou o programa que rodou sem acusar. */
export type ControlObservation = { buildOutput: string } | { exitCode: number | null; termination?: string; stderr: string };

const firstLine = (text: string, prefer: RegExp): string => {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return (lines.find((l) => prefer.test(l)) ?? lines[0] ?? 'sem mensagem').slice(0, 300);
};

/** Distingue "esta toolchain não oferece o sanitizer" de "oferece, mas ele não funcionou aqui". */
export function controlFailure(sanitizer: Sanitizer, toolchain: string, seen: ControlObservation): string {
  const why =
    'buildOutput' in seen
      ? `o programa de controle não compilou ou não linkou (sanitizer sem suporte nesta toolchain ou biblioteca de runtime ausente): ${firstLine(seen.buildOutput, /error|cannot|unsupported|not supported|undefined/i)}`
      : `o programa de controle compilou, mas terminou sem o relatório esperado (${seen.termination ?? `código ${seen.exitCode}`}): ${firstLine(seen.stderr, /sanitizer|error/i)}`;
  return `O sanitizer "${sanitizer}" não foi confirmado pelo defeito de controle com ${toolchain}: ${why}. Sem essa confirmação, nada foi executado.`;
}
