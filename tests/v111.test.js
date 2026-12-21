// v1.1.1 polish: terminology mapping, chart note, and the Launch Linear early-launches range.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/state.js';
import { RATE_LABELS, INFO } from '../src/ui/terms.js';
import { chartNote } from '../src/ui/chart-notes.js';
import { launchLinearRange, LAUNCH_EARLY_MAX } from '../src/ui/detail-model.js';
import { xDomain } from '../src/composite/series.js';
import { generateCurve } from '../src/vendor/launch/model.js';

test('Low / Medium / High are labels for the existing Conservative / Base / Aggressive trajectories', () => {
  assert.deepEqual([RATE_LABELS.conservative, RATE_LABELS.base, RATE_LABELS.aggressive], ['Low', 'Medium', 'High']);
  // Pinned Base (Medium) and Conservative (Low) results are unchanged.
  const s = createStore();
  assert.equal(s.models().launch.qMax, 50000);
  assert.equal(s.models().launch.target.q, 682);
  s.set({ scenario: 'conservative' });
  assert.equal(s.models().launch.qMax, 25000);
  s.set({ scenario: 'aggressive' });
  assert.equal(s.models().launch.qMax, 100000);
});

test('info text uses the approved wording', () => {
  assert.match(INFO.milestones, /^Illustrative cost thresholds .* Not formal goals or forecasts\.$/);
  assert.match(INFO.rate, /^Production rate determines how quickly cumulative production grows\./);
  assert.match(INFO.likely, /conditional on the assumed learning-rate uncertainty\.$/);
});

test('calendar note: January 1 ticks, Laser starts in 2028, PV and Laser ranges end before 2041 at Medium', () => {
  const models = createStore().models();
  const note = chartNote(models, 'calendar', xDomain(Object.values(models), 'calendar'));
  assert.match(note, /from the start of 2027 to the start of 2041/);
  assert.match(note, /Laser starts in 2028, its first modeled production year/);
  assert.match(note, /Modeled ranges end at Space PV's late 2040 \(205 GW\) and Laser's early 2040 \(1\.02 GW\); those curves stop there/);
  assert.doesNotMatch(note, /Launch's/);
});

test('doublings note says production, not experience', () => {
  const models = createStore().models();
  assert.match(chartNote(models, 'doublings', [0, 16]), /own starting cumulative production/);
});

test('early launches default is the standalone range, 1–1,024, ending on the model\'s own launch-1,024 values', () => {
  assert.equal(LAUNCH_EARLY_MAX, 1024);
  const b = createStore().models().launch.bands();
  const toN = (pts) => pts.map((p) => ({ n: p.q, cost: p.cost }));
  const all = { p5: toN(b.p5), p25: toN(b.p25), p50: toN(b.p50), p75: toN(b.p75), p95: toN(b.p95) };
  const early = launchLinearRange(all, 100);
  for (const k of Object.keys(early)) {
    assert.deepEqual(early[k], all[k].filter((p) => p.n <= 1024), k);
    assert.equal(early[k].at(-1).n, 1024, k);
  }
});

test('an early range ending between samples (5,000) ends exactly there on each band\'s own learning-rate curve', () => {
  const m = createStore().models().launch;
  const toN = (pts) => pts.map((p) => ({ n: p.q, cost: p.cost }));
  const b = m.bands();
  const all = { p5: toN(b.p5), p25: toN(b.p25), p50: toN(b.p50), p75: toN(b.p75), p95: toN(b.p95) };
  const early = launchLinearRange(all, 100, 5000);
  for (const k of Object.keys(early)) {
    assert.equal(early[k].at(-1).n, 5000, k);
    assert.ok(early[k].every((p) => p.n <= 5000), k);
    // Points kept are the model's own values.
    for (const p of early[k].slice(0, -1)) assert.ok(all[k].some((q) => q.n === p.n && q.cost === p.cost));
    // The added point lies on the same single-learning-rate curve as the band's launch-4,096 point.
    const at4096 = all[k].find((p) => p.n === 4096).cost;
    const exact = 100 * 5000 ** (Math.log(at4096 / 100) / Math.log(4096));
    assert.ok(Math.abs(early[k].at(-1).cost - exact) < 1e-9 * exact, k);
  }
  // With no uncertainty spread the median is the 21.7% curve itself.
  const flat = createStore();
  flat.set({ techs: { launch: { sd: 0 } } });
  const fb = flat.models().launch.bands().p50.map((p) => ({ n: p.q, cost: p.cost }));
  const e = launchLinearRange({ p50: fb }, 100, 5000).p50.at(-1).cost;
  const c = generateCurve(100, 0.217, 5000).at(-1).cost;
  assert.ok(Math.abs(e - c) < 1e-9 * c, `${e} vs ${c}`);
  assert.ok(early.p5.at(-1).cost < early.p50.at(-1).cost && early.p50.at(-1).cost < early.p95.at(-1).cost);
});
