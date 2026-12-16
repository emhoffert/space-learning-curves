// Renders a learning curve into an <svg> element as plain SVG markup. Adapted from the Launch
// simulator's chart: same geometry, classes and label logic, but technology-neutral. Units,
// titles and formatters come in through opts.axes, and production is continuous (q, from q0).

import { linearScale, logScale, niceTicks, logTicks } from '../core/scale.js';

// The viewBox matches the rendered width so text stays at its CSS size on any screen.
const MIN_WIDTH = 280;
const NARROW_WIDTH = 520;
const MARGIN = { top: 20, right: 72, bottom: 56, left: 72 };
// Top margin when the calendar-year axis is shown: room for its labels and title.
const CALENDAR_TOP = 52;
const SVG_NS = 'http://www.w3.org/2000/svg';


function el(name, attrs = {}, text) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

// Label widths are measured from the rendered text when there is a DOM, so a wider theme font
// can't cause overlaps; without one (tests) they fall back to Launch's estimate of 7px a character.
let measureSvg = null;
const widthCache = new Map();
function textWidth(text, cls = 'target-label') {
  if (!measureSvg || typeof measureSvg.getBBox !== 'function') return text.length * 7;
  const font = getComputedStyle(measureSvg).fontFamily;
  const key = font + '|' + cls + '|' + text;
  if (!widthCache.has(key)) {
    const node = el('text', { class: cls, x: -9999, y: -9999 }, text);
    measureSvg.append(node);
    widthCache.set(key, Math.ceil(node.getComputedTextLength()) || text.length * 7);
    node.remove();
  }
  return widthCache.get(key);
}

// Cost-axis domain: log scales pad a flat curve (learning rate 0) so the scale still works;
// linear scales start at 0.
export function costDomain(costs, useLog) {
  let min = Math.min(...costs);
  let max = Math.max(...costs);
  if (!useLog) return [0, max];
  if (min === max) [min, max] = [min / 2, max * 2];
  return [min, max];
}

// The SVG height for a given width. With maxHeight (the room the desktop panel has free),
// the chart fills that room, but is never taller than MAX_ASPECT × its width (so it keeps a
// chart-like shape on very tall windows) and never shorter than the default.
const MAX_ASPECT = 0.75;
export function chartHeight(width, plotTop, maxHeight = null) {
  const base = Math.round(Math.min(Math.max(width * 0.6, 300), 440));
  if (maxHeight === null) return base;
  return Math.max(base, Math.min(Math.floor(maxHeight), Math.round(width * MAX_ASPECT)));
}

