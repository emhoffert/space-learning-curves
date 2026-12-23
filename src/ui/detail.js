// Expanded technology detail: the standalone chart, When?/How likely? readouts, production rate and
// core inputs for one technology, drawn with the vendored chart and card code of that sibling. Built
// once per expanded technology and updated in place, so inputs keep focus while the chart redraws.

import * as launchChart from '../vendor/launch/chart.js';
import * as launchCards from '../vendor/launch/cards.js';
import { CADENCE_LIMITS, modeledDateLabel } from '../vendor/launch/cadence.js';
import { RATE_LABELS, INFO } from './terms.js';
import { launchLinearRange, LAUNCH_EARLY_MAX, calendarAxisLabel } from './detail-model.js';
import { exponentFromLearningRate, findTargetLaunch, targetLaunchCost } from '../vendor/launch/model.js';
import { TECH_FMT } from './format.js';
import { likelyText, endOfRangeText, chartSummary } from './mobile.js';
import { infoButton } from './info.js';
import { formatCost, formatCostPerKg, formatPercent } from '../vendor/launch/format.js';
import * as pvChart from '../vendor/pv/ui/chart.js';
import * as pvCards from '../vendor/pv/ui/cards.js';
import * as pvCadence from '../vendor/pv/core/cadence.js';
import * as pv from '../vendor/pv/tech/pv.js';
import * as laserChart from '../vendor/laser/ui/chart.js';
import * as laserCards from '../vendor/laser/ui/cards.js';
import * as laserCadence from '../vendor/laser/core/cadence.js';
import * as laser from '../vendor/laser/tech/laser.js';
import { exponent } from '../vendor/pv/core/learning.js';
import { detailConfig, detailEdit, assertStandalonePayload, launchMilestoneRows, launchYearTicks } from './detail-model.js';

const SCENARIOS = ['conservative', 'base', 'aggressive', 'custom'];

// Field definitions: key in tech state, label, limits, and the display multiplier (percent fields).
const FIELDS = {
  launch: {
    core: [
      { key: 'c1', label: 'Starting launch cost, C₁ ($M)', min: 0.001, max: 1e6 },
    ],
    when: [{ key: 'targetPerKg', label: 'Cost threshold ($/kg)', min: 0.001, max: 1e6 }],
    cadence: [
      { key: 'startYear', label: 'Start year', min: CADENCE_LIMITS.startYearMin, max: CADENCE_LIMITS.startYearMax, int: true },
      { key: 'first', label: 'First-year launches', min: CADENCE_LIMITS.firstYearMin, max: CADENCE_LIMITS.firstYearMax },
      { key: 'growth', label: 'Annual growth (%)', min: 0, max: 100, pct: true },
    ],
  },
  pv: {
    core: [
      { key: 'c0', label: 'Starting recurring cost, C₀ ($/W)', min: 0.001, max: 1e4 },
      { key: 'q0', label: 'Starting cumulative production, Q₀ (MW)', min: pv.LIMITS.q0Min, max: pv.LIMITS.q0Max },
      { key: 'specificPower', label: 'Specific power (W/kg, fixed)', min: pv.LIMITS.specificPowerMin, max: pv.LIMITS.specificPowerMax },
    ],
    when: [{ key: 'target', label: 'Cost threshold ($/W)', min: 0.0001, max: 1e4 }],
    cadence: [
      { key: 'startYear', label: 'Start year', min: pv.LIMITS.startYearMin, max: pv.LIMITS.startYearMax, int: true },
      { key: 'first', label: 'First-year production (MW)', min: pv.LIMITS.firstMin, max: pv.LIMITS.firstMax },
      { key: 'growth', label: 'Annual growth (%)', min: 0, max: pv.LIMITS.growthMaxPercent, pct: true },
    ],
  },
  laser: {
    core: [
      { key: 'c0', label: 'Starting cost, C₀ ($/W optical)', min: 0.001, max: 1e4 },
      { key: 'q0', label: 'Effective starting experience, Q₀ (MW optical)', min: laser.LIMITS.q0Min, max: laser.LIMITS.q0Max },
      { key: 'kgPerKw', label: 'Specific mass (kg/kW optical, fixed)', min: laser.LIMITS.kgPerKwMin, max: laser.LIMITS.kgPerKwMax },
      { key: 'efficiency', label: 'Wall-plug efficiency (%, fixed)', min: laser.LIMITS.efficiencyMinPercent, max: laser.LIMITS.efficiencyMaxPercent, pct: true },
    ],
    when: [{ key: 'target', label: 'Cost threshold ($/W optical)', min: 0.0001, max: 1e4 }],
    cadence: [
      { key: 'startYear', label: 'Start year', min: laser.LIMITS.startYearMin, max: laser.LIMITS.startYearMax, int: true },
      { key: 'first', label: 'First-year production (MW optical)', min: laser.LIMITS.firstMin, max: laser.LIMITS.firstMax },
      { key: 'growth', label: 'Annual growth (%)', min: 0, max: laser.LIMITS.growthMaxPercent, pct: true },
    ],
  },
};

