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
    value: 'late 2032',
    sub: 'Latest of the Launch, Space PV and Laser near-term target dates (Launch mid 2030 · Space PV late 2032 · Laser late 2032). Component milestone, not a system-cost result.',
  });
});

test('stretch headline is the calculated early 2034 milestone', () => {
  const store = createStore();
  store.set({ targetSet: 'stretch' });
  const h = head(store);
  assert.equal(h.eyebrow, 'Stretch component milestone');
  assert.equal(h.label, 'All stretch component targets reached');
  assert.equal(h.value, 'early 2034');
});

test('custom headline names the latest of the three custom dates', () => {
  const store = createStore();
  store.set({ techs: { pv: detailEdit('pv', store.get().techs.pv, 'target', 1) } });
  const h = head(store);
  assert.equal(h.eyebrow, 'Custom component milestone');
  assert.equal(h.label, 'All custom component targets reached');
  assert.equal(h.value, 'mid 2038');
  assert.match(h.sub, /^Latest of the three custom target dates \(Launch mid 2030 · Space PV mid 2038 · Laser late 2032\)/);
});

test('headline updates with learning rates and scenarios', () => {
  const store = createStore();
  store.set({ scenario: 'conservative' });
  assert.equal(head(store).value, 'mid 2042');
  store.set({ techs: { laser: { lr: 0.3 } } });
  assert.notEqual(head(store).value, 'mid 2042');
});

test('targets outside the modeled range give no combined date', () => {
  const store = createStore();
  store.set({ techs: { laser: { lr: 0 }, pv: detailEdit('pv', store.get().techs.pv, 'target', 0.5) } });
  const h = head(store);
  assert.equal(h.label, 'Not all selected component targets are reached within the modeled range.');
  assert.equal(h.value, '');
  assert.equal(h.sub, 'Outside the modeled range: Space PV, Laser. Launch mid 2030. Component milestone, not a system-cost result.');
});

test('stretch headline names Launch when its crossing moves past the modeled range', () => {
  const store = createStore();
  store.set({ targetSet: 'stretch' });
  store.set({ techs: { launch: { lr: 0.1 } } }); // $87.50/kg not reached within the model limit at 10%
  const h = head(store);
  assert.equal(h.label, 'Not all selected component targets are reached within the modeled range.');
  assert.match(h.sub, /^Outside the modeled range: Launch\. Space PV early 2034 · Laser early 2034\./);
});
