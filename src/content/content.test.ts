import { describe, expect, it } from 'vitest';
import { lessons } from './lessons';
import { PLACEHOLDER_MARK } from './lessons/placeholder';
import { areas, allStubs, recommendedPath, stubById } from './curriculum';
import { conceptById, concepts } from './concepts';
import { getTerm, glossaryTerms } from './glossary';
import { labById, labs } from '@/labs/registry';
import { findActivity } from './activities';
import { termRefs } from '@/ui/inline';
import type { Block, Lesson, Question } from './schema';

/**
 * Integridade do conteúdo. Estes testes são o portão de qualidade estrutural
 * de toda aula: rode `npx vitest run src/content -t "<id-da-aula>"` ao produzir
 * uma aula nova. Eles não medem qualidade pedagógica — só impedem que uma aula
 * incompleta ou com referências quebradas chegue à plataforma.
 */

const NON_PROSE_KEYS = new Set(['code', 'starter', 'expectedStdout', 'id', 'url', 'labId', 'termId', 'accept', 'kind', 'type']);

function collectProse(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectProse(v, out));
  else if (value && typeof value === 'object') {
    for (const [key, v] of Object.entries(value)) {
      if (NON_PROSE_KEYS.has(key) || typeof v === 'function') continue;
      collectProse(v, out);
    }
  }
  return out;
}

function allBlocks(lesson: Lesson): Block[] {
  return lesson.sections.flatMap((s) => s.blocks);
}

function allQuestions(lesson: Lesson): Question[] {
  const checks = allBlocks(lesson).flatMap((b) => (b.type === 'check' ? [b.question] : []));
  return [...checks, ...lesson.comprehension, ...lesson.mastery];
}

function unique<T>(items: T[]): boolean {
  return new Set(items).size === items.length;
}

function validateQuestion(q: Question) {
  expect(q.prompt.length, `${q.id}: enunciado`).toBeGreaterThan(10);
  expect(q.explanation.length, `${q.id}: explicação`).toBeGreaterThan(20);
  expect(q.concepts.length, `${q.id}: conceitos`).toBeGreaterThan(0);
  q.concepts.forEach((c) => expect(conceptById.has(c), `${q.id}: conceito inexistente "${c}"`).toBe(true));
  switch (q.kind) {
    case 'choice':
      expect(q.options.length, `${q.id}: alternativas`).toBeGreaterThanOrEqual(3);
      expect(q.options.filter((o) => o.correct).length, `${q.id}: exatamente uma correta`).toBe(1);
      break;
    case 'multi':
      expect(q.options.filter((o) => o.correct).length, `${q.id}: ao menos uma correta`).toBeGreaterThanOrEqual(1);
      expect(q.options.filter((o) => !o.correct).length, `${q.id}: ao menos uma incorreta`).toBeGreaterThanOrEqual(1);
      break;
    case 'predict':
      expect(q.accept.length, `${q.id}: respostas aceitas`).toBeGreaterThan(0);
      break;
    case 'order':
      expect(q.items.length, `${q.id}: itens`).toBeGreaterThanOrEqual(3);
      expect(unique(q.items), `${q.id}: itens únicos`).toBe(true);
      break;
    case 'lines': {
      const total = q.code.code.split('\n').length;
      expect(q.correctLines.length, `${q.id}: linhas corretas`).toBeGreaterThan(0);
      q.correctLines.forEach((n) => expect(n >= 1 && n <= total, `${q.id}: linha ${n} fora do código`).toBe(true));
      break;
    }
    case 'open':
      expect(q.rubric.length, `${q.id}: rubrica`).toBeGreaterThanOrEqual(3);
      expect(q.modelAnswer.length, `${q.id}: resposta de referência`).toBeGreaterThan(40);
      break;
  }
}