const NAMES = { launch: 'Launch', pv: 'Space PV', laser: 'Laser' };

// Shown under "Open full simulator": the dashboard's range runs to at least Jan 1 2041.
// Phones: the range note above, said once inside the component's Model details instead.
export const PHONE_SCOPE_NOTE = 'Modeled scenarios, not forecasts. Dashboard and standalone simulator horizons may differ.';

export const RANGE_NOTE = 'This dashboard runs each range to at least January 1, 2041; the full simulator uses its own default range, so end-of-range values can differ.';

const MODEL_NOTES = {
  launch: 'Wright\'s Model over launch count: cost of launch n = C₁ × n^b, b = log₂(1 − learning rate). An empirical relationship between cumulative production and cost, not a physical law. Costs are modeled marginal costs to low Earth orbit, not commercial prices or delivery costs to other orbits. $/kg uses the standalone 100 t payload assumption (fixed here; a configurable payload comes with the next Launch simulator update). The production rate (launch cadence) moves only the calendar dates, never the cost curve. All values are illustrative.',
  pv: 'Wright\'s Model over cumulative production: C(Q) = C₀ × (Q/Q₀)^b. An empirical relationship between cumulative production and cost, not a physical law. Recurring manufacturing cost, excluding R&D and other sunk costs. $7/W at 200 MW and 250 W/kg are editable scenario assumptions, not measured totals. The production rate moves only the calendar dates.',
  laser: 'Wright\'s Model over effective cumulative optical capacity: C(Q) = C₀ × (Q/Q₀)^b. An empirical relationship between cumulative production and cost, not a physical law. Q₀ is effective transferred manufacturing experience, a transfer-of-learning assumption, not measured production. Specific mass and wall-plug efficiency are fixed assumptions and do not learn. Radiator, power, bus and receiver are outside the boundary. Production rates are illustrative, not forecasts.',
};

