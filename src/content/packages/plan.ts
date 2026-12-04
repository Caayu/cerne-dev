/**
 * Plano de importação — puro. Decide, a partir do que está instalado (lock) e do pacote já validado, o que um import
 * faria. O dry-run mostra este plano; o import o executa.
 *
 * Regras:
 *  - mesma release e mesmo conteúdo (SHA-256): nada a fazer (idempotente);
 *  - mesma release com outro conteúdo: recusado (uma release publicada não muda);
 *  - release menor que a instalada: recusado (sem rebaixamento silencioso);
 *  - o que a release anterior instalou e esta não traz precisa estar em `removals`; remover o que o pacote não instalou
 *    é recusado;
 *  - um conceito removido não pode continuar sendo exigido por outro conceito instalado.
 */
import { compareRelease, type ContentPackage, type InstalledEntry, type PackageLock, type RemovalKind } from './format.ts';

export type PlanAction = 'install' | 'update' | 'unchanged' | 'refused';

export interface Change {
  kind: RemovalKind;
  id: string;
  op: 'add' | 'update' | 'remove';
  reason?: string;
}

export interface ImportPlan {
  action: PlanAction;
  packageId: string;
  from?: string;
  to: string;
  reasons: string[];
  changes: Change[];
  /** O que o aluno perde de vista: progresso fica no navegador, mas a aula some da plataforma. */
  notices: string[];
  lockAfter: PackageLock;
}

export interface ConceptRef {
  id: string;
  requires: string[];
  owner: string;
}

export function planImport(pkg: ContentPackage, sha256: string, lock: PackageLock, concepts: ConceptRef[], now: string): ImportPlan {
  const current = lock.packages.find((p) => p.id === pkg.id);
  const base = { packageId: pkg.id, from: current?.release, to: pkg.release };
  const refuse = (...reasons: string[]): ImportPlan => ({ ...base, action: 'refused', reasons, changes: [], notices: [], lockAfter: lock });

  if (current) {
    const order = compareRelease(pkg.release, current.release);
    if (order === 0 && current.sha256 === sha256) return { ...base, action: 'unchanged', reasons: [`${pkg.id}@${pkg.release} já está instalado com este mesmo conteúdo.`], changes: [], notices: [], lockAfter: lock };
    if (order === 0) return refuse(`${pkg.id}@${pkg.release} já está instalado com OUTRO conteúdo. Uma release publicada não muda: aumente a versão.`);
    if (order < 0) return refuse(`A release instalada (${current.release}) é mais nova que ${pkg.release}. Rebaixar exige remover o pacote explicitamente.`);
  }

  const reasons: string[] = [];
  const changes: Change[] = [];
  const notices: string[] = [];
  const before = {
    lesson: new Set(current?.lessons ?? []),
    concept: new Set(current?.concepts ?? []),
    lab: new Set(current?.labs ?? []),
  };
  const after = {
    lesson: pkg.lessons.map((l) => l.id),
    concept: pkg.concepts.map((c) => c.id),
    lab: pkg.labs.map((l) => l.id),
  };
  for (const kind of ['lesson', 'concept', 'lab'] as const) {
    for (const id of after[kind]) changes.push({ kind, id, op: before[kind].has(id) ? 'update' : 'add' });
    const removals = new Map(pkg.removals.filter((r) => r.kind === kind).map((r) => [r.id, r.reason]));
    for (const id of before[kind]) {
      if (after[kind].includes(id)) continue;
      const reason = removals.get(id);
      if (reason === undefined) reasons.push(`A release ${pkg.release} deixa de trazer ${kind === 'lesson' ? 'a aula' : kind === 'concept' ? 'o conceito' : 'o laboratório'} "${id}" sem declará-lo em removals. Nada é removido por omissão.`);
      else {
        changes.push({ kind, id, op: 'remove', reason });
        if (kind === 'lesson') notices.push(`A aula "${id}" deixa de aparecer. O progresso do aluno nela continua no navegador (IndexedDB) e no backup; nada é apagado.`);
      }
    }
    for (const [id] of removals) if (!before[kind].has(id)) reasons.push(`"${id}" está em removals, mas não foi instalado por ${pkg.id}: um pacote só remove o que ele mesmo instalou.`);
  }

  // Um conceito removido não pode ficar exigido por outro que continua instalado.
  const removedConcepts = new Set(changes.filter((c) => c.kind === 'concept' && c.op === 'remove').map((c) => c.id));
  const remaining = [...concepts.filter((c) => c.owner !== pkg.id), ...pkg.concepts.map((c) => ({ id: c.id, requires: c.requires, owner: pkg.id }))];
  for (const c of remaining) for (const r of c.requires) if (removedConcepts.has(r)) reasons.push(`O conceito "${r}" seria removido, mas "${c.id}" (${c.owner}) ainda o exige.`);

  if (reasons.length) return refuse(...reasons);

  const entry: InstalledEntry = { id: pkg.id, release: pkg.release, sha256, lessons: after.lesson, concepts: after.concept, labs: after.lab, importedAt: now };
  const others = lock.packages.filter((p) => p.id !== pkg.id);
  return {
    ...base,
    action: current ? 'update' : 'install',
    reasons: [],
    changes,
    notices,
    lockAfter: { ...lock, packages: [...others, entry].sort((a, b) => a.id.localeCompare(b.id)) },
  };
}

/** Lock coerente: ids únicos, nada instalado por dois pacotes. */
export function lockIssues(lock: PackageLock): string[] {
  const out: string[] = [];
  const seen = new Map<string, string>();
  const ids = new Set<string>();
  for (const p of lock.packages) {
    if (ids.has(p.id)) out.push(`pacote "${p.id}" repetido no lock`);
    ids.add(p.id);
    for (const [kind, list] of [['aula', p.lessons], ['conceito', p.concepts], ['laboratório', p.labs]] as const)
      for (const id of list) {
        const key = `${kind}:${id}`;
        if (seen.has(key)) out.push(`${kind} "${id}" instalado por "${seen.get(key)}" e por "${p.id}"`);
        seen.set(key, p.id);
      }
  }
  return out;
}
