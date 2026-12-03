import { Badge } from '@/ui/primitives';
import { PROVENANCE } from '../provenance';
import type { Provenance } from '../types';

export function ProvenanceTag({ kind }: { kind: Provenance }) {
  const p = PROVENANCE[kind];
  return (
    <span title={p.help} data-provenance={kind}>
      <Badge tone={p.tone}>{p.label}</Badge>
    </span>
  );
}