function h(tag, attrs = {}, ...children) {
  const node = tag === 'svg' ? document.createElementNS('http://www.w3.org/2000/svg', 'svg') : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.setAttribute('class', v);
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

function readValue(id, state, f) {
  if (f.key === 'first') return id === 'launch' ? state.cadence.firstYear : state.cadence.first;
  // Launch presets are S-curves, not constant growth: leave the growth box empty (editing it switches to Custom).
  if (f.key === 'growth') return state.cadence.kind === 's-curve' ? null : state.cadence.growth * 100;
  if (f.pct) return state[f.key] * 100;
  return state[f.key];
}

const clean = (v) => String(parseFloat(Number(v).toPrecision(6)));

export function buildDetail(container, id, { theme, onEdit, getState, compact = false, phone = false }) {
  container.replaceChildren();
  container.className = `detail s-${id}`;
  // Log–log by default: Launch now spans up to 100,000 launches, which a linear axis squeezes into one corner.
  const refs = { id, inputs: [], log: true, phone };
  const message = h('p', { class: 'message', role: 'status', 'aria-live': 'polite' });
  refs.message = message;

  const numberField = (f, prefix) => {
    const input = h('input', { id: `${prefix}-${f.key}`, type: 'number', min: String(f.min), max: String(f.max), step: 'any' });
    input.addEventListener('change', () => {
      const v = Number(input.value);
      const ok = input.value !== '' && Number.isFinite(v) && v >= f.min && v <= f.max && (!f.int || Number.isInteger(v));
      input.setAttribute('aria-invalid', String(!ok));
      if (!ok) { message.textContent = `${f.label} must be ${f.int ? 'a whole number ' : ''}from ${f.min} to ${f.max}.`; return; }
      message.textContent = '';
      const value = f.pct ? v / 100 : v;
      const field = f.key === 'first' || f.key === 'growth' ? f.key : f.key;
      onEdit(detailEdit(id, getState(), field, value));
    });
    refs.inputs.push({ f, input });
    return h('div', { class: 'field' }, h('label', { for: input.id, text: f.label }), input);
  };

  // Core inputs.
  const lrRange = h('input', { id: 'd-lr', type: 'range', min: '0', max: '50', step: '0.1' });
  const lrNumber = h('input', { type: 'number', min: '0', max: '50', step: '0.1', 'aria-label': `${NAMES[id]} expected learning rate (%)` });
  const setLr = (v) => { const n = Number(v); if (Number.isFinite(n) && n >= 0 && n <= 50) onEdit({ lr: n / 100 }); };
  lrRange.addEventListener('input', () => setLr(lrRange.value));
  lrNumber.addEventListener('change', () => setLr(lrNumber.value));
  refs.lrRange = lrRange; refs.lrNumber = lrNumber;
  const sd = numberField({ key: 'sd', label: 'Learning-rate uncertainty (± percentage points, 1σ)', min: 0, max: 20, pct: true }, 'd');

  const core = h('section', { class: 'core', 'aria-label': `${NAMES[id]} inputs` },
    h('h3', { class: 'section-title', text: phone ? 'Cost learning' : 'How does cost fall?' }),
    h('div', { class: 'field' }, h('label', { for: 'd-lr', text: 'Expected learning rate (%)' }), h('div', { class: 'paired' }, lrRange, lrNumber)));
  const startFields = [];
  if (id === 'laser') {
    const sp = h('select', { id: 'd-startingPoint' },
      ...[['narrow', 'Narrow: $100/W at 0.01 MW'], ['base', 'Base: $30/W at 1 MW'], ['broad', 'Broad: $10/W at 10 MW'], ['custom', 'Custom']].map(([v, t]) => h('option', { value: v, text: t })));
    sp.addEventListener('change', () => onEdit(detailEdit(id, getState(), 'startingPoint', sp.value)));
    refs.startingPoint = sp;
    startFields.push(h('div', { class: 'field' }, h('label', { for: sp.id, text: 'Starting point (C₀ and Q₀ together)' }), sp));
  }
  for (const f of FIELDS[id].core) startFields.push(numberField(f, 'd'));
  if (id === 'launch') {
    startFields.push(h('dl', { class: 'readouts' }, h('div', {}, h('dt', { text: 'Payload to orbit' }), h('dd', { text: '100 t (standalone assumption)' }))));
  }

  // Scenario controls.
  const scenario = h('select', { id: 'd-scenario' }, ...SCENARIOS.map((s) => h('option', { value: s, text: RATE_LABELS[s] })));
  scenario.addEventListener('change', () => onEdit(detailEdit(id, getState(), 'scenario', scenario.value)));
  refs.scenario = scenario;
  const whenFields = FIELDS[id].when.map((f) => numberField(f, 'd'));
  const scenarioField = h('div', { class: 'field' }, h('label', { for: scenario.id, text: id === 'launch' ? 'Production rate (launch cadence)' : 'Production rate' }), scenario);
  const cadenceFields = FIELDS[id].cadence.map((f) => numberField(f, 'd'));
  const thresholdTitle = h('h3', { class: 'section-title', text: 'Cost threshold and production rate' });
  if (compact) {
    // Phones: the main choices first; starting assumptions, cadence numbers and uncertainty behind one disclosure.
    const advanced = h('details', { class: 'disclosure advanced-inputs' },
      h('summary', { text: 'Advanced inputs' }),
      h('p', { class: 'small muted', text: id === 'launch' ? 'Starting cost, first-year launches, growth and learning-rate uncertainty.' : 'Starting cost and experience, first-year production, growth and learning-rate uncertainty.' }),
      ...startFields, ...cadenceFields, sd);
    core.append(thresholdTitle, ...whenFields, scenarioField, advanced, message);
  } else {
    core.append(...startFields, thresholdTitle, ...whenFields, scenarioField, ...cadenceFields, sd, message);
  }

  // Chart.
  const svg = h('svg', { id: 'chart', role: 'img', 'aria-label': `${NAMES[id]} learning curve` });
  refs.svg = svg;
  const lin = h('button', { type: 'button', 'aria-pressed': String(!refs.log), text: 'Linear' });
  const log = h('button', { type: 'button', 'aria-pressed': String(refs.log), text: 'Log–log' });
  const setScale = (v) => { refs.log = v; lin.setAttribute('aria-pressed', String(!v)); log.setAttribute('aria-pressed', String(v)); refs.redraw?.(); };
  lin.addEventListener('click', () => setScale(false));
  log.addEventListener('click', () => setScale(true));
  const scaleSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Axis scale' }, lin, log);
  const controls = h('div', { class: 'chart-controls' }, scaleSeg);
  // Launch only: Linear shows early launches (1–1,024, the standalone range) by default, or the full modeled range.
  if (id === 'launch') {
    refs.range = 'early';
    const early = h('button', { type: 'button', 'aria-pressed': 'true', text: 'Early launches' });
    const full = h('button', { type: 'button', 'aria-pressed': 'false', text: 'Full range' });
    const setRange = (v) => { refs.range = v; early.setAttribute('aria-pressed', String(v === 'early')); full.setAttribute('aria-pressed', String(v === 'full')); refs.redraw?.(); };
    early.addEventListener('click', () => setRange('early'));
    full.addEventListener('click', () => setRange('full'));
    refs.rangeSeg = h('div', { class: 'seg range-seg', role: 'group', 'aria-label': 'Linear range' }, early, full);
    controls.append(refs.rangeSeg);
  }
  refs.strip = h('p', { class: 'milestone-strip' });
  refs.rangeNote = h('p', { class: 'small muted range-note' });
  refs.chartUnits = h('span', { class: 'muted' });
  const chartHead = h('div', { class: 'chart-head' }, h('p', { class: 'chart-title' }, `${NAMES[id]} learning curve `, refs.chartUnits), controls);
  // Phones: the chart comes first, with its scale switch and one summary line beneath it.
  const chartPanel = phone
    ? h('section', { class: 'chart-panel', 'aria-label': `${NAMES[id]} learning curve` }, svg, controls, refs.rangeNote, refs.strip)
    : h('section', { class: 'chart-panel', 'aria-label': `${NAMES[id]} learning curve` }, chartHead, svg, refs.rangeNote, refs.strip);

  // When? and How sure?
  const dd = () => h('dd');
  refs.targetQ = dd(); refs.targetDate = dd(); refs.prob = dd(); refs.progress = dd(); refs.exp = dd(); refs.extra = dd();
  refs.rows = h('tbody');
  const costHead = { launch: '$/kg', pv: '$/W', laser: '$/W opt.' }[id];
  const when = h('section', { class: 'editor when', 'aria-labelledby': 'd-when-h' },
    h('div', { class: 'editor-head' }, h('h2', { id: 'd-when-h', text: 'When could we reach a cost?' })),
    h('dl', { class: 'readouts when-result' },
      h('div', {}, h('dt', { text: 'Threshold first reached' }), refs.targetQ),
      h('div', {}, h('dt', { text: 'Modeled date' }), refs.targetDate)),
    h('table', { class: 'calendar-table' },
      h('caption', { class: 'sr-only', text: 'Milestone progression' }),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: costHead }), h('th', { scope: 'col', text: id === 'launch' ? 'Launch' : 'Cumulative' }), h('th', { scope: 'col', text: 'Modeled date' }))),
      refs.rows),
    h('p', { class: 'small muted', text: 'Modeled dates, not forecasts. Dates use the expected learning rate.' }));
  const sure = h('section', { class: 'editor sure', 'aria-labelledby': 'd-sure-h' },
    h('div', { class: 'editor-head' }, h('h2', { id: 'd-sure-h', text: 'How likely is this?' })),
    h('p', { class: 'mc-legend' }, h('span', { class: 'swatch median' }), ' Median ', h('span', { class: 'swatch inner' }), ' 25th–75th percentile ', h('span', { class: 'swatch outer' }), ' 5th–95th percentile'),
    h('dl', { class: 'readouts' }, h('div', { class: 'mc-probability' }, h('dt', { text: 'Probability of reaching the cost threshold' }), refs.prob)),
    h('p', { class: 'small muted', text: `${INFO.likely} Bands show 10,000 simulated learning rates. Not a forecast, and not confidence in a particular date.` }));
  const details = h('details', { class: 'disclosure' }, h('summary', { text: 'Model details' }),
    ...(phone ? [h('p', { class: 'note', text: PHONE_SCOPE_NOTE })] : []),
    h('p', { class: 'note', text: MODEL_NOTES[id] }),
    h('dl', { class: 'readouts' },
      h('div', {}, h('dt', { text: 'Progress ratio' }), refs.progress),
      h('div', {}, h('dt', { text: 'Exponent b' }), refs.exp),
      h('div', {}, h('dt', { text: id === 'laser' ? 'Electrical in / waste heat per kW optical' : id === 'pv' ? 'Cost per kg at end of range' : 'Cost per launch at end of range' }), refs.extra)));
  // Phones: the milestone table and the uncertainty explanation are closed sections.
  const fold = (section, title) => {
    section.querySelector('.editor-head').remove();
    section.removeAttribute('aria-labelledby');
    section.setAttribute('aria-label', title);
    return h('details', { class: 'disclosure m-more' }, h('summary', { text: title }), section);
  };
  const deeper = phone
    ? h('aside', { class: 'deeper', 'aria-label': `${NAMES[id]} analysis` }, fold(when, 'Milestone progression'), fold(sure, 'Uncertainty bands'), details)
    : h('aside', { class: 'deeper', 'aria-label': `${NAMES[id]} analysis` }, when, sure, details);

  const link = h('a', { href: detailConfig(id, theme).simulatorUrl, target: '_blank', rel: 'noopener', text: 'Open full simulator ↗' });
  refs.link = link;
  if (phone) {
    // Phones: chart, key results, inputs, then the closed sections; the screen header names the
    // technology, so the simulator link and range note close the screen instead of opening it.
    const keyCard = (label, extra) => {
      const value = h('span', { class: 'm-key-value' });
      const sub = h('span', { class: 'm-key-sub' });
      return { node: h('div', { class: 'm-key' }, h('span', { class: 'm-key-label' }, label, ...extra), value, sub), value, sub };
    };
    refs.likely = keyCard('How likely', [infoButton('likely', `${NAMES[id]} probability`)]);
    refs.endKey = keyCard('End of range', []);
    const keys = h('div', { class: 'm-keys' }, refs.likely.node, refs.endKey.node);
    container.append(
      h('div', { class: 'detail-grid' }, chartPanel, keys, core, deeper),
      h('div', { class: 'detail-head' }, link));
    return refs;
  }
  container.append(
    h('div', { class: 'detail-head' }, h('h2', { text: `${NAMES[id]}: detailed learning analysis` }), link),
    h('p', { class: 'small muted range-diff', text: RANGE_NOTE }),
    h('div', { class: 'detail-grid' }, core, chartPanel, deeper));
  return refs;
}

