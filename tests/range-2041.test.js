// Option A: Space PV and Laser experience ranges extend to at least Jan 1 2041 at their production
// rate (never shortened). The cost curve, milestone dates and Low (Conservative) results are unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/state.js';
import { createPvModel, createLaserModel, defaultState } from '../src/adapters/index.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const at = (scenario, targetSet = 'nearterm') => {
  const s = createStore();
  s.set({ targetSet });
  s.set({ scenario });
  return s.models();
};

test('Medium and High: Space PV and Laser ranges end exactly on Jan 1 2041', () => {
  for (const sc of ['base', 'aggressive']) {
    const m = at(sc);
    for (const id of ['pv', 'laser']) near(m[id].endOfRange.year, 2041, 1e-9, `${sc} ${id}`);
  }
  const m = at('base');
  near(m.laser.qMax, 1498.87, 0.01, 'Laser Medium 1.5 GW');
  near(m.pv.qMax / 1000, 210.9, 0.1, 'Space PV Medium 211 GW');
  near(m.laser.endOfRange.displayCost, 2.85, 0.005);
  near(m.pv.endOfRange.displayCost, 0.745, 0.0005);
});

test('Low: ranges already run past 2041 and are unchanged (10 doublings)', () => {
  const m = at('conservative');
  assert.equal(m.laser.qMax, 1024);
  assert.equal(m.pv.qMax, 200 * 1024);
  assert.ok(m.laser.endOfRange.year > 2041 && m.pv.endOfRange.year > 2041);
});

test('milestone dates are unchanged at every production rate and milestone set', () => {
  for (const set of ['nearterm', 'stretch']) {
    for (const sc of ['conservative', 'base', 'aggressive']) {
      const m = at(sc, set);
      for (const id of ['pv', 'laser']) {
        const fixed = (id === 'pv' ? createPvModel : createLaserModel)({ ...defaultState(id), scenario: sc, cadence: m[id].cadence, target: m[id].target.value, horizonRange: false });
        assert.equal(m[id].target.year, fixed.target.year, `${set} ${sc} ${id}`);
        assert.equal(m[id].target.q, fixed.target.q, `${set} ${sc} ${id}`);
      }
    }
  }
});

test('the standalone 10-doubling range is available with horizonRange: false', () => {
  assert.equal(createLaserModel({ ...defaultState('laser'), horizonRange: false }).qMax, 1024);
  assert.equal(createPvModel({ ...defaultState('pv'), horizonRange: false }).qMax, 204800);
});