// series: [{ q, cost }] from q0 to qMax, including every doubling point in opts.doublings.
// opts:
//   logScale   Log–log when true, linear otherwise
//   target     { cost, q, label, qLabel } or null; q is null when the target isn't reached
//   bands      percentile curves { p5, p25, p75, p95 }, each shaped like series, or null
//   calendar   { label, ticks: [{ year, q }] } for the calendar-year axis along the top, or null
//   maxHeight  the height available to the SVG on the desktop workspace; see chartHeight
//   doublings  production values to mark with dots (q0 * 2^k)
//   axes       { x, y, y2, formatX, formatY, formatY2, toY2 }: titles, tick formatters and the
//              cost -> secondary-axis converter (a constant multiple, so the axes line up)
export function renderChart(
  svg,
  series,
  { logScale: useLog = false, target = null, bands = null, calendar = null, maxHeight = null, doublings = [], axes } = {},
) {
  measureSvg = svg;
  const q0 = series[0].q;
  const qMax = series[series.length - 1].q;
  const costs = series.map((p) => p.cost);
  // p5 is the low-cost edge; every band starts at C1, so it only extends the axis downward.
  if (bands) costs.push(bands.p5[bands.p5.length - 1].cost);
  // Stretch the cost axis to include the target so its line is always on the chart.
  // The production axis keeps the selected range.
  if (target) costs.push(target.cost);
  const [minCost, maxCost] = costDomain(costs, useLog);

  const width = Math.max(MIN_WIDTH, Math.round(svg.clientWidth || 720));
  const narrow = width < NARROW_WIDTH;
  const plotTop = calendar ? CALENDAR_TOP : MARGIN.top;
  const height = chartHeight(width, plotTop, maxHeight);

  const plotLeft = MARGIN.left;
  const plotRight = width - MARGIN.right;
  const plotBottom = height - MARGIN.bottom;

  // The right axis shows the same costs in $/kg. It is a constant multiple of the left
  // axis, so a scale over the converted domain lines up exactly with the left scale.
  let x, y, yKg, xTicks, yTicks, yKgTicks;
  if (useLog) {
    x = logScale([q0, qMax], [plotLeft, plotRight]);
    y = logScale([minCost, maxCost], [plotBottom, plotTop]);
    // On narrow screens, label only powers of ten so x labels don't collide.
    xTicks = logTicks(q0, qMax).filter((t) => !narrow || Number.isInteger(Math.log10(t)));
    yTicks = logTicks(minCost, maxCost);
    yKg = logScale([axes.toY2(minCost), axes.toY2(maxCost)], [plotBottom, plotTop]);
    yKgTicks = logTicks(axes.toY2(minCost), axes.toY2(maxCost));
  } else {
    x = linearScale([0, qMax], [plotLeft, plotRight]);
    y = linearScale([0, maxCost], [plotBottom, plotTop]);
    xTicks = niceTicks(0, qMax, narrow ? 4 : 5);
    yTicks = niceTicks(0, maxCost);
    yKg = linearScale([0, axes.toY2(maxCost)], [plotBottom, plotTop]);
    yKgTicks = niceTicks(0, axes.toY2(maxCost));
  }

  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.replaceChildren();

  const grid = el('g', { class: 'grid' });
  const axisGroup = el('g', { class: 'axis' });

  for (const t of xTicks) {
    const px = x(t);
    grid.append(el('line', { x1: px, x2: px, y1: plotTop, y2: plotBottom }));
    axisGroup.append(
      el('text', { x: px, y: plotBottom + 20, 'text-anchor': 'middle', class: 'tick-label' }, axes.formatX(t)),
    );
  }
  for (const t of yTicks) {
    const py = y(t);
    grid.append(el('line', { x1: plotLeft, x2: plotRight, y1: py, y2: py }));
    axisGroup.append(
      el('text', { x: plotLeft - 10, y: py + 4, 'text-anchor': 'end', class: 'tick-label' }, axes.formatY(t)),
    );
  }
  for (const t of yKgTicks) {
    axisGroup.append(
      el('text', { x: plotRight + 10, y: yKg(t) + 4, 'text-anchor': 'start', class: 'tick-label' }, axes.formatY2(t)),
    );
  }

  axisGroup.append(el('line', { x1: plotLeft, x2: plotRight, y1: plotBottom, y2: plotBottom, class: 'axis-line' }));
  axisGroup.append(el('line', { x1: plotLeft, x2: plotLeft, y1: plotTop, y2: plotBottom, class: 'axis-line' }));
  axisGroup.append(el('line', { x1: plotRight, x2: plotRight, y1: plotTop, y2: plotBottom, class: 'axis-line' }));
  axisGroup.append(
    el(
      'text',
      { x: (plotLeft + plotRight) / 2, y: height - 12, 'text-anchor': 'middle', class: 'axis-title' },
      axes.x,
    ),
  );
  axisGroup.append(
    el(
      'text',
      {
        x: -(plotTop + plotBottom) / 2,
        y: 18,
        transform: 'rotate(-90)',
        'text-anchor': 'middle',
        class: 'axis-title',
      },
      axes.y,
    ),
  );
  axisGroup.append(
    el(
      'text',
      {
        x: (plotTop + plotBottom) / 2,
        y: -(width - 18),
        transform: 'rotate(90)',
        'text-anchor': 'middle',
        class: 'axis-title',
      },
      axes.y2,
    ),
  );

  const d = series.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.q).toFixed(2)},${y(p.cost).toFixed(2)}`).join('');
  const curve = el('path', { d, class: 'curve' });

  // Mark each doubling of production so the constant per-doubling drop is visible.
  const marks = new Set(doublings);
  const dots = el('g', { class: 'doubling' });
  for (const p of series) {
    if (!marks.has(p.q)) continue;
    const dot = el('circle', { cx: x(p.q), cy: y(p.cost), r: 4 });
    dot.append(el('title', {}, `${bands ? 'Median, ' : ''}${axes.formatX(p.q)}: ${axes.formatY(p.cost)} · ${axes.formatY2(axes.toY2(p.cost))}`));
    dots.append(dot);
  }

  svg.append(grid);
  if (bands) svg.append(uncertaintyBands(bands, x, y));
  else if (target) svg.append(targetShading(series, target, x, y, q0));
  svg.append(axisGroup);
  if (calendar) {
    const domainMin = useLog ? q0 : 0;
    const ticks = calendar.ticks.filter((t) => t.q >= domainMin && t.q <= qMax);
    svg.append(calendarAxis(calendar.label, ticks, x, { plotLeft, plotRight, plotTop }, narrow ? 30 : 36));
  }
  svg.append(curve);
  if (target) {
    // On narrow linear charts the corner where the curve meets the target line is crowded, so
    // the labels move up into the open space above the curve (or the top band) with leaders.
    const upper = narrow && !useLog ? (bands ? bands.p95 : series) : null;
    svg.append(targetOverlay(target, x, y, { plotLeft, plotRight, plotTop, plotBottom }, qMax, upper, q0));
  }
  svg.append(dots);
}

// Calendar-year axis along the top of the plot: an axis line, a tick mark for every year,
// thinned year labels and a centered title. Ticks closer than 2 px are dropped first.
function calendarAxis(label, ticks, x, { plotLeft, plotRight, plotTop }, minGapPx) {
  const group = el('g', { class: 'axis calendar-axis' });
  group.append(el('line', { x1: plotLeft, x2: plotRight, y1: plotTop, y2: plotTop, class: 'axis-line' }));
  const placed = placeYearLabels(
    thinYearLabels(thinYearTicks(ticks.map((t) => ({ year: t.year, px: x(t.q) }))), minGapPx),
    plotRight,
    (text) => textWidth(text, 'tick-label'),
  );
  for (const t of placed) {
    group.append(el('line', { x1: t.px, x2: t.px, y1: plotTop - 6, y2: plotTop, class: 'axis-line' }));
    if (t.label) {
      group.append(el('text', { x: t.x, y: plotTop - 10, 'text-anchor': t.anchor, class: 'tick-label' }, t.label));
    }
  }
  group.append(
    el('text', { x: (plotLeft + plotRight) / 2, y: plotTop - 32, 'text-anchor': 'middle', class: 'axis-title' }, label),
  );
  return group;
}

// Drops year ticks that would sit closer than minGapPx to the last tick kept, so a very slow
// cadence (one tick per launch or less) doesn't merge into a solid bar. ticks: [{ year, px }]
// in ascending px. The first tick is always kept; well-spaced ticks pass through unchanged.
// The final tick (the year at the right edge of the range) is always kept: if it is too close to
// the last kept tick, that one gives way instead (never the first).
export function thinYearTicks(ticks, minGapPx = 2) {
  let lastPx = null;
  const kept = ticks.filter(({ px }) => {
    if (lastPx !== null && px - lastPx < minGapPx) return false;
    lastPx = px;
    return true;
  });
  const final = ticks[ticks.length - 1];
  if (final && kept[kept.length - 1] !== final) {
    if (kept.length > 1 && final.px - kept[kept.length - 1].px < minGapPx) kept.pop();
    kept.push(final);
  }
  return kept;
}

// Thins year labels so none collide. ticks: [{ year, px }] in ascending px. Returns every tick
// with a label: the full year for the first one shown, a short "'28" form after that, or ''
// (tick mark only) when it would sit closer than minGapPx to the last label kept.
// When the ticks span 100 years or more, every label is a full year, because a short "'26"
// could then be read as a year in the wrong century.
export function thinYearLabels(ticks, minGapPx) {
  const fullYears = ticks.length > 1 && ticks[ticks.length - 1].year - ticks[0].year >= 100;
  let lastPx = null;
  const out = ticks.map(({ year, px }) => {
    if (lastPx !== null && px - lastPx < minGapPx) return { year, px, label: '' };
    const label = lastPx === null || fullYears ? String(year) : `'${String(year).slice(-2)}`;
    lastPx = px;
    return { year, px, label };
  });
  // The final year (the right edge of the range) is always labelled. Interior labels crowding it
  // give way; the first label never does, so in the degenerate case where the final tick sits
  // within minGapPx of the first, the final one stays unlabelled.
  const n = out.length;
  if (n > 1 && !out[n - 1].label && out[n - 1].px - out[0].px >= minGapPx) {
    const last = out[n - 1];
    last.label = fullYears ? String(last.year) : `'${String(last.year).slice(-2)}`;
    for (let i = n - 2; i > 0 && last.px - out[i].px < minGapPx; i--) out[i].label = '';
  }
  return out;
}