describe('currículo', () => {
  it('tem 14 áreas numeradas em sequência', () => {
    expect(areas.map((a) => a.number)).toEqual(Array.from({ length: 14 }, (_, i) => i + 1));
  });

  it('ids de aulas são únicos e pré-requisitos existem', () => {
    expect(unique(allStubs.map((s) => s.id))).toBe(true);
    for (const stub of allStubs) {
      for (const req of stub.requires ?? []) expect(stubById.has(req), `${stub.id} requer aula inexistente "${req}"`).toBe(true);
    }
    for (const area of areas) {
      for (const req of area.requires) expect(areas.some((a) => a.id === req), `${area.id} requer área inexistente "${req}"`).toBe(true);
      expect(area.competencies.length).toBeGreaterThanOrEqual(4);
      expect(area.defense.length).toBeGreaterThan(40);
    }
  });

  it('a trilha recomendada contém exatamente as aulas registradas, respeitando pré-requisitos', () => {
    expect([...recommendedPath].sort()).toEqual(lessons.map((l) => l.id).sort());
    recommendedPath.forEach((id, i) => {
      for (const req of stubById.get(id)?.requires ?? []) {
        const at = recommendedPath.indexOf(req);
        expect(at !== -1 && at < i, `${id} aparece antes de seu pré-requisito ${req}`).toBe(true);
      }
    });
  });

  it('o grafo de conceitos é acíclico e bem formado', () => {
    expect(unique(concepts.map((c) => c.id))).toBe(true);
    const seen = new Set<string>();
    for (const c of concepts) {
      for (const req of c.requires) expect(seen.has(req), `conceito ${c.id} requer "${req}", que não foi definido antes`).toBe(true);
      expect(stubById.has(c.lessonId), `conceito ${c.id}: aula inexistente`).toBe(true);
      seen.add(c.id);
    }
  });

  it('termos do glossário têm ids únicos em toda a plataforma', () => {
    const ids = lessons.flatMap((l) => l.glossary.map((t) => t.id));
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(dupes, `termos duplicados: ${dupes.join(', ')}`).toEqual([]);
    expect(glossaryTerms().length).toBe(ids.length);
  });

  it('todo laboratório registrado pertence a uma aula e declara o que simplifica', () => {
    for (const lab of labs) {
      expect(lab.title, `${lab.id}: ainda é placeholder`).not.toBe(PLACEHOLDER_MARK);
      expect(lab.objective.length, `${lab.id}: objetivo`).toBeGreaterThan(40);
      expect(lab.simplification.length, `${lab.id}: simplificação`).toBeGreaterThan(60);
      expect(lab.experiments.length, `${lab.id}: experimentos`).toBeGreaterThanOrEqual(3);
      const lesson = lessons.find((l) => l.id === lab.lessonId);
      expect(lesson, `${lab.id}: aula ${lab.lessonId}`).toBeDefined();
      const used = lesson ? allBlocks(lesson).some((b) => b.type === 'lab' && b.labId === lab.id) : false;
      expect(used, `${lab.id} não é usado pela aula ${lab.lessonId}`).toBe(true);
    }
  });
});

