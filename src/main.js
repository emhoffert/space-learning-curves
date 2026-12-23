// Wiring only: state -> composite chart, panels and detail. All numbers come from the adapters.
import { createStore, globalScenario } from './state.js';
import { renderComposite } from './ui/composite-chart.js';
import { buildPanels, updatePanels } from './ui/panels.js';
import { buildDetail, updateDetail } from './ui/detail.js';
import { attachTooltip } from './ui/tooltip.js';
import { MODEL_DETAILS_HTML } from './ui/model-details.js';
import { headlineText, milestoneDates } from './ui/headline.js';
import { SHAPES } from './ui/format.js';
import { horizonStatus } from './composite/series.js';
import { chartNote } from './ui/chart-notes.js';
import { infoButton, attachInfo } from './ui/info.js';
import { markRateTables } from './ui/rate-table.js';

const $ = (id) => document.getElementById(id);
const store = createStore();
const svg = $('composite');
const compactQuery = window.matchMedia('(max-width: 60.99rem)');

let scales = null;
const tooltip = attachTooltip(svg, $('tooltip'), () => ({ models: store.models(), view: store.get().view, scales }));

function renderChartArea() {
  const state = store.get();
  const models = store.models();
  scales = renderComposite(svg, { models, view: state.view, focus: state.focus, compact: compactQuery.matches });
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
  // Phones: each component's own date, in a compact list under the summary.
  $('th-dates').replaceChildren(...milestoneDates(models).map((d) => {
    const li = document.createElement('li');
    li.className = `s-${d.id}`;
    li.innerHTML = `<span class="shape ${SHAPES[d.id]}" aria-hidden="true"></span><span class="th-date-name"></span> <span class="th-date-value"></span>`;
    li.querySelector('.th-date-name').textContent = d.label;
    li.querySelector('.th-date-value').textContent = d.date;
    return li;
  }));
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
  for (const b of document.querySelectorAll('.tech-seg button')) b.setAttribute('aria-pressed', String(b.dataset.focus === (state.focus ?? 'all')));
  for (const b of document.querySelectorAll('#target-seg button')) b.setAttribute('aria-pressed', String(b.dataset.targetSet === state.targetSet));
}

const panelRefs = buildPanels($('panels'), {
  onLr: (id, lr) => store.set({ techs: { [id]: { lr } } }),
  onSelect: (id) => store.set({ focus: store.get().focus === id ? null : id }),
  onExpand: (id, card) => {
    const open = store.get().expanded === id ? null : id;
    if (compactQuery.matches) {
      // Phones: the analysis opens under its card (one at a time). Keep the tapped card where it
      // was on screen, so collapsing a card above it does not make the page jump.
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
function renderDetail() {
  const { expanded, techs } = store.get();
  const container = $('detail');
  if (!expanded) {
    container.hidden = true;
    detailRefs = null;
    return;
  }
  // Phones: the analysis sits directly under its card; wider screens keep it below the panels.
  const anchor = compactQuery.matches ? panelRefs[expanded].panel : $('panels');
  if (anchor.nextElementSibling !== container) anchor.after(container);
  if (detailRefs?.id !== expanded || detailRefs.compact !== compactQuery.matches) {
    detailRefs = buildDetail(container, expanded, {
      theme,
      compact: compactQuery.matches,
      onEdit: (patch) => store.set({ techs: { [expanded]: patch } }),
      getState: () => store.get().techs[expanded],
    });
    detailRefs.compact = compactQuery.matches;
    container.hidden = false;
  }
  updateDetail(detailRefs, store.models()[expanded], techs[expanded]);
}

export function renderAll() {
  renderControls();
  renderChartArea();
  updatePanels(panelRefs, store.models(), store.get());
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
attachInfo();
store.subscribe(renderAll);
let resizeFrame = 0;
new ResizeObserver(() => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => { renderChartArea(); detailRefs?.redraw?.(); });
}).observe(svg.parentNode);
compactQuery.addEventListener('change', renderAll);
renderAll();

export { store };
