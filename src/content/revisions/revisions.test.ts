import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { allStubs } from '@/content/curriculum';
import { concepts } from '@/content/concepts';
import { authoredLessons, lessons } from '@/content/lessons';
import { activities } from '@/content/activities';
import { baseline } from '@/content/baseline';
import { labs } from '@/labs/registry';
import { interviewQuestions } from '@/content/career';
import { contextFrom } from '@/content/packages/context';
import { installedPackages } from '@/content/packages/installed';
import { figureComponent, materializeLesson } from '@/content/packages/materialize';
import { schemas } from '../../../cli/content/schema.ts';
import { applyRevision, composeRevisions, figureRefs } from './apply';
import { lessonBrief } from './brief';
import { emptyRevisionLock, ITEM_COLLECTIONS, type ContentRevision, type LessonRevision, type RevisionLock } from './format';
import { installedRevisions } from './revised';
import { chainIssues, planRevert, planRevision, type RevisionPlatform } from './plan';
import { canonical, fingerprints, lessonView } from './view';

const digest = (text: string) => createHash('sha256').update(text).digest('hex');
const sha = (x: unknown) => digest(JSON.stringify(x));
const NOW = '2026-12-04T12:00:00.000Z';

const packaged = installedPackages.flatMap((p) => p.lessons.map(materializeLesson));
const ctx = contextFrom({ stubs: allStubs, lessons, concepts, labs, activities, interview: interviewQuestions, packages: installedPackages, unrealVersion: baseline.unreal.version });

function platformWith(installed: ContentRevision[]): RevisionPlatform {
  return { authored: authoredLessons, lessons: [...composeRevisions(authoredLessons, installed, figureComponent).lessons, ...packaged], installed, ctx, digest, materialize: figureComponent };
}
const clean = platformWith([]);

const DEMO = JSON.parse(readFileSync('examples/content/cpp-copy-move.cerne-revision.json', 'utf8')) as ContentRevision;
const authoredOf = (id: string) => authoredLessons.find((l) => l.id === id)!;
const LESSON = 'cpp-copy-move';
const hashes = fingerprints(lessonView(authoredOf(LESSON), authoredOf(LESSON)), digest);
const view = () => structuredClone(lessonView(authoredOf(LESSON), authoredOf(LESSON)) as unknown) as ReturnType<typeof lessonView>;

/** Revisão mínima de uma aula: os alvos substituídos recebem o hash atual automaticamente. */
function revision(change: Omit<LessonRevision, 'lessonId' | 'reason' | 'expects'>, extra: Partial<ContentRevision> = {}, expects?: Record<string, string>): ContentRevision {
  const targets = [
    ...Object.keys(change).filter((k) => !['sections', ...ITEM_COLLECTIONS].includes(k)),
    ...(change.sections ?? []).map((s) => `sections/${s.id}`),
    ...ITEM_COLLECTIONS.flatMap((c) => ((change[c] ?? []) as { id: string }[]).map((x) => `${c}/${x.id}`)),
  ];
  return {
    format: 'cerne-content-revision',
    version: 1,
    id: 'teste',
    release: '1.0.0',
    title: 'Revisão de teste',
    summary: 'Usada pelos testes.',
    authors: ['teste'],
    lessons: [{ lessonId: LESSON, reason: 'Revisão usada pelos testes automáticos.', expects: expects ?? Object.fromEntries(targets.filter((t) => hashes[t]).map((t) => [t, hashes[t]])), ...change }],
    ...extra,
  };
}

const plan = (pkg: unknown, lock: RevisionLock = emptyRevisionLock(), platform = clean) => planRevision(pkg, sha(pkg), lock, platform, NOW);
const messages = (pkg: unknown, lock?: RevisionLock, platform?: RevisionPlatform) => {
  const p = plan(pkg, lock, platform);
  return [...p.reasons, ...p.issues.filter((i) => i.severity === 'error').map((i) => i.message)].join('\n');
};
const newFlashcard = (id: string) => ({ id, front: 'Pergunta de teste?', back: 'Resposta.', concepts: ['cpp-copy-move-c1'] });

describe('revisões instaladas', () => {
  it('se aplicam às aulas escritas em TypeScript sem conflito (uma edição no .ts que conflite reprova aqui)', () => {
    expect(composeRevisions(authoredLessons, installedRevisions, figureComponent).problems).toEqual([]);
    expect(chainIssues(platformWith(installedRevisions), installedRevisions)).toEqual([]);
  });
});

