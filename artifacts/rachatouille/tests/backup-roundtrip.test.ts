// Feature 6 — JSON plan import + full backup/restore keep every piece of data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { createInitialState } from '../src/lib/seed';
import { applyPlanImport, buildBackup, countRecords, parseImportFile } from '../src/lib/importExport';
import { progressKey } from '../src/lib/daily';
import type { AppState, Plan } from '../src/lib/types';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = JSON.parse(readFileSync(path.join(here, '../src/data/plan-semaine-1.json'), 'utf8')) as Plan;

function richState(): AppState {
  const s = createInitialState();
  const id = s.plans[0].planId;
  s.progress[progressKey(id, 'day-1-core')] = { status: 'done', minutesSpent: 31, completedOn: '2026-12-01', feedback: { enjoyment: 'aime', difficulty: 'juste_bien', note: 'génial' } };
  s.progress[progressKey(id, 'day-2-core')] = { status: 'skipped' };
  s.studyDays = { '2026-12-01': 31 };
  s.vocab.push({ id: 'v-x', term: 'flâner', kind: 'mot', status: 'utilise', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-02T10:00:00Z' });
  s.interests.push({ id: 'i-x', text: 'urbanisme', kind: 'interet', createdAt: '2026-12-01T10:00:00Z' });
  s.notes.push({ id: 'n-x', text: 'Plus de fictions audio', createdAt: '2026-12-01T10:00:00Z' });
  s.bonus[0].done = true;
  s.reviews[id] = { planId: id, updatedAt: '2026-12-06T10:00:00Z', workload: 'plus_costaud', answers: { enjoyedMost: 'Le reportage', speaking: 'Un appel en français' } };
  s.settings.lastWelcomeDate = '2026-12-04';
  (s as Record<string, unknown>).someFutureField = { keep: 1 };
  return s;
}

test('backup → restore is lossless (deep equal), including reviews, vocab type, skips and unknown fields', () => {
  const s = richState();
  const text = JSON.stringify(buildBackup(s));
  const r = parseImportFile(text, createInitialState());
  assert.ok(r.ok);
  if (!r.ok || r.preview.kind !== 'backup') throw new Error('expected backup');
  assert.deepEqual(r.preview.state, JSON.parse(JSON.stringify(s)));
  assert.equal(r.preview.counts.reviews, 1);
  assert.deepEqual(r.preview.counts, countRecords(s));
});

test('a backup from before reviews existed still restores', () => {
  const s = richState() as Partial<AppState>;
  delete s.reviews;
  const r = parseImportFile(JSON.stringify(buildBackup(s as AppState)), createInitialState());
  assert.ok(r.ok);
  if (r.ok && r.preview.kind === 'backup') assert.deepEqual(r.preview.state.reviews, {});
});

test('a corrupted backup is rejected with readable errors', () => {
  const s = richState();
  const b = buildBackup(s) as { data: Record<string, unknown> };
  b.data.vocab = [{ id: 'v', meaning: 'pas de terme' }];
  b.data.bonus = [{ title: 'sans lien' }];
  b.data.reviews = [];
  const r = parseImportFile(JSON.stringify(b), s);
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.ok(r.errors.some((e) => e.includes('Garde-Manger')));
    assert.ok(r.errors.some((e) => e.includes('Dessert')));
    assert.ok(r.errors.some((e) => e.includes('reviews')));
  }
});

test('importing a new week keeps last week and its review; re-importing it keeps progress', () => {
  const s = richState();
  const week2: Plan = { ...structuredClone(fixture), planId: 'semaine-2', title: 'Semaine 2' };
  let next = applyPlanImport(s, week2);
  assert.equal(next.plans.length, 2);
  assert.equal(next.activePlanId, 'semaine-2');
  assert.ok(next.reviews[s.plans[0].planId], 'week 1 review kept');
  next = { ...next, progress: { ...next.progress, [progressKey('semaine-2', 'day-1-core')]: { status: 'done', minutesSpent: 20 } } };
  const again = applyPlanImport(next, week2);
  assert.equal(again.plans.length, 2);
  assert.equal(again.progress[progressKey('semaine-2', 'day-1-core')].minutesSpent, 20);
});
