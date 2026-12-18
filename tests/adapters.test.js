import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLaunchModel, createPvModel, createLaserModel, defaultState, createModel } from '../src/adapters/index.js';
import { findTargetLaunch, unitCost } from '../src/vendor/launch/model.js';
import { simulateUncertainty } from '../src/vendor/launch/montecarlo.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const ids = ['launch', 'pv', 'laser'];
const make = (id, patch = {}) => createModel(id, { ...defaultState(id), ...patch });

test('calendar mapping round-trips and the index starts at 100', () => {
  for (const id of ids) {
    const m = make(id);
    assert.equal(m.indexAtQ(m.q0), 100, id);
    assert.equal(m.doublingsAtQ(m.q0), 0, id);
    assert.equal(m.yearAtQ(m.q0), m.startYear, id);
    for (const q of [m.q0 * 3, m.qMax / 2, m.qMax]) near(m.qAtYear(m.yearAtQ(q)), q, q * 1e-9, id);
  }
});

test('bands are ordered at every point and the median starts at index 100', () => {
  for (const id of ids) {
    const b = make(id).bands();
    assert.equal(b.p50[0].index, 100, id);
    for (let i = 0; i < b.p50.length; i++) {
      const v = ['p5', 'p25', 'p50', 'p75', 'p95'].map((k) => b[k][i].index);
      for (let k = 1; k < v.length; k++) assert.ok(v[k - 1] <= v[k] + 1e-12, `${id} point ${i}`);
      assert.equal(b.p5[i].year, b.p95[i].year);
    }
  }
});

test('Launch samples are whole launch numbers ending at maxLaunches', () => {
  const s = make('launch').samples();
  assert.ok(s.every((p) => Number.isInteger(p.q)));
  assert.equal(s.at(-1).q, 50000); // Base through 2041
});

test('learning rate 0 makes the target unreachable without a year', () => {
  for (const id of ids) {
    const t = make(id, { lr: 0 }).target;
    assert.equal(t.status, 'unreachable', id);
    assert.equal(t.year, null, id);
    assert.equal(t.label, 'not reached', id);
  }
});

test('a target at or above the starting cost is met at the start', () => {
  const patches = { launch: { targetPerKg: 2000 }, pv: { target: 9 }, laser: { target: 40 } };
  for (const id of ids) {
    const m = make(id, patches[id]);
    assert.equal(m.target.status, 'start', id);
    assert.equal(m.target.year, m.startYear, id);
  }
});

test('a custom cadence with zero growth gives finite, linear years', () => {
  const custom = { launch: { firstYear: 50, growth: 0 }, pv: { first: 500, growth: 0 }, laser: { first: 2, growth: 0 } };
  for (const id of ids) {
    const m = make(id, { scenario: 'custom', cadence: custom[id] });
    assert.ok(Number.isFinite(m.endOfRange.year), id);
    assert.ok(Number.isFinite(m.target.year), id);
  }
  const l = make('launch', { scenario: 'custom', cadence: { firstYear: 50, growth: 0 } });
  near(l.yearAtQ(101), 2029, 1e-12);
});

test('a target beyond the displayed range keeps its year and is flagged', () => {
  const m = make('pv', { target: 0.5 });
  assert.equal(m.target.status, 'reached');
  assert.equal(m.target.beyondRange, true);
  assert.ok(m.target.year > m.endOfRange.year);
});

test('laser starting point sets c0 and q0 together', () => {
  const m = make('laser', { startingPoint: 'narrow' });
  assert.equal(m.c0, 100); assert.equal(m.q0, 0.01);
  const c = make('laser', { startingPoint: 'custom', c0: 50, q0: 2 });
  assert.equal(c.c0, 50); assert.equal(c.q0, 2);
});

test('snapshot returns the Phase 2 fields for each technology', () => {
  const l = make('launch').snapshot(2030);
  for (const k of ['year', 'q', 'cost', 'index', 'scenario', 'uncertainty', 'costPerLaunchM', 'costPerKg', 'payloadKg', 'cumulativeLaunches']) assert.ok(k in l, `launch ${k}`);
  // Launches completed by the year, one less than the launch number qAtYear gives.
  near(l.cumulativeLaunches, make('launch').qAtYear(2030) - 1, 1e-9);
  const p = make('pv').snapshot(2035);
  for (const k of ['costPerW', 'wPerKg', 'cumulativeMW']) assert.ok(k in p, `pv ${k}`);
  const z = make('laser').snapshot(2035);
  for (const k of ['costPerWOptical', 'kgPerKwOptical', 'wallPlugEfficiency', 'effectiveCumulativeMWOptical']) assert.ok(k in z, `laser ${k}`);
  assert.equal(z.kgPerKwOptical, 10); assert.equal(z.wallPlugEfficiency, 0.4);
  assert.ok(z.uncertainty.p5 <= z.uncertainty.p50 && z.uncertainty.p50 <= z.uncertainty.p95);
  assert.equal(make('pv').snapshot(2000).year, 2027, 'years before the start clamp to the start year');
});

test('payloadTonnes defaults to 100 and drives every launch $/kg consistently', () => {
  const base = make('launch');
  const same = make('launch', { payloadTonnes: 100 });
  assert.equal(base.payloadTonnes, 100);
  assert.deepEqual(same.target, base.target);
  const m = make('launch', { payloadTonnes: 150 });
  assert.equal(m.costAtQ(500), base.costAtQ(500));
  assert.equal(m.indexAtQ(500), base.indexAtQ(500));
  near(m.endOfRange.displayCost, base.endOfRange.displayCost * 2 / 3, 1e-9);
  near(m.target.index, 15, 1e-12);
  assert.equal(m.target.q, findTargetLaunch(100, 0.217, 15).launch);
  assert.equal(m.target.year, m.yearAtQ(m.target.q));
  assert.equal(m.probability.value, simulateUncertainty({ startingCost: 100, mean: 0.217, sd: 0.05, maxLaunches: m.qMax, targetCost: 15 }).probability);
  const s = m.snapshot(2031);
  assert.equal(s.payloadKg, 150000);
  near(s.costPerKg, (s.costPerLaunchM * 1e6) / 150000, 1e-9);
  near(m.displayCostAtQ(1), 1000 * 2 / 3, 1e-9);
  near(s.costPerLaunchM, unitCost(s.q, 100, 0.217), 1e-12);
});

test('named factories match createModel', () => {
  assert.equal(createLaunchModel(defaultState('launch')).id, 'launch');
  assert.equal(createPvModel(defaultState('pv')).id, 'pv');
  assert.equal(createLaserModel(defaultState('laser')).id, 'laser');
});
