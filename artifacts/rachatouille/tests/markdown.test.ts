// Feature 7 — weekly review + Markdown bilan for ChatGPT contains everything needed for the next plan.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildMarkdownSummary, nextMonday, suggestPlanId } from '../src/lib/markdown';
import { applyPlanImport, parseImportFile } from '../src/lib/importExport';
import { createInitialState } from '../src/lib/seed';
import { progressKey } from '../src/lib/daily';
import type { AppState, Plan } from '../src/lib/types';

const TODAY = '2026-12-06'; // a Sunday (check-in day)

function filled(): AppState {
  const s = createInitialState();
  const plan = s.plans[0];
  plan.dateRange = { startDate: '2026-11-30', endDate: null, dateMode: 'relative' }; // ends Sun 2026-12-06
  const id = plan.planId;
  s.progress[progressKey(id, 'day-1-core')] = { status: 'done', minutesSpent: 35, completedOn: '2026-11-30', feedback: { enjoyment: 'aime', difficulty: 'juste_bien', note: 'Super reportage' } };
  s.progress[progressKey(id, 'day-2-core')] = { status: 'skipped' };
  s.progress[progressKey(id, 'day-4-core')] = { status: 'done', minutesSpent: 15, completedOn: '2026-12-03', feedback: { enjoyment: 'pas_aime', difficulty: 'trop_difficile' } };
  s.studyDays = { '2026-11-30': 35, '2026-12-03': 15 };
  s.vocab.push({ id: 'v1', term: 'flâner', meaning: 'se promener', example: 'On a flâné le long du canal.', source: 'Les Pieds sur terre', kind: 'mot', status: 'utilise', createdAt: '2026-12-01T10:00:00Z' });
  s.interests.push({ id: 'i1', text: 'histoire de Paris', kind: 'interet', createdAt: '' }, { id: 'i2', text: 'politique politicienne', kind: 'a_eviter', createdAt: '' });
  s.notes.push({ id: 'n1', text: 'Plus de podcasts narratifs', createdAt: '2026-12-02T10:00:00Z' });
  s.bonus[0].done = true;
  s.reviews[id] = { planId: id, updatedAt: '', workload: 'plus_leger', answers: { enjoyedMost: 'Le reportage, très humain', speaking: 'Un café en français, stressant mais bien', nextSchedule: 'Pas de trajet jeudi; samedi chez mes parents', speakingFocus: 'nuancer une opinion' } };
  return s;
}

test('nextMonday and suggestPlanId', () => {
  assert.equal(nextMonday('2026-12-06'), '2026-12-07'); // Sunday → tomorrow
  assert.equal(nextMonday('2026-12-07'), '2026-12-14'); // Monday → next week
  assert.equal(nextMonday('2026-12-04'), '2026-12-07'); // Friday
  const s = createInitialState();
  assert.equal(suggestPlanId(s, '2026-12-07'), 'rachatouille-semaine-2-2026-12-07');
});

test('the bilan contains profile, schedule, numbers, day-by-day, review, vocab, interests, notes, bonus and rules', () => {
  const s = filled();
  const md = buildMarkdownSummary(s, TODAY);
  // profile + schedule
  assert.match(md, /B2 conversationnel/);
  assert.match(md, /Marche de trajet/);
  assert.match(md, /Pas de trajet jeudi; samedi chez mes parents/);
  assert.match(md, /Plus léger/);
  // numbers
  assert.match(md, /Essentiel : \*\*2\/7\*\*/);
  assert.match(md, /Passées : 1/);
  assert.match(md, /\*\*50 min\*\* consignées/);
  assert.match(md, /Jours où j’ai fait du français :\*\* 2\/7/);
  // day by day with resource URL, planned vs actual, feedback
  assert.match(md, /### Jour 1 — 2026-11-30/);
  assert.match(md, /https:\/\/podcasts\.apple\.com\/ca\/podcast\/les-pieds-sur-terre/);
  assert.match(md, /prévu 30 min · réel 35 min/);
  assert.match(md, /Ressenti : aimé, juste bien/);
  assert.match(md, /« Super reportage »/);
  // highlights + review
  assert.match(md, /Trop difficile :\*\* .+/);
  assert.match(md, /Le reportage, très humain/);
  assert.match(md, /stressant mais bien/);
  assert.match(md, /nuancer une opinion/);
  // vocab grouped by status, with example/source
  assert.match(md, /### Utilisé avec succès \(1\)/);
  assert.match(md, /\*\*flâner\*\* _mot_ — se promener \(ex\. « On a flâné le long du canal\. » · source : Les Pieds sur terre/);
  // interests merged with profile + avoid list
  assert.match(md, /histoire de Paris/);
  assert.match(md, /true crime/);
  assert.match(md, /politique politicienne/);
  assert.match(md, /Plus de podcasts narratifs/);
  assert.match(md, /Déjà dégustées/);
  // rules + JSON skeleton with the new planId and dates
  assert.match(md, /`rachatouille-semaine-2-2026-12-07`/);
  assert.match(md, /"startDate": "2026-12-07"/);
  assert.match(md, /"endDate": "2026-12-13"/);
  assert.match(md, /Canada/);
  assert.match(md, /speaking/);
  assert.match(md, /```json/);
});

test('the JSON skeleton in the bilan is valid JSON shaped like an importable plan', () => {
  const md = buildMarkdownSummary(filled(), TODAY);
  const json = md.split('```json\n')[1].split('\n```')[0];
  const plan = JSON.parse(json) as Plan;
  assert.equal(plan.schemaVersion, '1.0.0');
  assert.equal(plan.days[0].activities[0].isCore, true);
  for (const k of ['planId', 'title', 'dateRange', 'days']) assert.ok(k in plan);
});

test('a plan written from the bilan imports and adds its bonus resources (deduplicated)', () => {
  const s = filled();
  const base = s.plans[0];
  const next: Plan = {
    ...structuredClone(base),
    planId: 'rachatouille-semaine-2-2026-12-07',
    title: 'Semaine 2',
    dateRange: { startDate: '2026-12-07', endDate: '2026-12-13', dateMode: 'absolute' },
    bonusResources: [
      { title: 'Nouveau podcast', url: 'https://www.radiofrance.fr/franceculture/podcasts/exemple', topic: 'Histoire', format: 'podcast', estimatedMinutes: 25 },
      { title: 'Doublon', url: s.bonus[0].url },
      { title: 'Sans lien' },
    ],
  };
  const parsed = parseImportFile(JSON.stringify(next), s);
  assert.ok(parsed.ok);
  if (parsed.ok && parsed.preview.kind === 'plan') assert.equal(parsed.preview.bonusCount, 1);
  const after = applyPlanImport(s, next);
  assert.equal(after.bonus.length, s.bonus.length + 1);
  assert.equal(after.bonus.at(-1)!.title, 'Nouveau podcast');
  const md = buildMarkdownSummary(after, '2026-12-13');
  assert.match(md, /Semaines précédentes/);
  assert.match(md, /mon-francais-week-1-example/);
});

test('an empty bilan still works and asks ChatGPT to base itself on the data', () => {
  const md = buildMarkdownSummary(createInitialState(), TODAY);
  assert.match(md, /Pas de bilan écrit cette semaine/);
});

test('next plan starts the day after the current plan if it is still running', () => {
  const s = createInitialState();
  s.plans[0].dateRange = { startDate: '2026-12-03', endDate: null, dateMode: 'relative' }; // Thu → Wed 12-09
  const md = buildMarkdownSummary(s, TODAY);
  assert.match(md, /du jeudi 2026-12-10 au mercredi 2026-12-16/);
});
