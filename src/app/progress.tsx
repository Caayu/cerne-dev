import { useMemo } from 'react';
import { concepts } from '@/content/concepts';
import { lessons } from '@/content/lessons';
import { recommendedPath } from '@/content/curriculum';
import type { Lesson } from '@/content/schema';
import { conceptStrengths, evidence, levelLabel, levelOf, type Evidence, type Level } from '@/learning/mastery';
import { dueCards, lessonLevels, recommend, type LearnerSnapshot } from '@/learning/recommend';
import { useStore } from '@/storage/store';

/** Aulas com conteúdo de fato produzido. Qualquer outra aula do currículo é tratada como planejada. */
export const availableLessons: Lesson[] = lessons.filter((l) => l.sections.length > 0);

const producedIds = new Set(availableLessons.map((l) => l.id));

export function isProduced(lessonId: string): boolean {
  return producedIds.has(lessonId);
}

export function producedLesson(lessonId: string | undefined): Lesson | undefined {
  return lessonId ? availableLessons.find((l) => l.id === lessonId) : undefined;
}

const conceptNames = Object.fromEntries(concepts.map((c) => [c.id, c.name]));
const conceptIds = concepts.map((c) => c.id);

export function useLevels(): Record<string, Level> {
  const progress = useStore((s) => s.lessons);
  return useMemo(() => lessonLevels(availableLessons, progress), [progress]);
}

export function useEvidence(lesson: Lesson): Evidence {
  const progress = useStore((s) => s.lessons[lesson.id]);
  return useMemo(() => evidence(lesson, progress), [lesson, progress]);
}

export function useLevel(lesson: Lesson): Level {
  const progress = useStore((s) => s.lessons[lesson.id]);
  return useMemo(() => levelOf(lesson, progress), [lesson, progress]);
}

export function useSnapshot(now: number): LearnerSnapshot {
  const progress = useStore((s) => s.lessons);
  const attempts = useStore((s) => s.attempts);
  const cards = useStore((s) => s.cards);
  return useMemo(
    () => ({ lessons: availableLessons, path: recommendedPath, progress, attempts, cards, conceptNames, now }),
    [progress, attempts, cards, now],
  );
}

export function useRecommendations(now: number) {
  const snapshot = useSnapshot(now);
  return useMemo(() => recommend(snapshot), [snapshot]);
}

export function useConceptStrengths() {
  const attempts = useStore((s) => s.attempts);
  return useMemo(() => conceptStrengths(attempts, conceptIds), [attempts]);
}

export function useDueCount(now: number): number {
  const cards = useStore((s) => s.cards);
  return useMemo(() => dueCards(cards, now).length, [cards, now]);
}

const PIPS: { key: keyof Evidence; label: string }[] = [
  { key: 'studied', label: 'Estudada' },
  { key: 'understood', label: 'Compreendida' },
  { key: 'practiced', label: 'Praticada' },
  { key: 'mastered', label: 'Dominada' },
];

/**
 * As quatro evidências de domínio de uma aula, uma marca por evidência.
 * Cada marca acende somente quando a evidência correspondente existe.
 */
export function EvidencePips({ lesson, size = 'sm' }: { lesson: Lesson; size?: 'sm' | 'md' }) {
  const e = useEvidence(lesson);
  const level = useLevel(lesson);
  const dims = size === 'sm' ? 'h-2.5 w-1' : 'h-3.5 w-1.5';
  return (
    <span className="inline-flex shrink-0 items-end gap-[2px]" role="img" aria-label={`Domínio: ${levelLabel[level]}`} title={`${levelLabel[level]} — ${PIPS.filter((p) => e[p.key].done).map((p) => p.label.toLowerCase()).join(', ') || 'sem evidências'}`}>
      {PIPS.map((p) => (
        <span
          key={p.key}
          className={`${dims} rounded-[1px] ${e[p.key].done ? (p.key === 'mastered' ? 'bg-ok' : 'bg-accent') : e[p.key].value > 0 ? 'bg-line-strong' : 'bg-line'}`}
        />
      ))}
    </span>
  );
}

export const levelTone: Record<Level, 'neutral' | 'accent' | 'ok' | 'info'> = {
  none: 'neutral',
  started: 'neutral',
  studied: 'info',
  understood: 'accent',
  practiced: 'accent',
  mastered: 'ok',
};

export { levelLabel };
