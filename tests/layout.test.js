import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stackLabels, placeFlags, yearLabels } from '../src/ui/layout.js';

test('stackLabels keeps order and a minimum gap inside the bounds', () => {
  const ys = stackLabels([100, 104, 106, 300], 14, [0, 400]);
  assert.deepEqual(ys.map(Math.round), [100, 114, 128, 300]);
  const squeezed = stackLabels([390, 395, 398], 14, [0, 400]);
  for (let i = 1; i < squeezed.length; i++) assert.ok(squeezed[i] - squeezed[i - 1] >= 14 - 1e-9);
  assert.ok(squeezed.at(-1) <= 400);
});

test('placeFlags puts overlapping flags on separate rows and keeps them inside the plot', () => {
  const placed = placeFlags([{ x: 500, width: 200, height: 16 }, { x: 560, width: 200, height: 16 }, { x: 900, width: 100, height: 16 }], 50, 1000);
  assert.equal(placed[0].row, 0);
  assert.equal(placed[1].row, 1);
  assert.equal(placed[2].row, 0);
  const edge = placeFlags([{ x: 980, width: 200, height: 16 }], 50, 1000)[0];
  assert.ok(edge.left >= 50 && edge.left + 200 <= 1000);
  assert.equal(edge.anchor, 'end');
});

test('yearLabels always includes both calendar endpoints and keeps labels apart', () => {
  const narrow = yearLabels(2027, 2041, 20); // 20 px per year (mobile)
  assert.equal(narrow[0], 2027);
  assert.equal(narrow.at(-1), 2041);
  for (let i = 1; i < narrow.length; i++) assert.ok((narrow[i] - narrow[i - 1]) * 20 >= 36);
  assert.deepEqual(yearLabels(2027, 2041, 100), Array.from({ length: 15 }, (_, i) => 2027 + i));
});
