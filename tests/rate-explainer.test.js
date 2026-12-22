// The production-rate explainer shows each technology's actual Low / Medium / High presets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INFO, RATE_LINES, RATE_ROWS } from '../src/ui/terms.js';
import { MODEL_DETAILS_HTML } from '../src/ui/model-details.js';

test('rate info says the rate moves only the dates', () => {
  assert.match(INFO.rate, /moves only the dates, never the cost curve\.$/);
});

test('rate info lists each technology with its preset numbers', () => {
  assert.deepEqual(RATE_LINES, [
    'Low / Medium / High:',
    'Launch: 36 / 56 / 78 launches in 2027, reaching 25,000 / 50,000 / 100,000 in total by 2041.',
    'Space PV: 210 / 525 / 1,050 MW produced in 2027, growing 30% / 45% / 55% a year.',
    'Laser: 0.2 / 2 / 10 MW optical produced in 2028, growing 30% / 60% / 70% a year.',
  ]);
});

test('Model details has a production-rate table with the same presets and the Laser scenario descriptions', () => {
  assert.equal(RATE_ROWS.length, 3);
  assert.match(MODEL_DETAILS_HTML, /<table class="rate-table">/);
  for (const v of ['25,000', '100,000', '1,050 MW, +55%', '0.2 MW, +30%', '10 MW, +70%']) assert.ok(MODEL_DETAILS_HTML.includes(v), v);
  assert.match(MODEL_DETAILS_HTML, /demonstration-scale/);
  assert.match(MODEL_DETAILS_HTML, /funded commercial or government space-power program/);
  assert.match(MODEL_DETAILS_HTML, /large-scale space-power or constellation demand/);
});
