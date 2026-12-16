import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createModel, defaultState, TECH_IDS } from '../src/adapters/index.js';
import { headlineText } from '../src/ui/headline.js';

const models = (patches = {}) => Object.fromEntries(TECH_IDS.map((id) => [id, createModel(id, { ...defaultState(id), ...(patches[id] ?? {}) })]));

test('headline shows the latest component target year at defaults', () => {
  assert.deepEqual(headlineText(models()), {
    label: 'All component targets reached',
    value: 'mid 2038',
    sub: 'Latest of Launch late 2032 · Space PV mid 2038 · Laser early 2037',
  });
});

test('headline says plainly when a component target is not reached', () => {
  const h = headlineText(models({ laser: { lr: 0 } }));
  assert.equal(h.value, 'Not reached');
  assert.equal(h.sub, 'Laser target not reached · Launch late 2032 · Space PV mid 2038');
});

test('headline follows scenario changes', () => {
  assert.equal(headlineText(models({ launch: { scenario: 'aggressive' }, pv: { scenario: 'aggressive' }, laser: { scenario: 'aggressive' } })).value, 'late 2035');
});