// Positions the year labels: centred on their ticks, except a final label that would cross the
// plot's right edge, which is right-aligned to that edge so it can't clip or run into the right
// axis. An interior label that the shifted final label would then crowd gives way (never the
// first). width(label) gives a label's rendered width in px. Returns [{ year, px, label, x, anchor }].
export function placeYearLabels(labelled, plotRight, width) {
  const out = labelled.map((t) => ({ ...t, x: t.px, anchor: 'middle' }));
  const last = out[out.length - 1];
  if (!last?.label) return out;
  const w = width(last.label);
  if (last.px + w / 2 <= plotRight) return out;
  last.x = plotRight;
  last.anchor = 'end';
  for (let i = out.length - 2; i > 0; i--) {
    const t = out[i];
    if (!t.label) continue;
    if (t.px + width(t.label) / 2 > plotRight - w - 4) t.label = '';
    else break;
  }
  return out;
}

// Shades the 5th–95th and 25th–75th percentile bands, outer band first so the inner one sits on top.
function uncertaintyBands(bands, x, y) {
  const group = el('g', { class: 'mc-bands' });
  for (const [low, high, cls] of [['p5', 'p95', 'band-outer'], ['p25', 'p75', 'band-inner']]) {
    const top = bands[high].map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.q).toFixed(2)},${y(p.cost).toFixed(2)}`);
    const bottom = bands[low].slice().reverse().map((p) => `L${x(p.q).toFixed(2)},${y(p.cost).toFixed(2)}`);
    group.append(el('path', { d: `${top.join('')}${bottom.join('')}Z`, class: cls }));
  }
  return group;
}

// Shades the gap between the curve and the target line, from q0 to where the target is
// reached (or the right edge when that is past the displayed range).
function targetShading(series, target, x, y, q0) {
  const group = el('g', { class: 'target-gap' });
  if (target.q === null || target.q <= q0) return group;
  const last = Math.min(target.q, series[series.length - 1].q);
  const top = series
    .filter((p) => p.q <= last)
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.q).toFixed(2)},${y(Math.max(p.cost, target.cost)).toFixed(2)}`)
    .join('');
  const ty = y(target.cost).toFixed(2);
  group.append(el('path', { d: `${top}L${x(last).toFixed(2)},${ty}L${x(q0).toFixed(2)},${ty}Z` }));
  return group;
}

