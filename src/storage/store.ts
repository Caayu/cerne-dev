import { create } from 'zustand';
import { readAttempts, readSlice, replaceAll, writeBatch } from './db';
import { emptyProgress, mergeAssist, type Attempt, type ExerciseAssist, type ExerciseRecord, type LessonProgress, type MasteryAttempt } from '@/learning/mastery';
import { newCard, review as reviewCardState, type CardState, type Rating } from '@/learning/srs';
import type { SessionItem, SessionMode, SessionPlan } from '@/learning/adaptive/session';
import { globalId } from '@/content/helpers';
import type { Lesson } from '@/content/schema';

/* ------------------------------------------------------------------ */
/* Formato persistido                                                  */
/* ------------------------------------------------------------------ */

export interface Note {
  text: string;
  updatedAt: number;
}

export type FavoriteKind = 'lesson' | 'section' | 'term' | 'lab';

export interface Favorite {
  kind: FavoriteKind;
  /** Rota de destino. */
  to: string;
  label: string;
  context?: string;
  at: number;
}

export interface DayLog {
  /** Tempo de estudo ativo no dia, em ms. */
  ms: number;
  byLesson: Record<string, number>;
  questions: number;
  reviews: number;
}

export interface MilestoneRecord {
  /** Critérios de aceitação marcados. */
  criteria: boolean[];
  note?: string;
  at: number;
}

export interface InterviewRecord {
  /** 0 = não soube; 1 = parcial; 2 = responderia bem em uma entrevista. */
  rating: 0 | 1 | 2;
  at: number;
}

/** Sessão de estudo adaptativa: o plano fica fixo enquanto a sessão dura, mesmo que o modelo mude. */
export interface StoredSession {
  createdAt: number;
  mode: SessionMode;
  minutes: number;
  items: SessionItem[];
  /** Itens que o aluno marcou como feitos (organização; não é evidência). */
  done: Record<string, number>;
}

export interface SessionSummary {
  createdAt: number;
  endedAt: number;
  mode: SessionMode;
  minutes: number;
  planned: number;
  done: number;
}

export interface AdaptiveState {
  session?: StoredSession;
  /** Sessões encerradas, da mais recente à mais antiga (até 50). */
  history: SessionSummary[];
}

export const emptyAdaptive = (): AdaptiveState => ({ history: [] });

export interface PersistedState {
  lessons: Record<string, LessonProgress>;
  cards: Record<string, CardState>;
  notes: Record<string, Note>;
  favorites: Record<string, Favorite>;
  history: Record<string, DayLog>;
  milestones: Record<string, MilestoneRecord>;
  interview: Record<string, InterviewRecord>;
  /** Código em edição por exercício (id global). */
  drafts: Record<string, string>;
  adaptive: AdaptiveState;
}

const SLICES = ['lessons', 'cards', 'notes', 'favorites', 'history', 'milestones', 'interview', 'drafts', 'adaptive'] as const;
type SliceKey = (typeof SLICES)[number];

export const emptyPersisted = (): PersistedState => ({
  lessons: {},
  cards: {},
  notes: {},
  favorites: {},
  history: {},
  milestones: {},
  interview: {},
  drafts: {},
  adaptive: emptyAdaptive(),
});

/* ------------------------------------------------------------------ */
/* Store                                                               */
/* ------------------------------------------------------------------ */

