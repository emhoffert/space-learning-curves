// Composite chart geometry: pure functions from TechModels to plottable series. No DOM.
//
// Views: 'calendar' (x = modeled calendar year) and 'doublings' (x = log2(Q / Q0), each technology
// against its own Q0). y is always the cost index, 100 = the technology's own starting cost.
// Every curve and band stops at its technology's configured experience endpoint (qMax).

import { modeledDateLabel } from '../vendor/pv/core/cadence.js';
import { logTicks } from '../vendor/pv/core/scale.js';

const xOf = (p, view) => (view === 'calendar' ? p.year : p.d);

// The shared calendar horizon: the chart ends on Jan 1 2041 in every scenario. Technologies whose own
// production scenario runs longer (Space PV and Laser under Conservative) are cut at the edge, and
// a target crossed after it is not a milestone (horizonStatus below).
import { HORIZON_YEAR } from '../adapters/common.js';
export { HORIZON_YEAR };

// 'reached' (crossed by 2041 within the technology's range), 'after-horizon' (crossed later on the
// technology's own production scenario: an extrapolation past the shared calendar), or 'unreached'
// (unreachable, or not within the technology's modeled range).
export function horizonStatus(model) {
  const t = model.target;
  if (t.year === null || t.beyondRange) return 'unreached';
  return t.year <= HORIZON_YEAR + 1e-9 ? 'reached' : 'after-horizon';
}

export function xDomain(models, view) {
  if (view === 'calendar') {
    const end = Math.ceil(Math.max(...models.map((m) => m.endOfRange.year)) - 1e-9);
    return [Math.floor(Math.min(...models.map((m) => m.startYear))), Math.min(end, HORIZON_YEAR)];
  }
  return [0, Math.ceil(Math.max(...models.map((m) => m.doublingsAtQ(m.qMax))) - 1e-9)];
}

// Log index domain: from just below the lowest p5 value up to a little above 100.
// Only what is drawn widens the domain: curves and bands up to xMax (the calendar cap) and targets
// crossed inside the displayed range.
export function yDomain(models, view = 'doublings', xMax = Infinity) {
  const lows = models.map((m) => {
    const s = seriesFor(m, view, xMax);
    const t = targetPoint(m, view, xMax);
    return Math.min(s.bands.p5.at(-1).index, s.end.index, t && t.inRange ? t.index : Infinity);
  });
  return [Math.min(...lows) * 0.9, 112];
}

// Index ticks from 100 down to `min`: 1-2-5 per decade, or one per decade when that is too many.
export function indexTicks(min) {
  const all = logTicks(min, 100).reverse();
  return all.length <= 10 ? all : all.filter((v) => Math.log10(v) % 1 === 0 || v === 100);
}

// Keeps points with x <= xMax, ending exactly at xMax (log-linear interpolation of the index).
function clipAt(points, xMax) {
  const i = points.findIndex((p) => p.x > xMax);
  if (i <= 0) return points;
  const a = points[i - 1];
  const b = points[i];
  const f = (xMax - a.x) / (b.x - a.x);
  const index = Math.exp(Math.log(a.index) + f * (Math.log(b.index) - Math.log(a.index)));
  return [...points.slice(0, i), { x: xMax, index, q: a.q + f * (b.q - a.q), year: a.year + f * (b.year - a.year) }];
}

// xMax (optional) clips the curve and its bands at the edge of a capped calendar axis; `clipped`
// then says the technology's range continues past the chart, so no endpoint cap is drawn.
export function seriesFor(model, view, xMax = Infinity) {
  const b = model.bands();
  const map = (pts) => clipAt(pts.map((p) => ({ x: xOf(p, view), index: p.index, q: p.q, year: p.year })), xMax);
  const median = map(b.p50);
  return {
    median,
    bands: { p5: map(b.p5), p25: map(b.p25), p75: map(b.p75), p95: map(b.p95) },
    end: median.at(-1),
    clipped: xOf(b.p50.at(-1), view) > xMax,
  };
}

// A target at or above the starting cost is met at the start: its marker sits on the curve's first
// point (index 100), not above the plot. Only targets reached by 2041 are in range (drawn), in both views.
export function targetPoint(model, view, xMax = Infinity) {
  const t = model.target;
  if (t.year === null) return null;
  const x = view === 'calendar' ? t.year : t.d;
  const index = t.status === 'start' ? 100 : t.index;
  return { id: model.id, x, year: t.year, index, label: t.label, inRange: horizonStatus(model) === 'reached' && x <= xMax };
}

// Groups target points whose calendar year matches or whose pixel positions are closer than
// minGapPx. Members keep their own x (dates are never nudged). points: [{ id, x, year }].
export function groupTargets(points, xToPx, minGapPx, { byYear = true } = {}) {
  const sorted = [...points].sort((a, b) => a.x - b.x);
  const groups = [];
  for (const p of sorted) {
    const g = groups.at(-1);
    const last = g?.members.at(-1);
    const sameYear = byYear && last && Math.floor(last.year) === Math.floor(p.year);
    if (g && (sameYear || Math.abs(xToPx(p.x) - xToPx(last.x)) < minGapPx)) g.members.push(p);
    else groups.push({ members: [p] });
  }
  return groups.map((g) => {
    const years = g.members.map((m) => Math.floor(m.year));
    const lo = Math.min(...years);
    const hi = Math.max(...years);
    return { ...g, x0: g.members[0].x, x1: g.members.at(-1).x, label: lo === hi ? String(lo) : `${lo}–${hi}` };
  });
}

// The latest of the three target-crossing dates, or null unless every target is reached by 2041
// within its technology's modeled range.
// This is a component milestone, not a system-cost result.
export function allTargetsReached(models) {
  if (models.some((m) => horizonStatus(m) !== 'reached')) return null;
  const year = Math.max(...models.map((m) => m.target.year));
  return { year, label: modeledDateLabel(year) };
}

// Right-axis translation for a focused technology: actual = index / 100 x starting cost, in the
// technology's display units (Launch $/kg at its payload, PV $/W, Laser $/W optical).
export function focusAxis(model, [lo, hi] = [1, 100]) {
  const toActual = (index) => (index / 100) * model.displayC0;
  const toIndex = (value) => (100 * value) / model.displayC0;
  const ticks = logTicks(toActual(lo), toActual(hi)).map((value) => ({ value, index: toIndex(value) }))
    .filter((t) => t.index >= lo * (1 - 1e-9) && t.index <= hi * (1 + 1e-9));
  return { toActual, toIndex, ticks };
}
