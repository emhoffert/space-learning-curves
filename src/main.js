// Wiring only: state -> composite chart, panels and detail. All numbers come from the adapters.
import { createStore, globalScenario } from './state.js';
import { renderComposite } from './ui/composite-chart.js';
import { buildPanels, updatePanels } from './ui/panels.js';

const $ = (id) => document.getElementById(id);
const store = createStore();
const svg = $('composite');
const compactQuery = window.matchMedia('(max-width: 60.99rem)');

function renderChartArea() {
  const state = store.get();
  const models = store.models();
  renderComposite(svg, { models, view: state.view, focus: state.focus, compact: compactQuery.matches });
  const notes = [];
  if (state.view === 'doublings') {
    notes.push('Each technology is measured from its own starting experience, so doublings do not map to a shared calendar year.');
    if (Math.abs(models.pv.lr - models.laser.lr) < 0.0005) notes.push('Space PV and Laser have the same learning rate, so their curves coincide here; only their targets differ.');
  }
  $('composite-note').textContent = notes.join(' ');
  svg.setAttribute('aria-label', `Normalized cost index (100 = starting cost) for launch, Space PV and laser versus ${state.view === 'calendar' ? 'calendar year' : 'doublings of cumulative experience'}. Targets: ${Object.values(models).map((m) => `${m.label} ${m.target.label}`).join('; ')}.`);
}

function renderControls() {
  const state = store.get();
  $('view-calendar').setAttribute('aria-pressed', String(state.view === 'calendar'));
  $('view-doublings').setAttribute('aria-pressed', String(state.view === 'doublings'));
  const scenario = globalScenario(state);
  for (const b of document.querySelectorAll('#scenario-seg button')) b.setAttribute('aria-pressed', String(b.dataset.scenario === scenario));
  $('scenario-mixed').hidden = ['conservative', 'base', 'aggressive'].includes(scenario);
  const legend = document.querySelector('.legend');
  legend.classList.toggle('has-focus', Boolean(state.focus));
  for (const b of legend.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.focus === state.focus));
}

const panelRefs = buildPanels($('panels'), {
  onLr: (id, lr) => store.set({ techs: { [id]: { lr } } }),
  onSelect: (id) => store.set({ focus: store.get().focus === id ? null : id }),
  onExpand: (id) => store.set({ expanded: store.get().expanded === id ? null : id }),
});

export function renderAll() {
  renderControls();
  renderChartArea();
  updatePanels(panelRefs, store.models(), store.get());
}

$('view-calendar').addEventListener('click', () => store.set({ view: 'calendar' }));
$('view-doublings').addEventListener('click', () => store.set({ view: 'doublings' }));
for (const b of document.querySelectorAll('#scenario-seg button')) b.addEventListener('click', () => store.set({ scenario: b.dataset.scenario }));
for (const b of document.querySelectorAll('.legend button')) {
  b.addEventListener('click', () => store.set({ focus: store.get().focus === b.dataset.focus ? null : b.dataset.focus }));
}

store.subscribe(renderAll);
let resizeFrame = 0;
new ResizeObserver(() => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(renderChartArea);
}).observe(svg.parentNode);
compactQuery.addEventListener('change', renderAll);
renderAll();

export { store };
