import citationsData from '@/data/citations.json';
import { addDays, dayNumber, diffDays, toDateKey } from './dates';
import type { AppState, Citation, Plan, ResolvedDay, VocabItem } from './types';

export const citations = citationsData as Citation[];

/** Quote of the day: chosen by date, stable all day, cycles through the full list. */
export function quoteOfTheDay(dateKey: string = toDateKey()): Citation {
  const n = dayNumber(dateKey);
  return citations[((n % citations.length) + citations.length) % citations.length];
}

/**
 * Mot du jour: one item from the Garde-Manger, picked by date.
 * Items still "à pratiquer" are preferred so saved words keep coming back.
 */
export function wordOfTheDay(vocab: VocabItem[], dateKey: string = toDateKey()): VocabItem | null {
  if (vocab.length === 0) return null;
  const practice = vocab.filter((v) => v.status !== 'maitrise');
  const pool = (practice.length > 0 ? practice : vocab)
    .slice()
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  // Offset so the word doesn't move in lockstep with the quote.
  const n = dayNumber(dateKey) * 7 + 3;
  return pool[n % pool.length];
}

/** True if the learner studied on that date (completed an activity or logged minutes). */
export function studiedOn(state: AppState, dateKey: string): boolean {
  return (state.studyDays[dateKey] ?? 0) > 0;
}

/**
 * Croissant streak: consecutive study days ending today.
 * If today isn't done yet, the streak from yesterday still counts (no guilt before bedtime).
 */
export function croissantStreak(state: AppState, todayKey: string = toDateKey()): {
  count: number;
  studiedToday: boolean;
} {
  const studiedToday = studiedOn(state, todayKey);
  let cursor = studiedToday ? todayKey : addDays(todayKey, -1);
  let count = 0;
  while (studiedOn(state, cursor)) {
    count += 1;
    cursor = addDays(cursor, -1);
  }
  return { count, studiedToday };
}

export function streakLabel(count: number): string {
  if (count === 0) return 'Ton premier croissant t’attend';
  if (count === 1) return '1 croissant !';
  return `${count} croissants d’affilée !`;
}

export function activePlan(state: AppState): Plan | null {
  return state.plans.find((p) => p.planId === state.activePlanId) ?? state.plans[0] ?? null;
}

/** All days of the active plan mapped onto the calendar. */
export function resolvePlanDays(plan: Plan): ResolvedDay[] {
  const start = plan.dateRange?.startDate ?? toDateKey();
  return plan.days.map((day, index) => ({
    planId: plan.planId,
    day,
    index,
    date: day.date ?? addDays(start, index),
  }));
}

/** Index of the plan day for a date, clamped to the plan's range. */
export function dayIndexForDate(plan: Plan, dateKey: string = toDateKey()): number {
  const days = resolvePlanDays(plan);
  const exact = days.findIndex((d) => d.date === dateKey);
  if (exact >= 0) return exact;
  const start = days[0]?.date ?? dateKey;
  return diffDays(dateKey, start) < 0 ? 0 : Math.max(0, days.length - 1);
}

export function progressKey(planId: string, activityId: string): string {
  return `${planId}::${activityId}`;
}
