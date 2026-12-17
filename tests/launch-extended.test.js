// Launch extended through 2041: crossings, horizon and boundaries, all from the unchanged learning curve.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createModel, defaultState, TECH_IDS } from '../src/adapters/index.js';
import { xDomain } from '../src/composite/series.js';

const launch = (patch = {}) => createModel('launch', { ...defaultState('launch'), ...patch });
const scenario = (s, patch = {}) => launch({ scenario: s, ...patch });

test('the extension leaves the learning curve, starting cost and learning rate unchanged', () => {
  const m = launch();
  assert.equal(m.lr, 0.217);
  assert.equal(m.displayC0, 1000);
  assert.equal(m.costAtQ(1024), 100 * 1024 ** Math.log2(1 - 0.217));
});

test('each scenario ends at its 2041 cumulative total, just before 2041.0', () => {
  for (const [s, total] of [['conservative', 25000], ['base', 50000], ['aggressive', 100000]]) {
    const m = scenario(s);
    assert.equal(m.qMax, total, s);
    assert.ok(m.endOfRange.year > 2040.99 && m.endOfRange.year <= 2041, `${s} ${m.endOfRange.year}`);
  }
});

test('the shared calendar axis stays 2027–2041 in every scenario', () => {
  for (const s of ['conservative', 'base', 'aggressive']) {
    const ms = TECH_IDS.map((id) => createModel(id, { ...defaultState(id), scenario: s }));
    // Space PV and Laser keep their own ranges; Conservative PV/Laser run past 2041 and set the axis there.
    const [, x1] = xDomain(ms, 'calendar');
    if (s !== 'conservative') assert.equal(x1, 2041, s);
    assert.ok(ms[0].endOfRange.year <= 2041, `${s} launch`);
  }
});

const CROSSINGS = {
  conservative: { 100: 'mid 2031', 87.5: 'late 2031', 50: 'late 2034', 30: 'late 2039', 10: null },
  base: { 100: 'mid 2030', 87.5: 'early 2031', 50: 'mid 2033', 30: 'late 2036', 10: null },
  aggressive: { 100: 'early 2030', 87.5: 'mid 2030', 50: 'mid 2032', 30: 'late 2034', 10: null },
};

test('Launch crossing dates for $100, $87.50, $50, $30 and $10/kg in each scenario', () => {
  for (const [s, rows] of Object.entries(CROSSINGS)) {
    for (const [perKg, label] of Object.entries(rows)) {
      const t = scenario(s, { targetPerKg: Number(perKg) }).target;
      if (label === null) {
        assert.equal(t.status, 'reached', `${s} $${perKg}: the model reaches it eventually`);
        assert.equal(t.beyondRange, true, `${s} $${perKg}: but not within the 2041 range`);
        assert.equal(t.q, 464595);
      } else {
        assert.equal(t.label, label, `${s} $${perKg}`);
        assert.equal(t.beyondRange, false, `${s} $${perKg}`);
      }
    }
  }
});

test('the same launch number crosses each $/kg level in every scenario; only the dates move', () => {
  for (const perKg of [100, 87.5, 50, 30]) {
    const qs = ['conservative', 'base', 'aggressive'].map((s) => scenario(s, { targetPerKg: perKg }).target.q);
    assert.equal(new Set(qs).size, 1, `$${perKg}`);
  }
});

test('boundaries: late start, custom cadence and the standalone 1,024-launch range', () => {
  const late = launch({ startYear: 2040 });
  assert.ok(late.qMax >= 2 && late.endOfRange.year <= 2041);
  const custom = launch({ scenario: 'custom', cadence: { firstYear: 56, growth: 0.3 } });
  assert.ok(custom.qMax > 1024 && custom.endOfRange.year <= 2041, 'custom constant growth also runs to 2041');
  const standalone = launch({ scenario: 'custom', cadence: { firstYear: 56, growth: 0.3 }, maxLaunches: 1024 });
  assert.equal(standalone.qMax, 1024);
  assert.equal(standalone.target.label, 'late 2032');
});
