import { describe, expect, it } from 'vitest';
import { lessons } from '../lessons';
import type { Lesson } from '../schema';
import { auditLesson, auditLessons, auditMarkdown, HUMAN_REVIEW } from './rubric';

/** A rubrica estrutural: soma 100, aponta o que falta e nunca pontua mérito técnico. */

const base = lessons[0];

describe('rubrica pedagógica', () => {
  it('dez critérios que somam 100 pontos, para toda aula produzida', () => {
    for (const l of lessons) {
      const a = auditLesson(l);
      expect(a.criteria).toHaveLength(10);
      expect(a.criteria.reduce((n, c) => n + c.max, 0)).toBe(100);
      expect(a.score).toBe(a.criteria.reduce((n, c) => n + c.score, 0));
      for (const c of a.criteria) {
        expect(c.score).toBeGreaterThanOrEqual(0);
        expect(c.score).toBeLessThanOrEqual(c.max);
        // Nota abaixo do máximo sempre diz por quê.
        expect(c.score < c.max).toBe(c.findings.length > 0);
      }
    }
  });

  it('tirar as verificações rápidas e a ponte derruba os critérios certos, com o motivo', () => {
    const stripped: Lesson = { ...base, sections: base.sections.map((s) => ({ ...s, blocks: s.blocks.filter((b) => b.type !== 'check' && !(b.type === 'callout' && b.tone === 'bridge')) })) };
    const a = auditLesson(stripped);
    const by = Object.fromEntries(a.criteria.map((c) => [c.id, c]));
    expect(by.verificacao.score).toBe(0);
    expect(by.verificacao.findings[0]).toMatch(/0 verificação/);
    expect(by.ponte.findings).toContain('sem callout `bridge` (onde a analogia com TypeScript quebra)');
    expect(a.concepts.every((c) => c.check === 0)).toBe(true);
  });

  it('starter com comentário genérico perde pontos do contrato de comentários', () => {
    const generic: Lesson = { ...base, exercises: base.exercises.map((e, i) => (i === 0 ? { ...e, starter: `${e.starter}\n// TODO\n` } : e)) };
    expect(auditLesson(generic).criteria.find((c) => c.id === 'codigo')!.findings).toContain('código inicial com comentário genérico (contrato de comentários)');
    // Rótulo numerado com instrução é aceito quando o enunciado o cita; sem a citação, não.
    const numbered = (prompt: string): Lesson => ({ ...base, exercises: base.exercises.map((e, i) => (i === 0 ? { ...e, prompt, starter: `${e.starter}\n// TODO 1: decida quem pode chamar.\n` } : e)) });
    const codigo = (l: Lesson) => auditLesson(l).criteria.find((c) => c.id === 'codigo')!.findings.join();
    expect(codigo(numbered('Resolva os `TODO` do código.'))).not.toMatch(/genérico/);
    expect(codigo(numbered('Complete a classe.'))).toMatch(/genérico/);
  });

  it('solução comentada no código conta como explicada; sem notas e sem comentários, não', () => {
    const solution = (code: string) => ({ ...base, exercises: base.exercises.map((e) => ({ ...e, solution: { ...e.solution, notes: undefined, code } })) });
    const codigo = (l: Lesson) => auditLesson(l).criteria.find((c) => c.id === 'codigo')!;
    expect(codigo(solution('// lê\nint a = 0; // zera\n// imprime\nreturn a;')).findings.join()).not.toMatch(/solução/);
    expect(codigo(solution('int a = 0;\nreturn a;')).findings.join()).toMatch(/sem notas por linha nem comentários/);
  });

  it('casos de teste só são exigidos de exercício que lê entrada (revisão 02)', () => {
    const cppEx = base.exercises.find((e) => e.target === 'cpp')!;
    const pratica = (code: string, testCases?: { label: string; stdin: string; expectedStdout: string }[]) =>
      auditLesson({ ...base, exercises: [{ ...cppEx, testCases, solution: { ...cppEx.solution, code } }] }).criteria.find((c) => c.id === 'pratica')!.findings.join();
    expect(pratica('int main() { return 0; }')).not.toMatch(/casos de teste/);
    expect(pratica('int main() { int n; std::cin >> n; }')).toMatch(/leem entrada sem dois casos de teste/);
    expect(pratica('int main() { int n; std::cin >> n; }', [{ label: 'a', stdin: '1', expectedStdout: '1' }, { label: 'b', stdin: '2', expectedStdout: '2' }])).not.toMatch(/casos de teste/);
  });

  it('o mérito técnico fica fora da nota, como revisão humana pendente', () => {
    const audit = auditLessons(lessons, '2026-12-04T00:00:00Z');
    expect(audit.lessons.every((l) => l.humanReview === HUMAN_REVIEW)).toBe(true);
    expect(audit.summary.lessons).toBe(lessons.length);
    expect(audit.rubric.map((r) => r.id)).toEqual(['progressao', 'verificacao', 'visual', 'ponte', 'precisao', 'codigo', 'pratica', 'unreal', 'dominio', 'retencao']);
    const md = auditMarkdown(audit);
    expect(md).toContain(`\`${base.id}\``);
    expect(md.split('\n').filter((l) => l.startsWith('### '))).toHaveLength(lessons.length);
  });
});
