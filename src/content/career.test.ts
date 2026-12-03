import { describe, expect, it } from 'vitest';
import { competencies, interviewCategoryLabel, interviewQuestions, observations, plannedTracks, postings, reviewExercises, vocabulary } from './career';
import { conceptById } from './concepts';
import { areaById, recommendedPath } from './curriculum';

const unique = (ids: string[]) => new Set(ids).size === ids.length;

describe('carreira', () => {
  it('ids são únicos em cada coleção', () => {
    expect(unique(postings.map((p) => p.id))).toBe(true);
    expect(unique(competencies.map((c) => c.id))).toBe(true);
    expect(unique(observations.map((o) => o.id))).toBe(true);
    expect(unique(interviewQuestions.map((q) => q.id))).toBe(true);
    expect(unique(reviewExercises.map((e) => e.question.id))).toBe(true);
    expect(unique(vocabulary.map((v) => v.id))).toBe(true);
    expect(unique(vocabulary.map((v) => v.term.toLowerCase()))).toBe(true);
    expect(unique(plannedTracks.map((t) => t.id))).toBe(true);
  });

  it('vagas têm link oficial https e data de leitura', () => {
    expect(postings.length).toBe(8);
    for (const p of postings) {
      expect(p.url, p.id).toMatch(/^https:\/\//);
      expect(p.readOn, p.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(p.summary.length, p.id).toBeGreaterThan(20);
      expect(p.short.length, p.id).toBeLessThanOrEqual(16);
    }
  });

  it('matriz referencia apenas vagas e áreas que existem', () => {
    const postingIds = new Set(postings.map((p) => p.id));
    for (const c of competencies) {
      expect(c.areaIds.length, c.id).toBeGreaterThan(0);
      for (const areaId of c.areaIds) expect(areaById.has(areaId), `${c.id} → ${areaId}`).toBe(true);
      for (const m of c.mentions) expect(postingIds.has(m.postingId), `${c.id} → ${m.postingId}`).toBe(true);
      expect(unique(c.mentions.map((m) => m.postingId)), c.id).toBe(true);
      expect(c.note.length, c.id).toBeGreaterThan(20);
    }
    // C++ e Unreal aparecem em todas as vagas lidas; GAS só na vaga sênior da Obsidian, como diferencial.
    expect(competencies.find((c) => c.id === 'cpp')!.mentions).toHaveLength(postings.length);
    expect(competencies.find((c) => c.id === 'unreal')!.mentions).toHaveLength(postings.length);
    expect(competencies.find((c) => c.id === 'gas')!.mentions).toEqual([{ postingId: 'obsidian-senior', level: 'plus' }]);
    expect(competencies.find((c) => c.id === 'multiplayer')!.mentions.some((m) => m.postingId.startsWith('obsidian'))).toBe(false);
  });

  it('trilhas planejadas dependem de áreas que existem', () => {
    for (const t of plannedTracks) {
      expect(t.areaIds.length, t.id).toBeGreaterThan(0);
      for (const areaId of t.areaIds) expect(areaById.has(areaId), `${t.id} → ${areaId}`).toBe(true);
    }
  });

  it('perguntas de entrevista cobrem só aulas produzidas e conceitos reais', () => {
    expect(interviewQuestions.length).toBeGreaterThanOrEqual(22);
    const coveredLessons = new Set<string>();
    for (const q of interviewQuestions) {
      expect(recommendedPath, q.id).toContain(q.lessonId);
      coveredLessons.add(q.lessonId);
      expect(interviewCategoryLabel[q.category], q.id).toBeTruthy();
      expect(q.concepts.length, q.id).toBeGreaterThan(0);
      for (const c of q.concepts) expect(conceptById.has(c), `${q.id} → ${c}`).toBe(true);
      expect(q.concepts.some((c) => conceptById.get(c)!.lessonId === q.lessonId), `${q.id}: nenhum conceito pertence à aula`).toBe(true);
      expect(q.outline.length, q.id).toBeGreaterThanOrEqual(3);
      expect(q.modelAnswer.length, q.id).toBeGreaterThan(200);
      expect(q.sayIt.length, q.id).toBeGreaterThan(20);
      expect(q.followUps.length, q.id).toBeGreaterThanOrEqual(1);
      expect(q.followUps.length, q.id).toBeLessThanOrEqual(2);
      expect(q.question.trim().endsWith('?') || q.question.trim().endsWith('.'), q.id).toBe(true);
    }
    // Todas as oito aulas produzidas têm ao menos uma pergunta.
    expect([...coveredLessons].sort()).toEqual([...recommendedPath].sort());
  });

  it('exercícios de review e debugging são questões bem formadas', () => {
    expect(reviewExercises.length).toBeGreaterThanOrEqual(6);
    for (const { question: q, lessonId } of reviewExercises) {
      expect(recommendedPath, q.id).toContain(lessonId);
      expect(q.concepts.length, q.id).toBeGreaterThan(0);
      for (const c of q.concepts) expect(conceptById.has(c), `${q.id} → ${c}`).toBe(true);
      expect(q.prompt.length, q.id).toBeGreaterThan(20);
      expect(q.explanation.length, q.id).toBeGreaterThan(40);
      switch (q.kind) {
        case 'choice':
          expect(q.options.length, q.id).toBeGreaterThanOrEqual(3);
          expect(q.options.filter((o) => o.correct), q.id).toHaveLength(1);
          for (const o of q.options) expect(o.why, `${q.id}: alternativa sem justificativa`).toBeTruthy();
          break;
        case 'multi':
          expect(q.options.filter((o) => o.correct).length, q.id).toBeGreaterThanOrEqual(1);
          break;
        case 'predict':
          expect(q.accept.length, q.id).toBeGreaterThan(0);
          expect(q.code, `${q.id}: previsão sem código`).toBeTruthy();
          break;
        case 'order':
          expect(q.items.length, q.id).toBeGreaterThanOrEqual(3);
          break;
        case 'lines': {
          const lineCount = q.code.code.split('\n').length;
          expect(q.correctLines.length, q.id).toBeGreaterThan(0);
          expect(unique(q.correctLines.map(String)), q.id).toBe(true);
          for (const line of q.correctLines) {
            expect(line, q.id).toBeGreaterThanOrEqual(1);
            expect(line, q.id).toBeLessThanOrEqual(lineCount);
            expect(q.code.code.split('\n')[line - 1].trim(), `${q.id}: linha ${line} está vazia`).not.toBe('');
          }
          break;
        }
        case 'open':
          expect(q.rubric.length, q.id).toBeGreaterThanOrEqual(3);
          expect(q.modelAnswer.length, q.id).toBeGreaterThan(100);
          break;
      }
    }
    const kinds = new Set(reviewExercises.map((e) => e.question.kind));
    expect(kinds.size).toBeGreaterThanOrEqual(4);
  });

  it('linhas apontadas como defeito contêm o que a explicação diz', () => {
    const line = (id: string, n: number) => {
      const q = reviewExercises.find((e) => e.question.id === id)!.question;
      if (q.kind !== 'lines') throw new Error(`${id} não é do tipo lines`);
      return q.code.code.split('\n')[n - 1];
    };
    expect(line('review-dangling-reference', 14)).toContain('return best;');
    expect(line('review-odr-header', 3)).toContain('int g_hitCount = 0;');
    expect(line('review-odr-header', 7)).toContain('int clampDamage(int value) {');
    expect(line('debug-null-dereference', 12)).toContain('target->health -= amount;');
  });

  it('vocabulário tem significado e exemplo em uso', () => {
    expect(vocabulary.length).toBeGreaterThanOrEqual(24);
    for (const v of vocabulary) {
      expect(v.meaning.length, v.id).toBeGreaterThan(15);
      expect(v.example.length, v.id).toBeGreaterThan(10);
    }
  });
});
