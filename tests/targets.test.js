import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, defaultAppState } from '../src/state.js';
import { TARGET_SETS, targetsOf } from '../src/targets.js';
import { detailEdit } from '../src/ui/detail-model.js';

test('target presets match the directive', () => {
  assert.deepEqual(TARGET_SETS.nearterm, { launch: 100, pv: 2, laser: 10 });
  assert.deepEqual(TARGET_SETS.stretch, { launch: 87.5, pv: 1.75, laser: 8 });
});

test('the dashboard loads with All, Near-term, Calendar and Base', () => {
  const s = defaultAppState();
  assert.equal(s.focus, null);
  assert.equal(s.targetSet, 'nearterm');
  assert.equal(s.view, 'calendar');
  assert.deepEqual(targetsOf(s), { launch: 100, pv: 2, laser: 10 });
  for (const id of ['launch', 'pv', 'laser']) assert.equal(s.techs[id].scenario, 'base');
});

test('near-term target years are calculated and precede stretch years', () => {
  const store = createStore();
  const near = Object.fromEntries(Object.entries(store.models()).map(([id, m]) => [id, m.target.year]));
  assert.equal(store.models().launch.target.label, 'late 2032');
  assert.equal(store.models().pv.target.label, 'late 2032');
  assert.equal(store.models().laser.target.label, 'late 2032');
  store.set({ targetSet: 'stretch' });
  assert.equal(store.get().targetSet, 'stretch');
  assert.deepEqual(targetsOf(store.get()), { launch: 87.5, pv: 1.75, laser: 8 });
  assert.equal(store.models().launch.target.label, 'early 2034');
  assert.equal(store.models().pv.target.label, 'early 2034');
  assert.equal(store.models().laser.target.label, 'early 2034');
  for (const id of ['launch', 'pv', 'laser']) assert.ok(near[id] < store.models()[id].target.year, id);
});

test('target presets change only the cost thresholds', () => {
  const store = createStore();
  const before = store.get().techs;
  store.set({ targetSet: 'stretch' });
  const after = store.get().techs;
  for (const id of ['launch', 'pv', 'laser']) {
    const { target: _a, targetPerKg: _b, ...rest } = after[id];
    const { target: _c, targetPerKg: _d, ...was } = before[id];
    assert.deepEqual(rest, was, id);
  }
});

test('editing one target switches to Custom and keeps the others', () => {
  const store = createStore();
  store.set({ techs: { laser: detailEdit('laser', store.get().techs.laser, 'target', 7) } });
  assert.equal(store.get().targetSet, 'custom');
  assert.deepEqual(targetsOf(store.get()), { launch: 100, pv: 2, laser: 7 });
  store.set({ targetSet: 'custom' });
  assert.deepEqual(targetsOf(store.get()), { launch: 100, pv: 2, laser: 7 });
  store.set({ targetSet: 'nearterm' });
  assert.deepEqual(targetsOf(store.get()), { launch: 100, pv: 2, laser: 10 });
});

test('non-target edits keep the selected target configuration', () => {
  const store = createStore();
  store.set({ techs: { pv: { lr: 0.25 } } });
  store.set({ scenario: 'aggressive' });
  assert.equal(store.get().targetSet, 'nearterm');
});

test('stretch Launch $87.50/kg is reached inside the 1,024-launch range, near its endpoint', () => {
  const store = createStore();
  store.set({ targetSet: 'stretch' });
  const l = store.models().launch;
  assert.equal(l.target.q, 996);
  assert.equal(l.target.beyondRange, false);
  assert.ok(l.target.year < l.endOfRange.year);
  assert.equal(l.probability.value, 0.5107);
});

test('one slider step lower pushes the stretch Launch crossing past the range: no combined date', () => {
  const store = createStore();
  store.set({ targetSet: 'stretch' });
  store.set({ techs: { launch: { lr: 0.216 } } });
  assert.equal(store.models().launch.target.q, 1032);
  assert.equal(store.models().launch.target.beyondRange, true);
  assert.equal(store.get().targetSet, 'stretch', 'a learning-rate change keeps the preset');
});

test('all three stretch targets fall in 2034 and form one milestone group', async () => {
  const { groupTargets, targetPoint } = await import('../src/composite/series.js');
  const store = createStore();
  store.set({ targetSet: 'stretch' });
  const pts = Object.values(store.models()).map((m) => targetPoint(m, 'calendar'));
  const groups = groupTargets(pts, (x) => (x - 2027) * 100, 14);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].members.length, 3);
  assert.equal(groups[0].label, '2034');
});
