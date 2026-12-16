// One entry point for the three technology adapters. Each returns a TechModel (see the design doc).
import { LAUNCH_DEFAULTS, createLaunchModel } from './launch.js';
import { PV_DEFAULTS, createPvModel } from './pv.js';
import { LASER_DEFAULTS, createLaserModel } from './laser.js';

export { createLaunchModel, createPvModel, createLaserModel };
export const TECH_IDS = Object.freeze(['launch', 'pv', 'laser']);

const DEFAULTS = { launch: LAUNCH_DEFAULTS, pv: PV_DEFAULTS, laser: LASER_DEFAULTS };
const FACTORIES = { launch: createLaunchModel, pv: createPvModel, laser: createLaserModel };

export function defaultState(id) {
  const d = DEFAULTS[id];
  return { ...d, cadence: { ...d.cadence } };
}

export function createModel(id, state) {
  return FACTORIES[id](state);
}
