// Pure logic for the expanded technology detail: links and how an edited field becomes a state patch.
import { CADENCE_PRESETS } from '../vendor/launch/cadence.js';
import { PRESETS as PV_PRESETS } from '../vendor/pv/tech/pv.js';
import { PRESETS as LASER_PRESETS, STARTING_POINTS } from '../vendor/laser/tech/laser.js';

const SIMULATORS = {
  launch: 'https://emhoffert.github.io/launch-learning-curve/',
  pv: 'https://emhoffert.github.io/space-pv-learning-curve/',
  laser: 'https://emhoffert.github.io/laser-learning-curve/',
};
const PRESETS = { launch: CADENCE_PRESETS, pv: PV_PRESETS, laser: LASER_PRESETS };
// Name of the first-year production field in each cadence object.
const FIRST = { launch: 'firstYear', pv: 'first', laser: 'first' };

export function detailConfig(id, theme) {
  return { simulatorUrl: `${SIMULATORS[id]}${theme === 'ssl' ? '?theme=ssl' : ''}` };
}

// state: the technology's current state. Returns the patch for store.set({ techs: { [id]: patch } }).
export function detailEdit(id, state, field, value) {
  if (field === 'scenario') {
    return value === 'custom' ? { scenario: 'custom', cadence: { ...state.cadence } } : { scenario: value, cadence: { ...PRESETS[id][value] } };
  }
  if (field === 'first' || field === 'growth') {
    const key = field === 'first' ? FIRST[id] : 'growth';
    return { scenario: 'custom', cadence: { ...state.cadence, [key]: value } };
  }
  if (id === 'laser' && field === 'startingPoint') {
    return value === 'custom' ? { startingPoint: 'custom', c0: state.c0, q0: state.q0 } : { startingPoint: value, ...STARTING_POINTS[value] };
  }
  if (id === 'laser' && (field === 'c0' || field === 'q0')) {
    const { c0, q0 } = state.startingPoint in STARTING_POINTS ? STARTING_POINTS[state.startingPoint] : state;
    return { startingPoint: 'custom', c0, q0, [field]: value };
  }
  return { [field]: value };
}

// The vendored Launch chart, cards and milestone table hard-code the standalone 100 t payload, so
// the Launch detail is only drawn at that payload (see src/vendor/PROVENANCE.md).
export function assertStandalonePayload(state) {
  if ((state.payloadTonnes ?? 100) !== 100) {
    throw new Error(`Launch detail uses the standalone 100 t payload; got ${state.payloadTonnes} t`);
  }
}
