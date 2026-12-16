// Composite learning chart: hand-rolled SVG, like the sibling charts. Three normalized cost-index
// curves (100 = each technology's own starting cost) on a log y-axis, against calendar year (top
// axis) or doublings of each technology's own cumulative experience (bottom axis).

import { logScale, linearScale } from '../vendor/pv/core/scale.js';
import { xDomain, yDomain, indexTicks, seriesFor, targetPoint, groupTargets, allTargetsReached, focusAxis } from '../composite/series.js';
import { placeFlags, yearLabels } from './layout.js';
import { TECH_FMT, SHAPES } from './format.js';

const NS = 'http://www.w3.org/2000/svg';
function el(name, attrs = {}, text) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

const fmtIndex = (v) => (v >= 1 ? String(Math.round(v * 10) / 10) : String(parseFloat(v.toPrecision(3))));

export function chartSize(width, compact) {
  return compact ? Math.round(Math.min(420, Math.max(300, width * 0.92))) : Math.round(Math.min(480, Math.max(340, width * 0.36)));
}

// Marker path centred on (x, y), size r.
function marker(shape, x, y, r) {
  if (shape === 'circle') return el('circle', { cx: x, cy: y, r });
  if (shape === 'square') return el('rect', { x: x - r * 0.9, y: y - r * 0.9, width: r * 1.8, height: r * 1.8 });
  return el('path', { d: `M${x},${y - r * 1.25}L${x + r * 1.25},${y}L${x},${y + r * 1.25}L${x - r * 1.25},${y}Z` });
}

function linePath(points, xs, ys) {
  return points.map((p, i) => `${i ? 'L' : 'M'}${xs(p.x).toFixed(1)},${ys(p.index).toFixed(1)}`).join('');
}

function bandPath(upper, lower, xs, ys) {
  const top = upper.map((p, i) => `${i ? 'L' : 'M'}${xs(p.x).toFixed(1)},${ys(p.index).toFixed(1)}`).join('');
  const bottom = [...lower].reverse().map((p) => `L${xs(p.x).toFixed(1)},${ys(p.index).toFixed(1)}`).join('');
  return `${top}${bottom}Z`;
}

function measure(svg, text, cls) {
  const t = el('text', { class: cls, x: -9999, y: -9999 }, text);
  svg.append(t);
  const w = t.getComputedTextLength?.() || text.length * 7;
  t.remove();
  return w;
}

