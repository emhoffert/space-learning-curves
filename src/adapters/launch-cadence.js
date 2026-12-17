// Launch cadence for the integrated dashboard, extended through 2041. Pure functions, no DOM.
//
// Presets (Conservative / Base / Aggressive) are S-curves: the launch rate rises and levels off at a
// plateau,
//
//   a(t) = P / (1 + c·e^(−k t))                       launches per year, t in years since Jan 1 2027
//   N(t) = (P / k) · ln((e^(k t) + c) / (1 + c))       cumulative launches (closed form)
//   t(N) = ln((1 + c)·e^(k N / P) − c) / k             its exact inverse
//
// with three conditions per scenario:
//   - N(1)  = the standalone first-year anchor (36 / 56 / 78 launches in 2027, SpaceX's stated targets)
//   - N(14) = the provisional cumulative total by 2041.0 (25,000 / 50,000 / 100,000)
//   - P     = twice the average annual rate over 2027–2040 (total / 7), so each curve levels off in
//             the late 2030s instead of compounding to the end
//
// These totals and the plateau rule are provisional modeling assumptions, not forecasts. Elon Musk's
// figure of roughly 10,000 Starship launches a year by 2030 is treated as an ambitious reference:
// the Aggressive preset passes 10,000 a year only around 2034–2035.
//
// Custom cadences keep the standalone constant-growth form { firstYear, growth } and its vendored
// functions, so a user-edited cadence behaves exactly as in the standalone Launch simulator.
// Conventions follow the standalone: launch 1 happens on Jan 1 of the start year, and launch n
// happens when N(t) = n − 1.

import { CADENCE_PRESETS, launchTime, launchesByTime } from '../vendor/launch/cadence.js';

export const LAUNCH_TOTALS_2041 = Object.freeze({ conservative: 25000, base: 50000, aggressive: 100000 });
export const HORIZON_YEAR = 2041;
const YEARS = 14; // 2027.0 -> 2041.0

const sCurveN = (t, { plateau: P, c, k }) => (P / k) * Math.log((Math.exp(k * t) + c) / (1 + c));

// Solves c and k so N(1) = firstYear and N(14) = total, with plateau P = total / 7.
function solveSCurve(firstYear, total) {
  const P = total / 7;
  // For a given k, N(1) falls as c rises: bisect log c.
  const cFor = (k) => {
    let lo = -30, hi = 60;
    for (let i = 0; i < 200; i++) {
      const mid = (lo + hi) / 2;
      if (sCurveN(1, { plateau: P, c: Math.exp(mid), k }) > firstYear) lo = mid; else hi = mid;
    }
    return Math.exp((lo + hi) / 2);
  };
  const excess = (k) => sCurveN(YEARS, { plateau: P, c: cFor(k), k }) - total;
  // Bracket k on a grid, then bisect.
  let a = null;
  let b = null;
  for (let k = 0.05; k <= 5; k += 0.05) {
    if (excess(k) < 0) a = k;
    else if (a !== null) { b = k; break; }
  }
  if (a === null || b === null) throw new Error(`No S-curve fits ${firstYear} launches in 2027 and ${total} by 2041`);
  for (let i = 0; i < 200; i++) {
    const mid = (a + b) / 2;
    if (excess(mid) < 0) a = mid; else b = mid;
  }
  const k = (a + b) / 2;
  return { kind: 's-curve', plateau: P, c: cFor(k), k };
}

export const LAUNCH_SCENARIOS = Object.freeze(Object.fromEntries(Object.entries(LAUNCH_TOTALS_2041).map(([id, total]) => {
  const { firstYear, growth } = CADENCE_PRESETS[id];
  // firstYear and growth are kept so switching to Custom starts from the standalone values.
  return [id, Object.freeze({ ...solveSCurve(firstYear, total), firstYear, growth, total2041: total })];
})));

// N(t): cumulative launches t years after Jan 1 of the start year.
export function cumulativeLaunches(t, cadence) {
  if (cadence.kind === 's-curve') return t <= 0 ? 0 : sCurveN(t, cadence);
  return launchesByTime(Math.max(0, t), cadence);
}

// t(n): years after Jan 1 of the start year at which launch n happens.
export function launchAt(n, cadence) {
  if (cadence.kind !== 's-curve') return launchTime(n, cadence);
  if (!Number.isFinite(n) || n < 1) throw new RangeError(`Launch number must be >= 1, got ${n}`);
  const { plateau: P, c, k } = cadence;
  return Math.log((1 + c) * Math.exp((k * (n - 1)) / P) - c) / k;
}

// Launches in year y after the start (y = 0 is the start year).
export function annualLaunches(y, cadence) {
  return cumulativeLaunches(y + 1, cadence) - cumulativeLaunches(y, cadence);
}

// The last whole launch by Jan 1 2041: the end of the displayed Launch range (at least 2).
export function horizonLaunches(startYear, cadence) {
  return Math.max(2, Math.floor(cumulativeLaunches(HORIZON_YEAR - startYear, cadence) + 1e-6));
}
