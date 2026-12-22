// Low / Medium / High production-rate comparison, read from the model's own preset constants so it
// cannot drift from the model. Shown in the Production rate ⓘ popover and in Model details.
import { CADENCE_PRESETS } from '../vendor/launch/cadence.js';
import { PRESETS as PV, fmt as pvFmt } from '../vendor/pv/tech/pv.js';
import { PRESETS as LASER, fmt as laserFmt } from '../vendor/laser/tech/laser.js';
import { LAUNCH_TOTALS_2041 } from '../adapters/launch-cadence.js';
import { cumulativeAt as pvCumulativeAt } from '../vendor/pv/core/cadence.js';
import { cumulativeAt as laserCumulativeAt } from '../vendor/laser/core/cadence.js';
import { defaultState } from '../adapters/index.js';
import { laserStart } from '../adapters/laser.js';
import { HORIZON_YEAR } from '../adapters/common.js';
import { RATE_LABELS } from './terms.js';

export const RATE_IDS = Object.freeze(['conservative', 'base', 'aggressive']);
const n = (v) => v.toLocaleString('en-US');
const pct = (g) => `${Math.round(g * 100)}%`;
const row = (label, f) => ({ label, values: RATE_IDS.map(f) });

// Cumulative production at Jan 1 2041, computed exactly as the adapters do (including each
// technology's starting cumulative production Q0), so it matches the panels' "by 211 GW".
const PV_STATE = defaultState('pv');
const LASER_STATE = defaultState('laser');
const pvBy2041 = (k) => pvCumulativeAt(HORIZON_YEAR - PV_STATE.startYear, PV[k], PV_STATE.q0);
const laserBy2041 = (k) => laserCumulativeAt(HORIZON_YEAR - LASER_STATE.startYear, LASER[k], laserStart(LASER_STATE).q0);

export const RATE_GROUPS = Object.freeze([
  { tech: 'launch', name: 'Launch', rows: [
    row('Launches in 2027', (k) => n(CADENCE_PRESETS[k].firstYear)),
    row('Cumulative by 2041', (k) => n(LAUNCH_TOTALS_2041[k])),
  ] },
  { tech: 'pv', name: 'Space PV', rows: [
    row('Production in 2027', (k) => `${n(PV[k].first)} MW`),
    row('Growth per year', (k) => pct(PV[k].growth)),
    row('Cumulative by 2041', (k) => pvFmt.q(pvBy2041(k))),
  ] },
  { tech: 'laser', name: 'Laser', rows: [
    row('Optical production in 2028', (k) => `${n(LASER[k].first)} MW`),
    row('Growth per year', (k) => pct(LASER[k].growth)),
    row('Cumulative by 2041', (k) => laserFmt.q(laserBy2041(k))),
  ] },
]);

export function rateTableHTML() {
  const head = `<thead><tr><th scope="col"><span class="sr-only">Assumption</span></th>${RATE_IDS.map((k) => `<th scope="col" data-col="${k}">${RATE_LABELS[k]}</th>`).join('')}</tr></thead>`;
  const body = RATE_GROUPS.map((g) =>
    `<tbody data-tech="${g.tech}"><tr class="rate-group"><th scope="rowgroup" colspan="4">${g.name}</th></tr>${
      g.rows.map((r) => `<tr><th scope="row">${r.label}</th>${r.values.map((v, i) => `<td data-tech="${g.tech}" data-col="${RATE_IDS[i]}">${v}</td>`).join('')}</tr>`).join('')
    }</tbody>`).join('');
  return `<table class="rate-table">${head}${body}</table>`;
}

// Highlights, in every rate table on the page, each technology's selected production rate.
export function markRateTables(scenarios) {
  for (const td of document.querySelectorAll('.rate-table td[data-tech]')) {
    td.classList.toggle('active', scenarios[td.dataset.tech] === td.dataset.col);
  }
}