function setDd(dd, value, status = '') {
  dd.replaceChildren(value);
  if (status) dd.append(h('span', { class: 'status', text: status }));
}

export function updateDetail(refs, model, state) {
  const { id } = refs;
  if (document.activeElement !== refs.lrNumber) refs.lrNumber.value = (state.lr * 100).toFixed(1);
  refs.lrRange.value = (state.lr * 100).toFixed(1);
  refs.scenario.value = state.scenario;
  if (refs.startingPoint) refs.startingPoint.value = state.startingPoint;
  for (const { f, input } of refs.inputs) {
    if (document.activeElement === input) continue;
    let v = readValue(id, state, f);
    if (id === 'laser' && (f.key === 'c0' || f.key === 'q0')) v = model[f.key];
    input.value = v === null ? '' : clean(v);
    if (f.key === 'growth') input.placeholder = v === null ? 'S-curve preset' : '';
    input.removeAttribute('aria-invalid');
  }
  if (refs.phone) {
    const l = likelyText(model);
    const e = endOfRangeText(model);
    refs.likely.value.textContent = l.value; refs.likely.sub.textContent = l.sub;
    refs.endKey.value.textContent = e.value; refs.endKey.sub.textContent = e.sub;
  }
  refs.redraw = () => drawDetail(refs, model, state);
  refs.redraw();
}

