// Feature 3 & 4 — bonus library filters/search and Garde-Manger search.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { filterBonus, filterVocab, fold, groupByTopic, guessKind, lengthBucket } from '../src/lib/search';
import { createInitialState } from '../src/lib/seed';
import type { BonusResource, VocabItem } from '../src/lib/types';

const b = (over: Partial<BonusResource>): BonusResource => ({
  id: Math.random().toString(36).slice(2), title: 'x', url: 'https://example.fr', topic: 'Société', format: 'podcast', addedAt: '', ...over,
});

const lib = [
  b({ title: 'Les Pieds sur terre', publisher: 'France Culture', topic: 'Société', format: 'podcast', estimatedMinutes: 28 }),
  b({ title: 'Histoire de l’Élysée', publisher: 'Arte', topic: 'Histoire', format: 'vidéo', estimatedMinutes: 52, done: true }),
  b({ title: 'Recette du clafoutis', topic: 'Cuisine', format: 'article', estimatedMinutes: 8 }),
  b({ title: 'Catalogue Radio France', topic: 'Divers', format: 'catalogue' }),
];

test('fold strips accents, apostrophes and case', () => {
  assert.equal(fold('  Élysée  D’ÉTÉ '), "elysee d'ete");
});

test('search is accent-insensitive, multi-word, and covers publisher/description', () => {
  assert.deepEqual(filterBonus(lib, { query: 'elysee' }).map((x) => x.topic), ['Histoire']);
  assert.deepEqual(filterBonus(lib, { query: 'culture pieds' }).map((x) => x.topic), ['Société']);
  assert.equal(filterBonus(lib, { query: 'introuvable' }).length, 0);
  assert.equal(filterBonus(lib, { query: '' }).length, 4);
});

test('topic, format, length and hide-done filters combine', () => {
  assert.equal(filterBonus(lib, { topic: 'Cuisine' }).length, 1);
  assert.equal(filterBonus(lib, { format: 'vidéo' }).length, 1);
  assert.equal(filterBonus(lib, { length: 'court' })[0].topic, 'Cuisine');
  assert.equal(filterBonus(lib, { length: 'moyen' })[0].topic, 'Société');
  assert.equal(filterBonus(lib, { length: 'long' })[0].topic, 'Histoire');
  assert.equal(filterBonus(lib, { hideDone: true }).length, 3);
  assert.equal(filterBonus(lib, { format: 'podcast', length: 'long' }).length, 0);
});

test('length buckets', () => {
  assert.equal(lengthBucket(undefined), 'inconnu');
  assert.equal(lengthBucket(15), 'court');
  assert.equal(lengthBucket(35), 'moyen');
  assert.equal(lengthBucket(36), 'long');
});

test('groupByTopic keeps first-seen order', () => {
  assert.deepEqual(groupByTopic(lib).map(([t]) => t), ['Société', 'Histoire', 'Cuisine', 'Divers']);
});

test('the seeded bonus library (from the pack) is searchable by category', () => {
  const s = createInitialState();
  assert.ok(s.bonus.length > 0);
  for (const t of new Set(s.bonus.map((x) => x.topic))) assert.ok(filterBonus(s.bonus, { topic: t }).length > 0);
});

const v = (over: Partial<VocabItem>): VocabItem => ({ id: Math.random().toString(36), term: 'x', status: 'a_pratiquer', createdAt: '', ...over });
const vocab = [
  v({ term: 'avoir le cafard', meaning: 'être triste', kind: 'expression' }),
  v({ term: 'flâner', meaning: 'se promener sans but', status: 'utilise' }),
  v({ term: 'Il n’en reste pas moins que…', meaning: 'pour maintenir un point', kind: 'tournure', status: 'maitrise' }),
];

test('Garde-Manger search, status and kind filters', () => {
  assert.equal(filterVocab(vocab, { query: 'flaner' })[0].term, 'flâner');
  assert.equal(filterVocab(vocab, { query: 'triste' })[0].term, 'avoir le cafard');
  assert.equal(filterVocab(vocab, { status: 'maitrise' }).length, 1);
  assert.equal(filterVocab(vocab, { kind: 'mot' })[0].term, 'flâner', 'kind guessed for untyped single word');
  assert.equal(filterVocab(vocab, { kind: 'tournure', status: 'a_pratiquer' }).length, 0);
});

test('guessKind', () => {
  assert.equal(guessKind('flâner'), 'mot');
  assert.equal(guessKind('avoir le cafard'), 'expression');
  assert.equal(guessKind('Je ne sais pas trop quoi en penser.'), 'phrase');
});
