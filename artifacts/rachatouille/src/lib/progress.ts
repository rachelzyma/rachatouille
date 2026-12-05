// Progress computed from what was actually logged (progress records, study days, vocab, bonus).
// Used by L'Addition and by the Markdown bilan for ChatGPT, so both always agree.
import { croissantStreak, progressKey, resolvePlanDays } from './daily';
import { addDays, toDateKey } from './dates';
import type { ActivityProgress, AppState, Difficulty, Enjoyment, Plan, PlanActivity, VocabStatus } from './types';

export const TYPE_LABEL: Record<string, string> = {
  listening: 'Écoute',
  video: 'Vidéo',
  speaking: 'Conversation',
  'deep-session': 'Séance approfondie',
  reflection: 'Bilan',
  reading: 'Lecture',
  writing: 'Écriture',
  podcast: 'Podcast',
};
export const typeLabel = (t: string) => TYPE_LABEL[t] ?? t;

/** One planned activity with where/when it sits and what was logged for it. */
export interface ActivityLog {
  planId: string;
  dayId: string;
  dayLabel: string;
  date: string; // YYYY-MM-DD the plan scheduled it for
  activity: PlanActivity;
  progress?: ActivityProgress;
}

export function planLogs(state: AppState, plan: Plan): ActivityLog[] {
  return resolvePlanDays(plan).flatMap((d) =>
    d.day.activities.map((activity) => ({
      planId: plan.planId,
      dayId: d.day.dayId,
      dayLabel: d.day.label,
      date: d.date,
      activity,
      progress: state.progress[progressKey(plan.planId, activity.activityId)],
    })),
  );
}

interface TypeStats { planned: number; done: number; skipped: number; minutes: number; plannedMinutes: number }
interface SkillStats { rated: number; trop_facile: number; juste_bien: number; trop_difficile: number }

export interface Stats {
  planned: number;
  core: number;
  optional: number;
  done: number;
  coreDone: number;
  optionalDone: number;
  skipped: number;
  notStarted: number;
  plannedMinutes: number; // all planned activities
  minutesDone: number; // minutes logged on completed activities
  enjoy: Record<Enjoyment, number>;
  diff: Record<Difficulty, number>;
  byType: Record<string, TypeStats>;
  bySkill: Record<string, SkillStats>;
  loved: string[];
  disliked: string[];
  hard: string[];
  easy: string[];
}

export function computeStats(logs: ActivityLog[]): Stats {
  const s: Stats = {
    planned: 0, core: 0, optional: 0, done: 0, coreDone: 0, optionalDone: 0, skipped: 0, notStarted: 0,
    plannedMinutes: 0, minutesDone: 0,
    enjoy: { aime: 0, neutre: 0, pas_aime: 0 },
    diff: { trop_facile: 0, juste_bien: 0, trop_difficile: 0 },
    byType: {}, bySkill: {}, loved: [], disliked: [], hard: [], easy: [],
  };
  for (const { activity: a, progress: p } of logs) {
    s.planned++;
    if (a.isCore) s.core++;
    else s.optional++;
    s.plannedMinutes += a.estimatedMinutes || 0;
    const t = (s.byType[a.type] ??= { planned: 0, done: 0, skipped: 0, minutes: 0, plannedMinutes: 0 });
    t.planned++;
    t.plannedMinutes += a.estimatedMinutes || 0;

    const status = p?.status ?? 'not_started';
    if (status === 'done') {
      s.done++;
      if (a.isCore) s.coreDone++;
      else s.optionalDone++;
      s.minutesDone += p?.minutesSpent ?? 0;
      t.done++;
      t.minutes += p?.minutesSpent ?? 0;
    } else if (status === 'skipped') {
      s.skipped++;
      t.skipped++;
    } else s.notStarted++;

    const f = p?.feedback;
    if (f?.enjoyment) s.enjoy[f.enjoyment]++;
    if (f?.difficulty) {
      s.diff[f.difficulty]++;
      for (const k of a.skillFocus ?? []) {
        const sk = (s.bySkill[k] ??= { rated: 0, trop_facile: 0, juste_bien: 0, trop_difficile: 0 });
        sk.rated++;
        sk[f.difficulty]++;
      }
    }
    if (f?.enjoyment === 'aime') s.loved.push(a.title);
    if (f?.enjoyment === 'pas_aime') s.disliked.push(a.title);
    if (f?.difficulty === 'trop_difficile') s.hard.push(a.title);
    if (f?.difficulty === 'trop_facile') s.easy.push(a.title);
  }
  return s;
}

export interface Progress {
  all: Stats;
  week: Stats | null; // the active plan only
  weekPlan: Plan | null;
  totalStudyDays: number;
  totalMinutes: number; // sum of study-day minutes (all time)
  last7: { days: number; minutes: number };
  last28: { days: number; minutes: number };
  streak: number;
  vocab: Record<VocabStatus, number> & { total: number };
  bonus: { done: number; total: number };
}

function windowTotals(studyDays: Record<string, number>, today: string, n: number) {
  let days = 0;
  let minutes = 0;
  for (let i = 0; i < n; i++) {
    const m = studyDays[addDays(today, -i)] ?? 0;
    if (m > 0) days++;
    minutes += m;
  }
  return { days, minutes };
}

export function computeProgress(state: AppState, today: string = toDateKey()): Progress {
  const weekPlan = state.plans.find((p) => p.planId === state.activePlanId) ?? state.plans[0] ?? null;
  const studyVals = Object.values(state.studyDays);
  return {
    all: computeStats(state.plans.flatMap((p) => planLogs(state, p))),
    week: weekPlan ? computeStats(planLogs(state, weekPlan)) : null,
    weekPlan,
    totalStudyDays: studyVals.filter((m) => m > 0).length,
    totalMinutes: studyVals.reduce((a, b) => a + b, 0),
    last7: windowTotals(state.studyDays, today, 7),
    last28: windowTotals(state.studyDays, today, 28),
    streak: croissantStreak(state, today).count,
    vocab: {
      total: state.vocab.length,
      a_pratiquer: state.vocab.filter((v) => v.status === 'a_pratiquer').length,
      utilise: state.vocab.filter((v) => v.status === 'utilise').length,
      maitrise: state.vocab.filter((v) => v.status === 'maitrise').length,
    },
    bonus: { done: state.bonus.filter((b) => b.done).length, total: state.bonus.length },
  };
}

/** "1h05" or "45 min". */
export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h > 0 ? `${h}h${String(m).padStart(2, '0')}` : `${m} min`;
}
