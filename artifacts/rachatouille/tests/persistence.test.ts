// Feature 1 — persistent local storage (IndexedDB), using an in-memory IndexedDB.
// Simulates "close the app and open it again" with _resetStoreForTests() + loadStore().
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { actions, flushSave, getSnapshot, loadStore, _resetStoreForTests } from '../src/lib/store';
import { idbGet, idbSet } from '../src/lib/idb';
import { progressKey } from '../src/lib/daily';
import { toDateKey } from '../src/lib/dates';
import type { AppState } from '../src/lib/types';

async function restart() {
  await flushSave();
  _resetStoreForTests();
  await loadStore();
}

test('first launch seeds the starter content and writes it to IndexedDB', async () => {
  await loadStore();
  assert.equal(getSnapshot().status, 'ready');
  await flushSave();
  const saved = await idbGet<AppState>('state');
  assert.ok(saved, 'state written');
  assert.equal(saved!.plans.length, 1);
  assert.ok(saved!.vocab.length > 0);
});

test('changes survive an app restart (vocab, completion, feedback, notes, review)', async () => {
  await loadStore();
  const plan = getSnapshot().state.plans[0];
  actions.addVocab({ term: 'avoir le cafard', meaning: 'être triste', kind: 'expression' });
  actions.setActivityStatus(plan.planId, 'day-1-core', 'done', 30);
  actions.setMinutesSpent(plan.planId, 'day-1-core', 25);
  actions.setFeedback(plan.planId, 'day-1-core', { enjoyment: 'aime', difficulty: 'juste_bien', note: 'top' });
  actions.addNote('Plus de podcasts narratifs');
  actions.saveReview(plan.planId, { workload: 'pareil', answers: { speaking: 'Un café en français' } });

  await restart();
  const s = getSnapshot().state;
  assert.ok(s.vocab.some((v) => v.term === 'avoir le cafard' && v.kind === 'expression'));
  const p = s.progress[progressKey(plan.planId, 'day-1-core')];
  assert.equal(p.status, 'done');
  assert.equal(p.minutesSpent, 25);
  assert.equal(p.feedback?.enjoyment, 'aime');
  assert.equal(s.studyDays[toDateKey()], 25);
  assert.equal(s.notes[0].text, 'Plus de podcasts narratifs');
  assert.equal(s.reviews[plan.planId].answers.speaking, 'Un café en français');
  assert.equal(s.reviews[plan.planId].workload, 'pareil');
});

test('debounced writes are flushed immediately on demand (page hidden / closed)', async () => {
  await loadStore();
  actions.addNote('écrit juste avant de fermer');
  // No waiting for the 150 ms debounce: flushSave is what pagehide/visibilitychange call.
  await flushSave();
  const saved = await idbGet<AppState>('state');
  assert.ok(saved!.notes.some((n) => n.text === 'écrit juste avant de fermer'));
});

test('an older save without newer collections is migrated, not lost', async () => {
  const old = structuredClone(getSnapshot().state) as Partial<AppState> & Record<string, unknown>;
  delete old.reviews;
  old.futureField = { keep: true };
  await idbSet('state', old);
  _resetStoreForTests();
  await loadStore();
  const s = getSnapshot().state;
  assert.deepEqual(s.reviews, {});
  assert.deepEqual(s.futureField, { keep: true });
  assert.ok(s.notes.length > 0, 'existing notes kept');
});

test('if loading saved data fails, nothing is written over it (read-only until reload)', async () => {
  // Real data on disk.
  _resetStoreForTests();
  await loadStore();
  actions.addNote('donnée précieuse');
  await flushSave();
  const before = await idbGet<AppState>('state');

  // Next launch: the read fails. The app keeps running on starter content in memory…
  _resetStoreForTests();
  await loadStore(() => Promise.reject(new Error('lecture impossible')));
  const snap = getSnapshot();
  assert.equal(snap.status, 'error');
  assert.equal(snap.readOnly, true);
  // …and taps must not overwrite the real data.
  actions.addNote('écrit pendant la panne');
  actions.markWelcomeSeen();
  await flushSave();
  const after = await idbGet<AppState>('state');
  assert.deepEqual(after, before);
  assert.ok(after!.notes.some((n) => n.text === 'donnée précieuse'));

  // A successful reload reads the real data again and saving resumes.
  _resetStoreForTests();
  await loadStore();
  assert.equal(getSnapshot().readOnly, undefined);
  assert.ok(getSnapshot().state.notes.some((n) => n.text === 'donnée précieuse'));
});

test('exporting a backup records lastBackupAt, which survives a restart', async () => {
  _resetStoreForTests();
  await loadStore();
  assert.equal(getSnapshot().state.settings.lastBackupAt, undefined);
  actions.recordBackup();
  const at = getSnapshot().state.settings.lastBackupAt;
  assert.ok(at);
  await restart();
  assert.equal(getSnapshot().state.settings.lastBackupAt, at);
});
