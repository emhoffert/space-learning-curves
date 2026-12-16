// Space PV adapter: $/W against cumulative production in MW (vendored from space-pv-learning-curve).
import * as learning from '../vendor/pv/core/learning.js';
import * as cadence from '../vendor/pv/core/cadence.js';
import * as montecarlo from '../vendor/pv/core/montecarlo.js';
import * as tech from '../vendor/pv/tech/pv.js';
import { createContinuousModel } from './continuous.js';

export const PV_DEFAULTS = Object.freeze({ ...tech.DEFAULTS, cadence: tech.PRESETS[tech.DEFAULTS.scenario] });

export function createPvModel(state) {
  return createContinuousModel({
    id: 'pv', label: 'Space PV', units: { cost: '$/W', native: '$/W', q: 'MW' },
    core: { learning, cadence, montecarlo }, tech, state, c0: state.c0, q0: state.q0,
    extra: (q, cost) => ({ costPerW: cost, wPerKg: state.specificPower, costPerKg: tech.perKg(cost, state.specificPower), cumulativeMW: q }),
  });
}
