import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { allStubs } from '../curriculum';
import { concepts } from '../concepts';
import { lessons } from '../lessons';
import { activities } from '../activities';
import { baseline } from '../baseline';
import { labs } from '@/labs/registry';
import { interviewQuestions } from '../career';
import { installedPackages } from './installed';
import { contextFrom, type PlatformRegistries } from './context';
import { emptyLock, type ContentPackage } from './format';
import { figureComponent, materializeLesson } from './materialize';
import { lockIssues, planImport } from './plan';
import { coverage, inventory } from './report';
import { validatePackage } from './validate';

const DEMO = 'examples/content/math-vectors-demo.cerne-package.json';
const demo = (): ContentPackage => JSON.parse(readFileSync(DEMO, 'utf8'));
const registries: PlatformRegistries = { stubs: allStubs, lessons, concepts, labs, activities, interview: interviewQuestions, packages: installedPackages, unrealVersion: baseline.unreal.version };
const ctx = contextFrom(registries);
const errors = (pkg: unknown) => validatePackage(pkg, ctx).issues.filter((i) => i.severity === 'error');
const has = (pkg: unknown, text: string) => errors(pkg).some((i) => `${i.path}: ${i.message}`.includes(text));

describe('pacote de demonstração', () => {
  it('é válido contra a plataforma real, sem erros nem avisos editoriais', () => {
    expect(validatePackage(demo(), ctx).issues).toEqual([]);
  });

  it('produz uma aula planejada do currículo que não é escrita em TypeScript (instalada ou não)', () => {
    expect(allStubs.some((s) => s.id === 'math-vectors')).toBe(true);
    expect(ctx.lessonOwner.get('math-vectors') ?? 'math-vectors-demo').toBe('math-vectors-demo');
  });
});

describe('validação: forma', () => {
  it('recusa formato, versão, id e release inválidos', () => {
    expect(has({ ...demo(), format: 'outro' }, '$.format')).toBe(true);
    expect(has({ ...demo(), version: 2 }, '$.version')).toBe(true);
    expect(has({ ...demo(), id: 'Com Espaço' }, '$.id')).toBe(true);
    expect(has({ ...demo(), release: '1.0' }, '$.release')).toBe(true);
    expect(has('texto', '$')).toBe(true);
  });

  it('chave desconhecida é erro em qualquer nível: nada passa escondido', () => {
    expect(has({ ...demo(), extra: 1 }, '$.extra: chave desconhecida')).toBe(true);
    const pkg = demo();
    (pkg.lessons[0].sections[2].blocks[2] as unknown as Record<string, unknown>).render = 'function () {}';
    expect(has(pkg, 'render: chave desconhecida')).toBe(true);
  });

  it('um bloco de tipo desconhecido é recusado', () => {
    const pkg = demo();
    (pkg.lessons[0].sections[0].blocks as unknown[]).push({ type: 'script', src: 'x.js' });
    expect(has(pkg, '.type: deveria ser um de')).toBe(true);
  });

  it('tipos errados são apontados pelo caminho', () => {
    const pkg = demo() as unknown as { lessons: { duration: unknown }[] };
    pkg.lessons[0].duration = '75';
    expect(has(pkg, '$.lessons[0].duration: deveria ser um número')).toBe(true);
  });
});

