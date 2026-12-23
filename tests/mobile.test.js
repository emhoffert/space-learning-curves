// Phones: overview result, component rows, focused detail header, key results and chart summaries.
// All text comes from the TechModels; these tests pin it against the current model outputs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/state.js';
import { cardSummary } from '../src/ui/panels.js';
import { phoneResult, rowCells, likelyText, endOfRangeText, chartSummary, screenHeader, settingsSummary, PURPOSE, DISCLAIMER } from '../src/ui/mobile.js';

const at = (patch) => { const s = createStore(); if (patch) s.set(patch); return s; };

test('card summary: threshold, modeled date and How likely, from the same text as the panels', () => {
  const m = createStore().models();
  assert.deepEqual(cardSummary(m.launch), { threshold: '$100/kg', date: 'mid 2030', likely: '94%' });
  assert.deepEqual(cardSummary(m.pv), { threshold: '$3/W', date: 'early 2030', likely: '99%' });
  assert.deepEqual(cardSummary(m.laser), { threshold: '$15/W optical', date: 'mid 2030', likely: '>99%' });
});

test('fixed phone copy', () => {
  assert.equal(PURPOSE, 'Explore how increased production reduces costs of space launch, photovoltaics, and lasers.');
  assert.equal(DISCLAIMER, 'Illustrative component milestones, not an integrated system-cost result.');
});

test('overview result: all three reached, at the production rate', () => {
  assert.deepEqual(phoneResult(at().models(), 'base'), {
    label: 'All three milestones by', value: 'Mid 2030', missing: '', rate: 'Modeled at Medium production rate',
  });
  const s = at({ targetSet: 'stretch' });
  assert.equal(phoneResult(s.models(), 'base').value, 'Mid 2035');
  // Custom thresholds use the same sentence and update with the edit.
  s.set({ techs: { laser: { target: 10 } } });
  const c = phoneResult(s.models(), 'base');
  assert.equal(c.label, 'All three milestones by');
  assert.match(c.value, /^(Early|Mid|Late) 20[34][0-9]$/);
});

test('overview result: a threshold after 2041 is named, with its date only as an extrapolation', () => {
  const s = at({ scenario: 'conservative', targetSet: 'stretch' });
  assert.deepEqual(phoneResult(s.models(), 'conservative'), {
    label: 'Not all three milestones reached by 2041', value: '',
    missing: 'Laser: projected late 2046 (extrapolated past 2041)', rate: 'Modeled at Low production rate',
  });
  assert.equal(phoneResult(s.models(), 'mixed').rate, 'Modeled at Mixed production rate');
});

test('rows: threshold with units and a capitalised modeled date', () => {
  const m = at().models();
  assert.deepEqual(rowCells(m.launch), { threshold: '$100/kg', date: 'Mid 2030' });
  assert.deepEqual(rowCells(m.pv), { threshold: '$3/W', date: 'Early 2030' });
  assert.deepEqual(rowCells(m.laser), { threshold: '$15/W optical', date: 'Mid 2030' });
  assert.equal(rowCells(at({ scenario: 'conservative', targetSet: 'stretch' }).models().laser).date, 'Not by 2041');
});

test('How likely: calendar wording only where the range ends at January 1, 2041', () => {
  const m = at().models();
  assert.deepEqual(likelyText(m.launch), { value: '94%', sub: 'Chance of reaching $100/kg by 2041' });
  assert.deepEqual(likelyText(m.pv), { value: '99%', sub: 'Chance of reaching $3/W by 2041' });
  assert.deepEqual(likelyText(m.laser), { value: '>99%', sub: 'Chance of reaching $15/W optical by 2041' });
  // Low: the Space PV and Laser ranges run past 2041, so the horizon is the production range.
  const low = at({ scenario: 'conservative' }).models();
  assert.equal(likelyText(low.launch).sub, 'Chance of reaching $100/kg by 2041');
  assert.equal(likelyText(low.pv).sub, 'Chance of reaching $3/W by 205 GW (mid 2048)');
  assert.equal(likelyText(low.laser).sub, 'Chance of reaching $15/W optical by 1.02 GW (late 2055)');
});

test('End of range: cost and when the range ends', () => {
  const m = at().models();
  assert.deepEqual(endOfRangeText(m.launch), { value: '$21.96/kg', sub: 'by 2041' });
  assert.deepEqual(endOfRangeText(m.laser), { value: '$2.85/W', sub: 'optical, by 2041' });
});

test('chart summary: starting cost to threshold, without "cumulative"', () => {
  const m = at().models();
  assert.equal(chartSummary(m.launch), '$1,000/kg initially → $100/kg after 682 launches');
  assert.equal(chartSummary(m.pv), '$7/W initially → $3/W at 2.78 GW produced');
  assert.equal(chartSummary(m.laser), '$30/W optical initially → $15/W optical at 8.61 MW produced');
  const s = at();
  s.set({ techs: { laser: { target: 100 } } });
  assert.equal(chartSummary(s.models().laser), '$30/W optical initially: $100/W optical is met at the start');
  s.set({ techs: { laser: { target: 0.01 } } });
  assert.match(chartSummary(s.models().laser), /^\$30\/W optical initially → \$0\.01\/W optical (not reached|beyond)/);
});

test('detail header: technology, threshold, date and its production rate', () => {
  const s = at();
  assert.deepEqual(screenHeader(s.models().laser, s.get().techs.laser.scenario), { title: 'Laser', threshold: '$15/W optical', date: 'Mid 2030', rate: 'Medium production rate' });
  s.set({ techs: { laser: { scenario: 'aggressive' } } });
  assert.equal(screenHeader(s.models().laser, 'aggressive').rate, 'High production rate');
});

test('settings summary lists only non-default settings', () => {
  const s = at();
  assert.equal(settingsSummary(s.get(), s.models()), '');
  s.set({ focus: 'pv', scenario: 'aggressive', view: 'doublings' });
  assert.equal(settingsSummary(s.get(), s.models()), 'Space PV only · High production rate · Production doublings');
});

test('detail calendar title shortens on narrow charts so it fits', async () => {
  const { calendarAxisLabel } = await import('../src/ui/detail-model.js');
  assert.equal(calendarAxisLabel('Medium', 420), 'Modeled calendar year (Medium production rate)');
  assert.equal(calendarAxisLabel('Medium', 300), 'Modeled year (Medium rate)');
  assert.equal(calendarAxisLabel('Custom', 300), 'Modeled year (Custom rate)');
});