// The vendored charts label the threshold line "Target $X"; the dashboard calls it a cost threshold.
function relabelThreshold(svg) {
  for (const node of svg.querySelectorAll('text, title')) {
    const s = node.textContent;
    if (s.startsWith('Target first met')) node.textContent = s.replace('Target first met', 'Threshold first reached');
    else if (s.startsWith('Target ')) node.textContent = s.replace('Target ', 'Threshold ');
  }
}

// Phones: Launch axis titles name their units plainly (Launch cost in $M; $/kg to orbit at 100 t).
function relabelLaunchAxes(svg) {
  for (const node of svg.querySelectorAll('text.axis-title')) {
    if (node.textContent === 'Cost per launch ($M)') node.textContent = 'Launch cost ($M)';
    else if (node.textContent === 'Cost per kg ($/kg, 100 t payload)') node.textContent = '$/kg to orbit (100 t payload)';
  }
}

// Phones: the Laser chart drops its secondary $/kg axis. The vendored chart always draws it in a
// fixed right margin, so it is drawn wider than its panel (which clips that margin) and the axis
// labels are removed. Nothing else is rescaled.
export const LASER_Y2_CLIP = 48;
function dropSecondaryAxis(svg) {
  const width = svg.viewBox.baseVal?.width || svg.getBoundingClientRect().width;
  const right = width - LASER_Y2_CLIP;
  for (const node of [...svg.querySelectorAll('text')]) {
    const rotated = /rotate\(90\)/.test(node.getAttribute('transform') ?? '');
    if (rotated || (+node.getAttribute('x') > right - 24 && node.getAttribute('text-anchor') !== 'middle')) node.remove();
  }
}

