// Wiring only: state -> composite chart, panels and detail. All numbers come from the adapters.
import { createStore, globalScenario } from './state.js';
import { renderComposite } from './ui/composite-chart.js';
import { buildPanels, updatePanels } from './ui/panels.js';
import { buildDetail, updateDetail } from './ui/detail.js';
import { attachTooltip } from './ui/tooltip.js';
import { MODEL_DETAILS_HTML } from './ui/model-details.js';
import { headlineText } from './ui/headline.js';
import { horizonStatus } from './composite/series.js';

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
  const notes = [];
  if (state.view === 'doublings') {
    notes.push('Each technology is measured from its own starting experience, so doublings do not map to a shared calendar year.');
    if (Math.abs(models.pv.lr - models.laser.lr) < 0.0005) notes.push('Space PV and Laser have the same learning rate, so their curves coincide here; only their targets differ.');
  }
  $('composite-note').textContent = notes.join(' ');
  const head = headlineText(models, state.targetSet);
  $('th-eyebrow').textContent = head.eyebrow;
  $('th-label').textContent = head.label;
  $('th-value').textContent = head.value;
  // The dates list is hidden on phones (each technology row shows its year); the note always shows.
  $('th-sub').textContent = head.sub.replace(' Component milestone, not a system-cost result.', '');
  // On phones the dates list is hidden, but which components miss 2041 always shows.
  $('targets-headline').classList.toggle('incomplete', head.value === '');
  svg.setAttribute('aria-label', `Normalized cost index (100 = starting cost) for launch, Space PV and laser versus ${state.view === 'calendar' ? 'calendar year' : 'doublings of cumulative experience'}. Targets: ${Object.values(models).map((m) => `${m.label} ${horizonStatus(m) === 'after-horizon' ? 'not by 2041' : m.target.label}`).join('; ')}.`);
}

function renderControls() {
  const state = store.get();
  $('view-calendar').setAttribute('aria-pressed', String(state.view === 'calendar'));
  $('view-doublings').setAttribute('aria-pressed', String(state.view === 'doublings'));
  const scenario = globalScenario(state);
  for (const b of document.querySelectorAll('#scenario-seg button')) b.setAttribute('aria-pressed', String(b.dataset.scenario === scenario));
  $('scenario-mixed').hidden = ['conservative', 'base', 'aggressive'].includes(scenario);
  const names = { conservative: 'Conservative', base: 'Base', aggressive: 'Aggressive', mixed: 'Mixed', custom: 'Custom' };
  const targetNames = { nearterm: 'Near-term', stretch: 'Stretch', custom: 'Custom' };
  $('settings-summary').textContent = `${state.view === 'calendar' ? 'Calendar' : 'Doublings'} · ${names[scenario] ?? 'Custom'} · ${targetNames[state.targetSet]}`;
  for (const b of document.querySelectorAll('.tech-seg button')) b.setAttribute('aria-pressed', String(b.dataset.focus === (state.focus ?? 'all')));
  for (const b of document.querySelectorAll('#target-seg button')) b.setAttribute('aria-pressed', String(b.dataset.targetSet === state.targetSet));
}

const panelRefs = buildPanels($('panels'), {
  onLr: (id, lr) => store.set({ techs: { [id]: { lr } } }),
  onSelect: (id) => store.set({ focus: store.get().focus === id ? null : id }),
  onExpand: (id) => {
    const open = store.get().expanded === id ? null : id;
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
  if (detailRefs?.id !== expanded) {
    detailRefs = buildDetail(container, expanded, {
      theme,
      onEdit: (patch) => store.set({ techs: { [expanded]: patch } }),
      getState: () => store.get().techs[expanded],
    });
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
$('settings-toggle').addEventListener('click', () => {
  const open = $('settings-toggle').getAttribute('aria-expanded') !== 'true';
  $('settings-toggle').setAttribute('aria-expanded', String(open));
  $('secondary-controls').classList.toggle('open', open);
});
for (const b of document.querySelectorAll('#target-seg button')) b.addEventListener('click', () => store.set({ targetSet: b.dataset.targetSet }));

$('model-details-body').innerHTML = MODEL_DETAILS_HTML;
store.subscribe(renderAll);
let resizeFrame = 0;
new ResizeObserver(() => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => { renderChartArea(); detailRefs?.redraw?.(); });
}).observe(svg.parentNode);
compactQuery.addEventListener('change', renderAll);
renderAll();

export { store };
