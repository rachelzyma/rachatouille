// Feature 4 — vocabulary (Garde-Manger) and interests management through the store actions.
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { actions, getSnapshot, loadStore } from '../src/lib/store';

test('add, edit (with type), cycle status and delete a vocab item', async () => {
  await loadStore();
  const before = getSnapshot().state.vocab.length;
  actions.addVocab({ term: 'flâner', meaning: 'se promener' });
  let v = getSnapshot().state.vocab.at(-1)!;
  assert.equal(v.status, 'a_pratiquer');
  assert.ok(v.createdAt);
  assert.equal(getSnapshot().state.vocab.length, before + 1);

  actions.updateVocab(v.id, { meaning: 'se promener sans but', kind: 'mot', status: 'utilise' });
  v = getSnapshot().state.vocab.find((x) => x.id === v.id)!;
  assert.equal(v.meaning, 'se promener sans but');
  assert.equal(v.kind, 'mot');
  assert.equal(v.status, 'utilise');
  assert.ok(v.updatedAt);

  actions.removeVocab(v.id);
  assert.equal(getSnapshot().state.vocab.length, before);
});

test('add, rename and remove interests and topics to avoid', () => {
  actions.addInterest('urbanisme', 'interet');
  actions.addInterest('faits divers', 'a_eviter');
  const s = getSnapshot().state;
  const like = s.interests.find((i) => i.text === 'urbanisme')!;
  const avoid = s.interests.find((i) => i.text === 'faits divers')!;
  assert.equal(like.kind, 'interet');
  assert.equal(avoid.kind, 'a_eviter');
  actions.updateInterest(like.id, 'urbanisme et architecture');
  assert.equal(getSnapshot().state.interests.find((i) => i.id === like.id)!.text, 'urbanisme et architecture');
  actions.removeInterest(avoid.id);
  assert.ok(!getSnapshot().state.interests.some((i) => i.id === avoid.id));
});
