/**
 * Validação de uma revisão — pura, sem rede, disco ou React. Quatro camadas:
 *  1. forma (os mesmos combinadores do pacote; chave desconhecida é erro);
 *  2. conflito: o que a revisão substitui precisa ser o que ela diz ter visto (`expects`);
 *  3. preservação: nada que o progresso, os rascunhos, as figuras ou os laboratórios do aluno usam desaparece ou muda de
 *     significado;
 *  4. o portão estrutural da aula (o mesmo de `content.test.ts`) sobre o resultado.
 */
import type { Lesson, Question } from '../schema.ts';
import type { PackageLesson } from '../packages/format.ts';
import { lessonIssues, type ValidationContext } from '../packages/validate.ts';
import {
  anyStr, arr, blockVariants, bool, challenge, either, err, exercise, flashcard, glossaryTerm, kebab, LAYERS, literal, mistake, num, obj, oneOf, opt, pattern, prerequisite,
  question, record, reference, SECTION_KINDS, semver, str, union, unrealTask, warn, type Issue,
} from '../packages/shape.ts';
import { KEBAB } from '../packages/format.ts';
import { applyRevision, figureRefs, RevisionApplyError, type Materialize } from './apply.ts';
import { FIELD_TARGETS, ITEM_COLLECTIONS, REVISION_FORMAT, REVISION_VERSION, type ContentRevision, type LessonRevision } from './format.ts';
import { canonical, fingerprint, lessonView, targetsOf, type Digest, type LessonView } from './view.ts';

/* ------------------------------------------------------------------ */
/* Forma                                                               */
/* ------------------------------------------------------------------ */

