import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detailConfig, detailEdit, assertStandalonePayload } from '../src/ui/detail-model.js';
import { createStore, globalScenario } from '../src/state.js';
import { defaultState } from '../src/adapters/index.js';

test('Open full simulator links point at each standalone app, keeping the theme', () => {
  assert.equal(detailConfig('launch', 'standalone').simulatorUrl, 'https://emhoffert.github.io/launch-learning-curve/');
  assert.equal(detailConfig('pv', 'standalone').simulatorUrl, 'https://emhoffert.github.io/space-pv-learning-curve/');
  assert.equal(detailConfig('laser', 'ssl').simulatorUrl, 'https://emhoffert.github.io/laser-learning-curve/?theme=ssl');
});

test('only one technology is expanded at a time', () => {
  const store = createStore();
  store.set({ expanded: 'pv' });
  store.set({ expanded: 'laser' });
  assert.equal(store.get().expanded, 'laser');
});

test('laser starting point moves C0 and Q0 together; editing either switches to custom', () => {
  const s = defaultState('laser');
  assert.deepEqual(detailEdit('laser', s, 'startingPoint', 'narrow'), { startingPoint: 'narrow', c0: 100, q0: 0.01 });
  const narrow = { ...s, startingPoint: 'narrow', c0: 100, q0: 0.01 };
  assert.deepEqual(detailEdit('laser', narrow, 'c0', 80), { startingPoint: 'custom', c0: 80, q0: 0.01 });
  assert.deepEqual(detailEdit('laser', narrow, 'q0', 0.1), { startingPoint: 'custom', c0: 100, q0: 0.1 });
});

test('scenario edits use the preset cadence; cadence edits switch to custom', () => {
  const s = defaultState('pv');
  assert.deepEqual(detailEdit('pv', s, 'scenario', 'aggressive'), { scenario: 'aggressive', cadence: { first: 1050, growth: 0.55 } });
  assert.deepEqual(detailEdit('pv', s, 'growth', 0.5), { scenario: 'custom', cadence: { first: 525, growth: 0.5 } });
  assert.deepEqual(detailEdit('launch', defaultState('launch'), 'first', 60), { scenario: 'custom', cadence: { firstYear: 60, growth: 0.3 } });
  assert.deepEqual(detailEdit('pv', s, 'lr', 0.25), { lr: 0.25 });
});

test('a detail scenario change on one technology makes the global scenario mixed', () => {
  const store = createStore();
  store.set({ techs: { pv: detailEdit('pv', store.get().techs.pv, 'scenario', 'conservative') } });
  assert.equal(globalScenario(store.get()), 'mixed');
  assert.equal(store.models().pv.cadence.first, 210);
});

test('the Launch detail refuses a payload other than the standalone 100 t', () => {
  assert.doesNotThrow(() => assertStandalonePayload(defaultState('launch')));
  assert.throws(() => assertStandalonePayload({ ...defaultState('launch'), payloadTonnes: 150 }), /100 t/);
});
