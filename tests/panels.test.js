import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createModel, defaultState } from '../src/adapters/index.js';
import { panelText } from '../src/ui/panels.js';

const make = (id, patch = {}) => createModel(id, { ...defaultState(id), ...patch });

test('Launch compact panel text at defaults', () => {
  assert.deepEqual(panelText(make('launch')), {
    lr: '21.7%',
    endOfRange: 'End of range: $86.62/kg (2034)',
    from: 'from $1,000/kg',
    target: 'Target $100/kg',
    targetYear: 'late 2032',
    targetNote: 'at launch 682',
    probability: '59% chance by launch 1,024',
  });
});

test('Space PV and Laser probabilities use their standalone wording', () => {
  assert.equal(panelText(make('pv')).probability, '68% chance by 205 GW');
  assert.equal(panelText(make('pv')).endOfRange, 'End of range: $0.752/W (2040)');
  const z = panelText(make('laser'));
  assert.equal(z.probability, '76% chance by 1.02 GW');
  assert.equal(z.endOfRange, 'End of range: $3.22/W optical (2040)');
  assert.equal(z.target, 'Target $5/W optical');
  assert.equal(z.targetYear, 'early 2037');
});

test('edge statuses read plainly', () => {
  assert.equal(panelText(make('pv', { lr: 0 })).targetYear, 'not reached');
  assert.equal(panelText(make('pv', { lr: 0 })).targetNote, 'cost never falls at 0%');
  const start = panelText(make('laser', { target: 40 }));
  assert.equal(start.targetNote, 'met at start');
  assert.equal(start.probability, '100% chance by 1.02 GW');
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
});
