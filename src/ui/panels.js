// Compact technology panels (desktop) and rows (mobile). Text comes from panelText, which uses each
// sibling's own formatters and wording; the DOM is built once and updated in place so sliders keep
// working while they are dragged.
import { TECH_IDS } from '../adapters/index.js';
import { TECH_FMT, SHAPES } from './format.js';
import { horizonStatus } from '../composite/series.js';
import { infoButton } from './info.js';

const pct = (lr) => `${(lr * 100).toFixed(1)}%`;
// "by YYYY", or "after 2100" past the modeled-date cutoff (as the date labels read).
// The range ends before Jan 1 of the next year boundary: "by 2041" for a last point in late 2040.
const endYear = (y) => (y >= 2101 ? 'after 2100' : `by ${Math.ceil(y - 1e-9)}`);

export function panelText(model) {
  const f = TECH_FMT[model.id];
  const t = model.target;
  let targetNote;
  if (t.status === 'unreachable') targetNote = 'cost never falls at 0%';
  else if (t.status === 'beyond-limit') targetNote = `not reached within ${f.q(model.id === 'launch' ? 1e6 : 1e9)}`;
  else if (t.status === 'start') targetNote = 'met at start';
  else targetNote = `at ${f.q(t.q)}${t.beyondRange ? ', beyond displayed range' : ''}`;
  // Crossings after the 2041 horizon are not ordinary target years.
  let targetYear = t.label;
  if (horizonStatus(model) === 'after-horizon') {
    targetYear = 'not by 2041';
    targetNote = `projected ${t.label} (after 2041, extrapolated)`;
  } else if (t.year !== null && t.year > 2041) {
    targetYear = 'not by 2041';
  }
  const chance = t.status === 'start' ? '100%' : f.probability(model.probability.value);
  return {
    lr: pct(model.lr),
    endOfRange: `End of range: ${f.cost(model.endOfRange.displayCost)} (${endYear(model.endOfRange.year)})`,
    from: `from ${f.cost(model.displayC0)}`,
    target: `Cost threshold ${f.cost(t.displayValue)}`,
    targetYear,
    targetNote,
    probability: `${chance} chance by ${f.q(model.qMax)}`,
  };
}

// Collapsed card on phones: threshold, modeled date and How likely, from the panel text.
export function cardSummary(model) {
  const t = panelText(model);
  return { threshold: t.target.replace('Cost threshold ', ''), date: t.targetYear, likely: t.probability.split(' ')[0] };
}

function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

const LABELS = { launch: 'Launch', pv: 'Space PV', laser: 'Laser' };

// Builds the three panels once. handlers: { onLr(id, lr), onSelect(id), onExpand(id) }.
export function buildPanels(container, handlers) {
  const refs = {};
  for (const id of TECH_IDS) {
    const r = {};
    const range = h('input', { id: `lr-${id}`, type: 'range', min: '0', max: '50', step: '0.1' });
    const number = h('input', { type: 'number', min: '0', max: '50', step: '0.1', 'aria-label': `${LABELS[id]} expected learning rate (%)` });
    const setLr = (v) => {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0 && n <= 50) handlers.onLr(id, n / 100);
    };
    range.addEventListener('input', () => setLr(range.value));
    number.addEventListener('change', () => setLr(number.value));
    r.range = range;
    r.number = number;
    // Phones: the whole card is one Expand / Collapse button showing threshold, date and How likely.
    r.rowMeta = h('span', { class: 'row-meta' });
    r.rowLikely = h('span', { class: 'row-likely' });
    r.rowAction = h('span', { class: 'row-action', 'aria-hidden': 'true' });
    r.row = h('button', { type: 'button', class: 'row-summary', 'aria-expanded': 'false', 'aria-controls': 'detail' },
      h('span', { class: 'row-name' }, h('span', { class: `shape ${SHAPES[id]}`, 'aria-hidden': 'true' }), LABELS[id]),
      h('span', { class: 'row-text' }, r.rowMeta, r.rowLikely), r.rowAction);
    r.row.addEventListener('click', () => handlers.onExpand(id, r.panel));
    const dd = () => {
      const main = h('span');
      const sub = h('span', { class: 'sub' });
      return { node: h('dd', {}, main, sub), main, sub };
    };
    r.end = dd(); r.target = dd(); r.year = dd(); r.sure = dd();
    r.focusBtn = h('button', { type: 'button', class: 'linkbtn focus-btn' });
    r.focusBtn.addEventListener('click', () => handlers.onSelect(id));
    r.expand = h('button', { type: 'button', class: 'expand-btn', 'aria-expanded': 'false', 'aria-controls': 'detail' });
    r.expand.addEventListener('click', () => handlers.onExpand(id, r.panel));
    r.panel = h('article', { class: `tech-panel s-${id}`, 'data-tech': id, 'aria-label': LABELS[id] },
      r.row,
      h('h2', {}, h('span', { class: `shape ${SHAPES[id]}`, 'aria-hidden': 'true' }), LABELS[id]),
      h('div', { class: 'field' }, h('label', { for: `lr-${id}`, text: 'Expected learning rate (%)' }), h('div', { class: 'paired' }, range, number)),
      h('dl', { class: 'stats' },
        h('dt', { text: 'End of range' }), r.end.node,
        h('dt', { text: 'Cost threshold' }), r.target.node,
        h('dt', { text: 'Modeled milestone year' }), r.year.node,
        h('dt', {}, 'How likely', infoButton('likely', `${LABELS[id]} probability`)), r.sure.node),
      h('div', { class: 'panel-actions' }, r.focusBtn, r.expand));
    container.append(r.panel);
    refs[id] = r;
  }
  return refs;
}

export function updatePanels(refs, models, state) {
  for (const id of TECH_IDS) {
    const r = refs[id];
    const m = models[id];
    const t = panelText(m);
    const v = (m.lr * 100).toFixed(1);
    if (r.range.value !== v && document.activeElement !== r.number) r.range.value = v;
    if (document.activeElement !== r.number) r.number.value = v;
    const c = cardSummary(m);
    r.rowMeta.replaceChildren(h('span', { class: 'nowrap row-threshold', text: c.threshold }), h('span', { class: 'row-sep', 'aria-hidden': 'true', text: ' · ' }), h('span', { class: 'nowrap row-date', text: c.date }));
    r.rowLikely.textContent = `How likely ${c.likely}`;
    r.end.main.textContent = t.endOfRange.replace('End of range: ', '');
    r.end.sub.textContent = t.from;
    r.target.main.textContent = t.target.replace('Cost threshold ', '');
    r.target.sub.textContent = '';
    r.year.main.textContent = t.targetYear;
    r.year.sub.textContent = t.targetNote;
    const [chance, ...rest] = t.probability.split(' ');
    r.sure.main.textContent = chance;
    r.sure.sub.textContent = rest.join(' ');
    const selected = state.focus === id;
    r.panel.classList.toggle('selected', selected);

    r.focusBtn.textContent = selected ? 'Clear focus' : 'Focus on chart';
    const open = state.expanded === id;
    r.expand.setAttribute('aria-expanded', String(open));
    r.expand.textContent = open ? 'Collapse ▴' : 'Expand ▾';
    r.row.setAttribute('aria-expanded', String(open));
    r.rowAction.textContent = open ? 'Collapse ▴' : 'Expand ▾';
    r.panel.classList.toggle('expanded', open);
  }
}
