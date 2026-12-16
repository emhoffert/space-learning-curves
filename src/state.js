// App state: per-technology inputs plus view, focus and expanded panel. TechModels are cached and
// recomputed only for the technologies whose inputs changed (Monte Carlo is 10,000 draws each).

import { TECH_IDS, createModel, defaultState } from './adapters/index.js';
import { TARGET_KEY, TARGET_SETS } from './targets.js';

// Loads with All technologies, Near-term targets, Calendar view and Base scenarios.
export function defaultAppState() {
  return {
    techs: Object.fromEntries(TECH_IDS.map((id) => [id, { ...defaultState(id), [TARGET_KEY[id]]: TARGET_SETS.nearterm[id] }])),
    targetSet: 'nearterm',
    view: 'calendar',
    focus: null,
    expanded: null,
  };
}

// 'conservative' | 'base' | 'aggressive' | 'custom' when all three agree, otherwise 'mixed'.
export function globalScenario(state) {
  const s = new Set(TECH_IDS.map((id) => state.techs[id].scenario));
  return s.size === 1 ? [...s][0] : 'mixed';
}

export function createStore(initial = defaultAppState()) {
  let state = initial;
  let models = Object.fromEntries(TECH_IDS.map((id) => [id, createModel(id, state.techs[id])]));
  const listeners = [];

  function set(patch) {
    const techs = { ...state.techs };
    const changed = new Set();
    if (patch.scenario) {
      for (const id of TECH_IDS) {
        if (techs[id].scenario !== patch.scenario) { techs[id] = { ...techs[id], scenario: patch.scenario }; changed.add(id); }
      }
    }
    // Near-term or Stretch writes all three preset targets; Custom keeps the current values.
    if (patch.targetSet && TARGET_SETS[patch.targetSet]) {
      for (const id of TECH_IDS) {
        const key = TARGET_KEY[id];
        const value = TARGET_SETS[patch.targetSet][id];
        if (techs[id][key] !== value) { techs[id] = { ...techs[id], [key]: value }; changed.add(id); }
      }
    }
    let editedTarget = false;
    for (const [id, p] of Object.entries(patch.techs ?? {})) {
      if (TARGET_KEY[id] in p) editedTarget = true;
      techs[id] = { ...techs[id], ...p };
      changed.add(id);
    }
    const { techs: _t, scenario: _s, ...rest } = patch;
    // Editing any individual target switches the configuration to Custom; other targets are kept.
    if (editedTarget && !patch.targetSet) rest.targetSet = 'custom';
    state = { ...state, ...rest, techs };
    if (changed.size) {
      models = { ...models };
      for (const id of changed) models[id] = createModel(id, techs[id]);
    }
    const list = TECH_IDS.filter((id) => changed.has(id));
    for (const fn of listeners) fn(list);
  }

  return {
    get: () => state,
    models: () => models,
    set,
    subscribe: (fn) => listeners.push(fn),
  };
}
