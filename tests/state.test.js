import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, globalScenario } from '../src/state.js';

test('changing one technology recomputes only that model', () => {
  const store = createStore();
  const before = store.models();
  store.set({ techs: { pv: { lr: 0.25 } } });
  const after = store.models();
  assert.equal(after.launch, before.launch);
  assert.equal(after.laser, before.laser);
  assert.notEqual(after.pv, before.pv);
  assert.equal(after.pv.lr, 0.25);
});

test('the global scenario sets all three; overriding one makes it mixed', () => {
  const store = createStore();
  assert.equal(globalScenario(store.get()), 'base');
  store.set({ scenario: 'aggressive' });
  for (const id of ['launch', 'pv', 'laser']) assert.equal(store.get().techs[id].scenario, 'aggressive');
  assert.equal(store.models().laser.target.label, 'late 2028'); // Near-term $15/W optical (the app default), Aggressive
  store.set({ techs: { pv: { scenario: 'conservative' } } });
  assert.equal(globalScenario(store.get()), 'mixed');
});

test('view, focus and expanded are plain state and do not recompute models', () => {
  const store = createStore();
  const before = store.models();
  store.set({ view: 'doublings', focus: 'pv', expanded: 'laser' });
  assert.equal(store.get().view, 'doublings');
  assert.equal(store.models().pv, before.pv);
  store.set({ expanded: 'launch' });
  assert.equal(store.get().expanded, 'launch');
});

test('subscribers are told which models changed', () => {
  const store = createStore();
  let seen = null;
  store.subscribe((changed) => { seen = changed; });
  store.set({ techs: { launch: { lr: 0.3 } } });
  assert.deepEqual(seen, ['launch']);
});
