// Wiring only: state -> composite chart, panels and detail. All numbers come from the adapters.
import { createStore, globalScenario } from './state.js';
import { renderComposite } from './ui/composite-chart.js';
import { buildPanels, updatePanels } from './ui/panels.js';
import { buildDetail, updateDetail } from './ui/detail.js';
import { attachTooltip } from './ui/tooltip.js';
import { MODEL_DETAILS_HTML } from './ui/model-details.js';
import { headlineText } from './ui/headline.js';
import { phoneResult, rowCells, screenHeader, settingsSummary, PURPOSE, DISCLAIMER } from './ui/mobile.js';
import { horizonStatus } from './composite/series.js';
import { chartNote } from './ui/chart-notes.js';
import { infoButton, attachInfo } from './ui/info.js';
import { markRateTables } from './ui/rate-table.js';

const $ = (id) => document.getElementById(id);
const store = createStore();
const svg = $('composite');
const compactQuery = window.matchMedia('(max-width: 60.99rem)');
// Phones: overview and one-technology detail are two screens; the chart controls live in a sheet.
const phoneQuery = window.matchMedia('(max-width: 47.99rem)');

let scales = null;
// The composite chart note, shown behind the phone chart's ⓘ (the note under the chart elsewhere).
const chartNoteSlot = document.createElement('p');
const tooltip = attachTooltip(svg, $('tooltip'), () => ({ models: store.models(), view: store.get().view, scales }));

function renderChartArea() {
  const state = store.get();
  const models = store.models();
  scales = renderComposite(svg, { models, view: state.view, focus: state.focus, compact: compactQuery.matches, phone: phoneQuery.matches });
  tooltip.hide();
  $('composite-note').textContent = chartNote(models, state.view, [scales.x0, scales.x1]);
  const head = headlineText(models, state.targetSet);
  $('th-eyebrow').textContent = head.eyebrow;
  $('th-label').textContent = head.label;
  $('th-value').textContent = head.value;
  // The dates list is hidden on phones (each technology row shows its year); the note always shows.
  $('th-sub').textContent = head.sub.replace(' Component milestone, not a system-cost result.', '');
  // On phones the dates list is hidden, but which components miss 2041 always shows.
  $('targets-headline').classList.toggle('incomplete', head.value === '');
  // Phones: the result for the selected thresholds, and the chart note behind the chart's ⓘ.
  const r = phoneResult(models, globalScenario(state));
  $('m-label').textContent = r.label;
  $('m-value').textContent = r.value;
  $('m-missing').textContent = r.missing;
  $('m-rate').textContent = r.rate;
  $('m-result').classList.toggle('incomplete', r.value === '');
  chartNoteSlot.textContent = $('composite-note').textContent;
  svg.setAttribute('aria-label', `Normalized cost index (100 = starting cost) for launch, Space PV and laser versus ${state.view === 'calendar' ? 'year' : 'doublings of cumulative production'}. Cost milestones: ${Object.values(models).map((m) => `${m.label} ${horizonStatus(m) === 'after-horizon' ? 'not by 2041' : m.target.label}`).join('; ')}.`);
}

function renderControls() {
  const state = store.get();
  $('view-calendar').setAttribute('aria-pressed', String(state.view === 'calendar'));
  $('view-doublings').setAttribute('aria-pressed', String(state.view === 'doublings'));
  const scenario = globalScenario(state);
  for (const b of document.querySelectorAll('#scenario-seg button')) b.setAttribute('aria-pressed', String(b.dataset.scenario === scenario));
  markRateTables(Object.fromEntries(Object.entries(state.techs).map(([id, t]) => [id, t.scenario])));
  $('scenario-mixed').hidden = ['conservative', 'base', 'aggressive'].includes(scenario);
  // The Custom hint shows on phones only while Custom is selected.
  document.querySelector('.composite-controls').classList.toggle('custom', state.targetSet === 'custom');
  for (const b of document.querySelectorAll('[data-m-set]')) {
    b.setAttribute('aria-pressed', String(b.dataset.mSet === state.targetSet));
    if (b.dataset.mSet === 'custom') b.hidden = state.targetSet !== 'custom';
  }
  const summary = settingsSummary(state, store.models());
  $('m-state').hidden = !summary;
  $('m-state').textContent = summary;
  $('m-state').setAttribute('aria-label', `Chart settings: ${summary}`);
  for (const b of document.querySelectorAll('.tech-seg button')) b.setAttribute('aria-pressed', String(b.dataset.focus === (state.focus ?? 'all')));
  for (const b of document.querySelectorAll('#target-seg button')) b.setAttribute('aria-pressed', String(b.dataset.targetSet === state.targetSet));
}

