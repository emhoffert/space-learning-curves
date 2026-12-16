// Standalone parity: the adapters must reproduce each sibling simulator's pinned default results
// (from their tests/regression.test.js) at identical inputs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLaunchModel, createPvModel, createLaserModel, defaultState } from '../src/adapters/index.js';
import { formatCostPerKg } from '../src/vendor/launch/format.js';
import { fmt as pvFmt } from '../src/vendor/pv/tech/pv.js';
import { fmt as laserFmt } from '../src/vendor/laser/tech/laser.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const launch = () => createLaunchModel(defaultState('launch'));
const pv = () => createPvModel(defaultState('pv'));
const laser = (patch = {}) => createLaserModel({ ...defaultState('laser'), ...patch });

test('Launch defaults match the standalone pinned results', () => {
  const m = launch();
  assert.equal(formatCostPerKg(m.endOfRange.displayCost), '$86.62/kg');
  assert.equal(formatCostPerKg(m.displayC0), '$1,000/kg');
  assert.equal(m.target.q, 682);
  assert.equal(m.target.label, 'late 2032');
  assert.equal(m.probability.value, 0.5908);
});

test('Space PV defaults match the standalone pinned results', () => {
  const m = pv();
  assert.equal(pvFmt.cost(m.endOfRange.displayCost), '$0.752/W');
  assert.equal(pvFmt.q(m.target.q), '84.4 GW');
  assert.equal(m.target.label, 'mid 2038');
  assert.equal(pvFmt.probability(m.probability.value), '68%');
  near(m.probability.value, 0.676, 0.0005);
});

test('Laser defaults and scenario dates match the standalone pinned results', () => {
  const m = laser();
  assert.equal(laserFmt.cost(m.endOfRange.displayCost), '$3.22/W');
  assert.equal(laserFmt.q(m.target.q), '261 MW');
  assert.equal(m.target.label, 'early 2037');
  assert.equal(m.probability.value, 0.7637);
  assert.equal(laser({ scenario: 'conservative' }).target.label, 'late 2050');
  assert.equal(laser({ scenario: 'aggressive' }).target.label, 'mid 2033');
});

test('derived composite values at defaults', () => {
  const [l, p, z] = [launch(), pv(), laser()];
  near(l.indexAtQ(l.qMax), 8.662, 0.001, 'launch end index');
  near(p.indexAtQ(p.qMax), 10.737, 0.001, 'pv end index');
  near(z.indexAtQ(z.qMax), 10.737, 0.001, 'laser end index');
  near(l.target.index, 10, 1e-9); near(p.target.index, 14.286, 0.001); near(z.target.index, 16.667, 0.001);
  near(l.target.d, Math.log2(682), 1e-12); near(p.target.d, 8.7204, 1e-4); near(z.target.d, 8.0296, 1e-4);
  near(l.endOfRange.year, 2034.1228, 1e-4); near(p.endOfRange.year, 2040.9212, 1e-4); near(z.endOfRange.year, 2040.1909, 1e-4);
});