describe('toda aula escrita em TypeScript pode ser revisada', () => {
  it.each(authoredLessons.map((l) => [l.id, l] as const))('%s: exportar e devolver as mesmas seções não muda nada', (id, authored) => {
    const before = lessonView(authored, authored);
    const expects = Object.fromEntries(Object.entries(fingerprints(before, digest)).filter(([k]) => k.startsWith('sections/')));
    const identity: ContentRevision = { ...revision({}), lessons: [{ lessonId: id, reason: 'Ida e volta de todas as seções.', expects, sections: JSON.parse(JSON.stringify(before.sections)) }] };
    const result = plan(identity);
    expect(result.issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect(result.action).toBe('install');
    const next = result.results.get(id)!;
    expect(canonical(lessonView(next, authored))).toBe(canonical(before));
    // Figuras e laboratórios são os mesmos componentes, não cópias.
    const renders = (l: typeof authored) => l.sections.flatMap((s) => s.blocks).flatMap((b) => (b.type === 'figure' ? [b.render] : []));
    expect(renders(next)).toEqual(renders(authored));
  });
});

describe('revisão de demonstração', () => {
  const result = plan(DEMO);

  it('é válida contra a plataforma real e preserva o que o aluno tem', () => {
    expect(result.issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect(result.action).toBe('install');
    const before = authoredOf(LESSON);
    const after = result.results.get(LESSON)!;
    for (const key of ['sections', 'comprehension', 'mastery', 'exercises', 'unrealTasks', 'challenges', 'flashcards', 'glossary'] as const) {
      const ids = (after[key] as { id: string }[]).map((x) => x.id);
      for (const item of before[key] as { id: string }[]) expect(ids, `${key}/${item.id}`).toContain(item.id);
    }
    const figure = figureRefs(before).get('model#1')!;
    expect(after.sections.flatMap((s) => s.blocks).some((b) => b.type === 'figure' && b.render === figure.render)).toBe(true);
    expect(result.notices.join(' ')).toContain('seções novas (debug)');
  });

  it('o arquivo publicado é o que a fonte gera', async () => {
    const source = readFileSync('examples/content/cpp-copy-move.source.mjs', 'utf8');
    for (const lesson of DEMO.lessons) for (const [target, hash] of Object.entries(lesson.expects)) expect(source, target).toContain(hash);
  });
});

describe('conflitos', () => {
  it('hash diferente é conflito, e diz o atual', () => {
    expect(messages(revision({ subtitle: 'Outro.' }, {}, { subtitle: '0000000000000000' }))).toContain(`CONFLITO: "subtitle" mudou desde a exportação (esperado 0000000000000000, atual ${hashes.subtitle})`);
  });
  it('substituir sem declarar o hash é recusado', () => {
    expect(messages(revision({ subtitle: 'Outro.' }, {}, {}))).toContain('falta o hash de "subtitle"');
  });
  it('hash de alvo não tocado, ou de algo que não existe, é recusado', () => {
    expect(messages(revision({ subtitle: 'Outro.' }, {}, { subtitle: hashes.subtitle, duration: hashes.duration }))).toContain('alvo que a revisão não toca');
    expect(messages(revision({ flashcards: [newFlashcard('f-novo')] }, {}, { 'flashcards/f-novo': hashes.duration }))).toContain('espera substituir algo que não existe');
  });
  it('depois que a aula muda, a mesma revisão deixa de se aplicar', () => {
    const edited = authoredLessons.map((l) => (l.id === LESSON ? { ...l, summary: [...l.summary, 'Linha nova no .ts.'] } : l));
    expect(messages(DEMO, emptyRevisionLock(), { ...clean, authored: edited })).toContain('CONFLITO: "summary"');
  });
  it('só aulas escritas em TypeScript são revisáveis', () => {
    const other = revision({ subtitle: 'x' });
    other.lessons[0].lessonId = 'math-vectors';
    expect(messages(other)).toContain('não é uma aula escrita em TypeScript');
  });
  it('chave desconhecida é erro: nada passa escondido', () => {
    expect(messages({ ...revision({ subtitle: 'x' }), removals: [] })).toContain('chave desconhecida');
    expect(messages({ ...revision({ subtitle: 'x' }), constructor: 'x' })).toContain('chave desconhecida');
    expect(messages(revision({ sections: [{ id: 'deep', title: 'x', kind: 'deep', blocks: [{ type: 'toString' } as never] }] }))).toContain('deveria ser um de');
  });
});

describe('preservação', () => {
  const section = (id: string) => view().sections.find((s) => s.id === id)!;

  it('uma seção não pode perder a figura, nem duplicá-la', () => {
    const model = section('model');
    expect(messages(revision({ sections: [{ ...model, blocks: model.blocks.filter((b) => b.type !== 'figure') }] }))).toContain('a figura "model#1" precisa continuar 1 vez(es)');
    const figure = model.blocks.find((b) => b.type === 'figure')!;
    expect(messages(revision({ sections: [{ ...model, blocks: [...model.blocks, figure] }] }))).toContain('ficaria 2');
    expect(messages(revision({ sections: [{ ...model, blocks: [{ type: 'figure', keep: 'model#7' }] }] }))).toContain('figura "model#7" não existe');
  });
  it('o laboratório da aula continua', () => {
    expect(messages(revision({ sections: [{ ...section('lab'), blocks: [{ type: 'p', text: 'Sem laboratório.' }] }] }))).toContain('os laboratórios precisam ser os mesmos');
  });
  it('exercício existente não muda requisitos nem casos; comentários do starter podem mudar', () => {
    const ex = view().exercises.find((e) => e.id === 'ex-copy-inventory')!;
    expect(messages(revision({ exercises: [{ ...ex, requirements: [...ex.requirements, 'Mais um.'] }] }))).toContain('`requirements` não muda');
    expect(messages(revision({ exercises: [{ ...ex, testCases: ex.testCases!.slice(0, 2) }] }))).toContain('`testCases` não muda');
    const ok = plan(revision({ exercises: [{ ...ex, starter: `// Observe a declaração de b.\n${ex.starter}` }] }));
    expect(ok.action).toBe('install');
    expect(ok.notices.join(' ')).toContain('quem tem rascunho salvo continua vendo o rascunho');
  });
  it('evidências de uma prática são marcadas por posição: não mudam', () => {
    const task = view().unrealTasks.find((t) => t.id === 'field-unreal')!;
    expect(messages(revision({ unrealTasks: [{ ...task, evidence: [...task.evidence].reverse() }] }))).toContain('`evidence` não muda');
  });
  it('uma questão de compreensão não muda de formato', () => {
    const q = view().comprehension[0];
    expect(messages(revision({ comprehension: [{ id: q.id, concepts: q.concepts, skill: 'trace', kind: 'predict', prompt: q.prompt, explanation: q.explanation, accept: ['x'] }] }))).toContain('mudaria de formato');
  });
  it('id novo é kebab-case: vira chave do progresso', () => {
    expect(messages(revision({ flashcards: [newFlashcard('Novo/Id')] }))).toContain('precisa ser kebab-case');
  });
  it('o portão da aula vale sobre o resultado', () => {
    expect(messages(revision({ references: [] }))).toContain('referências: 0, o mínimo é 5');
    expect(messages(revision({ summary: ['a', 'b', 'c', 'd', 'e [[termo-que-nao-existe]]'] }))).toContain('[[termo-que-nao-existe]]');
  });
  it('não redefine termo de outra aula', () => {
    expect(messages(revision({ glossary: [{ id: 'raii', term: 'RAII', definition: 'Uma definição repetida de outra aula, longa o bastante.' }] }))).toContain('já é definido pela aula');
  });
});

describe('plano: idempotência, releases, cadeia e retirada', () => {
  const first = revision({ flashcards: [newFlashcard('f-um')] }, { id: 'primeira' });
  const installed = plan(first);
  const lock = installed.lockAfter;
  const platform = platformWith([first]);

  it('a mesma release com o mesmo conteúdo não muda nada', () => {
    expect(planRevision(first, sha(first), lock, platform, NOW).action).toBe('unchanged');
  });
  it('mesma release com outro conteúdo, ou release menor, é recusada', () => {
    expect(messages({ ...first, title: 'Outro título' }, lock, platform)).toContain('OUTRO conteúdo');
    expect(messages({ ...first, release: '0.9.0' }, lock, platform)).toContain('é mais nova que 0.9.0');
  });
  it('uma release nova é avaliada sem a anterior e não pode deixar de trazer o que ela acrescentou', () => {
    const more = { ...revision({ flashcards: [newFlashcard('f-um'), newFlashcard('f-dois')] }, { id: 'primeira' }), release: '1.1.0' };
    const update = plan(more, lock, platform);
    expect(update.action).toBe('update');
    expect(update.lockAfter.revisions.map((r) => `${r.id}@${r.release}`)).toEqual(['primeira@1.1.0']);
    const fewer = { ...revision({ flashcards: [newFlashcard('f-outro')] }, { id: 'primeira' }), release: '1.1.0' };
    expect(messages(fewer, lock, platform)).toContain('o flashcard "f-um" desapareceria');
  });
  it('uma segunda revisão declara o estado deixado pela primeira, e prende a retirada dela', () => {
    const state = composeRevisions(authoredLessons, [first], figureComponent).lessons.find((l) => l.id === LESSON)!;
    const after = fingerprints(lessonView(state, authoredOf(LESSON)), digest);
    const second = revision({ flashcards: [{ ...newFlashcard('f-um'), back: 'Resposta corrigida.' }] }, { id: 'segunda' }, { 'flashcards/f-um': after['flashcards/f-um'] });
    const two = plan(second, lock, platform);
    expect(two.action).toBe('install');
    const both = platformWith([first, second]);
    expect(planRevert('primeira', two.lockAfter, both).reasons.join(' ')).toContain('dependem desta');
    const back = planRevert('segunda', two.lockAfter, both);
    expect(back.action).toBe('revert');
    expect(back.lockAfter.revisions.map((r) => r.id)).toEqual(['primeira']);
  });
  it('retirar avisa o que deixa de aparecer, sem apagar nada do aluno', () => {
    const back = planRevert('primeira', lock, platform);
    expect(back.notices.join(' ')).toContain('deixam de aparecer f-um');
    expect(back.notices.join(' ')).toContain('continuam no navegador');
    expect(planRevert('nenhuma', lock, platform).action).toBe('refused');
  });
  it('aplicar não altera a aula original', () => {
    const before = canonical(lessonView(authoredOf(LESSON), authoredOf(LESSON)));
    applyRevision(authoredOf(LESSON), authoredOf(LESSON), DEMO.lessons[0], figureComponent);
    expect(canonical(lessonView(authoredOf(LESSON), authoredOf(LESSON)))).toBe(before);
  });
});

describe('figura declarativa acrescentada por revisão', () => {
  const figure = { type: 'figure' as const, figure: { kind: 'trace' as const, title: 'Passos', steps: [['a', 'b']] as [string, string][] }, caption: 'Uma figura declarativa criada por uma revisão.', simplified: 'Só dois estados.' };
  const deep = view().sections.find((s) => s.id === 'deep')!;
  const first = revision({ sections: [{ ...deep, blocks: [...deep.blocks, figure] }] }, { id: 'com-figura' });

  it('é exportada como especificação e volta a ser aceita por outra revisão', () => {
    expect(plan(first).action).toBe('install');
    const state = composeRevisions(authoredLessons, [first], figureComponent).lessons.find((l) => l.id === LESSON)!;
    const exported = lessonView(state, authoredOf(LESSON));
    const section = exported.sections.find((s) => s.id === 'deep')!;
    expect(section.blocks.at(-1)).toEqual(figure);
    const hash = fingerprints(exported, digest)['sections/deep'];
    const second = revision({ sections: [JSON.parse(JSON.stringify(section))] }, { id: 'depois' }, { 'sections/deep': hash });
    expect(plan(second, plan(first).lockAfter, platformWith([first])).action).toBe('install');
  });
});

describe('exportação e esquema', () => {
  it('o dossiê traz a aula como dados, os hashes e o que a rubrica aponta', () => {
    const lesson = authoredOf(LESSON);
    const brief = lessonBrief({ lesson, authored: lesson, lessons, concepts, stubs: allStubs, labs, activities, baseline: { unreal: '5.8', cpp: 'C++20', verifiedOn: '2026-12-03' }, revisedBy: [], digest });
    expect(brief.expects).toEqual(hashes);
    expect(JSON.parse(JSON.stringify(brief.lesson)).sections.flatMap((s: { blocks: { keep?: string }[] }) => s.blocks).some((b: { keep?: string }) => b.keep === 'model#1')).toBe(true);
    expect(brief.structuralAudit.findings.join(' ')).toContain('verificacao');
    expect(brief.glossaryElsewhere.some((t) => t.startsWith('raii '))).toBe(true);
  });
  it('o hash não depende da ordem das chaves', () => {
    expect(canonical({ b: 1, a: [2, { d: undefined, c: 3 }] })).toBe('{"a":[2,{"c":3}],"b":1}');
  });
  it('os esquemas publicados em docs/editorial são os que o código gera (`content schema`)', () => {
    for (const [name, text] of Object.entries(schemas())) expect(readFileSync(`docs/editorial/${name}`, 'utf8'), name).toBe(text);
  });
});