// Keeps centred axis titles inside the visible part of a phone chart (the Laser chart is clipped
// on the right): a title that would run past the edge moves left just enough. Only labels move.
function keepTitlesInside(svg, clip) {
  const box = svg.getBoundingClientRect();
  const right = box.right - clip - 2;
  for (const node of svg.querySelectorAll('text.axis-title[text-anchor="middle"]:not([transform])')) {
    const r = node.getBoundingClientRect();
    const over = Math.min(r.right - right, r.left - box.left - 2);
    if (r.right > right && over > 0) node.setAttribute('x', String(+node.getAttribute('x') - over));
  }
}

// Narrow phone charts: hide any centred axis tick label that would overlap the previous one in its
// row (e.g. Launch's log axis at 320px). Only labels are hidden; the chart itself is unchanged.
function thinTickLabels(svg) {
  const rows = new Map();
  for (const t of svg.querySelectorAll('text[text-anchor="middle"]')) {
    if (!t.classList.contains('tick-label') && !t.closest('.tick, .x-axis')) continue;
    const y = t.getAttribute('y');
    if (!rows.has(y)) rows.set(y, []);
    rows.get(y).push(t);
  }
  for (const labels of rows.values()) {
    let last = -Infinity;
    for (const { t, r } of labels.map((t) => ({ t, r: t.getBoundingClientRect() })).sort((a, b) => a.r.left - b.r.left)) {
      if (r.left < last + 4) t.style.display = 'none';
      else last = r.right;
    }
  }
}