const keepFigure = obj({ type: literal('figure'), keep: pattern(/^[A-Za-z0-9_-]+#[1-9]\d*$/, '<seção>#<n>'), caption: opt(str), simplified: opt(str), wide: opt(bool) });
const newFigure = obj({ type: literal('figure'), ...blockVariants.figure });
const { figure: _figure, ...plainVariants } = blockVariants;
const plainBlock = union('type', plainVariants);
const revisionBlock = either('keep', keepFigure, either('figure', newFigure, plainBlock));

const section = obj({ id: str, title: str, kind: oneOf(...SECTION_KINDS), blocks: arr(revisionBlock), after: opt(str) });

const lessonRevision = obj({
  lessonId: str,
  reason: str,
  expects: record(/^[A-Za-z]+(\/[A-Za-z0-9_-]+)?$/, 'um alvo (campo ou coleção/id)', pattern(/^[0-9a-f]{16}$/, 'um hash de 16 dígitos hexadecimais')),
  subtitle: opt(str),
  duration: opt(num),
  layers: opt(arr(oneOf(...LAYERS))),
  objectives: opt(arr(str)),
  prerequisites: opt(arr(prerequisite)),
  mistakes: opt(arr(mistake)),
  summary: opt(arr(str)),
  references: opt(arr(reference)),
  sections: opt(arr(section)),
  sectionOrder: opt(arr(str)),
  comprehension: opt(arr(question)),
  mastery: opt(arr(question)),
  exercises: opt(arr(exercise)),
  unrealTasks: opt(arr(unrealTask)),
  challenges: opt(arr(challenge)),
  flashcards: opt(arr(flashcard)),
  glossary: opt(arr(glossaryTerm)),
});

export const revisionShape = obj({
  format: literal(REVISION_FORMAT),
  version: literal(REVISION_VERSION),
  id: kebab,
  release: semver,
  title: str,
  summary: str,
  authors: arr(str),
  lessons: arr(lessonRevision),
  examples: opt(arr(obj({ lessonId: str, title: str, code: str, stdin: opt(anyStr), stdout: anyStr }))),
});

export function shapeIssues(raw: unknown): Issue[] {
  const issues: Issue[] = [];
  revisionShape(raw, '$', issues);
  return issues;
}

/* ------------------------------------------------------------------ */
/* Sentido                                                             */
/* ------------------------------------------------------------------ */

export interface RevisionContext {
  /** Aulas escritas em TypeScript: só elas são revisáveis. */
  authored: Map<string, Lesson>;
  /** Estado sobre o qual esta revisão se aplica (aula escrita + revisões anteriores a ela). */
  before: Map<string, Lesson>;
  platform: ValidationContext;
  /** Termo do glossário → aula que o define hoje. */
  termLesson: Map<string, string>;
  digest: Digest;
  materialize: Materialize;
}

export interface Change {
  lessonId: string;
  target: string;
  op: 'add' | 'update';
}

export interface Evaluation {
  issues: Issue[];
  /** Aulas depois desta revisão; só as que puderam ser aplicadas. */
  results: Map<string, Lesson>;
  changes: Change[];
}

const unique = (items: string[]) => new Set(items).size === items.length;

/** Alvos que a revisão toca, na forma usada em `expects`. */
function touched(rev: LessonRevision): string[] {
  const out: string[] = [];
  for (const field of FIELD_TARGETS) if (rev[field] !== undefined) out.push(field);
  if (rev.sectionOrder) out.push('sectionOrder');
  for (const s of rev.sections ?? []) out.push(`sections/${s.id}`);
  for (const collection of ITEM_COLLECTIONS) for (const item of (rev[collection] ?? []) as { id: string }[]) out.push(`${collection}/${item.id}`);
  return out;
}

/** Conflitos: cada alvo existente declara o hash do que se está substituindo; alvo novo não declara. */
export function conflictIssues(rev: LessonRevision, view: LessonView, digest: Digest, path: string): { issues: Issue[]; changes: Change[] } {
  const issues: Issue[] = [];
  const changes: Change[] = [];
  const current = targetsOf(view);
  const targets = touched(rev);
  for (const target of new Set(targets.filter((t, i) => targets.indexOf(t) !== i))) err(issues, path, `${target} aparece mais de uma vez`);
  for (const target of targets) {
    const declared = rev.expects[target];
    if (!current.has(target)) {
      changes.push({ lessonId: rev.lessonId, target, op: 'add' });
      if (declared !== undefined) err(issues, `${path}.expects.${target}`, 'CONFLITO: a revisão espera substituir algo que não existe na aula');
      const id = target.slice(target.indexOf('/') + 1);
      if (!KEBAB.test(id)) err(issues, `${path}.${target}`, `id novo "${id}" precisa ser kebab-case: ele passa a ser chave do progresso do aluno`);
      continue;
    }
    const now = fingerprint(current.get(target), digest);
    changes.push({ lessonId: rev.lessonId, target, op: 'update' });
    if (declared === undefined) err(issues, `${path}.expects`, `falta o hash de "${target}", que já existe: declare o que está substituindo (content export)`);
    else if (declared !== now) err(issues, `${path}.expects.${target}`, `CONFLITO: "${target}" mudou desde a exportação (esperado ${declared}, atual ${now}). Exporte de novo e reconcilie.`);
  }
  for (const target of Object.keys(rev.expects)) if (!targets.includes(target)) err(issues, `${path}.expects.${target}`, 'hash declarado para um alvo que a revisão não toca');
  return { issues, changes };
}

const checksOf = (l: Lesson): Question[] => l.sections.flatMap((s) => s.blocks).flatMap((b) => (b.type === 'check' ? [b.question] : []));
const labsOf = (l: Lesson) => l.sections.flatMap((s) => s.blocks).flatMap((b) => (b.type === 'lab' ? [b.labId] : []));

/**
 * O que o aluno já tem continua valendo. `installed` é a aula que ele vê hoje; `next`, a que passaria a ver. As chaves do
 * progresso são ids (seção, questão, exercício, prática, flashcard) e, em práticas e requisitos, posições em lista.
 */
export function preservationIssues(installed: Lesson, next: Lesson, authored: Lesson, path: string): Issue[] {
  const out: Issue[] = [];
  const kept = (label: string, before: { id: string }[], after: { id: string }[]) => {
    const ids = new Set(after.map((x) => x.id));
    for (const x of before) if (!ids.has(x.id)) err(out, path, `${label} "${x.id}" desapareceria: uma revisão nunca remove`);
    if (!unique(after.map((x) => x.id))) err(out, path, `${label}: ids repetidos`);
  };
  kept('a seção', installed.sections, next.sections);
  kept('a verificação rápida', checksOf(installed), checksOf(next));
  kept('a questão de compreensão', installed.comprehension, next.comprehension);
  kept('a questão de domínio', installed.mastery, next.mastery);
  kept('o exercício', installed.exercises, next.exercises);
  kept('a prática de campo', installed.unrealTasks, next.unrealTasks);
  kept('o desafio', installed.challenges, next.challenges);
  kept('o flashcard', installed.flashcards, next.flashcards);
  kept('o termo', installed.glossary, next.glossary);

  for (const [before, after] of [[checksOf(installed), checksOf(next)], [installed.comprehension, next.comprehension]]) {
    for (const q of before) {
      const now = after.find((x) => x.id === q.id);
      if (now && now.kind !== q.kind) err(out, path, `a questão "${q.id}" mudaria de formato (${q.kind} → ${now.kind}): a resposta registrada deixaria de fazer sentido. Mantenha o formato ou crie outra`);
    }
  }

  for (const ex of installed.exercises) {
    const now = next.exercises.find((x) => x.id === ex.id);
    if (!now) continue;
    const same = (field: 'kind' | 'target' | 'requirements' | 'expectedStdout' | 'testCases') => canonical(ex[field]) === canonical(now[field]);
    for (const field of ['kind', 'target', 'requirements', 'expectedStdout', 'testCases'] as const)
      if (!same(field)) err(out, path, `exercício "${ex.id}": \`${field}\` não muda em exercício existente (rascunhos, verificação e autoavaliação dependem dele). Crie um exercício novo`);
  }
  for (const task of installed.unrealTasks) {
    const now = next.unrealTasks.find((x) => x.id === task.id);
    if (!now) continue;
    if ((task.env ?? 'unreal') !== (now.env ?? 'unreal')) err(out, path, `prática "${task.id}": \`env\` não muda`);
    if (canonical(task.evidence) !== canonical(now.evidence))
      err(out, path, `prática "${task.id}": \`evidence\` não muda (as marcas do aluno são por posição). Para pedir outra evidência, crie uma prática nova e marque a antiga como optional`);
  }

  const labsBefore = labsOf(installed).sort().join(',');
  const labsAfter = labsOf(next).sort().join(',');
  if (labsBefore !== labsAfter) err(out, path, `os laboratórios precisam ser os mesmos (hoje: ${labsBefore || 'nenhum'}; na revisão: ${labsAfter || 'nenhum'})`);

  const count = (l: Lesson, render: unknown) => l.sections.flatMap((s) => s.blocks).filter((b) => b.type === 'figure' && b.render === render).length;
  for (const [ref, figure] of figureRefs(authored)) {
    const expected = count(authored, figure.render);
    const found = count(next, figure.render);
    if (found !== expected) err(out, path, `a figura "${ref}" precisa continuar ${expected} vez(es) na aula (ficaria ${found}): use { "type": "figure", "keep": "${ref}" }`);
  }

  const lessonsRequired = (l: Lesson) => l.prerequisites.flatMap((p) => (p.lessonId ? [p.lessonId] : [])).sort().join(',');
  if (lessonsRequired(installed) !== lessonsRequired(next)) err(out, `${path}.prerequisites`, 'as aulas de pré-requisito são do currículo: mude o texto, não os lessonId');
  return out;
}

/** O que o aluno vai perceber. Nada é apagado; o que muda é o que ainda falta fazer. */
export function noticesOf(installed: Lesson, next: Lesson): string[] {
  const out: string[] = [];
  const added = (before: { id: string }[], after: { id: string }[]) => after.filter((x) => !before.some((y) => y.id === x.id)).map((x) => x.id);
  const changed = <T extends { id: string }>(before: T[], after: T[], pick: (x: T) => unknown) =>
    before.filter((x) => {
      const now = after.find((y) => y.id === x.id);
      return now && canonical(pick(x)) !== canonical(pick(now));
    }).map((x) => x.id);
  const say = (ids: string[], text: (list: string) => string) => ids.length && out.push(`${next.id}: ${text(ids.join(', '))}`);

  say(added(installed.sections, next.sections), (l) => `seções novas (${l}): quem tinha a aula como "estudada" precisa percorrê-las para voltar a esse estado`);
  say(added(installed.comprehension, next.comprehension), (l) => `questões de compreensão novas (${l}): "compreendida" volta a depender de respondê-las`);
  say(
    [...added(installed.exercises, next.exercises), ...added(installed.unrealTasks, next.unrealTasks.filter((t) => !t.optional))],
    (l) => `prática nova (${l}): "praticada" volta a depender dela`,
  );
  say(changed(installed.exercises, next.exercises, (e) => e.starter), (l) => `código inicial alterado (${l}): quem tem rascunho salvo continua vendo o rascunho`);
  say(
    [...changed(checksOf(installed), checksOf(next), (q) => q), ...changed(installed.comprehension, next.comprehension, (q) => q)],
    (l) => `questões reescritas (${l}): respostas já registradas continuam contando`,
  );
  say(changed(installed.flashcards, next.flashcards, (f) => f), (l) => `flashcards reescritos (${l}): a agenda de revisão é mantida`);
  return out;
}

/** O portão da aula sobre o resultado, e as regras que dependem do resto da plataforma. */
function gateIssues(next: Lesson, authored: Lesson, ctx: RevisionContext, path: string): Issue[] {
  const out: Issue[] = [];
  const view = lessonView(next, authored) as unknown as PackageLesson;
  const terms = new Set(next.glossary.map((t) => t.id));
  for (const t of next.glossary) {
    const owner = ctx.termLesson.get(t.id);
    if (owner && owner !== next.id) err(out, `${path}.glossary`, `o termo "${t.id}" já é definido pela aula "${owner}": use [[${t.id}]] em vez de redefinir`);
  }
  lessonIssues(
    view,
    path,
    {
      conceptExists: (id) => ctx.platform.concepts.some((c) => c.id === id),
      conceptOwnerLesson: (id) => ctx.platform.concepts.find((c) => c.id === id)?.lessonId,
      ownedConcepts: ctx.platform.concepts.filter((c) => c.lessonId === next.id).map((c) => c.id),
      labExists: (id) => ctx.platform.labOwner.has(id),
      activityExists: (key) => ctx.platform.activities.has(key),
      termExists: (id) => terms.has(id) || (ctx.termLesson.has(id) && ctx.termLesson.get(id) !== next.id),
      stubExists: (id) => ctx.platform.stubs.has(id),
      unrealVersion: ctx.platform.unrealVersion,
    },
    out,
  );
  return out;
}

const programsOf = (l: Lesson): string[] => [
  ...l.sections.flatMap((s) => s.blocks).flatMap((b) => (b.type === 'code' ? [b.code] : b.type === 'compare' ? [b.left.code, b.right.code] : [])),
  ...l.exercises.map((e) => e.solution.code),
];

/** Exemplos: o código declarado precisa ser o que a aula mostra; programa novo sem exemplo declarado vira aviso. */
function exampleIssues(pkg: ContentRevision, ctx: RevisionContext, results: Map<string, Lesson>): Issue[] {
  const out: Issue[] = [];
  const examples = pkg.examples ?? [];
  examples.forEach((x, i) => {
    const lesson = results.get(x.lessonId);
    if (!pkg.lessons.some((l) => l.lessonId === x.lessonId)) return void err(out, `$.examples[${i}].lessonId`, 'o exemplo precisa ser de uma aula desta revisão');
    if (lesson && !programsOf(lesson).some((code) => code.trim() === x.code.trim())) err(out, `$.examples[${i}].code`, 'esse código não aparece em nenhum bloco nem solução da aula revisada');
    if (!x.code.includes('main')) err(out, `$.examples[${i}].code`, 'um exemplo conferido é um programa completo (com main)');
  });
  for (const [id, lesson] of results) {
    const before = ctx.before.get(id);
    if (!before) continue;
    const known = new Set(programsOf(before).map((c) => c.trim()));
    const blocks = lesson.sections.flatMap((s) => s.blocks);
    for (const b of blocks)
      if (b.type === 'code' && b.context === 'cpp-standard' && /\bint\s+main\s*\(/.test(b.code) && !known.has(b.code.trim()) && !examples.some((x) => x.code.trim() === b.code.trim()))
        warn(out, `$.lessons(${id})`, `programa novo sem entrada em \`examples\` ("${b.title ?? b.code.split('\n')[0]}"): a saída que a aula afirmar não será conferida`);
  }
  return out;
}

/**
 * Avalia uma revisão com a forma já conferida contra o estado em que ela se aplica: conflitos, aplicação, preservação
 * (em relação a esse estado) e portão.
 */
export function evaluateRevision(pkg: ContentRevision, ctx: RevisionContext): Evaluation {
  const issues: Issue[] = [];
  const results = new Map<string, Lesson>();
  const changes: Change[] = [];
  if (!pkg.authors.length) err(issues, '$.authors', 'registre ao menos um autor');
  if (!pkg.lessons.length) err(issues, '$.lessons', 'uma revisão sem aulas não tem o que fazer');
  if (!unique(pkg.lessons.map((l) => l.lessonId))) err(issues, '$.lessons', 'cada aula aparece uma vez por revisão');

  pkg.lessons.forEach((rev, i) => {
    const path = `$.lessons[${i}]`;
    const authored = ctx.authored.get(rev.lessonId);
    const before = ctx.before.get(rev.lessonId);
    if (!authored || !before) return void err(issues, `${path}.lessonId`, `"${rev.lessonId}" não é uma aula escrita em TypeScript (aula de pacote é atualizada por uma release do pacote; aula planejada, por um pacote)`);
    if (rev.reason.trim().length < 15) err(issues, `${path}.reason`, 'explique o motivo da revisão');
    if (!touched(rev).length) err(issues, path, 'a revisão não muda nada nesta aula');
    for (const s of rev.sections ?? []) {
      const exists = before.sections.some((x) => x.id === s.id);
      if (exists && s.after !== undefined) err(issues, `${path}.sections(${s.id}).after`, '"after" é só de seção nova; para mover, use sectionOrder');
    }
    const conflicts = conflictIssues(rev, lessonView(before, authored), ctx.digest, path);
    issues.push(...conflicts.issues);
    changes.push(...conflicts.changes);
    for (const collection of ITEM_COLLECTIONS) {
      const ids = ((rev[collection] ?? []) as { id: string }[]).map((x) => x.id);
      if (!unique(ids)) err(issues, `${path}.${collection}`, 'ids repetidos');
    }
    let next: Lesson;
    try {
      next = applyRevision(before, authored, rev, ctx.materialize);
    } catch (e) {
      if (!(e instanceof RevisionApplyError)) throw e;
      return void err(issues, path, e.message);
    }
    results.set(rev.lessonId, next);
    issues.push(...preservationIssues(before, next, authored, path));
    issues.push(...gateIssues(next, authored, ctx, path));
  });
  issues.push(...exampleIssues(pkg, ctx, results));
  return { issues, results, changes };
}
