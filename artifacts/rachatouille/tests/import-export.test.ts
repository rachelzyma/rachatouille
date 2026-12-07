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

test('weekly vocabItems add new expressions and update matching terms without losing learner status', () => {
  const base = createInitialState();
  const existing = { ...base.vocab[0], status: 'maitrise' as const, meaning: 'Mon ancien sens' };
  const plan = JSON.parse(fixture) as Plan;
  plan.vocabItems = [
    { term: existing.term.toUpperCase(), meaning: 'Sens actualisé', example: 'Un exemple.', kind: 'expression' },
    { term: 'mettre les bouchées doubles', meaning: 'Accélérer ses efforts.', kind: 'expression' },
    { term: 'mettre   les bouchées doubles', meaning: 'Doublon à ignorer.' },
  ];
  const state = { ...base, vocab: [existing] };
  const parsed = parseImportFile(JSON.stringify(plan), state);
  assert.equal(parsed.ok, true);
  if (!parsed.ok || parsed.preview.kind !== 'plan') throw new Error('expected plan preview');
  assert.equal(parsed.preview.vocabCount, 2, 'preview counts unique terms only');
  const once = applyPlanImport(state, parsed.preview.plan);
  assert.equal(once.vocab.length, base.vocab.length + 1);
  const refreshed = once.vocab.find((v) => v.id === existing.id);
  assert.equal(refreshed?.meaning, 'Sens actualisé');
  assert.equal(refreshed?.status, 'maitrise');
  assert.equal(refreshed?.createdAt, existing.createdAt);
  assert.ok(once.vocab.some((v) => v.term === 'mettre les bouchées doubles' && v.status === 'a_pratiquer'));
  const twice = applyPlanImport(once, parsed.preview.plan);
  assert.equal(twice.vocab.length, once.vocab.length, 're-import does not duplicate vocabulary');
  assert.equal(twice.vocab.find((v) => v.id === existing.id)?.status, 'maitrise');
});

test('daily mot and expression are imported into the Garde-Manger', () => {
  const plan = JSON.parse(fixture) as Plan;
  plan.days[0].motDuJour = { term: 'un mot précis', meaning: 'Un sens précis.', kind: 'mot' };
  plan.days[0].expressionDuJour = { term: 'tirer son épingle du jeu', meaning: 'Réussir à se distinguer.', kind: 'expression' };
  const parsed = parseImportFile(JSON.stringify(plan), createInitialState());
  assert.equal(parsed.ok, true);
  if (!parsed.ok || parsed.preview.kind !== 'plan') throw new Error('expected plan preview');
  assert.equal(parsed.preview.vocabCount, 2);
  const imported = applyPlanImport(createInitialState(), parsed.preview.plan);
  assert.ok(imported.vocab.some((v) => v.term === 'un mot précis'));
  assert.ok(imported.vocab.some((v) => v.term === 'tirer son épingle du jeu'));
  assert.equal(imported.plans[0].days[0].motDuJour?.term, 'un mot précis');
  assert.equal(imported.plans[0].days[0].expressionDuJour?.term, 'tirer son épingle du jeu');
});

test('invalid vocabItems are rejected during weekly plan validation', () => {
  const plan = JSON.parse(fixture);
  plan.vocabItems = [{ meaning: 'Missing term' }];
  const parsed = parseImportFile(JSON.stringify(plan), createInitialState());
  assert.equal(parsed.ok, false);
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
