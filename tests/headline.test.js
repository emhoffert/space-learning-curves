import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/state.js';
import { detailEdit } from '../src/ui/detail-model.js';
import { headlineText } from '../src/ui/headline.js';

const head = (store) => headlineText(store.models(), store.get().targetSet);

test('near-term headline is the latest near-term target year', () => {
  assert.deepEqual(head(createStore()), {
    eyebrow: 'Near-term component milestone',
    label: 'All near-term component targets reached',
    value: 'mid 2030',
    sub: 'Latest of the Launch, Space PV and Laser near-term target dates (Launch mid 2030 · Space PV early 2030 · Laser mid 2030). Component milestone, not a system-cost result.',
  });
});

test('stretch headline is the calculated mid 2035 milestone', () => {
  const store = createStore();
  store.set({ targetSet: 'stretch' });
  const h = head(store);
  assert.equal(h.eyebrow, 'Stretch component milestone');
  assert.equal(h.label, 'All stretch component targets reached');
  assert.equal(h.value, 'mid 2035');
});

test('custom headline names the latest of the three custom dates', () => {
  const store = createStore();
  store.set({ techs: { pv: detailEdit('pv', store.get().techs.pv, 'target', 1) } });
  const h = head(store);
  assert.equal(h.eyebrow, 'Custom component milestone');
  assert.equal(h.label, 'All custom component targets reached');
  assert.equal(h.value, 'mid 2038');
  assert.match(h.sub, /^Latest of the three custom target dates \(Launch mid 2030 · Space PV mid 2038 · Laser mid 2030\)/);
});

test('headline updates with learning rates and scenarios', () => {
  const store = createStore();
  store.set({ scenario: 'conservative' });
  assert.equal(head(store).value, 'mid 2037'); // Conservative near-term: set by Laser $15/W optical
  store.set({ techs: { laser: { lr: 0.3 } } });
  assert.notEqual(head(store).value, 'mid 2037');
});

test('targets outside the modeled range give no combined date', () => {
  const store = createStore();
  store.set({ techs: { laser: { lr: 0 }, pv: detailEdit('pv', store.get().techs.pv, 'target', 0.5) } });
  const h = head(store);
  assert.equal(h.label, 'Not all selected component targets are reached by 2041.');
  assert.equal(h.value, '');
  assert.equal(h.sub, 'Not reached by 2041: Space PV (not within its modeled range), Laser (not within its modeled range). Reached: Launch mid 2030. Component milestone, not a system-cost result.');
});

test('stretch headline names Launch when its crossing moves past the modeled range', () => {
  const store = createStore();
  store.set({ targetSet: 'stretch' });
  store.set({ techs: { launch: { lr: 0.1 } } }); // $35/kg not reached within the model limit at 10%
  const h = head(store);
  assert.equal(h.label, 'Not all selected component targets are reached by 2041.');
  assert.equal(h.sub, 'Not reached by 2041: Launch (not within its modeled range). Reached: Space PV early 2035 · Laser early 2035. Component milestone, not a system-cost result.');
});
