// Acceptance tests for JSON import/export (Section 12 of the Mon Français brief).
// Run: pnpm --filter @workspace/rachatouille run test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { createInitialState } from '../src/lib/seed';
import {
  applyPlanImport,
  buildBackup,
  buildMarkdownSummary,
  countRecords,
  parseImportFile,
} from '../src/lib/importExport';
import { croissantStreak, quoteOfTheDay, wordOfTheDay, citations } from '../src/lib/daily';
import { addDays, toDateKey } from '../src/lib/dates';
import type { AppState, Plan } from '../src/lib/types';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = readFileSync(path.join(here, '../src/data/plan-semaine-1.json'), 'utf8');

function withActivity(state: AppState): AppState {
  const plan = state.plans[0];
  const key = `${plan.planId}::day-1-core`;
  return {
    ...state,
    progress: {
      [key]: {
        status: 'done',
        minutesSpent: 28,
        completedOn: toDateKey(),
        completedAt: new Date().toISOString(),
        feedback: { enjoyment: 'aime', difficulty: 'juste_bien', note: 'Super reportage' },
      },
    },
    studyDays: { [toDateKey()]: 28 },
    interests: [{ id: 'i1', text: 'luxe', kind: 'interet', createdAt: new Date().toISOString() }],
    notes: [{ id: 'n1', text: 'Plus de podcasts', createdAt: new Date().toISOString() }],
  };
}

test('1. imports the included first-week plan', () => {
  const clean = { ...createInitialState(), plans: [], activePlanId: null };
  const res = parseImportFile(fixture, clean);
  assert.equal(res.ok, true);
  if (!res.ok || res.preview.kind !== 'plan') throw new Error('expected plan preview');
  assert.equal(res.preview.dayCount, 7);
  assert.equal(res.preview.activityCount, 7);
  const next = applyPlanImport(clean, res.preview.plan);
  assert.equal(next.plans.length, 1);
  assert.equal(next.activePlanId, 'mon-francais-week-1-example');
  assert.ok(next.plans[0].dateRange?.startDate, 'relative plan gets anchored to a start date');
});

test('2. invalid JSON shows a clear error and leaves data unchanged', () => {
  const state = withActivity(createInitialState());
  const before = JSON.stringify(state);
  const bad = parseImportFile('{ "planId": ', state);
  assert.equal(bad.ok, false);
  if (bad.ok) return;
  assert.match(bad.errors[0], /JSON valide/);
  const missing = parseImportFile(JSON.stringify({ schemaVersion: '1.0.0', title: 'x', days: [] }), state);
  assert.equal(missing.ok, false);
  assert.equal(JSON.stringify(state), before);
});

test('3. importing the same plan twice does not duplicate activities', () => {
  const state = withActivity(createInitialState());
  const res = parseImportFile(fixture, state);
  if (!res.ok || res.preview.kind !== 'plan') throw new Error('expected plan preview');
  assert.equal(res.preview.replacesExisting, true);
  const once = applyPlanImport(state, res.preview.plan);
  const twice = applyPlanImport(once, res.preview.plan);
  assert.equal(twice.plans.length, 1);
  assert.equal(countRecords(twice).activities, 7);
  assert.equal(Object.keys(twice.progress).length, 1, 'existing progress kept');
});

test('4–6. full backup round-trip preserves counts and key values', () => {
  const state = withActivity(createInitialState());
  const text = JSON.stringify(buildBackup(state));
  const clean = { ...createInitialState(), plans: [], vocab: [], bonus: [] };
  const res = parseImportFile(text, clean);
  if (!res.ok || res.preview.kind !== 'backup') throw new Error('expected backup preview');
  const restored = res.preview.state;
  assert.deepEqual(countRecords(restored), countRecords(state));
  assert.deepEqual(restored.progress, state.progress);
  assert.deepEqual(restored.vocab, state.vocab);
  assert.deepEqual(restored.plans, state.plans);
});

test('7. single-plan export re-imports', () => {
  const state = createInitialState();
  const text = JSON.stringify(state.plans[0]);
  const res = parseImportFile(text, { ...state, plans: [] });
  assert.equal(res.ok, true);
});

test('unknown fields are preserved through import and export', () => {
  const plan = JSON.parse(fixture) as Plan & { futureField?: string };
  plan.futureField = 'à garder';
  const state = applyPlanImport({ ...createInitialState(), plans: [] }, plan);
  const back = JSON.parse(JSON.stringify(buildBackup(state)));
  assert.equal(back.data.plans[0].futureField, 'à garder');
});

test('quote of the day is stable per date and rotates through the full list', () => {
  const today = toDateKey();
  assert.equal(quoteOfTheDay(today).id, quoteOfTheDay(today).id);
  const ids = new Set<number>();
  for (let i = 0; i < citations.length; i++) ids.add(quoteOfTheDay(addDays(today, i)).id);
  assert.equal(ids.size, citations.length);
});

test('mot du jour comes from the Garde-Manger', () => {
  const state = createInitialState();
  const w = wordOfTheDay(state.vocab);
  assert.ok(w && state.vocab.some((v) => v.id === w.id));
  assert.equal(wordOfTheDay([]), null);
});

test('croissant streak counts consecutive study days', () => {
  const today = toDateKey();
  const state = {
    ...createInitialState(),
    studyDays: { [today]: 20, [addDays(today, -1)]: 30, [addDays(today, -2)]: 15, [addDays(today, -4)]: 10 },
  };
  assert.equal(croissantStreak(state).count, 3);
  const notYet = { ...state, studyDays: { [addDays(today, -1)]: 30 } };
  assert.deepEqual(croissantStreak(notYet), { count: 1, studiedToday: false });
});

test('markdown summary for ChatGPT includes feedback', () => {
  const md = buildMarkdownSummary(withActivity(createInitialState()));
  assert.match(md, /Super reportage/);
  assert.match(md, /Garde-Manger/);
});
