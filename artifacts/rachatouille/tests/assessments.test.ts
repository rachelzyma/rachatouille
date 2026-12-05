// Speaking assessments (learnerSnapshot) and dateless plan imports.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createInitialState } from '../src/lib/seed';
import { applyPlanImport, buildBackup, countRecords, parseImportFile } from '../src/lib/importExport';
import { latestAssessments, normalizeAssessment } from '../src/lib/assessments';
import { buildMarkdownSummary } from '../src/lib/markdown';
import { nextMonday, toDateKey } from '../src/lib/dates';
import type { Plan } from '../src/lib/types';

function planWith(id: string, snapshot?: unknown, start: string | null = '2026-12-07'): Plan {
  const base = structuredClone(createInitialState().plans[0]);
  return {
    ...base,
    planId: id,
    title: id,
    dateRange: { startDate: start, endDate: null, dateMode: start ? 'absolute' : 'relative' },
    ...(snapshot ? { learnerSnapshot: snapshot } : {}),
  } as Plan;
}

const snap1 = {
  date: '2026-12-06',
  focusAreas: ['Subjonctif après « il faut que »', 'Nuancer une opinion'],
  dimensions: {
    fluidité: { observation: 'Peu d’hésitations sur les sujets familiers.', level: 'point fort' },
    grammaire: { observation: 'Indicatif à la place du subjonctif.', level: 'priorité' },
    idiomaticité: { observation: 'Calques de l’anglais.', level: 'noté 7/10' }, // invalid level → dropped
    vide: { observation: '' }, // no observation → dropped
  },
  notes: 'Prononciation non évaluée (texte seulement).',
};

test('normalizeAssessment keeps only usable, qualitative parts', () => {
  const a = normalizeAssessment(snap1, { id: 'x', date: '2026-01-01' })!;
  assert.equal(a.date, '2026-12-06');
  assert.equal(a.source, 'chatgpt');
  assert.deepEqual(Object.keys(a.dimensions), ['fluidité', 'grammaire', 'idiomaticité']);
  assert.equal(a.dimensions.idiomaticité.level, undefined);
  assert.equal(a.dimensions.grammaire.level, 'priorité');
  assert.equal(normalizeAssessment({ focusAreas: [] }, { id: 'x', date: '2026-01-01' }), null);
  assert.equal(normalizeAssessment('n’importe quoi', { id: 'x', date: '2026-01-01' }), null);
});

test('importing a plan saves its learnerSnapshot once (re-import replaces, never duplicates)', () => {
  const s0 = createInitialState();
  const p = planWith('semaine-2', snap1);
  const res = parseImportFile(JSON.stringify(p), s0);
  assert.ok(res.ok && res.preview.kind === 'plan' && res.preview.hasSnapshot);
  const s1 = applyPlanImport(s0, p);
  assert.equal(s1.assessments.length, 1);
  assert.equal(s1.assessments[0].planId, 'semaine-2');
  const s2 = applyPlanImport(s1, { ...p, learnerSnapshot: { ...snap1, focusAreas: ['Liaisons'] } });
  assert.equal(s2.assessments.length, 1);
  assert.deepEqual(s2.assessments[0].focusAreas, ['Liaisons']);
  const s3 = applyPlanImport(s2, planWith('semaine-3', { ...snap1, date: '2026-12-13', focusAreas: ['Registre soutenu'] }));
  assert.equal(s3.assessments.length, 2);
  assert.deepEqual(latestAssessments(s3, 1)[0].focusAreas, ['Registre soutenu']);
  // A plan without a snapshot leaves the history alone.
  assert.equal(applyPlanImport(s3, planWith('semaine-4')).assessments.length, 2);
});

test('assessments survive a backup round-trip', () => {
  const s = applyPlanImport(createInitialState(), planWith('semaine-2', snap1));
  const res = parseImportFile(JSON.stringify(buildBackup(s)), createInitialState());
  assert.ok(res.ok && res.preview.kind === 'backup');
  if (res.ok && res.preview.kind === 'backup') {
    assert.equal(res.preview.counts.assessments, 1);
    assert.deepEqual(res.preview.state.assessments, s.assessments);
  }
  assert.equal(countRecords(s).assessments, 1);
  // Older backups without assessments still load.
  const old = buildBackup(createInitialState()) as { data: Record<string, unknown> };
  delete old.data.assessments;
  const r2 = parseImportFile(JSON.stringify(old), createInitialState());
  assert.ok(r2.ok && r2.preview.kind === 'backup' && Array.isArray(r2.preview.state.assessments));
});

test('the ChatGPT bilan shows the last 3 snapshots, newest first, and asks for a new one', () => {
  let s = createInitialState();
  ['2026-11-15', '2026-11-22', '2026-11-29', '2026-12-06'].forEach((d, i) => {
    s = applyPlanImport(s, planWith(`s${i}`, { ...snap1, date: d, focusAreas: [`priorité ${d}`] }));
  });
  const md = buildMarkdownSummary(s, '2026-12-06');
  assert.match(md, /Mon oral : derniers points/);
  assert.ok(md.indexOf('priorité 2026-12-06') < md.indexOf('priorité 2026-11-29'));
  assert.match(md, /priorité 2026-11-22/);
  assert.doesNotMatch(md, /priorité 2026-11-15/);
  assert.match(md, /\*\*grammaire\*\* \(priorité\) : Indicatif/);
  assert.match(md, /learnerSnapshot/);
  const json = JSON.parse(md.split('```json\n')[1].split('\n```')[0]);
  assert.ok(json.learnerSnapshot.focusAreas);
  assert.ok(json.learnerSnapshot.dimensions['nuance et registre']);
});

test('a plan without dates asks for a start day (default next Monday) and uses it', () => {
  const s0 = createInitialState();
  const p = planWith('sans-dates', undefined, null);
  const res = parseImportFile(JSON.stringify(p), s0);
  assert.ok(res.ok && res.preview.kind === 'plan');
  if (!res.ok || res.preview.kind !== 'plan') return;
  assert.equal(res.preview.needsStartDate, true);
  assert.equal(res.preview.suggestedStart, nextMonday(toDateKey()));
  const s1 = applyPlanImport(s0, p, '2026-12-14');
  assert.equal(s1.plans.find((x) => x.planId === 'sans-dates')!.dateRange!.startDate, '2026-12-14');
  // Plans that have their own dates keep them.
  const dated = parseImportFile(JSON.stringify(planWith('avec-dates')), s0);
  assert.ok(dated.ok && dated.preview.kind === 'plan' && !dated.preview.needsStartDate);
  assert.equal(applyPlanImport(s0, planWith('avec-dates'), '2030-01-01').plans.at(-1)!.dateRange!.startDate, '2026-12-07');
});
