// v1.3.0 mobile: compact card summaries and the per-component dates under the milestone summary.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/state.js';
import { cardSummary } from '../src/ui/panels.js';
import { milestoneDates } from '../src/ui/headline.js';

test('card summary: threshold, modeled date and How likely, from the same text as the panels', () => {
  const m = createStore().models();
  assert.deepEqual(cardSummary(m.launch), { threshold: '$100/kg', date: 'mid 2030', likely: '94%' });
  assert.deepEqual(cardSummary(m.pv), { threshold: '$3/W', date: 'early 2030', likely: '99%' });
  assert.deepEqual(cardSummary(m.laser), { threshold: '$15/W optical', date: 'mid 2030', likely: '>99%' });
});

test('card summary says "not by 2041" for a crossing after the horizon', () => {
  const s = createStore();
  s.set({ scenario: 'conservative', targetSet: 'stretch' });
  assert.equal(cardSummary(s.models().laser).date, 'not by 2041');
});

test('milestone dates list each component in order, with its own date', () => {
  assert.deepEqual(milestoneDates(createStore().models()), [
    { id: 'launch', label: 'Launch', date: 'mid 2030' },
    { id: 'pv', label: 'Space PV', date: 'early 2030' },
    { id: 'laser', label: 'Laser', date: 'mid 2030' },
  ]);
  const s = createStore();
  s.set({ scenario: 'conservative', targetSet: 'stretch' });
  assert.equal(milestoneDates(s.models())[2].date, 'not by 2041');
});

test('detail calendar title shortens on narrow charts so it fits', async () => {
  const { calendarAxisLabel } = await import('../src/ui/detail-model.js');
  assert.equal(calendarAxisLabel('Medium', 420), 'Modeled calendar year (Medium production rate)');
  assert.equal(calendarAxisLabel('Medium', 300), 'Modeled year (Medium rate)');
  assert.equal(calendarAxisLabel('Custom', 300), 'Modeled year (Custom rate)');
});
