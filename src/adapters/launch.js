// Launch adapter: wraps the vendored Launch model (discrete launches n >= 1, cost in $M per launch)
// in the common TechModel shape. q is the launch number, so q0 = 1 and doublings D = log2(n).
//
// Payload: payloadTonnes (default 100, the standalone's fixed assumption) is passed explicitly to
// every $/kg conversion. The $/launch learning curve does not depend on it.

import { costPerKg, findTargetLaunch, generateCurve, targetLaunchCost, unitCost } from '../vendor/launch/model.js';
import { CADENCE_PRESETS, launchTime, launchesByTime, modeledDateLabel } from '../vendor/launch/cadence.js';
import { MC_DEFAULTS, sampleLearningRates, simulateUncertainty } from '../vendor/launch/montecarlo.js';
import { decorate, lazy, rateAtCostPercentile, targetInfo } from './common.js';

export const LAUNCH_DEFAULTS = Object.freeze({
  lr: 0.217, sd: MC_DEFAULTS.sd, c1: 100, targetPerKg: 100, payloadTonnes: 100,
  startYear: 2027, scenario: 'base', cadence: CADENCE_PRESETS.base, maxLaunches: 1024,
});

export function createLaunchModel(state) {
  const { lr, sd, c1, targetPerKg, startYear, scenario, maxLaunches } = state;
  const payloadTonnes = state.payloadTonnes ?? 100;
  const payloadKg = payloadTonnes * 1000;
  const cadence = scenario === 'custom' ? state.cadence : CADENCE_PRESETS[scenario];

  const m = {
    id: 'launch', label: 'Launch',
    units: { cost: '$/kg', native: '$M/launch', q: 'launches' },
    c0: c1, displayC0: costPerKg(c1, payloadKg), q0: 1, qMax: maxLaunches,
    startYear, scenario, cadence, lr, sd, payloadTonnes, payloadKg,
    costAtQ: (n) => unitCost(n, c1, lr),
    displayCostAtQ: (n) => costPerKg(unitCost(n, c1, lr), payloadKg),
    indexAtQ: (n) => (100 * unitCost(n, c1, lr)) / c1,
    doublingsAtQ: (n) => Math.log2(n),
    yearAtQ: (n) => startYear + launchTime(n, cadence),
    qAtYear: (y) => launchesByTime(Math.max(0, y - startYear), cadence) + 1,
    displayCost: (costM) => costPerKg(costM, payloadKg),
  };

  const targetCost = targetLaunchCost(targetPerKg, payloadKg);
  const cross = findTargetLaunch(c1, lr, targetCost);
  const status = cross.status === 'reached' && cross.launch === 1 ? 'start' : cross.status;
  m.target = targetInfo({
    status, q: cross.launch ?? null, value: targetCost, displayValue: targetPerKg,
    index: (100 * targetCost) / c1, m, dateLabel: modeledDateLabel,
  });

  const mc = lazy(() => simulateUncertainty({ startingCost: c1, mean: lr, sd, maxLaunches, targetCost }));
  const rates = lazy(() => sampleLearningRates(lr, sd));
  m.samples = lazy(() => decorate(generateCurve(c1, lr, maxLaunches).map(({ n, cost }) => ({ q: n, cost })), m));
  m.bands = lazy(() => Object.fromEntries(Object.entries(mc().bands)
    .map(([k, pts]) => [k, decorate(pts.map(({ n, cost }) => ({ q: n, cost })), m)])));
  Object.defineProperty(m, 'probability', {
    enumerable: true,
    get: lazy(() => ({ value: mc().probability, atQ: maxLaunches, atYear: m.yearAtQ(maxLaunches) })),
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
      costPerLaunchM: cost, costPerKg: costPerKg(cost, payloadKg), payloadKg, cumulativeLaunches: n,
    };
  };
  return m;
}
