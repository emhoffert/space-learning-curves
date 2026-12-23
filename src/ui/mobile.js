// Phone text (v1.3.0): overview result, component rows, focused detail header, key results and the
// chart summary. Pure functions of the TechModels; no numbers are computed here.
import { TECH_FMT } from './format.js';
import { panelText } from './panels.js';
import { RATE_LABELS } from './terms.js';
import { allTargetsReached, horizonStatus } from '../composite/series.js';
import { modeledDateLabel } from '../vendor/pv/core/cadence.js';

export const PURPOSE = 'Explore how increased production reduces costs of space launch, photovoltaics, and lasers.';
export const DISCLAIMER = 'Illustrative component milestones, not an integrated system-cost result.';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const count = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const rateName = (scenario) => RATE_LABELS[scenario] ?? RATE_LABELS.mixed;

// The overview result for the selected thresholds. scenario: globalScenario(state).
export function phoneResult(models, scenario) {
  const list = Object.values(models);
  const rate = `Modeled at ${rateName(scenario)} production rate`;
  const all = allTargetsReached(list);
  if (all) return { label: 'All three illustrative cost thresholds reached by', value: cap(all.label), missing: '', rate };
  const missing = list.filter((m) => horizonStatus(m) !== 'reached').map((m) => (horizonStatus(m) === 'after-horizon'
    ? `${m.label}: projected ${m.target.label} (extrapolated past 2041)`
    : `${m.label}: not within its modeled range`)).join(' · ');
  return { label: 'Not all three illustrative cost thresholds are reached by 2041', value: '', missing, rate };
}

export function rowCells(model) {
  const t = panelText(model);
  return { threshold: t.target.replace('Cost threshold ', ''), date: cap(t.targetYear) };
}

// A range ending at January 1, 2041 (Launch's last whole launch falls just before it) makes "by
// 2041" the same statement as "by the end of the range"; otherwise the horizon is named.
const endsAt2041 = (model) => Math.abs(model.endOfRange.year - 2041) < 0.001;

export function likelyText(model) {
  const f = TECH_FMT[model.id];
  const value = panelText(model).probability.split(' ')[0];
  const horizon = endsAt2041(model) ? 'by 2041' : `by ${f.q(model.qMax)} (${modeledDateLabel(model.endOfRange.year)})`;
  return { value, sub: `Chance of reaching ${f.cost(model.target.displayValue)} ${horizon}` };
}

export function endOfRangeText(model) {
  const m = panelText(model).endOfRange.match(/^End of range: (.*) \((.*)\)$/);
  const [cost, when] = [m[1], m[2]];
  return cost.endsWith(' optical') ? { value: cost.replace(' optical', ''), sub: `optical, ${when}` } : { value: cost, sub: when };
}

// One line under the component chart: starting cost to the threshold, and where it is reached.
export function chartSummary(model) {
  const f = TECH_FMT[model.id];
  const t = model.target;
  const start = `${f.cost(model.displayC0)} initially`;
  const thr = f.cost(t.displayValue);
  if (t.status === 'start') return `${start}: ${thr} is met at the start`;
  if (t.q === null) return `${start} → ${thr} not reached`;
  const where = model.id === 'launch' ? `after ${count.format(Math.round(t.q))} launches` : `at ${f.q(t.q)} produced`;
  return `${start} → ${thr} ${where}${t.beyondRange ? ' (beyond the displayed range)' : ''}`;
}

export function screenHeader(model, scenario) {
  const c = rowCells(model);
  return { title: model.label, threshold: c.threshold, date: c.date, rate: `${rateName(scenario)} production rate` };
}

// Non-default chart settings, shown as one quiet line under the overview bar ('' when all default).
export function settingsSummary(state, models) {
  const bits = [];
  if (state.focus) bits.push(`${models[state.focus].label} only`);
  const s = new Set(Object.values(state.techs).map((t) => t.scenario));
  const scenario = s.size === 1 ? [...s][0] : 'mixed';
  if (scenario !== 'base') bits.push(`${rateName(scenario)} production rate`);
  if (state.view !== 'calendar') bits.push('Production doublings');
  return bits.join(' · ');
}
