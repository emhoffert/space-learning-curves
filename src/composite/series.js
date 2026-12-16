// Composite chart geometry: pure functions from TechModels to plottable series. No DOM.
//
// Views: 'calendar' (x = modeled calendar year) and 'doublings' (x = log2(Q / Q0), each technology
// against its own Q0). y is always the cost index, 100 = the technology's own starting cost.
// Every curve and band stops at its technology's configured experience endpoint (qMax).

import { modeledDateLabel } from '../vendor/pv/core/cadence.js';
import { logTicks } from '../vendor/pv/core/scale.js';

const xOf = (p, view) => (view === 'calendar' ? p.year : p.d);

export function xDomain(models, view) {
  if (view === 'calendar') {
    return [Math.floor(Math.min(...models.map((m) => m.startYear))), Math.ceil(Math.max(...models.map((m) => m.endOfRange.year)) - 1e-9)];
  }
  return [0, Math.ceil(Math.max(...models.map((m) => m.doublingsAtQ(m.qMax))) - 1e-9)];
}

// Log index domain: from just below the lowest p5 value up to a little above 100.
export function yDomain(models) {
  const lows = models.map((m) => Math.min(m.bands().p5.at(-1).index, m.target.index, m.indexAtQ(m.qMax)));
  return [Math.min(...lows) * 0.8, 115];
}

export const INDEX_TICKS = Object.freeze([100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1]);
export const indexTicks = (min) => INDEX_TICKS.filter((v) => v >= min);

export function seriesFor(model, view) {
  const b = model.bands();
  const map = (pts) => pts.map((p) => ({ x: xOf(p, view), index: p.index, q: p.q, year: p.year }));
  const median = map(b.p50);
  return {
    median,
    bands: { p5: map(b.p5), p25: map(b.p25), p75: map(b.p75), p95: map(b.p95) },
    end: median.at(-1),
  };
}

export function targetPoint(model, view) {
  const t = model.target;
  if (t.year === null) return null;
  return { id: model.id, x: view === 'calendar' ? t.year : t.d, year: t.year, index: t.index, label: t.label, inRange: !t.beyondRange };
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

// The latest of the three target-crossing dates, or null unless every target is crossed.
// This is a component milestone, not a system-cost result.
export function allTargetsReached(models) {
  if (models.some((m) => m.target.year === null)) return null;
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
