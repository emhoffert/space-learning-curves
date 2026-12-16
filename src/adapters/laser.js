// Laser adapter: $/W optical against effective cumulative optical capacity in MW (vendored from
// laser-learning-curve). The Narrow/Base/Broad starting point sets C0 and Q0 together; 'custom'
// uses state.c0 and state.q0.
import * as learning from '../vendor/laser/core/learning.js';
import * as cadence from '../vendor/laser/core/cadence.js';
import * as montecarlo from '../vendor/laser/core/montecarlo.js';
import * as tech from '../vendor/laser/tech/laser.js';
import { createContinuousModel } from './continuous.js';

export const LASER_DEFAULTS = Object.freeze({ ...tech.DEFAULTS, cadence: tech.PRESETS[tech.DEFAULTS.scenario] });

export function laserStart(state) {
  return state.startingPoint in tech.STARTING_POINTS ? tech.STARTING_POINTS[state.startingPoint] : { c0: state.c0, q0: state.q0 };
}

export function createLaserModel(state) {
  const { c0, q0 } = laserStart(state);
  const wpk = tech.wPerKg(state.kgPerKw);
  return createContinuousModel({
    id: 'laser', label: 'Laser', units: { cost: '$/W optical', native: '$/W optical', q: 'MW optical' },
    core: { learning, cadence, montecarlo }, tech, state, c0, q0,
    extra: (q, cost) => ({
      costPerWOptical: cost, kgPerKwOptical: state.kgPerKw, wPerKg: wpk, costPerKg: tech.perKg(cost, wpk),
      wallPlugEfficiency: state.efficiency, electricalInPerWOptical: tech.electricalIn(state.efficiency),
      wasteHeatPerWOptical: tech.wasteHeat(state.efficiency), effectiveCumulativeMWOptical: q,
    }),
  });
}
