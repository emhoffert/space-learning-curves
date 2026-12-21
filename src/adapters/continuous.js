// Shared adapter for the continuous-production technologies (Space PV, Laser), which use the same
// vendored core: C(Q) = C0 (Q / Q0)^b, Q in MW, cost in $/W. Each tech passes its own vendored
// core modules and tech configuration so the calls match its standalone main.js exactly.

import { decorate, lazy, rateAtCostPercentile, targetInfo, HORIZON_YEAR } from './common.js';

export function createContinuousModel({ id, label, units, core, tech, state, c0, q0, extra }) {
  const { costAt, solveTarget, sampleQs } = core.learning;
  const { cumulativeAt, timeAt, modeledDateLabel } = core.cadence;
  const { simulateUncertainty, sampleLearningRates } = core.montecarlo;
  const { lr, sd, target, startYear, scenario, doublings } = state;
  const cadence = scenario === 'custom' ? state.cadence : tech.PRESETS[scenario];
  // The dashboard extends the experience range to at least Jan 1 2041 at the production rate, so
  // every curve reaches the shared horizon; it never shortens the standalone range (10 doublings).
  // horizonRange: false keeps the standalone range exactly (parity tests).
  const standaloneMax = tech.qMax(q0, doublings);
  const qMax = state.horizonRange === false
    ? standaloneMax
    : Math.max(standaloneMax, cumulativeAt(Math.max(0, HORIZON_YEAR - startYear), cadence, q0));
  const model = { c0, q0, lr };

  const m = {
    id, label, units, c0, displayC0: c0, q0, qMax, startYear, scenario, cadence, lr, sd,
    costAtQ: (q) => costAt(q, model),
    displayCostAtQ: (q) => costAt(q, model),
    indexAtQ: (q) => (100 * costAt(q, model)) / c0,
    doublingsAtQ: (q) => Math.log2(q / q0),
    yearAtQ: (q) => startYear + timeAt(q, cadence, q0),
    qAtYear: (y) => cumulativeAt(Math.max(0, y - startYear), cadence, q0),
    displayCost: (c) => c,
  };

  const s = solveTarget(model, target, tech.LIMITS.targetLimit);
  m.target = targetInfo({ status: s.status, q: s.q, value: target, displayValue: target, index: (100 * target) / c0, m, dateLabel: modeledDateLabel });

  const qs = lazy(() => sampleQs(q0, qMax));
  const mc = lazy(() => simulateUncertainty({ ...model, mean: lr, sd, qs: qs(), qMax, target }));
  const rates = lazy(() => sampleLearningRates(lr, sd));
  m.samples = lazy(() => decorate(qs().map((q) => ({ q, cost: costAt(q, model) })), m));
  m.bands = lazy(() => Object.fromEntries(Object.entries(mc().bands).map(([k, pts]) => [k, decorate(pts, m)])));
  Object.defineProperty(m, 'probability', {
    enumerable: true,
    get: lazy(() => ({ value: mc().probability, atQ: qMax, atYear: m.yearAtQ(qMax) })),
  });

  const endCost = costAt(qMax, model);
  m.endOfRange = { q: qMax, year: m.yearAtQ(qMax), cost: endCost, displayCost: endCost };

  m.snapshot = (year) => {
    const y = Math.max(year, startYear);
    const q = m.qAtYear(y);
    const cost = costAt(q, model);
    const at = (p) => costAt(q, { c0, q0, lr: rateAtCostPercentile(rates(), p) });
    return {
      year: y, q, cost, index: (100 * cost) / c0, scenario,
      uncertainty: { p5: at(0.05), p50: at(0.5), p95: at(0.95) },
      ...extra(q, cost),
    };
  };
  return m;
}