const panelRefs = buildPanels($('panels'), {
  onLr: (id, lr) => store.set({ techs: { [id]: { lr } } }),
  onSelect: (id) => store.set({ focus: store.get().focus === id ? null : id }),
  onExpand: (id, card) => {
    if (phoneQuery.matches) { openScreen(id); return; }
    const open = store.get().expanded === id ? null : id;
    if (compactQuery.matches) {
      // Narrow tablets: the analysis opens under its card (one at a time). Keep the tapped card where
      // it was on screen, so collapsing a card above it does not make the page jump.
      const before = card.getBoundingClientRect().top;
      store.set({ expanded: open });
      const shift = card.getBoundingClientRect().top - before;
      if (shift) window.scrollBy({ top: shift, behavior: 'instant' });
      return;
    }
    store.set({ expanded: open });
    if (open) $('detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
  },
});

const theme = document.documentElement.dataset.theme;
let detailRefs = null;
const layoutOf = () => (phoneQuery.matches ? 'phone' : compactQuery.matches ? 'compact' : 'wide');
function renderDetail() {
  const { expanded, techs } = store.get();
  const container = $('detail');
  const layout = layoutOf();
  const screen = layout === 'phone' && !!expanded;
  document.documentElement.toggleAttribute('data-m-detail', screen);
  $('m-screen').hidden = !screen;
  if (!expanded) {
    container.hidden = true;
    detailRefs = null;
    return;
  }
  // Phones: the analysis is its own screen; narrow tablets: under its card; wider: below the panels.
  if (screen) {
    if (container.parentNode !== $('m-screen')) $('m-screen').append(container);
    const head = screenHeader(store.models()[expanded], techs[expanded].scenario);
    $('m-screen').className = `m-screen s-${expanded}`;
    $('m-screen-title').textContent = head.title;
    $('m-screen-threshold').textContent = head.threshold;
    $('m-screen-date').textContent = head.date;
    $('m-screen-rate').textContent = head.rate;
  } else {
    const anchor = layout === 'compact' ? panelRefs[expanded].panel : $('panels');
    if (anchor.nextElementSibling !== container) anchor.after(container);
  }
  if (detailRefs?.id !== expanded || detailRefs.layout !== layout) {
    detailRefs = buildDetail(container, expanded, {
      theme,
      compact: layout !== 'wide',
      phone: layout === 'phone',
      onEdit: (patch) => store.set({ techs: { [expanded]: patch } }),
      getState: () => store.get().techs[expanded],
    });
    detailRefs.layout = layout;
    container.hidden = false;
  }
  updateDetail(detailRefs, store.models()[expanded], techs[expanded]);
}

// Phones: the technology rows sit under the result, inside the overview; wider screens keep the
// panels after the chart section.
function placePanels() {
  const panels = $('panels');
  if (phoneQuery.matches) { if (panels.nextElementSibling !== $('m-disclaimer')) $('m-disclaimer').before(panels); }
  else if (panels.previousElementSibling !== document.querySelector('.composite-panel')) document.querySelector('.composite-panel').after(panels);
}

// Phones: opening a technology adds one history entry, so Back (the on-screen control or the
// browser's) returns to the overview at the same scroll position, with focus on that row.
let overviewY = 0;
let historyEntry = false;
function openScreen(id) {
  overviewY = window.scrollY;
  store.set({ expanded: id });
  if (!historyEntry) { history.pushState({ mDetail: id }, ''); historyEntry = true; }
  window.scrollTo({ top: 0, behavior: 'instant' });
  $('m-screen-title').focus({ preventScroll: true });
}
function closeScreen() {
  const id = store.get().expanded;
  if (!id) return;
  store.set({ expanded: null });
  window.scrollTo({ top: overviewY, behavior: 'instant' });
  panelRefs[id].row.focus({ preventScroll: true });
}
$('m-back').addEventListener('click', () => {
  if (historyEntry) history.back(); else closeScreen();
});
window.addEventListener('popstate', () => {
  if (!historyEntry) return;
  historyEntry = false;
  if (phoneQuery.matches) closeScreen();
});

// Phones: the chart controls (Show, axis, production rate, cost milestones) open in a bottom sheet.
// The same control groups move into the sheet while it is open, so they keep their handlers.
const controls = document.querySelector('.composite-controls');
const controlsHome = document.createComment('composite-controls');
controls.before(controlsHome);
const sheet = $('m-sheet');
function openSheet() {
  $('m-sheet-body').append(controls);
  sheet.showModal();
}
sheet.addEventListener('close', () => controlsHome.after(controls));
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });
$('m-done').addEventListener('click', () => sheet.close());
$('m-settings').addEventListener('click', openSheet);
$('m-state').addEventListener('click', openSheet);
for (const b of document.querySelectorAll('[data-m-set]')) b.addEventListener('click', () => store.set({ targetSet: b.dataset.mSet }));

