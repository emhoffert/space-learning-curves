import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createModel, defaultState, TECH_IDS } from '../src/adapters/index.js';
import { xDomain, yDomain, seriesFor, targetPoint, groupTargets, allTargetsReached, focusAxis, indexTicks } from '../src/composite/series.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const models = (patches = {}) => TECH_IDS.map((id) => createModel(id, { ...defaultState(id), ...(patches[id] ?? {}) }));

test('x-domain spans all three technologies in each view', () => {
  assert.deepEqual(xDomain(models(), 'calendar'), [2027, 2041]);
  // Launch now runs to launch 50,000 (Base, through 2041): log2(50,000) ≈ 15.6 doublings.
  assert.deepEqual(xDomain(models(), 'doublings'), [0, 16]);
});

test('each curve and band stops at its own experience endpoint', () => {
  const [l, p] = models();
  const s = seriesFor(l, 'calendar');
  // Launch is extended through 2041: its last launch (50,000 at Base) falls just before 2041.0.
  assert.ok(s.end.x > 2040.99 && s.end.x <= 2041, String(s.end.x));
  assert.equal(s.median.at(-1).x, s.end.x);
  for (const k of ['p5', 'p25', 'p75', 'p95']) assert.equal(s.bands[k].at(-1).x, s.end.x, k);
  assert.equal(s.clipped, false);
  near(seriesFor(p, 'calendar').end.x, 2041, 1e-9); // Space PV's range now extends to Jan 1 2041 at Base
  near(seriesFor(l, 'doublings').end.x, Math.log2(50000), 1e-12);
  assert.equal(s.median[0].index, 100);
});

test('target points sit at the modeled year or doublings', () => {
  const [l, , z] = models();
  const t = targetPoint(z, 'doublings');
  near(t.x, 8.0296, 1e-4);
  near(t.index, 16.667, 1e-3);
  assert.equal(targetPoint(l, 'calendar').label, 'mid 2030'); // $100/kg at launch 682 on the extended Base cadence
  assert.equal(targetPoint(l, 'calendar').inRange, true);
});

test('unreachable targets have no point; beyond-range targets keep their label', () => {
  assert.equal(targetPoint(models({ pv: { lr: 0 } })[1], 'calendar'), null);
  const t = targetPoint(models({ pv: { target: 0.5 } })[1], 'calendar');
  assert.equal(t.inRange, false);
  assert.match(t.label, /^(early|mid|late) \d{4}$/);
});

test('three targets in one calendar year form one group, each keeping its own x', () => {
  const pts = [{ id: 'launch', x: 2033.1, year: 2033.1 }, { id: 'pv', x: 2033.5, year: 2033.5 }, { id: 'laser', x: 2033.9, year: 2033.9 }];
  const groups = groupTargets(pts, (x) => (x - 2027) * 60, 40);
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].members.map((m) => m.id), ['launch', 'pv', 'laser']);
  assert.deepEqual(groups[0].members.map((m) => m.x), [2033.1, 2033.5, 2033.9]);
  assert.equal(groups[0].label, '2033');
});

test('targets years apart stay separate; close ones in different years are grouped', () => {
  const far = groupTargets([{ id: 'launch', x: 2032.9, year: 2032.9 }, { id: 'pv', x: 2038.6, year: 2038.6 }], (x) => (x - 2027) * 60, 40);
  assert.equal(far.length, 2);
  const close = groupTargets([{ id: 'launch', x: 2032.9, year: 2032.9 }, { id: 'pv', x: 2033.2, year: 2033.2 }], (x) => (x - 2027) * 60, 40);
  assert.equal(close.length, 1);
  assert.equal(close[0].label, '2032–2033');
});

test('all component targets reached is the latest crossing, only when all three cross', () => {
  const a = allTargetsReached(models());
  assert.equal(a.label, 'mid 2038');
  near(a.year, 2038.552, 1e-3);
  assert.equal(allTargetsReached(models({ laser: { lr: 0 } })), null);
});

test('focus axis translates the index into the selected technology units', () => {
  const [l, p] = models();
  assert.equal(focusAxis(l).toActual(100), 1000);
  assert.equal(focusAxis(l).toActual(10), 100);
  assert.equal(focusAxis(p).toActual(100), 7);
  near(focusAxis(models({ launch: { payloadTonnes: 150 } })[0]).toActual(100), 666.67, 0.01);
  const ticks = focusAxis(l, [5, 110]).ticks;
  assert.ok(ticks.some((t) => t.value === 1000 && t.index === 100));
  assert.ok(ticks.every((t) => t.index >= 5 && t.index <= 110));
});

test('index ticks and y-domain', () => {
  assert.deepEqual(indexTicks(4), [100, 50, 20, 10, 5]);
  const [lo, hi] = yDomain(models());
  assert.ok(lo > 0 && lo < 8.662 && hi >= 100);
});

test('review C1: a very slow custom cadence stays within the 2041 horizon and clips curves there', () => {
  const ms = models({ pv: { scenario: 'custom', cadence: { first: 1, growth: 0 } }, laser: { scenario: 'custom', cadence: { first: 0.001, growth: 0 } } });
  const [, x1] = xDomain(ms, 'calendar');
  assert.equal(x1, 2041);
  const s = seriesFor(ms[1], 'calendar', x1);
  assert.ok(s.median.every((p) => p.x <= 2041 + 1e-9));
  for (const k of ['p5', 'p25', 'p75', 'p95']) assert.ok(s.bands[k].every((p) => p.x <= 2041 + 1e-9), k);
  near(s.median.at(-1).x, 2041, 1e-9);
  assert.equal(s.clipped, true);
  assert.equal(seriesFor(ms[0], 'calendar', x1).clipped, false);
  assert.equal(targetPoint(ms[1], 'calendar', x1).inRange, false);
});

test('review I1: a target met at the start sits on the curve start, inside the plot', () => {
  const [l] = models({ launch: { targetPerKg: 2000 } });
  const t = targetPoint(l, 'calendar');
  assert.equal(t.x, 2027);
  assert.equal(t.index, 100);
  assert.equal(t.label, 'early 2027');
  const [lo, hi] = yDomain([l]);
  assert.ok(t.index <= hi && t.index >= lo);
});

test('review I2: unreached targets do not stretch the y-axis; ticks cover deep ranges', () => {
  const base = yDomain(models());
  const far = yDomain(models({ pv: { target: 0.0001 } }));
  near(far[0], base[0], 1e-12);
  const deep = indexTicks(0.001);
  assert.ok(deep.includes(100) && deep.includes(0.001));
  assert.ok(deep.length <= 10);
  assert.deepEqual(indexTicks(4), [100, 50, 20, 10, 5]);
});

test('review (release): the calendar y-domain ignores curve and target beyond the 2100 cap', () => {
  const ms = models({ pv: { scenario: 'custom', cadence: { first: 1, growth: 0 }, lr: 0.5, target: 0.01 } });
  const [, x1] = xDomain(ms, 'calendar');
  const [lo] = yDomain(ms, 'calendar', x1);
  const [base] = yDomain(models(), 'calendar', 2041);
  assert.ok(lo >= base * 0.999, `${lo} vs ${base}`);
  assert.ok(yDomain(ms, 'doublings')[0] < 0.1, 'doublings view still shows the full range');
});

test('refinement: the combined milestone needs every target crossed inside its modeled range', () => {
  assert.equal(allTargetsReached(models({ pv: { target: 0.5 } })), null);
});
