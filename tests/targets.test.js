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
  // Launch on the extended (through 2041) Base cadence.
  assert.equal(store.models().launch.target.label, 'mid 2030');
  assert.equal(store.models().pv.target.label, 'late 2032');
  assert.equal(store.models().laser.target.label, 'late 2032');
  store.set({ targetSet: 'stretch' });
  assert.equal(store.get().targetSet, 'stretch');
  assert.deepEqual(targetsOf(store.get()), { launch: 87.5, pv: 1.75, laser: 8 });
  assert.equal(store.models().launch.target.label, 'early 2031');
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

test('stretch Launch $87.50/kg: launch 996, now well inside the extended 50,000-launch range', () => {
  const store = createStore();
  store.set({ targetSet: 'stretch' });
  const l = store.models().launch;
  assert.equal(l.target.q, 996);
  assert.equal(l.target.beyondRange, false);
  assert.equal(l.qMax, 50000);
  assert.ok(l.target.year < l.endOfRange.year);
});

test('a lower Launch learning rate no longer pushes the stretch crossing past the range', () => {
  const store = createStore();
  store.set({ targetSet: 'stretch' });
  store.set({ techs: { launch: { lr: 0.216 } } });
  assert.equal(store.models().launch.target.q, 1032);
  assert.equal(store.models().launch.target.beyondRange, false);
  assert.equal(store.get().targetSet, 'stretch', 'a learning-rate change keeps the preset');
});

test('with current stretch presets, Launch (2031) separates from Space PV and Laser (2034)', async () => {
  const { groupTargets, targetPoint } = await import('../src/composite/series.js');
  const store = createStore();
  store.set({ targetSet: 'stretch' });
  const pts = Object.values(store.models()).map((m) => targetPoint(m, 'calendar'));
  const groups = groupTargets(pts, (x) => (x - 2027) * 100, 14);
  assert.deepEqual(groups.map((g) => [g.label, g.members.map((m) => m.id)]), [['2031', ['launch']], ['2034', ['pv', 'laser']]]);
});