// Dashed target line with its label, plus a marker and vertical guide where the target is reached
// when it falls inside the displayed range.
function targetOverlay(target, x, y, { plotLeft, plotRight, plotTop, plotBottom }, qMax, upper, q0) {
  const group = el('g', { class: 'target' });
  const ty = y(target.cost);
  group.append(el('line', { x1: plotLeft, x2: plotRight, y1: ty, y2: ty, class: 'target-line' }));

  const inRange = target.q !== null && target.q > q0 && target.q <= qMax;
  const lifted = upper && inRange && liftedLabels(target, upper, x, y, ty, { plotLeft, plotRight, plotTop });

  // Label below the left end of the line, clear of the curve, which starts above the target.
  // If the target is met at the start the whole curve is below it, so label above the right end.
  const metAtStart = target.q !== null && target.q <= q0;
  const room = plotBottom - ty;
  const above = metAtStart || room < 18;
  const targetText = `Target ${target.label}`;
  if (!lifted) group.append(
    el(
      'text',
      {
        x: metAtStart ? plotRight - 6 : plotLeft + 6,
        y: above ? ty - 6 : ty + 15,
        'text-anchor': metAtStart ? 'end' : 'start',
        class: 'target-label',
      },
      targetText,
    ),
  );

  if (target.q !== null && target.q <= qMax) {
    const mx = x(target.q);
    group.append(el('line', { x1: mx, x2: mx, y1: ty, y2: plotBottom, class: 'target-guide' }));
    const marker = el('circle', { cx: mx, cy: ty, r: 5.5, class: 'target-marker' });
    marker.append(el('title', {}, `Target first met at ${target.qLabel}`));
    if (lifted) {
      drawLifted(group, lifted, mx, ty);
      group.append(marker);
      return group;
    }
    group.append(marker);
    const text = target.qLabel;
    const spot = launchLabelPosition(text, targetText, mx, ty, above, plotLeft, plotRight, plotBottom);
    if (spot) group.append(el('text', { ...spot, class: 'target-label' }, text));
  }
  return group;
}

// Picks a spot for the production label (e.g. "84.4 GW") that avoids the target label, the line and the curve,
// or returns null when there is none (narrow charts); the readouts still give the value. Widths are measured (see textWidth).
function launchLabelPosition(text, targetText, mx, ty, targetAbove, plotLeft, plotRight, plotBottom) {
  const w = textWidth(text);
  const targetRight = plotLeft + 6 + textWidth(targetText) + 8;
  const room = plotBottom - ty;
  const fitsLeft = (y) => mx - 6 - w >= (targetAbove || Math.abs(y - (ty + 15)) >= 14 ? plotLeft + 4 : targetRight);

  // Below the line, left of the guide: the curve is above the line there.
  if (room >= 18) {
    const y = room >= 30 ? plotBottom - 8 : ty + 15;
    if (fitsLeft(y)) return { x: mx - 6, y, 'text-anchor': 'end' };
    // Right of the guide only on the bottom row, well below where the curve runs.
    if (room >= 30 && mx + 6 + w <= plotRight - 4) return { x: mx + 6, y, 'text-anchor': 'start' };
  }
  // Above the line, right of the marker: the curve is below the line there.
  if (mx + 8 + w <= plotRight - 4 && (!targetAbove || mx + 8 >= targetRight)) {
    return { x: mx + 8, y: ty - 8, 'text-anchor': 'start' };
  }
  return null;
}