describe.each(lessons.map((l) => [l.id, l] as const))('aula %s', (_id, lesson) => {
  it('não é placeholder e está no currículo', () => {
    expect(lesson.subtitle).not.toBe(PLACEHOLDER_MARK);
    const stub = stubById.get(lesson.id);
    expect(stub).toBeDefined();
    expect(lesson.areaId).toBe(stub?.areaId);
    expect(lesson.title).toBe(stub?.title);
    expect(lesson.tier).toBe(stub?.tier);
  });

  it('tem a estrutura obrigatória completa', () => {
    expect(lesson.duration).toBeGreaterThanOrEqual(30);
    expect(lesson.objectives.length).toBeGreaterThanOrEqual(4);
    expect(lesson.prerequisites.length).toBeGreaterThanOrEqual(1);
    expect(lesson.sections.length).toBeGreaterThanOrEqual(6);
    const kinds = new Set(lesson.sections.map((s) => s.kind));
    expect(kinds.has('problem'), 'seção de problema').toBe(true);
    expect(kinds.has('model') || kinds.has('intuition'), 'modelo mental ou intuição').toBe(true);
    expect(kinds.has('unreal'), 'aplicação na Unreal').toBe(true);
    expect(lesson.sections[0].kind, 'a aula começa pelo problema').toBe('problem');
    expect(allBlocks(lesson).some((b) => b.type === 'lab'), 'laboratório').toBe(true);
    expect(allBlocks(lesson).some((b) => b.type === 'figure'), 'diagrama').toBe(true);
    expect(allBlocks(lesson).filter((b) => b.type === 'code' || b.type === 'compare').length, 'exemplos de código').toBeGreaterThanOrEqual(3);
    expect(lesson.mistakes.length, 'erros comuns').toBeGreaterThanOrEqual(4);
    expect(lesson.comprehension.length, 'exercícios de compreensão').toBeGreaterThanOrEqual(6);
    expect(lesson.exercises.length, 'exercícios de programação').toBeGreaterThanOrEqual(2);
    expect(lesson.unrealTasks.length, 'práticas de campo').toBeGreaterThanOrEqual(2);
    expect(lesson.unrealTasks.some((t) => (t.env ?? 'unreal') === 'unreal'), 'prática na Unreal').toBe(true);
    expect(lesson.challenges.length, 'desafios').toBeGreaterThanOrEqual(2);
    expect(lesson.challenges.some((c) => c.open), 'problema aberto').toBe(true);
    expect(lesson.mastery.length, 'avaliação de domínio').toBeGreaterThanOrEqual(8);
    expect(lesson.summary.length, 'resumo').toBeGreaterThanOrEqual(5);
    expect(lesson.flashcards.length, 'flashcards').toBeGreaterThanOrEqual(8);
    expect(lesson.glossary.length, 'glossário').toBeGreaterThanOrEqual(8);
    expect(lesson.references.length, 'referências').toBeGreaterThanOrEqual(5);
  });

  it('declara conceitos que lhe pertencem, e a avaliação cobre todos', () => {
    expect(lesson.concepts.length).toBeGreaterThanOrEqual(3);
    for (const id of lesson.concepts) {
      expect(conceptById.get(id)?.lessonId, `conceito ${id}`).toBe(lesson.id);
    }
    const owned = concepts.filter((c) => c.lessonId === lesson.id).map((c) => c.id);
    expect([...lesson.concepts].sort()).toEqual(owned.sort());
    for (const id of lesson.concepts) {
      expect(lesson.mastery.some((q) => q.concepts.includes(id)), `avaliação de domínio não cobre "${id}"`).toBe(true);
      expect(lesson.comprehension.some((q) => q.concepts.includes(id)), `exercícios de compreensão não cobrem "${id}"`).toBe(true);
    }
  });

  it('tem ids únicos', () => {
    expect(unique(lesson.sections.map((s) => s.id)), 'seções').toBe(true);
    expect(unique(allQuestions(lesson).map((q) => q.id)), 'questões').toBe(true);
    expect(unique(lesson.exercises.map((e) => e.id)), 'exercícios').toBe(true);
    expect(unique(lesson.unrealTasks.map((t) => t.id)), 'práticas').toBe(true);
    expect(unique(lesson.flashcards.map((f) => f.id)), 'flashcards').toBe(true);
    expect(unique(lesson.challenges.map((c) => c.id)), 'desafios').toBe(true);
  });

  it('tem questões bem formadas e variadas', () => {
    allQuestions(lesson).forEach(validateQuestion);
    const skills = new Set(lesson.mastery.map((q) => q.skill));
    expect(skills.size, 'habilidades distintas na avaliação de domínio').toBeGreaterThanOrEqual(4);
    const kinds = new Set(lesson.mastery.map((q) => q.kind));
    expect(kinds.size, 'formatos distintos na avaliação de domínio').toBeGreaterThanOrEqual(4);
    expect(lesson.mastery.some((q) => q.kind === 'open'), 'questão aberta na avaliação').toBe(true);
    const choiceShare = lesson.mastery.filter((q) => q.kind === 'choice').length / lesson.mastery.length;
    expect(choiceShare, 'no máximo metade de múltipla escolha simples').toBeLessThanOrEqual(0.5);
    const comprehensionIds = new Set(lesson.comprehension.map((q) => q.prompt));
    lesson.mastery.forEach((q) => expect(comprehensionIds.has(q.prompt), `${q.id} repete uma questão de compreensão`).toBe(false));
  });

  it('tem exercícios verificáveis', () => {
    for (const ex of lesson.exercises) {
      expect(ex.requirements.length, `${ex.id}: requisitos`).toBeGreaterThanOrEqual(2);
      expect(ex.hints.length, `${ex.id}: dicas progressivas`).toBeGreaterThanOrEqual(2);
      expect(ex.solution.code.trim(), `${ex.id}: solução`).not.toBe(ex.starter.trim());
      expect(ex.solution.explanation.length, `${ex.id}: explicação da solução`).toBeGreaterThan(80);
      ex.concepts.forEach((c) => expect(conceptById.has(c), `${ex.id}: conceito "${c}"`).toBe(true));
      if (ex.target === 'cpp') {
        expect(ex.expectedStdout, `${ex.id}: saída esperada`).toBeTruthy();
        expect(ex.solution.code, `${ex.id}: solução precisa de main`).toContain('main');
        if (ex.testCases !== undefined) {
          expect(ex.testCases.length, `${ex.id}: casos`).toBeGreaterThanOrEqual(2);
          expect(new Set(ex.testCases.map(c => c.label)).size).toBe(ex.testCases.length);
          expect(new Set(ex.testCases.map(c => c.stdin)).size).toBe(ex.testCases.length);
          expect(ex.testCases[0]?.expectedStdout).toBe(ex.expectedStdout);
          for (const c of ex.testCases) { expect(c.label.trim()).toBeTruthy(); expect(c.expectedStdout).toBeTruthy(); }
        }
      } else {
        expect(ex.expectedStdout, `${ex.id}: exercício de Unreal não tem saída verificável aqui`).toBeUndefined();
      }
    }
    expect(lesson.exercises.some((e) => e.target === 'cpp'), 'ao menos um exercício compilável').toBe(true);
    for (const task of lesson.unrealTasks) {
      expect(task.steps.length, `${task.id}: passos`).toBeGreaterThanOrEqual(3);
      expect(task.evidence.length, `${task.id}: evidências`).toBeGreaterThanOrEqual(2);
    }
  });

  it('referencia apenas laboratórios, termos e aulas que existem', () => {
    for (const block of allBlocks(lesson)) {
      if (block.type === 'lab') expect(labById.has(block.labId), `laboratório "${block.labId}"`).toBe(true);
      if (block.type === 'define') expect(getTerm(block.termId), `termo "${block.termId}"`).toBeDefined();
      if (block.type === 'activity') expect(findActivity(block.kind, block.id), `atividade "${block.kind}:${block.id}"`).toBeDefined();
      if (block.type === 'figure') {
        expect(typeof block.render).toBe('function');
        expect(block.caption.length).toBeGreaterThan(20);
      }
    }
    for (const text of collectProse(lesson)) {
      for (const id of termRefs(text)) expect(getTerm(id), `[[${id}]] não existe no glossário — em: "${text.slice(0, 60)}…"`).toBeDefined();
    }
    for (const pre of lesson.prerequisites) {
      if (pre.lessonId) expect(stubById.has(pre.lessonId), `pré-requisito "${pre.lessonId}"`).toBe(true);
    }
    for (const ref of lesson.references) expect(ref.url, ref.title).toMatch(/^https:\/\//);
    for (const term of lesson.glossary) {
      expect(term.definition.length, `${term.id}: definição`).toBeGreaterThan(30);
      for (const see of term.see ?? []) expect(getTerm(see), `${term.id}: ver também "${see}"`).toBeDefined();
    }
    expect(lesson.glossary.filter((t) => t.usage).length, 'termos com frase de uso em inglês').toBeGreaterThanOrEqual(6);
  });
});
