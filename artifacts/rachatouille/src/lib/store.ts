// Local-first app store: one AppState document persisted in IndexedDB.
// Use `useAppState()` in components and the exported `actions` to mutate.

import { useSyncExternalStore } from 'react';
import { idbGet, idbSet } from './idb';
import { createInitialState } from './seed';
import { progressKey } from './daily';
import { toDateKey } from './dates';
import { applyPlanImport, normalizeState } from './importExport';
import type {
  ActivityFeedback,
  ActivityStatus,
  AppState,
  BonusResource,
  InterestKind,
  Plan,
  VocabItem,
  WeeklyReview,
} from './types';

const STATE_KEY = 'state';

type Status = 'loading' | 'ready' | 'error';
interface Snapshot {
  status: Status;
  state: AppState;
  error?: string;
  /** true when the browser promised not to evict our IndexedDB data; null = unknown/unsupported. */
  persisted?: boolean | null;
  /** ISO time of the last successful write to IndexedDB. */
  savedAt?: string;
  /** true when saved data could not be read: nothing is written until a successful reload. */
  readOnly?: boolean;
}

let snapshot: Snapshot = { status: 'loading', state: createInitialState() };
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

// ---------- Saving ----------
// Writes are debounced (150 ms) to keep typing smooth, and flushed immediately when the
// page is hidden or closed — iOS Safari can kill a backgrounded PWA without warning.
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let dirty = false;
// false until the saved data has been read successfully. If loading fails we run on starter
// content in memory, and must never write it over the real (unreadable) data.
let canSave = false;

/** Write the current state to IndexedDB now. Resolves when the write is committed. */
export async function flushSave(): Promise<void> {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (!dirty || !canSave) return;
  dirty = false;
  try {
    await idbSet(STATE_KEY, snapshot.state);
    snapshot = { ...snapshot, savedAt: new Date().toISOString() };
    emit();
  } catch (e: unknown) {
    dirty = true;
    console.error('Sauvegarde locale impossible', e);
    snapshot = { ...snapshot, status: 'error', error: String(e) };
    emit();
  }
}

function persist() {
  dirty = true;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void flushSave(), 150);
}

function update(fn: (s: AppState) => AppState) {
  snapshot = { ...snapshot, state: fn(snapshot.state) };
  emit();
  persist();
}

function installLifecycleFlush() {
  if (typeof window === 'undefined') return;
  window.addEventListener('pagehide', () => void flushSave());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushSave();
  });
}

/** Ask the browser to keep our data even under storage pressure (Safari/Chrome may evict otherwise). */
async function requestPersistence(): Promise<boolean | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

let loadStarted = false;
let loadPromise: Promise<void> = Promise.resolve();
export function loadStore(read: () => Promise<unknown> = () => idbGet<AppState>(STATE_KEY)): Promise<void> {
  if (loadStarted) return loadPromise;
  loadStarted = true;
  installLifecycleFlush();
  loadPromise = read()
    .then((saved) => {
      if (saved) {
        // Older saves may miss newer collections (e.g. reviews): fill them in, keep everything else.
        snapshot = { ...snapshot, status: 'ready', state: normalizeState(saved as unknown as Record<string, unknown>) };
        canSave = true;
      } else {
        canSave = true;
        snapshot = { ...snapshot, status: 'ready' };
        persist();
      }
      emit();
      return requestPersistence();
    })
    .then((persisted) => {
      snapshot = { ...snapshot, persisted };
      emit();
    })
    .catch((e: unknown) => {
      // Keep working in memory so the app is still usable, but never save: the starter content
      // would overwrite the real data. The banner offers a reload.
      canSave = false;
      snapshot = { ...snapshot, status: 'error', readOnly: true, error: String(e) };
      emit();
    });
  return loadPromise;
}
/** Test helper: forget in-memory state so the next loadStore() reads IndexedDB again (simulates an app restart). */
export function _resetStoreForTests() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  dirty = false;
  canSave = false;
  loadStarted = false;
  snapshot = { status: 'loading', state: createInitialState() };
}

export function getSnapshot(): Snapshot {
  return snapshot;
}

/** Returns { status, state, error }. Triggers the initial IndexedDB load on first use. */
export function useAppState(): Snapshot {
  loadStore();
  return useSyncExternalStore(subscribe, () => snapshot);
}

export function getState(): AppState {
  return snapshot.state;
}

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Recompute minutes studied per day from activity progress, so un-completing an activity also updates the streak. */
function recomputeStudyDays(s: AppState): Record<string, number> {
  const days: Record<string, number> = {};
  for (const p of Object.values(s.progress)) {
    if (p.status === 'done' && p.completedOn) {
      days[p.completedOn] = (days[p.completedOn] ?? 0) + Math.max(p.minutesSpent ?? 0, 1);
    }
  }
  return days;
}