describe('validação: sentido', () => {
  it('nunca sobrescreve uma aula escrita em TypeScript', () => {
    const pkg = demo();
    pkg.lessons[0].id = 'cpp-build-pipeline';
    expect(has(pkg, 'é uma aula escrita em TypeScript')).toBe(true);
  });

  it('só produz aulas do currículo, com área, título e nível do currículo', () => {
    const pkg = demo();
    pkg.lessons[0].id = 'aula-inventada';
    expect(has(pkg, 'não está no currículo')).toBe(true);
    const other = demo();
    other.lessons[0].title = 'Outro título';
    expect(has(other, 'o currículo diz "Vetores, dot e cross"')).toBe(true);
  });

  it('recusa aula cujo pré-requisito do currículo ainda não está produzido', () => {
    const pkg = demo();
    const stub = allStubs.find((s) => s.id === 'math-coordinate-spaces')!;
    Object.assign(pkg.lessons[0], { id: stub.id, title: stub.title, tier: stub.tier });
    expect(has(pkg, 'o pré-requisito "math-vectors" do currículo ainda não está produzido')).toBe(true);
  });

  it('conceitos: novos, das aulas do pacote, em ordem', () => {
    const taken = demo();
    taken.concepts[0].id = 'pointers';
    expect(has(taken, 'o conceito "pointers" já existe')).toBe(true);
    const order = demo();
    order.concepts.reverse();
    expect(has(order, 'não foi definido antes')).toBe(true);
    const foreign = demo();
    foreign.concepts[0].lessonId = 'cpp-build-pipeline';
    expect(has(foreign, 'só cria conceitos das próprias aulas')).toBe(true);
  });

  it('laboratórios, termos e atividades: sem colisão e só referências existentes', () => {
    const lab = demo();
    lab.labs[0].id = 'bit-inspector';
    expect(has(lab, 'o laboratório "bit-inspector" já existe')).toBe(true);
    const term = demo();
    term.lessons[0].glossary[0].id = getAnyTerm();
    expect(has(term, `o termo "${getAnyTerm()}" já existe`)).toBe(true);
    const act = demo();
    const block = act.lessons[0].sections[3].blocks.find((b) => b.type === 'activity')!;
    Object.assign(block, { id: 'nao-existe' });
    expect(has(act, 'atividade inexistente "workbench:nao-existe"')).toBe(true);
  });

  it('toda aula do pacote tem pergunta de entrevista, nas regras do banco de carreira', () => {
    const none = demo();
    none.interview = [];
    expect(has(none, 'precisa de ao menos uma pergunta de entrevista')).toBe(true);
    const short = demo();
    short.interview[0].modelAnswer = 'curta';
    expect(has(short, 'resposta de referência com mais de 200 caracteres')).toBe(true);
    const taken = demo();
    taken.interview[0].id = interviewQuestions[0].id;
    expect(has(taken, `a pergunta "${interviewQuestions[0].id}" já existe`)).toBe(true);
  });

  it('aplica o portão estrutural de content.test.ts', () => {
    const pkg = demo();
    pkg.lessons[0].mastery = pkg.lessons[0].mastery.slice(0, 7);
    expect(has(pkg, 'questões de domínio: 7, o mínimo é 8')).toBe(true);
    const first = demo();
    first.lessons[0].sections.reverse();
    expect(has(first, 'a aula começa pelo problema')).toBe(true);
    const ex = demo();
    delete ex.lessons[0].exercises[0].expectedStdout;
    expect(has(ex, 'exercício cpp precisa de saída esperada')).toBe(true);
  });

  it('avisos editoriais não bloqueiam', () => {
    const pkg = demo();
    const fig = pkg.lessons[0].sections[2].blocks.find((b) => b.type === 'figure')!;
    delete (fig as { simplified?: string }).simplified;
    pkg.lessons[0].references[0].url = 'https://dev.epicgames.com/documentation/en-us/unreal-engine/coordinate-system-and-spaces-in-unreal-engine';
    const result = validatePackage(pkg, ctx);
    expect(result.ok).toBe(true);
    expect(result.issues.map((i) => i.message).join('\n')).toMatch(/figura sem `simplified`[\s\S]*application_version=5\.8/);
  });
});

function getAnyTerm(): string {
  return lessons[0].glossary[0].id;
}

describe('materialização', () => {
  it('a figura declarativa vira SVG com as peças do diagrama, e o rastreamento vira a lista de estados', () => {
    const lesson = materializeLesson(demo().lessons[0]);
    const figure = lesson.sections.flatMap((s) => s.blocks).find((b) => b.type === 'figure');
    if (figure?.type !== 'figure') throw new Error('a aula de demonstração tem uma figura');
    expect(typeof figure.render).toBe('function');
    const svg = renderToStaticMarkup(createElement(figure.render));
    expect(svg).toContain('<svg');
    expect(svg).toContain('guarda');
    expect(svg).toContain('role="img"');
    const trace = renderToStaticMarkup(createElement(figureComponent({ kind: 'trace', title: 'T', steps: [['a = 1', 'porque']] })));
    expect(trace).toContain('a = 1');
  });
});