export function renderAll() {
  placePanels();
  renderControls();
  renderChartArea();
  updatePanels(panelRefs, store.models(), store.get());
  // Phones: a row opens its technology's screen rather than expanding in place.
  for (const [id, r] of Object.entries(panelRefs)) {
    if (phoneQuery.matches) {
      const c = rowCells(store.models()[id]);
      r.row.removeAttribute('aria-expanded');
      r.row.removeAttribute('aria-controls');
      r.row.setAttribute('aria-label', `${store.models()[id].label}: cost threshold ${c.threshold}, modeled date ${c.date}. Open analysis`);
    }
    else { r.row.setAttribute('aria-controls', 'detail'); r.row.removeAttribute('aria-label'); }
  }
  renderDetail();
}

$('view-calendar').addEventListener('click', () => store.set({ view: 'calendar' }));
$('view-doublings').addEventListener('click', () => store.set({ view: 'doublings' }));
for (const b of document.querySelectorAll('#scenario-seg button')) b.addEventListener('click', () => store.set({ scenario: b.dataset.scenario }));
// All shows every technology; selecting the focused technology again also returns to All.
for (const b of document.querySelectorAll('.tech-seg button')) {
  b.addEventListener('click', () => {
    const id = b.dataset.focus;
    store.set({ focus: id === 'all' || store.get().focus === id ? null : id });
  });
}
for (const b of document.querySelectorAll('#target-seg button')) b.addEventListener('click', () => store.set({ targetSet: b.dataset.targetSet }));

$('model-details-body').innerHTML = MODEL_DETAILS_HTML;
for (const slot of document.querySelectorAll('[data-info]')) slot.replaceWith(infoButton(slot.dataset.info, slot.dataset.infoLabel));
document.querySelector('.m-caption .info-pop').append(chartNoteSlot);
$('purpose').textContent = PURPOSE;
$('m-disclaimer').textContent = DISCLAIMER;
attachInfo();
store.subscribe(renderAll);
let resizeFrame = 0;
new ResizeObserver(() => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => { renderChartArea(); detailRefs?.redraw?.(); });
}).observe(svg.parentNode);
compactQuery.addEventListener('change', renderAll);
phoneQuery.addEventListener('change', () => { if (sheet.open) sheet.close(); renderAll(); });
renderAll();

export { store };