function drawDetail(refs, model, state) {
  const { id } = refs;
  const b = model.bands();
  const t = model.target;
  if (id === 'launch') {
    assertStandalonePayload(state);
    const toN = (pts) => pts.map((p) => ({ n: p.q, cost: p.cost }));
    const all = { p5: toN(b.p5), p25: toN(b.p25), p50: toN(b.p50), p75: toN(b.p75), p95: toN(b.p95) };
    // Linear: early launches (1–1,024, the standalone range) by default; Log–log always shows the full range.
    const canZoom = model.qMax > LAUNCH_EARLY_MAX;
    const early = !refs.log && refs.range === 'early' && canZoom;
    refs.rangeSeg.hidden = refs.log || !canZoom;
    const bands = early ? launchLinearRange(all, state.c1, LAUNCH_EARLY_MAX) : all;
    launchChart.renderChart(refs.svg, bands.p50, {
      logScale: refs.log,
      target: { cost: t.value, perKg: t.displayValue, launch: t.q },
      bands,
      calendar: { label: calendarAxisLabel(RATE_LABELS[state.scenario], refs.svg.getBoundingClientRect().width), ticks: launchYearTicks(model) },
    });
    relabelThreshold(refs.svg);
    if (refs.phone) relabelLaunchAxes(refs.svg);
    thinTickLabels(refs.svg);
    refs.chartUnits.textContent = '· $M per launch left · $/kg right (100 t payload)';
    const shownTo = LAUNCH_EARLY_MAX.toLocaleString('en-US');
    refs.rangeNote.textContent = early
      ? `Showing launches 1–${shownTo} of ${model.qMax.toLocaleString('en-US')}.${t.q !== null && t.q > LAUNCH_EARLY_MAX ? ` The ${TECH_FMT.launch.cost(t.displayValue)} threshold is first reached at launch ${t.q.toLocaleString('en-US')}, beyond this range: choose Full range or Log–log to see it.` : ''}`
      : '';
    const finalCost = model.endOfRange.cost;
    // Dashboard $/kg formatting ($87.50/kg) in the text this view writes; the vendored chart's own
    // target label keeps Launch's formatter.
    const perKgText = TECH_FMT.launch.cost;
    refs.strip.textContent = refs.phone ? chartSummary(model) : launchCards.milestoneStrip({ c1: state.c1, lr: state.lr, maxLaunches: model.qMax, finalCost, perKg: state.targetPerKg })
      .replace(formatCostPerKg(state.targetPerKg), perKgText(state.targetPerKg));
    const rows = launchMilestoneRows(model, state.targetPerKg, { findTargetLaunch, targetLaunchCost, modeledDateLabel });
    refs.rows.replaceChildren(...rows.map((r) => h('tr', { class: r.isTarget ? 'calendar-target' : '' },
      h(r.isTarget ? 'th' : 'td', { text: perKgText(r.perKg) }),
      h('td', { text: r.launch === null ? 'Not reached' : r.launch.toLocaleString('en-US') }),
      h('td', { text: r.date ? `${r.date}${r.beyondRange ? ' †' : ''}` : '—' }))));
    const card = launchCards.whenCard({ result: t.q === null ? { status: t.status } : { status: 'reached', launch: t.q }, perKg: state.targetPerKg, date: t.year === null ? null : t.label, datesOn: true });
    setDd(refs.targetQ, t.q === null ? card.value : `Launch ${t.q.toLocaleString('en-US')}`, t.beyondRange ? 'Threshold reached beyond displayed range' : '');
    setDd(refs.targetDate, t.year === null ? '—' : t.label);
    const sure = launchCards.sureCard({ whenOn: true, probability: model.probability.value, targetCost: t.value, startingCost: state.c1, maxLaunches: model.qMax });
    setDd(refs.prob, sure.value, sure.sub);
    refs.progress.textContent = formatPercent(1 - state.lr);
    refs.exp.textContent = exponentFromLearningRate(state.lr).toFixed(4);
    refs.extra.textContent = formatCost(finalCost);
    return;
  }
  const T = id === 'pv' ? pv : laser;
  const chart = id === 'pv' ? pvChart : laserChart;
  const cards = id === 'pv' ? pvCards : laserCards;
  const cadence = id === 'pv' ? pvCadence : laserCadence;
  const wpk = id === 'pv' ? state.specificPower : laser.wPerKg(state.kgPerKw);
  const toQ = (pts) => pts.map((p) => ({ q: p.q, cost: p.cost }));
  const bands = { p5: toQ(b.p5), p25: toQ(b.p25), p50: toQ(b.p50), p75: toQ(b.p75), p95: toQ(b.p95) };
  const { q0, qMax, c0 } = model;
  // Whole doublings inside the range only (the dashboard range can end between doublings).
  const doublings = Math.floor(Math.log2(qMax / q0) + 1e-9);
  // Phones: Laser is drawn wider than its panel so the $/kg margin falls outside it (see dropSecondaryAxis).
  const clipY2 = refs.phone && id === 'laser';
  refs.svg.style.width = clipY2 ? `calc(100% + ${LASER_Y2_CLIP}px)` : '';
  refs.svg.style.maxWidth = clipY2 ? 'none' : '';
  // Options built as in the sibling's own main.js.
  chart.renderChart(refs.svg, bands.p50, {
    logScale: refs.log,
    target: { cost: t.value, q: t.q, label: T.fmt.cost(t.value), qLabel: t.q === null ? '' : T.fmt.q(t.q) },
    bands,
    calendar: { label: calendarAxisLabel(RATE_LABELS[state.scenario], refs.svg.getBoundingClientRect().width), ticks: cadence.yearTicks(qMax, model.cadence, q0, state.startYear) },
    doublings: Array.from({ length: doublings + 1 }, (_, k) => q0 * 2 ** k),
    axes: {
      x: T.labels.x,
      y: T.labels.y,
      y2: T.labels.y2(id === 'pv' ? wpk : state.kgPerKw),
      formatX: (q) => T.fmt.q(q),
      formatY: (c) => T.fmt.cost(c).replace('/W', ''),
      formatY2: (v) => T.fmt.perKg(v).replace('/kg', ''),
      toY2: (c) => T.perKg(c, wpk),
    },
  });
  relabelThreshold(refs.svg);
  if (clipY2) { dropSecondaryAxis(refs.svg); keepTitlesInside(refs.svg, LASER_Y2_CLIP); }
  // Phones: the Laser threshold label names its unit ($/W optical), as everywhere else on the phone.
  if (clipY2) for (const n of refs.svg.querySelectorAll('text')) if (/^Threshold \$[0-9.,]+\/W$/.test(n.textContent)) n.textContent = `${n.textContent.slice(10)} optical`;
  thinTickLabels(refs.svg);
  refs.chartUnits.textContent = T.labels.chartTitle(id === 'pv' ? wpk : state.kgPerKw);
  const lrModel = { c0, q0, lr: state.lr };
  const finalCost = model.endOfRange.cost;
  refs.strip.textContent = refs.phone ? chartSummary(model) : cards.milestoneStrip({ model: lrModel, qMax, finalCost, target: t.value });
  const rows = cadence.milestoneRows({ model: lrModel, cadence: model.cadence, startYear: state.startYear, qMax, ladder: T.LADDER, target: t.value });
  refs.rows.replaceChildren(...rows.map((r) => h('tr', { class: r.isTarget ? 'calendar-target' : '' },
    h(r.isTarget ? 'th' : 'td', { text: T.fmt.cost(r.value) }),
    h('td', { text: r.q === null ? 'Not reached' : T.fmt.q(r.q) }),
    h('td', { text: r.date ? `${r.date}${r.beyondRange ? ' †' : ''}` : '—' }))));
  const card = cards.whenCard({ result: { status: t.status, q: t.q }, target: t.value, date: t.label });
  setDd(refs.targetQ, t.q === null ? card.value : T.fmt.q(t.q), t.beyondRange ? 'Threshold reached beyond displayed range' : card.sub.startsWith('met') ? 'Met at start' : '');
  setDd(refs.targetDate, t.year === null ? '—' : t.label);
  const sure = cards.sureCard({ whenOn: true, probability: model.probability.value, target: t.value, c0, qMax });
  setDd(refs.prob, sure.value, sure.sub);
  refs.progress.textContent = T.fmt.percent(1 - state.lr);
  refs.exp.textContent = exponent(state.lr).toFixed(4);
  refs.extra.textContent = id === 'laser'
    ? `${T.fmt.kw(laser.electricalIn(state.efficiency))} / ${T.fmt.kw(laser.wasteHeat(state.efficiency))}`
    : T.fmt.perKg(T.perKg(finalCost, wpk));
}
