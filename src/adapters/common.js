// Shared helpers for the technology adapters. Pure: no DOM.

export const UNREACHED_LABEL = 'not reached';

// The shared calendar horizon (Jan 1 2041): Launch's cadence totals and the minimum Space PV / Laser
// experience range both run to it. src/composite/series.js re-exports it.
export const HORIZON_YEAR = 2041;

// Cost percentile -> learning-rate rank, as in the vendored Monte Carlo (nearest rank; cost falls as
// the learning rate rises, so the p-th cost percentile uses the (1 - p) learning-rate rank).
export function rateAtCostPercentile(sortedRates, p) {
  const n = sortedRates.length;
  const k = Math.min(n, Math.max(1, Math.ceil(p * n)));
  return sortedRates[n - k];
}

// Lazily computed, cached value.
export function lazy(fn) {
  let done = false;
  let value;
  return () => {
    if (!done) { value = fn(); done = true; }
    return value;
  };
}

// Attaches calendar year, doublings and index to [{ q, cost }] points.
export function decorate(points, m) {
  return points.map(({ q, cost }) => ({ q, cost, year: m.yearAtQ(q), d: m.doublingsAtQ(q), index: (100 * cost) / m.c0 }));
}

// Shapes the target crossing. status: 'start' | 'reached' | 'unreachable' | 'beyond-limit'.
export function targetInfo({ status, q, value, displayValue, index, m, dateLabel }) {
  const crossed = status === 'start' || status === 'reached';
  const year = crossed ? m.yearAtQ(q) : null;
  return {
    value, displayValue, index, status,
    q: crossed ? q : null,
    d: crossed ? m.doublingsAtQ(q) : null,
    year,
    label: crossed ? dateLabel(year) : UNREACHED_LABEL,
    beyondRange: crossed && q > m.qMax * (1 + 1e-12),
  };
}
