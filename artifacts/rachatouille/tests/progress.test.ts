// Feature 5 — progress dashboard numbers come from actual logs.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { computeProgress, formatMinutes } from '../src/lib/progress';
import { createInitialState } from '../src/lib/seed';
import { progressKey } from '../src/lib/daily';
import { addDays } from '../src/lib/dates';
import type { AppState, PlanActivity } from '../src/lib/types';

const TODAY = '2026-12-04';

function state(): AppState {
  const s = createInitialState();
  const plan = s.plans[0];
  // Add one optional activity to day 1 so core/optional are both exercised.
  const extra: PlanActivity = {
    activityId: 'day-1-extra', type: 'reading', title: 'Lecture bonus', isCore: false, estimatedMinutes: 10,
    resource: { title: 'x' }, instructions: '', skillFocus: ['vocabulaire'],
  };
  plan.days[0].activities.push(extra);
  const id = plan.planId;
  s.progress[progressKey(id, 'day-1-core')] = {
    status: 'done', minutesSpent: 35, completedOn: TODAY,
    feedback: { enjoyment: 'aime', difficulty: 'juste_bien' },
  };
  s.progress[progressKey(id, 'day-2-core')] = {
    status: 'done', minutesSpent: 20, completedOn: addDays(TODAY, -1),
    feedback: { enjoyment: 'pas_aime', difficulty: 'trop_difficile' },
  };
  s.progress[progressKey(id, 'day-1-extra')] = { status: 'done', minutesSpent: 10, completedOn: TODAY, feedback: { difficulty: 'trop_facile' } };
  s.progress[progressKey(id, 'day-3-core')] = { status: 'skipped' };
  s.studyDays = { [TODAY]: 45, [addDays(TODAY, -1)]: 20, [addDays(TODAY, -10)]: 30, [addDays(TODAY, -40)]: 15 };
  s.bonus[0].done = true;
  s.vocab[0].status = 'maitrise';
  return s;
}

test('week stats: core/optional done, skipped, minutes planned vs logged', () => {
  const p = computeProgress(state(), TODAY);
  const w = p.week!;
  assert.equal(w.planned, 8);
  assert.equal(w.core, 7);
  assert.equal(w.optional, 1);
  assert.equal(w.coreDone, 2);
  assert.equal(w.optionalDone, 1);
  assert.equal(w.skipped, 1);
  assert.equal(w.notStarted, 4);
  assert.equal(w.minutesDone, 65);
  assert.equal(w.plannedMinutes, 30 + 25 + 20 + 25 + 30 + 60 + 15 + 10);
});

test('by type and difficulty by skill', () => {
  const w = computeProgress(state(), TODAY).week!;
  assert.deepEqual(w.byType.listening, { planned: 2, done: 1, skipped: 1, minutes: 35, plannedMinutes: 50 });
  assert.equal(w.byType.reading.done, 1);
  assert.equal(w.bySkill['vocabulaire'].rated, 2);
  assert.equal(w.bySkill['vocabulaire'].juste_bien, 1);
  assert.equal(w.bySkill['vocabulaire'].trop_facile, 1);
  assert.equal(w.bySkill['lexique'].trop_difficile, 1);
  assert.equal(w.loved.length, 1);
  assert.equal(w.disliked.length, 1);
  assert.equal(w.hard.length, 1);
  assert.equal(w.easy.length, 1);
});

test('study-day windows, totals, streak, vocab and bonus', () => {
  const p = computeProgress(state(), TODAY);
  assert.deepEqual(p.last7, { days: 2, minutes: 65 });
  assert.deepEqual(p.last28, { days: 3, minutes: 95 });
  assert.equal(p.totalStudyDays, 4);
  assert.equal(p.totalMinutes, 110);
  assert.equal(p.vocab.maitrise, 1);
  assert.equal(p.vocab.total, p.vocab.a_pratiquer + p.vocab.utilise + p.vocab.maitrise);
  assert.equal(p.bonus.done, 1);
});

test('empty state is all zeros, not errors', () => {
  const p = computeProgress(createInitialState(), TODAY);
  assert.equal(p.week!.done, 0);
  assert.equal(p.totalMinutes, 0);
  assert.equal(p.streak, 0);
});

test('formatMinutes', () => {
  assert.equal(formatMinutes(45), '45 min');
  assert.equal(formatMinutes(65), '1h05');
});
