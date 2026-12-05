// Feature 2 — activity completion, skipping, minutes and feedback tracking.
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { actions, getSnapshot, loadStore } from '../src/lib/store';
import { croissantStreak, progressKey } from '../src/lib/daily';
import { toDateKey } from '../src/lib/dates';

const today = toDateKey();

test('Terminé stamps today, uses planned minutes by default and earns a croissant', async () => {
  await loadStore();
  const { planId } = getSnapshot().state.plans[0];
  actions.setActivityStatus(planId, 'day-1-core', 'done', 30);
  const s = getSnapshot().state;
  const p = s.progress[progressKey(planId, 'day-1-core')];
  assert.equal(p.status, 'done');
  assert.equal(p.completedOn, today);
  assert.equal(p.minutesSpent, 30);
  assert.equal(s.studyDays[today], 30);
  assert.equal(croissantStreak(s, today).count, 1);
});

test('minutes can be adjusted and never go below zero', () => {
  const { planId } = getSnapshot().state.plans[0];
  actions.setMinutesSpent(planId, 'day-1-core', 45);
  assert.equal(getSnapshot().state.studyDays[today], 45);
  actions.setMinutesSpent(planId, 'day-1-core', -10);
  assert.equal(getSnapshot().state.progress[progressKey(planId, 'day-1-core')].minutesSpent, 0);
});

test('un-ticking Terminé removes the study day (streak stays honest)', () => {
  const { planId } = getSnapshot().state.plans[0];
  actions.setActivityStatus(planId, 'day-1-core', 'not_started');
  const s = getSnapshot().state;
  assert.equal(s.studyDays[today], undefined);
  assert.equal(croissantStreak(s, today).count, 0);
});

test('Passer marks an activity skipped without counting it or penalising anything', () => {
  const { planId } = getSnapshot().state.plans[0];
  actions.setActivityStatus(planId, 'day-1-core', 'skipped');
  const s = getSnapshot().state;
  const p = s.progress[progressKey(planId, 'day-1-core')];
  assert.equal(p.status, 'skipped');
  assert.equal(p.completedOn, undefined);
  assert.equal(s.studyDays[today], undefined);
  actions.setActivityStatus(planId, 'day-1-core', 'not_started');
  assert.equal(getSnapshot().state.progress[progressKey(planId, 'day-1-core')].status, 'not_started');
});

test('feedback is saved, merged on edit, and kept when status changes', () => {
  const { planId } = getSnapshot().state.plans[0];
  actions.setFeedback(planId, 'day-1-core', { enjoyment: 'aime', difficulty: 'trop_difficile', note: 'accent rapide' });
  actions.setFeedback(planId, 'day-1-core', { difficulty: 'juste_bien' });
  actions.setActivityStatus(planId, 'day-1-core', 'done', 30);
  const f = getSnapshot().state.progress[progressKey(planId, 'day-1-core')].feedback!;
  assert.equal(f.enjoyment, 'aime');
  assert.equal(f.difficulty, 'juste_bien');
  assert.equal(f.note, 'accent rapide');
  assert.ok(f.submittedAt);
});

test('feedback is saved on each tap (no send step) and a chip can be un-selected', () => {
  const { planId } = getSnapshot().state.plans[0];
  const key = progressKey(planId, 'day-3-core');
  actions.setFeedback(planId, 'day-3-core', { enjoyment: 'aime' });
  assert.equal(getSnapshot().state.progress[key].feedback?.enjoyment, 'aime');
  actions.setFeedback(planId, 'day-3-core', { difficulty: 'trop_difficile' });
  actions.setFeedback(planId, 'day-3-core', { note: 'débit rapide' });
  let f = getSnapshot().state.progress[key].feedback!;
  assert.deepEqual([f.enjoyment, f.difficulty, f.note], ['aime', 'trop_difficile', 'débit rapide']);
  actions.setFeedback(planId, 'day-3-core', { enjoyment: undefined });
  f = getSnapshot().state.progress[key].feedback!;
  assert.equal(f.enjoyment, undefined);
  assert.equal(f.difficulty, 'trop_difficile', 'other answers kept');
});
