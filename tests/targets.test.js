import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, defaultAppState } from '../src/state.js';
import { TARGET_SETS, targetsOf } from '../src/targets.js';
import { detailEdit } from '../src/ui/detail-model.js';

test('target presets match the directive', () => {
  assert.deepEqual(TARGET_SETS.nearterm, { launch: 100, pv: 3, laser: 15 });
  assert.deepEqual(TARGET_SETS.stretch, { launch: 35, pv: 1.5, laser: 7 });
});

test('the dashboard loads with All, Near-term, Calendar and Base', () => {
  const s = defaultAppState();
  assert.equal(s.focus, null);
  assert.equal(s.targetSet, 'nearterm');
  assert.equal(s.view, 'calendar');
  assert.deepEqual(targetsOf(s), { launch: 100, pv: 3, laser: 15 });
  for (const id of ['launch', 'pv', 'laser']) assert.equal(s.techs[id].scenario, 'base');
});

test('near-term target years are calculated and precede stretch years', () => {
  const store = createStore();
  const near = Object.fromEntries(Object.entries(store.models()).map(([id, m]) => [id, m.target.year]));
  // Launch on the extended (through 2041) Base cadence.
  assert.equal(store.models().launch.target.label, 'mid 2030');
  assert.equal(store.models().pv.target.label, 'early 2030');
  assert.equal(store.models().laser.target.label, 'mid 2030');
  store.set({ targetSet: 'stretch' });
  assert.equal(store.get().targetSet, 'stretch');
  assert.deepEqual(targetsOf(store.get()), { launch: 35, pv: 1.5, laser: 7 });
  assert.equal(store.models().launch.target.label, 'mid 2035');
  assert.equal(store.models().pv.target.label, 'early 2035');
  assert.equal(store.models().laser.target.label, 'early 2035');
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
  assert.deepEqual(targetsOf(store.get()), { launch: 100, pv: 3, laser: 7 });
  store.set({ targetSet: 'custom' });
  assert.deepEqual(targetsOf(store.get()), { launch: 100, pv: 3, laser: 7 });
  store.set({ targetSet: 'nearterm' });
  assert.deepEqual(targetsOf(store.get()), { launch: 100, pv: 3, laser: 15 });
});

test('non-target edits keep the selected target configuration', () => {
  const store = createStore();
  store.set({ techs: { pv: { lr: 0.25 } } });
  store.set({ scenario: 'aggressive' });
  assert.equal(store.get().targetSet, 'nearterm');
});

test('stretch Launch $35/kg: launch 13,349, inside the extended 50,000-launch range', () => {
  const store = createStore();
  store.set({ targetSet: 'stretch' });
  const l = store.models().launch;
  assert.equal(l.target.q, 13349);
  assert.equal(l.target.beyondRange, false);
  assert.equal(l.qMax, 50000);
  assert.ok(l.target.year < l.endOfRange.year);
});

test('a slightly lower Launch learning rate keeps the stretch crossing in range and keeps the preset', () => {
  const store = createStore();
  store.set({ targetSet: 'stretch' });
  store.set({ techs: { launch: { lr: 0.216 } } });
  assert.equal(store.models().launch.target.q, 14031);
  assert.equal(store.models().launch.target.beyondRange, false);
  assert.equal(store.get().targetSet, 'stretch', 'a learning-rate change keeps the preset');
});

test('option A stretch: all three targets cross in 2035, within 6 months, and form one milestone group', async () => {
  const { groupTargets, targetPoint } = await import('../src/composite/series.js');
  const store = createStore();
  store.set({ targetSet: 'stretch' });
  const years = Object.values(store.models()).map((m) => m.target.year);
  assert.ok((Math.max(...years) - Math.min(...years)) * 12 < 6, 'crossings within six months');
  const pts = Object.values(store.models()).map((m) => targetPoint(m, 'calendar'));
  const groups = groupTargets(pts, (x) => (x - 2027) * 100, 14);
  assert.deepEqual(groups.map((g) => [g.label, g.members.map((m) => m.id)]), [['2035', ['laser', 'pv', 'launch']]]);
});

test('near-term: Launch $100/kg, Space PV $3/W and Laser $15/W optical all cross in 2030, within 6 months, at Base', () => {
  const store = createStore();
  const years = Object.values(store.models()).map((m) => m.target.year);
  assert.ok((Math.max(...years) - Math.min(...years)) * 12 < 6);
  assert.ok(years.every((y) => Math.floor(y) === 2030));
  assert.equal(store.models().launch.target.q, 682);
});