// Draws the chart into `svg` and returns the scales (used by the tooltip).
export function renderComposite(svg, { models, view, focus = null, compact = false }) {
  const list = Object.values(models);
  const width = Math.max(280, svg.clientWidth || svg.parentNode?.clientWidth || 800);
  const height = chartSize(width, compact);
  const calendar = view === 'calendar';
  const focused = focus ? models[focus] : null;
  const rightAxis = focused && !compact;
  const m = {
    top: calendar ? 30 : 14,
    right: rightAxis ? 74 : 16,
    bottom: calendar ? 14 : 46,
    left: compact ? 44 : 58,
  };
  svg.replaceChildren();
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('height', height);

  const [x0, x1] = xDomain(list, view);
  const [yLo, yHi] = yDomain(list);
  const xs = linearScale([x0, x1], [m.left, width - m.right]);
  const ys = logScale([yLo, yHi], [height - m.bottom, m.top]);
  const plotTop = m.top;
  const plotBottom = height - m.bottom;

  // Grid and y-axis (cost index, log).
  const grid = el('g', { class: 'grid' });
  const axes = el('g', { class: 'axes' });
  for (const v of indexTicks(yLo).filter((t) => t <= yHi)) {
    grid.append(el('line', { x1: m.left, x2: width - m.right, y1: ys(v), y2: ys(v) }));
    axes.append(el('text', { class: 'tick-label', x: m.left - 6, y: ys(v) + 4, 'text-anchor': 'end' }, fmtIndex(v)));
  }
  axes.append(el('line', { class: 'axis-line', x1: m.left, x2: m.left, y1: plotTop, y2: plotBottom }));
  const yTitle = compact ? 'Cost index' : 'Cost index (100 = starting cost)';
  axes.append(el('text', { class: 'axis-title', transform: `translate(${compact ? 12 : 16},${(plotTop + plotBottom) / 2}) rotate(-90)`, 'text-anchor': 'middle' }, yTitle));

  // x-axis: calendar on top (ticks only at the bottom), or doublings at the bottom.
  if (calendar) {
    const pxPerYear = xs(x0 + 1) - xs(x0);
    const labelled = new Set(yearLabels(x0, x1, pxPerYear, compact ? 34 : 40));
    axes.append(el('line', { class: 'axis-line', x1: m.left, x2: width - m.right, y1: plotTop, y2: plotTop }));
    axes.append(el('line', { class: 'axis-line', x1: m.left, x2: width - m.right, y1: plotBottom, y2: plotBottom }));
    for (let y = x0; y <= x1; y++) {
      grid.append(el('line', { class: 'vgrid', x1: xs(y), x2: xs(y), y1: plotTop, y2: plotBottom }));
      axes.append(el('line', { class: 'axis-line', x1: xs(y), x2: xs(y), y1: plotTop - 4, y2: plotTop }));
      axes.append(el('line', { class: 'axis-line', x1: xs(y), x2: xs(y), y1: plotBottom, y2: plotBottom + 4 }));
      if (labelled.has(y)) axes.append(el('text', { class: 'tick-label year-label', x: xs(y), y: plotTop - 9, 'text-anchor': 'middle' }, String(y)));
    }
  } else {
    axes.append(el('line', { class: 'axis-line', x1: m.left, x2: width - m.right, y1: plotBottom, y2: plotBottom }));
    for (let d = x0; d <= x1; d++) {
      grid.append(el('line', { class: 'vgrid', x1: xs(d), x2: xs(d), y1: plotTop, y2: plotBottom }));
      axes.append(el('line', { class: 'axis-line', x1: xs(d), x2: xs(d), y1: plotBottom, y2: plotBottom + 4 }));
      axes.append(el('text', { class: 'tick-label', x: xs(d), y: plotBottom + 17, 'text-anchor': 'middle' }, String(d)));
    }
    const xt = compact ? 'Doublings of cumulative experience' : 'Doublings of cumulative experience (each technology from its own starting point)';
    axes.append(el('text', { class: 'axis-title', x: (m.left + width - m.right) / 2, y: height - 6, 'text-anchor': 'middle' }, xt));
  }

  // Right axis: only for the focused technology, in its actual units (desktop).
  if (rightAxis) {
    const fa = focusAxis(focused, [yLo, yHi]);
    const f = TECH_FMT[focused.id];
    const g = el('g', { class: `right-axis s-${focused.id}` });
    g.append(el('line', { class: 'axis-line', x1: width - m.right, x2: width - m.right, y1: plotTop, y2: plotBottom }));
    for (const t of fa.ticks) g.append(el('text', { class: 'tick-label series-ink', x: width - m.right + 6, y: ys(t.index) + 4 }, f.axis(t.value)));
    g.append(el('text', { class: 'axis-title series-ink', transform: `translate(${width - 16},${(plotTop + plotBottom) / 2}) rotate(90)`, 'text-anchor': 'middle' }, `${focused.label} (${f.axisUnit})`));
    axes.append(g);
  }

  svg.append(grid);

  // Target guides, grouped milestone bands and the all-targets guide (under the curves).
  const targets = list.map((mod) => targetPoint(mod, view, x1)).filter((t) => t && t.inRange);
  const groups = groupTargets(targets, xs, compact ? 10 : 14, { byYear: calendar });
  const guides = el('g', { class: 'guides' });
  for (const g of groups) {
    if (g.members.length > 1) {
      const a = xs(g.x0) - 6;
      guides.append(el('rect', { class: 'milestone-band', x: a, y: plotTop, width: xs(g.x1) + 6 - a, height: plotBottom - plotTop }));
    }
    for (const t of g.members) {
      guides.append(el('line', { class: `target-guide s-${t.id}${focus && focus !== t.id ? ' dim' : ''}`, x1: xs(t.x), x2: xs(t.x), y1: plotTop, y2: ys(t.index) }));
    }
  }
  const all = calendar ? allTargetsReached(list) : null;
  if (all && all.year <= x1) {
    guides.append(el('line', { class: 'all-targets', x1: xs(all.year), x2: xs(all.year), y1: plotTop, y2: plotBottom }));
    if (!compact) {
      const label = `All component targets reached · ${all.label}`;
      const w = measure(svg, label, 'all-targets-label');
      const right = xs(all.year) + 6 + w <= width - m.right;
      guides.append(el('text', { class: 'all-targets-label', x: right ? xs(all.year) + 6 : xs(all.year) - 6, y: plotBottom - 8, 'text-anchor': right ? 'start' : 'end' }, label));
    }
  }
  svg.append(guides);

  // Bands, then medians, then endpoint caps and target markers, per technology.
  const order = focus ? [...list.filter((x) => x.id !== focus), focused] : list;
  for (const mod of order) {
    const s = seriesFor(mod, view, x1);
    const state = focus ? (focus === mod.id ? 'focus' : 'dim') : 'all';
    const g = el('g', { class: `series s-${mod.id} ${state}`, 'data-tech': mod.id });
    if (state !== 'dim') {
      g.append(el('path', { class: 'band-outer', d: bandPath(s.bands.p95, s.bands.p5, xs, ys) }));
      g.append(el('path', { class: 'band-inner', d: bandPath(s.bands.p75, s.bands.p25, xs, ys) }));
    }
    g.append(el('path', { class: 'median', d: linePath(s.median, xs, ys) }));
    const f = TECH_FMT[mod.id];
    if (!s.clipped) {
      const ex = xs(s.end.x);
      const ey = ys(s.end.index);
      const cap = el('line', { class: 'end-cap', x1: ex, x2: ex, y1: ey - 6, y2: ey + 6 });
      cap.append(el('title', {}, `${mod.label}: end of modeled range, ${f.q(mod.qMax)}${calendar ? ` (${Math.floor(mod.endOfRange.year)})` : ''}`));
      g.append(cap);
    }
    const t = targetPoint(mod, view, x1);
    if (t && t.inRange) {
      const mk = marker(SHAPES[mod.id], xs(t.x), ys(t.index), compact ? 5 : 5.5);
      mk.setAttribute('class', 'target-marker');
      mk.append(el('title', {}, `${mod.label} target ${f.cost(mod.target.displayValue)}: ${mod.target.status === 'start' ? 'met at start' : mod.target.label}`));
      g.append(mk);
    }
    svg.append(g);
  }

  // Target flags (desktop): one per group, hanging from the top of the plot.
  if (!compact) {
    const flags = el('g', { class: 'flags' });
    const lineH = 15;
    const specs = groups.map((g) => {
      const lines = g.members.map((t) => {
        const mod = models[t.id];
        const text = `${mod.label} ${TECH_FMT[t.id].cost(mod.target.displayValue)} · ${calendar ? mod.target.label : `${t.x.toFixed(1)} doublings`}`;
        return { id: t.id, text, width: measure(svg, text, 'flag-label') };
      });
      return { x: xs(g.x1), width: Math.max(...lines.map((l) => l.width)), height: lines.length * lineH, lines, x0: xs(g.x0) };
    });
    const placed = placeFlags(specs, m.left, width - m.right);
    const rowH = Math.max(lineH, ...specs.map((s) => s.height)) + 4;
    specs.forEach((s, i) => {
      const p = placed[i];
      const tx = p.anchor === 'start' ? p.left : p.left + s.width;
      s.lines.forEach((l, k) => {
        flags.append(el('text', {
          class: `flag-label s-${l.id}${focus && focus !== l.id ? ' dim' : ''}`,
          x: tx, y: plotTop + 14 + p.row * rowH + k * lineH, 'text-anchor': p.anchor,
        }, l.text));
      });
    });
    svg.append(flags);
  }

  svg.append(axes);
  return { xs, ys, x0, x1, m, width, height, plotTop, plotBottom, view };
}
