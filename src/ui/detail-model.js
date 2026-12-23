// Pure logic for the expanded technology detail: links and how an edited field becomes a state patch.
import { LAUNCH_SCENARIOS } from '../adapters/launch-cadence.js';
import { PRESETS as PV_PRESETS } from '../vendor/pv/tech/pv.js';
import { PRESETS as LASER_PRESETS, STARTING_POINTS } from '../vendor/laser/tech/laser.js';

const SIMULATORS = {
  launch: 'https://emhoffert.github.io/launch-learning-curve/',
  pv: 'https://emhoffert.github.io/space-pv-learning-curve/',
  laser: 'https://emhoffert.github.io/laser-learning-curve/',
};
const PRESETS = { launch: LAUNCH_SCENARIOS, pv: PV_PRESETS, laser: LASER_PRESETS };

// A Custom cadence is always the standalone constant-growth form. Launch's S-curve presets carry the
// standalone first-year anchor and growth, so Custom starts from those.
function customCadence(id, cadence) {
  return id === 'launch' ? { firstYear: cadence.firstYear, growth: cadence.growth } : { ...cadence };
}
// Name of the first-year production field in each cadence object.
const FIRST = { launch: 'firstYear', pv: 'first', laser: 'first' };

export function detailConfig(id, theme) {
  return { simulatorUrl: `${SIMULATORS[id]}${theme === 'ssl' ? '?theme=ssl' : ''}` };
}

// state: the technology's current state. Returns the patch for store.set({ techs: { [id]: patch } }).
export function detailEdit(id, state, field, value) {
  if (field === 'scenario') {
    return value === 'custom' ? { scenario: 'custom', cadence: customCadence(id, state.cadence) } : { scenario: value, cadence: { ...PRESETS[id][value] } };
  }
  if (field === 'first' || field === 'growth') {
    const key = field === 'first' ? FIRST[id] : 'growth';
    return { scenario: 'custom', cadence: { ...customCadence(id, state.cadence), [key]: value } };
  }
  if (id === 'laser' && field === 'startingPoint') {
    return value === 'custom' ? { startingPoint: 'custom', c0: state.c0, q0: state.q0 } : { startingPoint: value, ...STARTING_POINTS[value] };
  }
  if (id === 'laser' && (field === 'c0' || field === 'q0')) {
    const { c0, q0 } = state.startingPoint in STARTING_POINTS ? STARTING_POINTS[state.startingPoint] : state;
    return { startingPoint: 'custom', c0, q0, [field]: value };
  }
  return { [field]: value };
}

// Launch detail calendar and milestone table from the dashboard's extended cadence (the vendored
// yearTicks and milestoneRows assume the standalone constant-growth cadence). model is a Launch TechModel.
export function launchYearTicks(model) {
  const ticks = [];
  for (let k = 0; ; k++) {
    const launch = model.qAtYear(model.startYear + k);
    if (launch > model.qMax) break;
    ticks.push({ year: model.startYear + k, launch });
  }
  return ticks;
}

export const LAUNCH_LADDER = Object.freeze([500, 200, 100, 50]);

export function launchMilestoneRows(model, targetPerKg, { findTargetLaunch, targetLaunchCost, modeledDateLabel }) {
  const levels = LAUNCH_LADDER.map((perKg) => ({ perKg, isTarget: false }));
  const same = levels.find((l) => l.perKg === targetPerKg);
  if (same) same.isTarget = true; else levels.push({ perKg: targetPerKg, isTarget: true });
  levels.sort((a, b) => b.perKg - a.perKg);
  return levels.map(({ perKg, isTarget }) => {
    const r = findTargetLaunch(model.c0, model.lr, targetLaunchCost(perKg, model.payloadKg));
    if (r.status !== 'reached') return { perKg, isTarget, status: r.status, launch: null, date: null, beyondRange: false };
    return { perKg, isTarget, status: 'reached', launch: r.launch, date: modeledDateLabel(model.yearAtQ(r.launch)), beyondRange: r.launch > model.qMax };
  });
}

// Launch Linear "Early launches" range: launches 1..maxN of each band. Each band is one learning
// rate's curve (cost = C1 n^b), so its value at exactly maxN is evaluated from that curve rather
// than interpolated. bands: { p5, p25, p50, p75, p95 } of [{ n, cost }] with n ascending.
export const LAUNCH_EARLY_MAX = 1024; // the standalone Launch simulator's range

export function launchLinearRange(bands, c1, maxN = LAUNCH_EARLY_MAX) {
  const cut = (pts) => {
    const kept = pts.filter((p) => p.n <= maxN);
    if (kept.length === pts.length || kept.at(-1).n === maxN) return kept;
    const ref = pts.find((p) => p.n > 1);
    const b = Math.log(ref.cost / c1) / Math.log(ref.n);
    return [...kept, { n: maxN, cost: c1 * maxN ** b }];
  };
  return Object.fromEntries(Object.entries(bands).map(([k, pts]) => [k, cut(pts)]));
}

// The vendored Launch chart, cards and milestone table hard-code the standalone 100 t payload, so
// the Launch detail is only drawn at that payload (see src/vendor/PROVENANCE.md).
export function assertStandalonePayload(state) {
  if ((state.payloadTonnes ?? 100) !== 100) {
    throw new Error(`Launch detail uses the standalone 100 t payload; got ${state.payloadTonnes} t`);
  }
}

// Top calendar-axis title for the expanded chart: the full wording, or a shorter one on narrow
// phone charts where the full title would be cut off.
export function calendarAxisLabel(rateLabel, width) {
  return width < 360 ? `Modeled year (${rateLabel} rate)` : `Modeled calendar year (${rateLabel} production rate)`;
}
