// Launch adapter: wraps the vendored Launch model (discrete launches n >= 1, cost in $M per launch)
// in the common TechModel shape. q is the launch number, so q0 = 1 and doublings D = log2(n).
//
// Payload: payloadTonnes (default 100, the standalone's fixed assumption) is passed explicitly to
// every $/kg conversion. The $/launch learning curve does not depend on it.
//
// Range: the dashboard extends Launch through 2041 (see launch-cadence.js). The displayed range ends at
// the last whole launch by Jan 1 2041 unless state.maxLaunches is given (the standalone uses 1,024).
// The learning curve, starting cost, learning rate and Monte Carlo method are the standalone's; long
// ranges are drawn at sampled launch numbers, each computed exactly.

import { costPerKg, findTargetLaunch, targetLaunchCost, unitCost } from '../vendor/launch/model.js';
import { modeledDateLabel } from '../vendor/launch/cadence.js';
import { MC_DEFAULTS, costQuantileRate, sampleLearningRates } from '../vendor/launch/montecarlo.js';
import { decorate, lazy, rateAtCostPercentile, targetInfo } from './common.js';
import { LAUNCH_SCENARIOS, cumulativeLaunches, horizonLaunches, launchAt } from './launch-cadence.js';

export const LAUNCH_DEFAULTS = Object.freeze({
  lr: 0.217, sd: MC_DEFAULTS.sd, c1: 100, targetPerKg: 100, payloadTonnes: 100,
  startYear: 2027, scenario: 'base', cadence: LAUNCH_SCENARIOS.base, maxLaunches: null,
});

const BAND_LEVELS = { p5: 0.05, p25: 0.25, p50: 0.5, p75: 0.75, p95: 0.95 };

// Whole launch numbers to draw: every launch up to 64, every power of two, about 400 log-spaced
// launches beyond, and the last launch. Exact values at each; the vendored curve uses every launch.
export function sampleLaunches(maxLaunches) {
  const set = new Set();
  for (let n = 1; n <= Math.min(64, maxLaunches); n++) set.add(n);
  for (let n = 1; n <= maxLaunches; n *= 2) set.add(n);
  const span = Math.log(maxLaunches);
  for (let i = 0; i <= 400; i++) set.add(Math.min(maxLaunches, Math.max(1, Math.round(Math.exp((span * i) / 400)))));
  set.add(maxLaunches);
  return [...set].sort((a, b) => a - b);
}

export function createLaunchModel(state) {
  const { lr, sd, c1, targetPerKg, startYear, scenario } = state;
  const payloadTonnes = state.payloadTonnes ?? 100;
  const payloadKg = payloadTonnes * 1000;
  const cadence = scenario === 'custom' ? state.cadence : LAUNCH_SCENARIOS[scenario];
  const maxLaunches = state.maxLaunches ?? horizonLaunches(startYear, cadence);

  const m = {
    id: 'launch', label: 'Launch',
    units: { cost: '$/kg', native: '$M/launch', q: 'launches' },
    c0: c1, displayC0: costPerKg(c1, payloadKg), q0: 1, qMax: maxLaunches,
    startYear, scenario, cadence, lr, sd, payloadTonnes, payloadKg,
    costAtQ: (n) => unitCost(n, c1, lr),
    displayCostAtQ: (n) => costPerKg(unitCost(n, c1, lr), payloadKg),
    indexAtQ: (n) => (100 * unitCost(n, c1, lr)) / c1,
    doublingsAtQ: (n) => Math.log2(n),
    yearAtQ: (n) => startYear + launchAt(n, cadence),
    qAtYear: (y) => cumulativeLaunches(Math.max(0, y - startYear), cadence) + 1,
    displayCost: (costM) => costPerKg(costM, payloadKg),
  };

  const targetCost = targetLaunchCost(targetPerKg, payloadKg);
  const cross = findTargetLaunch(c1, lr, targetCost);
  const status = cross.status === 'reached' && cross.launch === 1 ? 'start' : cross.status;
  m.target = targetInfo({
    status, q: cross.launch ?? null, value: targetCost, displayValue: targetPerKg,
    index: (100 * targetCost) / c1, m, dateLabel: modeledDateLabel,
  });

  // Monte Carlo exactly as the vendored simulateUncertainty: the same seeded learning-rate draws, each
  // band is the whole curve at one learning-rate rank, and the probability is the share of draws whose
  // cost at the last displayed launch is at or below the target.
  const rates = lazy(() => sampleLearningRates(lr, sd));
  const ns = lazy(() => sampleLaunches(maxLaunches));
  m.samples = lazy(() => decorate(ns().map((n) => ({ q: n, cost: unitCost(n, c1, lr) })), m));
  m.bands = lazy(() => Object.fromEntries(Object.entries(BAND_LEVELS).map(([k, p]) => {
    const rate = costQuantileRate(rates(), p);
    return [k, decorate(ns().map((n) => ({ q: n, cost: unitCost(n, c1, rate) })), m)];
  })));
  Object.defineProperty(m, 'probability', {
    enumerable: true,
    get: lazy(() => {
      let reached = 0;
      for (const r of rates()) if (unitCost(maxLaunches, c1, r) <= targetCost) reached++;
      return { value: reached / rates().length, atQ: maxLaunches, atYear: m.yearAtQ(maxLaunches) };
    }),
  });

  const endCost = unitCost(maxLaunches, c1, lr);
  m.endOfRange = { q: maxLaunches, year: m.yearAtQ(maxLaunches), cost: endCost, displayCost: costPerKg(endCost, payloadKg) };

  m.snapshot = (year) => {
    const y = Math.max(year, startYear);
    const n = m.qAtYear(y);
    const cost = unitCost(n, c1, lr);
    const at = (p) => costPerKg(unitCost(n, c1, rateAtCostPercentile(rates(), p)), payloadKg);
    return {
      year: y, q: n, cost, index: (100 * cost) / c1, scenario,
      uncertainty: { p5: at(0.05), p50: at(0.5), p95: at(0.95) },
      costPerLaunchM: cost, costPerKg: costPerKg(cost, payloadKg), payloadKg, cumulativeLaunches: n - 1,
    };
  };
  return m;
}
