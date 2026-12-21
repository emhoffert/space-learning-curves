// The shared calendar ends at 2041. Crossings after it are not milestones: no markers or bands, and
// the headline says the targets are not all reached by 2041, naming the components.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/state.js';
import { HORIZON_YEAR, xDomain, seriesFor, targetPoint, groupTargets, allTargetsReached, horizonStatus } from '../src/composite/series.js';
import { headlineText } from '../src/ui/headline.js';
import { panelText } from '../src/ui/panels.js';
import { tooltipRows } from '../src/ui/tooltip.js';

const at = (targetSet, scenario) => {
  const store = createStore();
  store.set({ targetSet, scenario });
  return { store, models: store.models(), list: Object.values(store.models()) };
};

test('the shared calendar ends at 2041 in every scenario; longer curves are cut at the edge', () => {
  assert.equal(HORIZON_YEAR, 2041);
  for (const sc of ['conservative', 'base', 'aggressive']) assert.deepEqual(xDomain(at('nearterm', sc).list, 'calendar'), [2027, 2041], sc);
  const { models } = at('stretch', 'conservative');
  assert.equal(seriesFor(models.laser, 'calendar', 2041).clipped, true);
  assert.equal(seriesFor(models.pv, 'calendar', 2041).clipped, true);
  assert.ok(seriesFor(models.laser, 'calendar', 2041).median.at(-1).x <= 2041 + 1e-9);
});

test('Conservative Stretch: Laser crosses in late 2046, inside its experience range but after 2041', () => {
  const { models, list } = at('stretch', 'conservative');
  assert.equal(models.laser.target.label, 'late 2046');
  assert.equal(models.laser.target.beyondRange, false, 'supported by its own production scenario');
  assert.equal(horizonStatus(models.laser), 'after-horizon');
  assert.equal(horizonStatus(models.pv), 'reached');
  assert.equal(horizonStatus(models.launch), 'reached');
  assert.equal(targetPoint(models.laser, 'calendar', 2041).inRange, false, 'no calendar marker');
  assert.equal(targetPoint(models.laser, 'doublings').inRange, false, 'no doublings marker either');
  assert.equal(allTargetsReached(list), null);
  const pts = list.map((m) => targetPoint(m, 'calendar', 2041)).filter((t) => t && t.inRange);
  assert.deepEqual(pts.map((p) => p.id).sort(), ['launch', 'pv']);
  assert.equal(groupTargets(pts, (x) => (x - 2027) * 100, 14).filter((g) => g.members.length > 1).length, 0, 'no shared band');
});

test('Conservative Stretch headline names Laser and labels its post-2041 estimate as an extrapolation', () => {
  const { store } = at('stretch', 'conservative');
  const h = headlineText(store.models(), 'stretch');
  assert.equal(h.label, 'Not all selected cost milestones are reached by 2041.');
  assert.equal(h.value, '');
  assert.equal(h.sub, 'Not reached by 2041: Laser (projected late 2046, after the 2041 horizon; extrapolated). Reached: Launch mid 2037 · Space PV mid 2040. Component milestone, not a system-cost result.');
});

test('panels and tooltip do not present the post-2041 crossing as an ordinary target year', () => {
  const { models } = at('stretch', 'conservative');
  const p = panelText(models.laser);
  assert.equal(p.targetYear, 'not by 2041');
  assert.equal(p.targetNote, 'projected late 2046 (after 2041, extrapolated)');
  assert.equal(tooltipRows(models, 'calendar', 2035).rows[2].target, 'Threshold $7/W optical · not by 2041 (projected late 2046)');
});

test('Conservative Near-term, Base and Aggressive keep ordinary milestones with markers', () => {
  const cases = [
    ['nearterm', 'conservative', 'mid 2037'], ['nearterm', 'base', 'mid 2030'], ['nearterm', 'aggressive', 'early 2030'],
    ['stretch', 'base', 'mid 2035'], ['stretch', 'aggressive', 'early 2034'],
  ];
  for (const [ts, sc, label] of cases) {
    const { list } = at(ts, sc);
    assert.equal(allTargetsReached(list)?.label, label, `${ts} ${sc}`);
    assert.equal(list.map((m) => targetPoint(m, 'calendar', 2041)).filter((t) => t.inRange).length, 3, `${ts} ${sc} markers`);
  }
});

test('Base Near-term and Stretch each form one shared milestone band with three markers', () => {
  for (const [ts, year] of [['nearterm', '2030'], ['stretch', '2035']]) {
    const pts = at(ts, 'base').list.map((m) => targetPoint(m, 'calendar', 2041));
    const groups = groupTargets(pts, (x) => (x - 2027) * 100, 14);
    assert.deepEqual(groups.map((g) => [g.label, g.members.length]), [[year, 3]], ts);
  }
});
