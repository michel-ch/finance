// store.js's persistence seam: every write goes through save()/removeKey(),
// which mirror to window.FCCloud when the online build defines it and stay
// pure localStorage when it does not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeStore } from './harness.mjs';

test('without FCCloud a write is plain localStorage', () => {
  const { FCStore, mem } = makeStore();
  FCStore.create('goals', { id: 'g1', name: 'Bike', target: 500 });
  assert.equal(JSON.parse(mem.get('fc.data.p_test.goals'))[0].id, 'g1');
});

test('with FCCloud every save and removal is reported with its key', () => {
  const { FCStore, sandbox } = makeStore();
  const saves = [], removals = [];
  sandbox.FCCloud = { onSave: (k, v) => saves.push([k, v]), onRemove: (k) => removals.push(k) };

  FCStore.create('goals', { id: 'g1', name: 'Bike', target: 500 });
  assert.ok(saves.some(([k, v]) => k === 'fc.data.p_test.goals' && v[0].id === 'g1'));

  FCStore.wipeProfileData('p_test');
  // create() also recomputes the cached tables, so more than one key is wiped.
  assert.ok(removals.includes('fc.data.p_test.goals'));
  assert.ok(removals.every((k) => k.startsWith('fc.data.p_test.')));
  assert.equal(FCStore.list('goals').length, 0);
});

test('wipeProfileData leaves other profiles and device-local keys alone', () => {
  const { FCStore, localStorage, sandbox } = makeStore();
  const removals = [];
  sandbox.FCCloud = { onSave: () => {}, onRemove: (k) => removals.push(k) };
  localStorage.setItem('fc.data.p_test.accounts', '[]');
  localStorage.setItem('fc.data.p_other.accounts', '[{"id":"keep"}]');
  localStorage.setItem('fc.session.v1', '{"profileId":"p_test"}');

  FCStore.wipeProfileData('p_test');

  assert.deepEqual(removals, ['fc.data.p_test.accounts']);
  assert.equal(localStorage.getItem('fc.data.p_other.accounts'), '[{"id":"keep"}]');
  assert.equal(localStorage.getItem('fc.session.v1'), '{"profileId":"p_test"}');
});
