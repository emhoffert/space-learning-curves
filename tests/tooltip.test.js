import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createModel, defaultState, TECH_IDS } from '../src/adapters/index.js';
import { tooltipRows } from '../src/ui/tooltip.js';

const models = () => Object.fromEntries(TECH_IDS.map((id) => [id, createModel(id, defaultState(id))]));

test('calendar tooltip shows each index with its actual cost, and gaps outside a range', () => {
  const t = tooltipRows(models(), 'calendar', 2027);
  assert.equal(t.head, 'early 2027');
  assert.deepEqual(t.rows.map((r) => [r.id, r.text]), [
    ['launch', '100 · $1,000/kg'],
    ['pv', '100 · $7/W'],
    ['laser', 'starts 2028'],
  ]);
  // Launch now runs through 2041; a shorter (standalone 1,024-launch) range still reports its end.
  const late = tooltipRows(models(), 'calendar', 2040.5);
  assert.equal(late.rows[0].text, '2.3 · $22.54/kg');
  const short = { ...models(), launch: createModel('launch', { ...defaultState('launch'), scenario: 'custom', cadence: { firstYear: 56, growth: 0.3 }, maxLaunches: 1024 }) };
  assert.equal(tooltipRows(short, 'calendar', 2040.5).rows[0].text, 'range ended 2034');
});

test('doublings tooltip uses each technology from its own starting point', () => {
  const t = tooltipRows(models(), 'doublings', 1);
  assert.equal(t.head, '1.0 doublings');
  assert.equal(t.rows[1].text, '80 · $5.60/W');
  assert.equal(t.rows[2].text, '80 · $24/W optical');
});

test('refinement: tooltip rows carry each technology target and year for tap access', () => {
  const t = tooltipRows(models(), 'calendar', 2030);
  assert.equal(t.rows[1].target, 'Threshold $1/W · mid 2038');
  assert.equal(t.rows[0].target, 'Threshold $100/kg · mid 2030');
});
