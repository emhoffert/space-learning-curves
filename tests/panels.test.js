import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createModel, defaultState } from '../src/adapters/index.js';
import { panelText } from '../src/ui/panels.js';

const make = (id, patch = {}) => createModel(id, { ...defaultState(id), ...patch });

test('Launch compact panel text at defaults (extended through 2041, Base: 50,000 launches)', () => {
  assert.deepEqual(panelText(make('launch')), {
    lr: '21.7%',
    endOfRange: 'End of range: $21.96/kg (by 2041)',
    from: 'from $1,000/kg',
    target: 'Cost threshold $100/kg',
    targetYear: 'mid 2030',
    targetNote: 'at launch 682',
    probability: '94% chance by launch 50,000',
  });
});

test('Space PV and Laser probabilities use their standalone wording (range extended to 2041)', () => {
  assert.equal(panelText(make('pv')).probability, '68% chance by 211 GW');
  assert.equal(panelText(make('pv')).endOfRange, 'End of range: $0.745/W (by 2041)');
  const z = panelText(make('laser'));
  assert.equal(z.probability, '81% chance by 1.5 GW');
  assert.equal(z.endOfRange, 'End of range: $2.85/W optical (by 2041)');
  assert.equal(z.target, 'Cost threshold $5/W optical');
  assert.equal(z.targetYear, 'early 2037');
});

test('edge statuses read plainly', () => {
  assert.equal(panelText(make('pv', { lr: 0 })).targetYear, 'not reached');
  assert.equal(panelText(make('pv', { lr: 0 })).targetNote, 'cost never falls at 0%');
  const start = panelText(make('laser', { target: 40 }));
  assert.equal(start.targetNote, 'met at start');
  assert.equal(start.probability, '100% chance by 1.5 GW');
  assert.equal(panelText(make('pv', { target: 0.5 })).targetNote, 'at 726 GW, beyond displayed range');
});

test('review C1: an end of range past 2100 reads "after 2100", not a raw year', () => {
  const m = make('pv', { scenario: 'custom', cadence: { first: 1, growth: 0 } });
  assert.equal(panelText(m).endOfRange, 'End of range: $0.752/W (after 2100)');
});

test('dashboard labels show cents for fractional Launch $/kg targets', async () => {
  const { TECH_FMT } = await import('../src/ui/format.js');
  assert.equal(TECH_FMT.launch.cost(87.5), '$87.50/kg');
  assert.equal(TECH_FMT.launch.cost(86.6199), '$86.62/kg');
  assert.equal(TECH_FMT.launch.cost(100), '$100/kg');
  assert.equal(TECH_FMT.launch.cost(1000), '$1,000/kg');
  assert.equal(TECH_FMT.pv.cost(1.75), '$1.75/W');
  assert.equal(TECH_FMT.pv.cost(1.5), '$1.50/W');
  assert.equal(TECH_FMT.pv.cost(2), '$2/W');
  assert.equal(TECH_FMT.pv.cost(0.752), '$0.752/W');
  assert.equal(TECH_FMT.pv.cost(7), '$7/W');
});
