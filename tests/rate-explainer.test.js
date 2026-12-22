// The production-rate comparison table: built from the model's own preset constants.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INFO } from '../src/ui/terms.js';
import { RATE_GROUPS, rateTableHTML } from '../src/ui/rate-table.js';
import { MODEL_DETAILS_HTML } from '../src/ui/model-details.js';
import { CADENCE_PRESETS } from '../src/vendor/launch/cadence.js';
import { PRESETS as PV } from '../src/vendor/pv/tech/pv.js';
import { PRESETS as LASER } from '../src/vendor/laser/tech/laser.js';
import { LAUNCH_TOTALS_2041 } from '../src/adapters/launch-cadence.js';

test('rate info says the rate moves only the dates', () => {
  assert.match(INFO.rate, /moves only the dates, never the cost curve\.$/);
});

test('table rows carry the actual preset values, with reference years', () => {
  const rows = Object.fromEntries(RATE_GROUPS.map((g) => [g.tech, g.rows.map((r) => [r.label, ...r.values])]));
  assert.deepEqual(rows.launch, [['Launches in 2027', '36', '56', '78'], ['Total by 2041', '25,000', '50,000', '100,000']]);
  assert.deepEqual(rows.pv, [['Production in 2027', '210 MW', '525 MW', '1,050 MW'], ['Growth per year', '30%', '45%', '55%']]);
  assert.deepEqual(rows.laser, [['Optical production in 2028', '0.2 MW', '2 MW', '10 MW'], ['Growth per year', '30%', '60%', '70%']]);
});

test('table follows the constants if they change (no second copy of the numbers)', () => {
  assert.equal(RATE_GROUPS[0].rows[0].values[1], String(CADENCE_PRESETS.base.firstYear));
  assert.equal(RATE_GROUPS[0].rows[1].values[2], LAUNCH_TOTALS_2041.aggressive.toLocaleString('en-US'));
  assert.equal(RATE_GROUPS[1].rows[0].values[0], `${PV.conservative.first} MW`);
  assert.equal(RATE_GROUPS[2].rows[1].values[1], `${Math.round(LASER.base.growth * 100)}%`);
});

test('table HTML marks each value cell with its technology and column for highlighting', () => {
  const html = rateTableHTML();
  assert.match(html, /^<table class="rate-table">/);
  assert.match(html, /<th scope="col" data-col="conservative">Low<\/th>/);
  assert.match(html, /<td data-tech="pv" data-col="aggressive">1,050 MW<\/td>/);
  assert.equal((html.match(/<td /g) || []).length, 18);
});

test('Model details includes the same table and the Laser scenario descriptions', () => {
  assert.ok(MODEL_DETAILS_HTML.includes(rateTableHTML()));
  assert.match(MODEL_DETAILS_HTML, /demonstration-scale/);
  assert.match(MODEL_DETAILS_HTML, /large-scale space-power or constellation demand/);
});
