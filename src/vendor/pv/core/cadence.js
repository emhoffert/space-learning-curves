// Production cadence: turns cumulative production into modeled calendar dates. Pure functions:
// no DOM and no units. The learning curve (learning.js) is untouched; cadence only decides *when*
// each level of cumulative production is reached.
//
// A cadence is { first: R, growth: g }: R units produced in the start year, and each year's total
// is the previous year's x (1 + g). The ramp is a continuous exponential scaled so whole-year
// totals match that geometric series. Production starts from q0 on Jan 1 of the start year, and
// t is in years since then.
//
//   Q(t) = q0 + R * ((1 + g)^t - 1) / g        g > 0
//   Q(t) = q0 + R * t                          g = 0
//   t(Q) = ln(1 + (Q - q0) g / R) / ln(1 + g)  g > 0
//
// Dates are modeled dates, not forecasts.

import { solveTarget } from './learning.js';

// Fractional years at or past this print "after 2100".
export const DATE_CUTOFF_YEAR = 2101;

function checkCadence(cadence) {
  const { first, growth } = cadence ?? {};
  if (!Number.isFinite(first) || first <= 0) throw new RangeError(`First-year production must be > 0, got ${first}`);
  if (!Number.isFinite(growth) || growth < 0) throw new RangeError(`Annual growth must be >= 0, got ${growth}`);
  return { r: first, g: growth };
}

// Q(t): cumulative production t years after Jan 1 of the start year.
export function cumulativeAt(t, cadence, q0) {
  if (!Number.isFinite(t) || t < 0) throw new RangeError(`Time must be >= 0 years, got ${t}`);
  const { r, g } = checkCadence(cadence);
  if (g === 0) return q0 + r * t;
  return q0 + (r * Math.expm1(t * Math.log1p(g))) / g;
}

// t(Q): years after Jan 1 of the start year at which cumulative production reaches q (0 if q <= q0).
export function timeAt(q, cadence, q0) {
  if (Number.isNaN(q)) throw new RangeError(`Production must be a number, got ${q}`);
  const { r, g } = checkCadence(cadence);
  if (q <= q0) return 0;
  if (g === 0) return (q - q0) / r;
  return Math.log1p(((q - q0) * g) / r) / Math.log1p(g);
}

// One tick per Jan 1, from the start year, while cumulative production is within q0..qMax.
export function yearTicks(qMax, cadence, q0, startYear) {
  if (!Number.isInteger(startYear)) throw new RangeError(`Start year must be an integer, got ${startYear}`);
  checkCadence(cadence);
  const ticks = [];
  for (let k = 0; ; k++) {
    const q = cumulativeAt(k, cadence, q0);
    if (q > qMax * (1 + 1e-12)) break;
    ticks.push({ year: startYear + k, q });
  }
  return ticks;
}

// Small nudge so values like 2027 + 1/3, which land a hair under the boundary in floating
// point, fall in the later third.
const THIRD_EPSILON = 1e-9;

// "early / mid / late YYYY" by thirds of the year, or "after 2100".
export function modeledDateLabel(fractionalYear) {
  if (Number.isNaN(fractionalYear)) {
    throw new RangeError(`Fractional year must be a number, got ${fractionalYear}`);
  }
  if (fractionalYear >= DATE_CUTOFF_YEAR) return `after ${DATE_CUTOFF_YEAR - 1}`;
  const year = Math.floor(fractionalYear);
  const frac = fractionalYear - year + THIRD_EPSILON;
  const part = frac < 1 / 3 ? 'early' : frac < 2 / 3 ? 'mid' : 'late';
  return `${part} ${year}`;
}

// Milestone rows: the cost ladder plus the target (when given), highest cost first. A target
// equal to a ladder value marks that row instead of adding one. Dates use the single learning
// rate in `model`.
export function milestoneRows({ model, cadence, startYear, qMax, ladder, target = null }) {
  const levels = ladder.map((value) => ({ value, isTarget: false }));
  if (target !== null && target !== undefined) {
    const same = levels.find((l) => l.value === target);
    if (same) same.isTarget = true;
    else levels.push({ value: target, isTarget: true });
  }
  levels.sort((a, b) => b.value - a.value);
  return levels.map(({ value, isTarget }) => {
    const { status, q } = solveTarget(model, value);
    if (q === null) return { value, isTarget, status, q: null, date: null, beyondRange: false };
    return {
      value,
      isTarget,
      status,
      q,
      date: modeledDateLabel(startYear + timeAt(q, cadence, model.q0)),
      beyondRange: q > qMax * (1 + 1e-12),
    };
  });
}
