// Vendored model, UI and CSS files must stay byte-identical to the sibling simulators they came
// from, so the integrated app computes exactly what each standalone app computes. Skipped when the
// sibling repos are not checked out next to this one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sib = (repo, path) => join(root, '..', repo, path);

const launch = ['model', 'cadence', 'montecarlo', 'scale', 'format', 'chart', 'cards']
  .map((f) => [`src/vendor/launch/${f}.js`, sib('launch-learning-curve', `src/${f}.js`)]);
const continuous = (tech, repo) => [
  'core/learning.js', 'core/cadence.js', 'core/montecarlo.js', 'core/scale.js',
  `tech/${tech}.js`, 'ui/chart.js', 'ui/cards.js',
].map((f) => [`src/vendor/${tech}/${f}`, sib(repo, `src/${f}`)]);

export const VENDORED = [
  ...launch,
  ...continuous('pv', 'space-pv-learning-curve'),
  ...continuous('laser', 'laser-learning-curve'),
  ['styles.css', sib('launch-learning-curve', 'styles.css')],
  ['theme-ssl.css', sib('space-pv-learning-curve', 'theme-ssl.css')],
  ['tools/cdp.mjs', sib('space-pv-learning-curve', 'tools/cdp.mjs')],
];

for (const [mine, theirs] of VENDORED) {
  test(`${mine} is byte-identical to its source`, (t) => {
    if (!existsSync(theirs)) return t.skip('sibling repo not present');
    assert.ok(existsSync(join(root, mine)), `${mine} is missing`);
    assert.ok(readFileSync(join(root, mine)).equals(readFileSync(theirs)), `${mine} differs from ${theirs}`);
  });
}
