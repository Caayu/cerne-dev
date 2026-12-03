import { describe, expect, it } from 'vitest';
import { areaById, areas, stubById } from './curriculum';
import { defenseProtocol, milestoneKey, milestones, PORTFOLIO_SECTIONS, portfolioTemplate, slice, sliceSystems } from './projects';

describe('projeto longitudinal', () => {
  it('tem um marco por área, na ordem do currículo, com ids únicos', () => {
    expect(milestones).toHaveLength(14);
    expect(milestones.map((m) => m.areaId)).toEqual(areas.map((a) => a.id));
    expect(new Set(milestones.map((m) => m.id)).size).toBe(milestones.length);
    for (const m of milestones) expect(m.id).toBe(`marco-${m.areaId}`);
  });

  it('referencia apenas áreas e aulas que existem no currículo', () => {
    for (const m of milestones) {
      expect(areaById.has(m.areaId), m.areaId).toBe(true);
      for (const step of m.steps) {
        expect(step.lessons.length, `${m.id}/${step.id}`).toBeGreaterThan(0);
        for (const lessonId of step.lessons) expect(stubById.has(lessonId), `${m.id}/${step.id} → ${lessonId}`).toBe(true);
      }
    }
    for (const system of sliceSystems) expect(areaById.has(system.areaId), system.areaId).toBe(true);
    expect(new Set(sliceSystems.map((s) => s.areaId))).toEqual(new Set(areas.map((a) => a.id)));
  });

  it('marcos executáveis têm etapas completas; planejados não têm etapa alguma', () => {
    const available = milestones.filter((m) => m.status === 'available');
    expect(available.map((m) => m.areaId)).toEqual(['cpp-foundations', 'ue-foundations']);
    for (const m of milestones) {
      if (m.status === 'planned') {
        expect(m.steps, m.id).toHaveLength(0);
        continue;
      }
      expect(m.steps.length, m.id).toBeGreaterThan(0);
      expect(m.pending, m.id).toBeTruthy();
      expect(new Set(m.steps.map((s) => s.id)).size).toBe(m.steps.length);
      for (const step of m.steps) {
        const where = `${m.id}/${step.id}`;
        expect(step.criteria.length, where).toBeGreaterThanOrEqual(5);
        expect(step.criteria.length, where).toBeLessThanOrEqual(8);
        expect(step.build.length, where).toBeGreaterThanOrEqual(2);
        expect(step.guidance.length, where).toBeGreaterThanOrEqual(3);
        expect(step.evidence.length, where).toBeGreaterThanOrEqual(2);
        expect(step.pitfalls.length, where).toBeGreaterThanOrEqual(2);
        expect(step.goal.length, where).toBeGreaterThan(40);
      }
    }
  });

  it('etapas de C++ rodam no toolchain e as de Unreal na engine; as aulas de apoio são da trilha produzida', () => {
    const produced = new Set([
      'cpp-build-pipeline',
      'cpp-types-memory',
      'cpp-stack-heap-lifetime',
      'cpp-pointers-references',
      'cpp-classes-objects',
      'ue-project-anatomy',
      'ue-actors-components',
      'ue-blueprint-cpp-bridge',
    ]);
    for (const m of milestones) {
      for (const step of m.steps) {
        expect(step.env, `${m.id}/${step.id}`).toBe(m.areaId === 'cpp-foundations' ? 'toolchain' : 'unreal');
        for (const lessonId of step.lessons) expect(produced.has(lessonId), `${step.id} → ${lessonId}`).toBe(true);
      }
    }
  });

  it('chaves de persistência são únicas', () => {
    const keys = milestones.flatMap((m) => m.steps.map((s) => milestoneKey(m.id, s.id)));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('o modelo de portfólio contém todas as seções, na ordem', () => {
    let cursor = 0;
    for (const section of PORTFOLIO_SECTIONS) {
      const at = portfolioTemplate.indexOf(`## ${section}`, cursor);
      expect(at, section).toBeGreaterThan(-1);
      cursor = at;
    }
    expect(portfolioTemplate).toContain('Not measured');
    expect(portfolioTemplate.startsWith('# ')).toBe(true);
  });

  it('a visão e o protocolo de defesa estão preenchidos', () => {
    expect(slice.is.length).toBeGreaterThanOrEqual(4);
    expect(slice.isNot.length).toBeGreaterThanOrEqual(3);
    expect(slice.constraints.some((c) => /IA/.test(c))).toBe(true);
    expect(defenseProtocol.length).toBeGreaterThanOrEqual(5);
  });
});
