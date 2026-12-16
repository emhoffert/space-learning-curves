# Vendored code

Copied verbatim from the sibling simulators on 2026-12-16. Never edit these files here: change the
source repo, then re-copy. `tests/vendor.test.js` byte-compares every file with its source when the
sibling repos are checked out next to this one.

| Folder | Source repo | Source path | Commit |
|---|---|---|---|
| `src/vendor/launch/` | launch-learning-curve | `src/{model,cadence,montecarlo,scale,format,chart,cards}.js` | ba06382 (v1.6.0 + docs) |
| `src/vendor/pv/` | space-pv-learning-curve | `src/{core,tech/pv.js,ui}` | 907c3a2 (v1.0.2 + docs) |
| `src/vendor/laser/` | laser-learning-curve | `src/{core,tech/laser.js,ui}` | 23a1a3a (v1.0.0) |
| `styles.css` | launch-learning-curve | `styles.css` | ba06382 |
| `theme-ssl.css` | space-pv-learning-curve | `theme-ssl.css` | 907c3a2 |
| `tools/cdp.mjs` | space-pv-learning-curve | `tools/cdp.mjs` | 907c3a2 |

`src/vendor/pv/core` and `src/vendor/laser/core` are identical (Laser copied Space PV). Each tech keeps
its own copy because its `ui/cards.js` imports `../tech/<tech>.js` by relative path.

The Launch files hard-code a 100 t payload in `chart.js` (the $/kg axis), `cards.js` and
`cadence.js` (`milestoneRows`). The integrated adapter passes `payloadKg` explicitly, and the Launch
detail view renders only at 100 t until the standalone Launch payload update is re-vendored.