// Narrow linear charts: places the production label just above the curve (or top band) at the target
// crossing and "Target $X/W" in the open space above it, each with a dotted leader back to the
// marker or the target line. Returns null when they don't fit, and the caller falls back.
const LABEL_ASCENT = 11; // 12px bold text: baseline to top
const LABEL_DESCENT = 3;
function liftedLabels(target, upper, x, y, ty, { plotLeft, plotRight, plotTop }) {
  const mx = x(target.q);
  const minTop = plotTop + 4;
  // Highest drawn point (smallest y) of the upper curve over [a, b], with room for the doubling
  // dots. Includes the last point left of a, since the segment from it runs into the span.
  const ceiling = (a, b) => {
    let top = Infinity;
    let before = null;
    for (const p of upper) {
      const px = x(p.q);
      if (px < a - 6) before = p;
      else if (px <= b + 6) top = Math.min(top, y(p.cost));
    }
    if (before) top = Math.min(top, y(before.cost));
    return top - 5;
  };

  const launchText = target.qLabel;
  const lw = textWidth(launchText);
  // Centred over the marker when it fits, else beside the leader on whichever side has room.
  const candidates = [
    { anchor: 'middle', l: mx - lw / 2, r: mx + lw / 2 },
    { anchor: 'start', l: mx + 6, r: mx + 6 + lw },
    { anchor: 'end', l: mx - 6 - lw, r: mx - 6 },
  ].filter((c) => c.l >= plotLeft + 4 && c.r <= plotRight - 4);
  let launch = null;
  for (const c of candidates) {
    const baseline = ceiling(c.l, c.r) - 6 - LABEL_DESCENT;
    if (baseline - LABEL_ASCENT >= minTop && baseline < ty - 12) {
      launch = { ...c, baseline, x: c.anchor === 'middle' ? mx : c.anchor === 'start' ? c.l : c.r };
      break;
    }
  }
  if (!launch) return null;

  const targetText = `Target ${target.label}`;
  const tw = textWidth(targetText);
  const tr = plotRight - 6;
  const tl = tr - tw;
  if (tl < plotLeft + 4) return null;
  // Above the launch label (and its leader) if the two share any columns, else above the curve.
  const shares = tl - 6 < Math.max(launch.r, mx) && tr + 6 > Math.min(launch.l, mx);
  const launchTop = launch.baseline - LABEL_ASCENT;
  const baseline = Math.min(ceiling(tl, tr) - 6 - LABEL_DESCENT, shares ? launchTop - 6 - LABEL_DESCENT : Infinity);
  if (baseline - LABEL_ASCENT < minTop) return null;
  // The target leader drops to the line from one end of the label, clear of the launch label
  // and its leader.
  const clear = (lx) => Math.abs(lx - mx) >= 10 && (lx < launch.l - 6 || lx > launch.r + 6);
  const leaderX = [tr - 4, tl + 4].find(clear);
  if (leaderX === undefined) return null;
  return { launch: { ...launch, text: launchText }, target: { x: tr, baseline, text: targetText, leaderX } };
}

function drawLifted(group, { launch, target: t }, mx, ty) {
  group.append(el('line', { x1: t.leaderX, x2: t.leaderX, y1: t.baseline + LABEL_DESCENT + 2, y2: ty, class: 'target-guide target-leader' }));
  group.append(el('text', { x: t.x, y: t.baseline, 'text-anchor': 'end', class: 'target-label' }, t.text));
  // The launch leader continues the guide up from the marker to the launch label.
  const leaderTop = launch.anchor === 'middle' ? launch.baseline + LABEL_DESCENT + 2 : launch.baseline - 4;
  group.append(el('line', { x1: mx, x2: mx, y1: leaderTop, y2: ty, class: 'target-guide target-leader' }));
  group.append(el('text', { x: launch.x, y: launch.baseline, 'text-anchor': launch.anchor, class: 'target-label' }, launch.text));
}
