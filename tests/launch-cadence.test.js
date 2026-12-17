// Extended Launch cadence through 2041: S-curve presets that integrate to the provisional cumulative
// totals, with the 2027 first-year anchors of the standalone presets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LAUNCH_TOTALS_2041, LAUNCH_SCENARIOS, cumulativeLaunches, launchAt, annualLaunches, horizonLaunches,
} from '../src/adapters/launch-cadence.js';
import { CADENCE_PRESETS, launchTime, launchesByTime } from '../src/vendor/launch/cadence.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const ids = ['conservative', 'base', 'aggressive'];

test('provisional 2041 totals', () => {
  assert.deepEqual(LAUNCH_TOTALS_2041, { conservative: 25000, base: 50000, aggressive: 100000 });
});

test('each preset integrates exactly to its 2041 total and keeps the 2027 anchor', () => {
  for (const id of ids) {
    const c = LAUNCH_SCENARIOS[id];
    near(cumulativeLaunches(14, c), LAUNCH_TOTALS_2041[id], 1e-6, id);
    near(cumulativeLaunches(1, c), CADENCE_PRESETS[id].firstYear, 1e-6, `${id} 2027 launches`);
    assert.equal(cumulativeLaunches(0, c), 0);
    near(c.plateau, LAUNCH_TOTALS_2041[id] / 7, 1e-9, 'plateau = twice the average annual rate');
  }
});

test('annual launches sum to the cumulative total and are positive, smooth and ordered', () => {
  const a = Object.fromEntries(ids.map((id) => [id, Array.from({ length: 14 }, (_, y) => annualLaunches(y, LAUNCH_SCENARIOS[id]))]));
  for (const id of ids) {
    near(a[id].reduce((s, v) => s + v, 0), LAUNCH_TOTALS_2041[id], 1e-6, id);
    for (let y = 1; y < 14; y++) {
      assert.ok(a[id][y] > a[id][y - 1], `${id} rises every year`);
      assert.ok(a[id][y] / a[id][y - 1] < 2.6, `${id} ${2027 + y}: no jump above 2.6x`);
    }
    assert.ok(a[id][13] / a[id][12] < 1.05, `${id} has levelled off by 2040`);
  }
  for (let y = 0; y < 14; y++) assert.ok(a.conservative[y] < a.base[y] && a.base[y] < a.aggressive[y], `ordered in ${2027 + y}`);
});

test('launch timing inverts cumulative launches (launch n happens when n - 1 are done)', () => {
  for (const id of ids) {
    const c = LAUNCH_SCENARIOS[id];
    assert.equal(launchAt(1, c), 0);
    for (const n of [2, 96, 682, 996, 4859, 20000]) near(cumulativeLaunches(launchAt(n, c), c), n - 1, 1e-6, `${id} ${n}`);
  }
});

test('custom cadence keeps the standalone constant-growth form', () => {
  const custom = { firstYear: 56, growth: 0.3 };
  assert.equal(cumulativeLaunches(3.5, custom), launchesByTime(3.5, custom));
  assert.equal(launchAt(682, custom), launchTime(682, custom));
});

test('the displayed range ends with the last whole launch by 2041.0', () => {
  for (const id of ids) {
    const n = horizonLaunches(2027, LAUNCH_SCENARIOS[id]);
    assert.equal(n, LAUNCH_TOTALS_2041[id]);
    assert.ok(2027 + launchAt(n, LAUNCH_SCENARIOS[id]) <= 2041);
  }
  assert.equal(horizonLaunches(2027, { firstYear: 56, growth: 0.3 }), Math.floor(launchesByTime(14, { firstYear: 56, growth: 0.3 })));
  assert.ok(horizonLaunches(2040, LAUNCH_SCENARIOS.base) >= 2, 'a late start still shows a curve');
});