interface Actions {
  init: () => Promise<void>;
  visitLesson: (lessonId: string) => void;
  markSectionSeen: (lessonId: string, sectionId: string) => void;
  recordAnswer: (lesson: Lesson, questionId: string, concepts: string[], score: number, correct: boolean, context: Attempt['context']) => void;
  recordExercise: (lessonId: string, exerciseId: string, record: Omit<ExerciseRecord, 'at'>) => void;
  /** Registra a ajuda aberta (dica, solução) sem criar registro do exercício. */
  noteAssist: (lessonId: string, exerciseId: string, assist: ExerciseAssist) => void;
  setTaskEvidence: (lessonId: string, taskId: string, evidence: boolean[]) => void;
  recordMastery: (lesson: Lesson, attempt: Omit<MasteryAttempt, 'at'>, answers: Omit<Attempt, 'at' | 'lessonId'>[]) => void;
  logCumulative: (attempts: Omit<Attempt, 'at'>[]) => void;
  unlockCards: (lesson: Lesson) => void;
  reviewCard: (cardId: string, rating: Rating) => void;
  setNote: (key: string, text: string) => void;
  toggleFavorite: (key: string, favorite: Omit<Favorite, 'at'>) => void;
  addStudyTime: (lessonId: string | null, ms: number) => void;
  setDraft: (exerciseId: string, code: string | null) => void;
  setMilestone: (key: string, record: Omit<MilestoneRecord, 'at'>) => void;
  rateInterview: (questionId: string, rating: 0 | 1 | 2) => void;
  startSession: (plan: SessionPlan) => void;
  toggleSessionItem: (itemId: string) => void;
  endSession: () => void;
  replaceEverything: (data: PersistedState, attempts: Attempt[]) => Promise<void>;
  flush: () => Promise<void>;
}

export interface StoreState extends PersistedState {
  ready: boolean;
  /** Mensagem quando o IndexedDB não está disponível; o app segue em memória. */
  storageError: string | null;
  attempts: Attempt[];
}