export const actions = {
  /** Mark an activity done / skipped / not started. "done" stamps today's date and counts toward the croissant streak. */
  setActivityStatus(planId: string, activityId: string, status: ActivityStatus, defaultMinutes?: number) {
    update((s) => {
      const key = progressKey(planId, activityId);
      const prev = s.progress[key] ?? { status: 'not_started' as const };
      const next =
        status === 'done'
          ? {
              ...prev,
              status,
              minutesSpent: prev.minutesSpent ?? defaultMinutes,
              completedAt: new Date().toISOString(),
              completedOn: toDateKey(),
            }
          : { ...prev, status, completedAt: undefined, completedOn: undefined };
      const progress = { ...s.progress, [key]: next };
      const ns = { ...s, progress };
      return { ...ns, studyDays: recomputeStudyDays(ns) };
    });
  },

  /** Record actual minutes spent on an activity. */
  setMinutesSpent(planId: string, activityId: string, minutes: number) {
    update((s) => {
      const key = progressKey(planId, activityId);
      const prev = s.progress[key] ?? { status: 'not_started' as const };
      const progress = { ...s.progress, [key]: { ...prev, minutesSpent: Math.max(0, Math.round(minutes)) } };
      const ns = { ...s, progress };
      return { ...ns, studyDays: recomputeStudyDays(ns) };
    });
  },

  /** Save feedback (merged with any existing feedback). */
  setFeedback(planId: string, activityId: string, feedback: ActivityFeedback) {
    update((s) => {
      const key = progressKey(planId, activityId);
      const prev = s.progress[key] ?? { status: 'not_started' as const };
      return {
        ...s,
        progress: {
          ...s.progress,
          [key]: { ...prev, feedback: { ...prev.feedback, ...feedback, submittedAt: new Date().toISOString() } },
        },
      };
    });
  },

  // ----- Garde-Manger (vocabulary) -----
  addVocab(item: Omit<VocabItem, 'id' | 'createdAt' | 'status'> & { status?: VocabItem['status'] }) {
    update((s) => ({
      ...s,
      vocab: [
        ...s.vocab,
        { ...item, status: item.status ?? 'a_pratiquer', id: uid(), createdAt: new Date().toISOString() },
      ],
    }));
  },
  updateVocab(id: string, patch: Partial<Omit<VocabItem, 'id' | 'createdAt'>>) {
    const updatedAt = new Date().toISOString();
    update((s) => ({ ...s, vocab: s.vocab.map((v) => (v.id === id ? { ...v, ...patch, updatedAt } : v)) }));
  },
  removeVocab(id: string) {
    update((s) => ({ ...s, vocab: s.vocab.filter((v) => v.id !== id) }));
  },

  // ----- Interests & topics to avoid -----
  updateInterest(id: string, text: string) {
    update((s) => ({ ...s, interests: s.interests.map((i) => (i.id === id ? { ...i, text } : i)) }));
  },
  addInterest(text: string, kind: InterestKind) {
    update((s) => ({
      ...s,
      interests: [...s.interests, { id: uid(), text, kind, createdAt: new Date().toISOString() }],
    }));
  },
  removeInterest(id: string) {
    update((s) => ({ ...s, interests: s.interests.filter((i) => i.id !== id) }));
  },

  // ----- Free notes -----
  addNote(text: string) {
    update((s) => ({ ...s, notes: [{ id: uid(), text, createdAt: new Date().toISOString() }, ...s.notes] }));
  },
  removeNote(id: string) {
    update((s) => ({ ...s, notes: s.notes.filter((n) => n.id !== id) }));
  },

  // ----- Bonus library -----
  addBonus(item: Omit<BonusResource, 'id' | 'addedAt'>) {
    update((s) => ({ ...s, bonus: [...s.bonus, { ...item, id: uid(), addedAt: new Date().toISOString() }] }));
  },
  toggleBonusDone(id: string) {
    update((s) => ({ ...s, bonus: s.bonus.map((b) => (b.id === id ? { ...b, done: !b.done } : b)) }));
  },
  removeBonus(id: string) {
    update((s) => ({ ...s, bonus: s.bonus.filter((b) => b.id !== id) }));
  },

  // ----- Weekly review (bilan du dimanche) -----
  saveReview(planId: string, patch: Partial<Omit<WeeklyReview, 'planId' | 'updatedAt'>>) {
    update((s) => {
      const prev = s.reviews?.[planId] ?? { planId, answers: {}, updatedAt: new Date().toISOString() };
      const next: WeeklyReview = {
        ...prev,
        ...patch,
        answers: { ...prev.answers, ...(patch.answers ?? {}) },
        planId,
        updatedAt: new Date().toISOString(),
      };
      return { ...s, reviews: { ...(s.reviews ?? {}), [planId]: next } };
    });
  },

  // ----- Welcome page -----
  markWelcomeSeen() {
    update((s) => ({ ...s, settings: { ...s.settings, lastWelcomeDate: toDateKey() } }));
  },

  // ----- Plans & data -----
  setActivePlan(planId: string) {
    update((s) => ({ ...s, activePlanId: planId }));
  },
  /** Import a validated plan (see parseImportFile). Same planId replaces, never duplicates. */
  importPlan(plan: Plan, startDate?: string) {
    update((s) => applyPlanImport(s, plan, startDate));
  },
  /** Remember when the last full backup was exported (for the backup reminder). */
  recordBackup() {
    update((s) => ({ ...s, settings: { ...s.settings, lastBackupAt: new Date().toISOString() } }));
  },
  /** Replace all data with a validated backup (see parseImportFile). */
  restoreBackup(state: AppState) {
    update(() => state);
  },
  /** Erase everything and return to the starter content. */
  resetAll() {
    update(() => createInitialState());
  },
};