describe('plano de importação', () => {
  const pkg = demo();
  const refs = ctx.concepts.map((c) => ({ id: c.id, requires: concepts.find((x) => x.id === c.id)!.requires, owner: c.owner }));
  const first = planImport(pkg, 'aaa', emptyLock(), refs, 'T1');

  it('instala o que não existe e registra tudo o que o pacote passa a possuir', () => {
    expect(first.action).toBe('install');
    expect(first.lockAfter.packages).toEqual([{ id: pkg.id, release: '1.0.0', sha256: 'aaa', lessons: ['math-vectors'], concepts: pkg.concepts.map((c) => c.id), labs: ['math-vectors-trace'], importedAt: 'T1' }]);
    expect(lockIssues(first.lockAfter)).toEqual([]);
  });

  it('é idempotente; recusa a mesma release com outro conteúdo e o rebaixamento', () => {
    expect(planImport(pkg, 'aaa', first.lockAfter, refs, 'T2').action).toBe('unchanged');
    expect(planImport(pkg, 'bbb', first.lockAfter, refs, 'T2')).toMatchObject({ action: 'refused', reasons: [expect.stringContaining('OUTRO conteúdo')] });
    expect(planImport({ ...pkg, release: '0.9.0' }, 'ccc', first.lockAfter, refs, 'T2')).toMatchObject({ action: 'refused', reasons: [expect.stringContaining('mais nova')] });
  });

  it('nada é removido por omissão; remover exige motivo e só vale para o que o pacote instalou', () => {
    const silent = { ...pkg, release: '1.1.0', labs: [] };
    expect(planImport(silent, 'ddd', first.lockAfter, refs, 'T3')).toMatchObject({ action: 'refused', reasons: [expect.stringContaining('Nada é removido por omissão')] });
    const declared = { ...silent, removals: [{ kind: 'lab' as const, id: 'math-vectors-trace', reason: 'substituído por um laboratório interativo' }] };
    const update = planImport(declared, 'ddd', first.lockAfter, refs, 'T3');
    expect(update.action).toBe('update');
    expect(update.changes).toContainEqual({ kind: 'lab', id: 'math-vectors-trace', op: 'remove', reason: 'substituído por um laboratório interativo' });
    const foreign = { ...pkg, release: '1.1.0', removals: [{ kind: 'lesson' as const, id: 'cpp-build-pipeline', reason: 'não é deste pacote' }] };
    expect(planImport(foreign, 'eee', first.lockAfter, refs, 'T3')).toMatchObject({ action: 'refused', reasons: [expect.stringContaining('só remove o que ele mesmo instalou')] });
  });

  it('retirar uma aula avisa que o progresso continua no navegador', () => {
    const gone = { ...pkg, release: '2.0.0', lessons: [], concepts: [], labs: [], removals: [{ kind: 'lesson' as const, id: 'math-vectors', reason: 'reescrita em TypeScript' }, ...pkg.concepts.map((c) => ({ kind: 'concept' as const, id: c.id, reason: 'saem junto com a aula' })), { kind: 'lab' as const, id: 'math-vectors-trace', reason: 'sai junto com a aula' }] };
    const plan = planImport(gone, 'fff', first.lockAfter, refs, 'T4');
    expect(plan.action).toBe('update');
    expect(plan.notices[0]).toContain('nada é apagado');
  });

  it('não remove um conceito que outro conceito instalado ainda exige', () => {
    const others = [...refs, { id: 'outro-c', requires: ['math-vectors-dot'], owner: 'outro-pacote' }];
    const removing = { ...pkg, release: '1.2.0', concepts: pkg.concepts.slice(0, 1), removals: [{ kind: 'concept' as const, id: 'math-vectors-dot', reason: 'fundido em outro conceito' }, { kind: 'concept' as const, id: 'math-vectors-cross', reason: 'fundido em outro conceito' }] };
    expect(planImport(removing, 'ggg', first.lockAfter, others, 'T5').reasons.join(' ')).toContain('"outro-c" (outro-pacote) ainda o exige');
  });

  it('o lock aponta conteúdo instalado por dois pacotes', () => {
    expect(lockIssues({ ...emptyLock(), packages: [first.lockAfter.packages[0], { ...first.lockAfter.packages[0], id: 'outro' }] })).toContain('aula "math-vectors" instalado por "math-vectors-demo" e por "outro"');
  });
});

describe('inventário e cobertura', () => {
  it('contam o que existe, com o dono de cada aula', () => {
    const inv = inventory(lessons, concepts, { lesson: () => 'authored', concept: () => 'authored' }, [], 'T');
    expect(inv.lessons).toHaveLength(lessons.length);
    const build = inv.lessons.find((l) => l.id === 'cpp-build-pipeline')!;
    expect(build.mastery).toBe(lessons.find((l) => l.id === 'cpp-build-pipeline')!.mastery.length);
    expect(build.labs).toContain('build-pipeline');
  });

  it('a cobertura soma as aulas do currículo e aponta lacunas por conceito', async () => {
    const { areas } = await import('../curriculum');
    const cov = coverage(areas, lessons, concepts, activities, 'T');
    expect(cov.totals.stubs).toBe(allStubs.length);
    expect(cov.totals.produced).toBe(lessons.length);
    expect(cov.areas.reduce((n, a) => n + a.produced + a.planned, 0)).toBe(allStubs.length);
    for (const c of cov.concepts) expect(c.gaps.length > 0).toBe(c.mastery < 2 || c.exercises === 0 || c.flashcards === 0 || c.checks === 0);
  });
});
