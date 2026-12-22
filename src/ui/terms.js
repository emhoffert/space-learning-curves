// User-facing terminology for the dashboard (v1.1.1). Internal identifiers keep their names
// (conservative/base/aggressive, target, calendar); only the words people read live here.
import { CADENCE_PRESETS } from '../vendor/launch/cadence.js';
import { PRESETS as PV_PRESETS } from '../vendor/pv/tech/pv.js';
import { PRESETS as LASER_PRESETS } from '../vendor/laser/tech/laser.js';
import { LAUNCH_TOTALS_2041 } from '../adapters/launch-cadence.js';

// Production rate labels. Each maps exactly to the existing scenario of the same internal id.
export const RATE_LABELS = Object.freeze({
  conservative: 'Low',
  base: 'Medium',
  aggressive: 'High',
  custom: 'Custom',
  mixed: 'Mixed',
});

export const MILESTONE_SET_LABELS = Object.freeze({ nearterm: 'Near-term', stretch: 'Stretch', custom: 'Custom' });

// Explanations shown behind the ⓘ buttons.
export const INFO = Object.freeze({
  milestones: "Illustrative cost thresholds used to explore when each technology might reach a specified cost under the model's assumptions. Not formal goals or forecasts.",
  rate: 'Production rate determines how quickly cumulative production grows. Higher production generally accelerates modeled cost reductions. It moves only the dates, never the cost curve.',
  likely: 'Modeled probability of reaching the selected cost threshold within the applicable experience range, conditional on the assumed learning-rate uncertainty.',
});

// What Low / Medium / High mean, read from the presets themselves so the text cannot drift.
const IDS = ['conservative', 'base', 'aggressive'];
const n = (v) => v.toLocaleString('en-US');
const pct = (g) => `${Math.round(g * 100)}%`;
const all = (f) => IDS.map(f).join(' / ');

export const RATE_LINES = Object.freeze([
  'Low / Medium / High:',
  `Launch: ${all((k) => CADENCE_PRESETS[k].firstYear)} launches in 2027, reaching ${all((k) => n(LAUNCH_TOTALS_2041[k]))} in total by 2041.`,
  `Space PV: ${all((k) => n(PV_PRESETS[k].first))} MW produced in 2027, growing ${all((k) => pct(PV_PRESETS[k].growth))} a year.`,
  `Laser: ${all((k) => n(LASER_PRESETS[k].first))} MW optical produced in 2028, growing ${all((k) => pct(LASER_PRESETS[k].growth))} a year.`,
]);

// Rows for the Model details table: [technology, Low, Medium, High].
export const RATE_ROWS = Object.freeze([
  ['Launch (launches in 2027 → total by 2041)', ...IDS.map((k) => `${CADENCE_PRESETS[k].firstYear} → ${n(LAUNCH_TOTALS_2041[k])}`)],
  ['Space PV (production in 2027, annual growth)', ...IDS.map((k) => `${n(PV_PRESETS[k].first)} MW, +${pct(PV_PRESETS[k].growth)}`)],
  ['Laser (optical production in 2028, annual growth)', ...IDS.map((k) => `${n(LASER_PRESETS[k].first)} MW, +${pct(LASER_PRESETS[k].growth)}`)],
]);

// Extra lines shown under an ⓘ note's main text.
export const INFO_LINES = Object.freeze({ rate: RATE_LINES });
