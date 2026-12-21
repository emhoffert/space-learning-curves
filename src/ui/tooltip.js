// Tap/hover details for the composite chart: at one calendar year (or doublings value), each
// technology's index and its actual cost in its own units. Pure text builder plus DOM wiring.
import { modeledDateLabel } from '../vendor/pv/core/cadence.js';
import { TECH_FMT } from './format.js';
import { horizonStatus } from '../composite/series.js';

// Target timing for the tooltip: a crossing after 2041 is shown as projected, not as a target year.
function targetWhen(m) {
  if (m.target.status === 'start') return 'met at start';
  const status = horizonStatus(m);
  if (status === 'after-horizon') return `not by 2041 (projected ${m.target.label})`;
  if (status === 'unreached' && m.target.year !== null) return 'not within its modeled range';
  return m.target.label;
}

const fmtIndex = (v) => (v >= 10 ? String(Math.round(v)) : v.toFixed(1));

export function tooltipRows(models, view, x) {
  const rows = Object.values(models).map((m) => {
    const f = TECH_FMT[m.id];
    const target = `Threshold ${f.cost(m.target.displayValue)} · ${targetWhen(m)}`;
    return { ...row(m, f), target };
  });
  return { head: view === 'calendar' ? modeledDateLabel(x) : `${x.toFixed(1)} doublings`, rows };

  function row(m, f) {
    let q;
    if (view === 'calendar') {
      if (x < m.startYear) return { id: m.id, label: m.label, text: `starts ${m.startYear}` };
      if (x > m.endOfRange.year) return { id: m.id, label: m.label, text: `range ended ${Math.floor(m.endOfRange.year)}` };
      q = m.qAtYear(x);
    } else {
      if (x > m.doublingsAtQ(m.qMax) + 1e-9) return { id: m.id, label: m.label, text: 'beyond range' };
      q = m.q0 * 2 ** x;
    }
    return { id: m.id, label: m.label, text: `${fmtIndex(m.indexAtQ(q))} · ${f.cost(m.displayCostAtQ(q))}` };
  }
}

// Wires pointer events on the chart. getContext() returns { models, view, scales } for the latest render.
export function attachTooltip(svg, box, getContext) {
  let pinned = false;
  const hide = () => {
    box.hidden = true;
    svg.querySelector('.hover-line')?.remove();
  };
  const show = (event) => {
    const { models, view, scales } = getContext();
    if (!scales) return;
    const rect = svg.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * scales.width;
    if (px < scales.m.left || px > scales.width - scales.m.right) { hide(); return; }
    const x = Math.min(scales.x1, Math.max(scales.x0, scales.x0 + ((px - scales.xs(scales.x0)) / (scales.xs(scales.x1) - scales.xs(scales.x0))) * (scales.x1 - scales.x0)));
    const t = tooltipRows(models, view, x);
    box.replaceChildren();
    const head = document.createElement('div');
    head.className = 'tt-head';
    head.textContent = t.head;
    box.append(head);
    for (const r of t.rows) {
      const row = document.createElement('div');
      row.className = `tt-row s-${r.id}`;
      const a = document.createElement('span');
      a.textContent = r.label;
      const b = document.createElement('span');
      b.textContent = r.text;
      row.append(a, b);
      const sub = document.createElement('div');
      sub.className = `tt-target s-${r.id}`;
      sub.textContent = r.target;
      box.append(row, sub);
    }
    box.hidden = false;
    const scale = rect.width / scales.width;
    const left = px * scale;
    const boxW = box.offsetWidth;
    const wrapW = svg.parentNode.clientWidth;
    box.style.left = `${Math.max(4, Math.min(wrapW - boxW - 4, left + 12 + boxW > wrapW ? left - boxW - 12 : left + 12))}px`;
    box.style.top = `${scales.plotTop * scale + 8}px`;
    let line = svg.querySelector('.hover-line');
    if (!line) {
      line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('class', 'hover-line');
      svg.append(line);
    }
    line.setAttribute('x1', px); line.setAttribute('x2', px);
    line.setAttribute('y1', scales.plotTop); line.setAttribute('y2', scales.plotBottom);
  };
  svg.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') show(e); });
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
  svg.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { pinned = true; show(e); } });
  document.addEventListener('pointerdown', (e) => { if (pinned && !svg.contains(e.target)) { pinned = false; hide(); } });
  return { hide };
}