export function dayKey(time: number = Date.now()): string {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const dirty = new Set<SliceKey>();
let pendingAttempts: Attempt[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function emptyDay(): DayLog {
  return { ms: 0, byLesson: {}, questions: 0, reviews: 0 };
}

export const useStore = create<StoreState & Actions>((set, get) => {
  const schedule = (...keys: SliceKey[]) => {
    keys.forEach((k) => dirty.add(k));
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void get().flush(), 400);
  };

  const patchLesson = (lessonId: string, fn: (p: LessonProgress) => LessonProgress) => {
    set((s) => {
      const current = s.lessons[lessonId] ?? emptyProgress(lessonId);
      const next = fn(current);
      return { lessons: { ...s.lessons, [lessonId]: { ...next, startedAt: next.startedAt ?? Date.now() } } };
    });
    schedule('lessons');
  };

  const bumpDay = (fn: (d: DayLog) => DayLog) => {
    const key = dayKey();
    set((s) => ({ history: { ...s.history, [key]: fn(s.history[key] ?? emptyDay()) } }));
    schedule('history');
  };

  const pushAttempts = (attempts: Attempt[]) => {
    if (!attempts.length) return;
    set((s) => ({ attempts: [...s.attempts, ...attempts] }));
    pendingAttempts.push(...attempts);
    bumpDay((d) => ({ ...d, questions: d.questions + attempts.length }));
    // Uma tentativa não espera o atraso: o aluno pode recarregar logo depois de ver o resultado. A microtarefa
    // junta na mesma transação o que a ação ainda vai mudar de forma síncrona (a aula, o dia, os cartões).
    queueMicrotask(() => void get().flush());
  };

  return {
    ...emptyPersisted(),
    ready: false,
    storageError: null,
    attempts: [],

    init: async () => {
      if (get().ready) return;
      try {
        const loaded = emptyPersisted();
        await Promise.all(
          SLICES.map(async (key) => {
            const value = await readSlice<PersistedState[typeof key]>(key);
            if (value) (loaded[key] as PersistedState[typeof key]) = value;
          }),
        );
        // Bancos anteriores à Fase 4 não têm a fatia `adaptive`: ela começa vazia, sem tocar nas demais.
        loaded.adaptive = { ...emptyAdaptive(), ...loaded.adaptive };
        const attempts = await readAttempts();
        set({ ...loaded, attempts, ready: true });
      } catch (err) {
        set({ ready: true, storageError: err instanceof Error ? err.message : String(err) });
      }
    },

    visitLesson: (lessonId) => {
      set((s) => {
        const current = s.lessons[lessonId];
        if (!current) return s;
        return { lessons: { ...s.lessons, [lessonId]: { ...current, lastVisitedAt: Date.now() } } };
      });
      schedule('lessons');
    },

    markSectionSeen: (lessonId, sectionId) => {
      if (get().lessons[lessonId]?.sectionsSeen.includes(sectionId)) return;
      patchLesson(lessonId, (p) => ({ ...p, lastVisitedAt: Date.now(), sectionsSeen: [...p.sectionsSeen, sectionId] }));
    },

    recordAnswer: (lesson, questionId, concepts, score, correct, context) => {
      const at = Date.now();
      patchLesson(lesson.id, (p) => ({
        ...p,
        answers: { ...p.answers, [questionId]: { score, correct, at, attempts: (p.answers[questionId]?.attempts ?? 0) + 1 } },
      }));
      pushAttempts([{ at, lessonId: lesson.id, questionId: globalId(lesson.id, questionId), concepts, score, correct, context }]);
    },

    recordExercise: (lessonId, exerciseId, record) => {
      patchLesson(lessonId, (p) => {
        const previous = p.exercises[exerciseId];
        // Uma verificação real nunca é rebaixada por uma tentativa posterior.
        if (previous?.status === 'verified' && record.status !== 'verified') return p;
        // Uma tentativa de compilação que falhou não apaga uma autoavaliação já feita.
        if (previous?.status === 'self' && record.status === 'attempted') return p;
        // A ajuda só cresce: a aberta antes (assists), a do registro anterior e a deste se somam.
        const assist = mergeAssist(mergeAssist(p.assists?.[exerciseId], previous?.assist), record.assist);
        // Independência é cumulativa: uma verificação sem ajuda continua valendo depois de outra com ajuda.
        const independent = previous?.independent || (record.status === 'verified' && assist !== undefined && assist.hints === 0 && !assist.solution) || undefined;
        return { ...p, exercises: { ...p.exercises, [exerciseId]: { ...record, ...(assist ? { assist } : {}), ...(independent ? { independent } : {}), at: Date.now() } } };
      });
    },

    noteAssist: (lessonId, exerciseId, assist) => {
      patchLesson(lessonId, (p) => ({ ...p, assists: { ...p.assists, [exerciseId]: mergeAssist(p.assists?.[exerciseId], assist)! } }));
    },

    setTaskEvidence: (lessonId, taskId, evidence) => {
      patchLesson(lessonId, (p) => ({ ...p, tasks: { ...p.tasks, [taskId]: { evidence, at: Date.now() } } }));
    },

    recordMastery: (lesson, attempt, answers) => {
      const at = Date.now();
      patchLesson(lesson.id, (p) => ({ ...p, masteryAttempts: [...p.masteryAttempts, { ...attempt, at }] }));
      pushAttempts(answers.map((a) => ({ ...a, at, lessonId: lesson.id })));
    },

    logCumulative: (attempts) => {
      const at = Date.now();
      pushAttempts(attempts.map((a) => ({ ...a, at })));
    },

    unlockCards: (lesson) => {
      const { cards } = get();
      const now = Date.now();
      const missing = lesson.flashcards.map((f) => globalId(lesson.id, f.id)).filter((id) => !cards[id]);
      if (!missing.length) return;
      set((s) => ({ cards: { ...s.cards, ...Object.fromEntries(missing.map((id) => [id, newCard(id, now)])) } }));
      schedule('cards');
    },

    reviewCard: (cardId, rating) => {
      const now = Date.now();
      set((s) => ({ cards: { ...s.cards, [cardId]: reviewCardState(s.cards[cardId] ?? newCard(cardId, now), rating, now) } }));
      bumpDay((d) => ({ ...d, reviews: d.reviews + 1 }));
      schedule('cards');
    },

    setNote: (key, text) => {
      set((s) => {
        const notes = { ...s.notes };
        if (text.trim()) notes[key] = { text, updatedAt: Date.now() };
        else delete notes[key];
        return { notes };
      });
      schedule('notes');
    },

    toggleFavorite: (key, favorite) => {
      set((s) => {
        const favorites = { ...s.favorites };
        if (favorites[key]) delete favorites[key];
        else favorites[key] = { ...favorite, at: Date.now() };
        return { favorites };
      });
      schedule('favorites');
    },

    addStudyTime: (lessonId, ms) => {
      if (ms <= 0) return;
      if (lessonId) {
        set((s) => {
          const current = s.lessons[lessonId] ?? emptyProgress(lessonId);
          return { lessons: { ...s.lessons, [lessonId]: { ...current, startedAt: current.startedAt ?? Date.now(), timeMs: current.timeMs + ms } } };
        });
        schedule('lessons');
      }
      bumpDay((d) => ({
        ...d,
        ms: d.ms + ms,
        byLesson: lessonId ? { ...d.byLesson, [lessonId]: (d.byLesson[lessonId] ?? 0) + ms } : d.byLesson,
      }));
    },

    setDraft: (exerciseId, code) => {
      set((s) => {
        const drafts = { ...s.drafts };
        if (code === null) delete drafts[exerciseId];
        else drafts[exerciseId] = code;
        return { drafts };
      });
      schedule('drafts');
    },

    setMilestone: (key, record) => {
      set((s) => ({ milestones: { ...s.milestones, [key]: { ...record, at: Date.now() } } }));
      schedule('milestones');
    },

    rateInterview: (questionId, rating) => {
      set((s) => ({ interview: { ...s.interview, [questionId]: { rating, at: Date.now() } } }));
      schedule('interview');
    },

    startSession: (plan) => {
      set((s) => ({ adaptive: { ...s.adaptive, session: { createdAt: Date.now(), mode: plan.mode, minutes: plan.minutes, items: plan.items, done: {} } } }));
      schedule('adaptive');
    },

    toggleSessionItem: (itemId) => {
      set((s) => {
        const session = s.adaptive.session;
        if (!session) return s;
        const done = { ...session.done };
        if (done[itemId]) delete done[itemId];
        else done[itemId] = Date.now();
        return { adaptive: { ...s.adaptive, session: { ...session, done } } };
      });
      schedule('adaptive');
    },

    endSession: () => {
      set((s) => {
        const session = s.adaptive.session;
        if (!session) return s;
        const summary: SessionSummary = { createdAt: session.createdAt, endedAt: Date.now(), mode: session.mode, minutes: session.minutes, planned: session.items.length, done: session.items.filter((i) => session.done[i.id]).length };
        return { adaptive: { history: [summary, ...s.adaptive.history].slice(0, 50) } };
      });
      schedule('adaptive');
    },

    replaceEverything: async (data, attempts) => {
      if (timer) clearTimeout(timer);
      dirty.clear();
      pendingAttempts = [];
      await replaceAll(data as unknown as Record<string, unknown>, attempts);
      set({ ...emptyPersisted(), ...data, attempts });
    },

    flush: async () => {
      if (timer) clearTimeout(timer);
      timer = null;
      const keys = [...dirty];
      dirty.clear();
      const attempts = pendingAttempts;
      pendingAttempts = [];
      if (get().storageError || (!keys.length && !attempts.length)) return;
      try {
        const state = get();
        // Sem `await` antes daqui: é este trecho que o `pagehide` executa até o fim.
        await writeBatch(
          keys.map((k) => [k, state[k]]),
          attempts,
        );
      } catch (err) {
        keys.forEach((k) => dirty.add(k));
        pendingAttempts = [...attempts, ...pendingAttempts];
        set({ storageError: err instanceof Error ? err.message : String(err) });
      }
    },
  };
});

/** Extrai do estado atual apenas o que é persistido. */
export function persistedSnapshot(state: StoreState): PersistedState {
  return Object.fromEntries(SLICES.map((k) => [k, state[k]])) as unknown as PersistedState;
}

export const SLICE_KEYS: readonly SliceKey[] = SLICES;
