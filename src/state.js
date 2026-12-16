// App state: per-technology inputs plus view, focus and expanded panel. TechModels are cached and
// recomputed only for the technologies whose inputs changed (Monte Carlo is 10,000 draws each).

import { TECH_IDS, createModel, defaultState } from './adapters/index.js';

export function defaultAppState() {
  return {
    techs: Object.fromEntries(TECH_IDS.map((id) => [id, defaultState(id)])),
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
    for (const [id, p] of Object.entries(patch.techs ?? {})) {
      techs[id] = { ...techs[id], ...p };
      changed.add(id);
    }
    const { techs: _t, scenario: _s, ...rest } = patch;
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
