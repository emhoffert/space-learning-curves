# Space Learning Curves

Browser-only dashboard that compares the modeled cost learning of three space-power components on one chart:

- **Launch**: $/kg to orbit ([standalone simulator](https://emhoffert.github.io/launch-learning-curve/))
- **Space PV**: $/W electrical ([standalone simulator](https://emhoffert.github.io/space-pv-learning-curve/))
- **Laser transmitter**: $/W optical ([standalone simulator](https://emhoffert.github.io/laser-learning-curve/))

Each curve is a normalized cost index, 100 × C / C₀, starting at 100 at that technology's own starting cost. You can view it against the modeled calendar year or against doublings of each technology's own cumulative experience. Each technology shows its target, modeled target year, Monte Carlo uncertainty bands and probability of reaching the target. You can focus one technology, change its learning rate and production scenario, or expand its full standalone-style analysis.

The Stanford Sustainable Solutions Lab theme is at `?theme=ssl`. It is a prototype prepared for the lab and is not an official Stanford page.

## Same model as the standalone simulators
`src/vendor/` holds the model, chart and card code copied unchanged from the three sibling repos (see `src/vendor/PROVENANCE.md`). Thin adapters in `src/adapters/` expose one interface per technology. The tests check that:
- the vendored files are byte-identical to their sources (when the sibling repos are checked out next to this one)
- the adapters reproduce each standalone simulator's pinned default results (at each standalone's own default targets): Launch $86.62/kg with its target at launch 682 in late 2032 and a 59% probability; Space PV $0.752/W, 84.4 GW, mid 2038, 68%; Laser $3.22/W, 261 MW, early 2037, 76%

Assumptions and sources are documented in each standalone simulator's README, with every value labelled as evidence or assumption.

## Modeling notes
- **Curves end at each technology's configured experience range** (10 doublings). They are never extrapolated, so on the calendar axis Launch ends about seven years before Space PV and Laser at the defaults.
- **Probabilities keep the standalone meaning:** the chance of reaching the target by the end of the displayed range, conditional on the assumed learning-rate distribution. The three uncertainties are not combined.
- **Target configurations:** Near-term (default: $100/kg, $2/W, $10/W optical), Stretch ($87.50/kg, $1.75/W, $8/W optical) or Custom (edit any target in a technology's expanded controls). They are exploratory component thresholds, not claims of terrestrial cost advantage, and they change only the thresholds.
- **Component milestone:** the latest of the three target years for the selected configuration (late 2032 Near-term, early 2034 Stretch at Base, calculated rather than fixed). It is shown only when every target is reached within its modeled range. The Stretch Launch target ($87.50/kg) is crossed at launch 996, just inside the 1,024-launch range; at a 21.6% learning rate it moves past the range and the headline says so. It is not a system-cost result.
- **Launch payload:** the adapter takes `payloadTonnes` (default 100 t, the standalone assumption) and derives every $/kg from $/launch. There is no payload control yet. It will arrive with the standalone Launch update.
- **Phase 2:** each adapter's `snapshot(year)` returns the technology-specific values a future system-economics model will need. Integrated system economics (system cost, delivered electricity cost, cost-advantage timing) are not part of this release.

Modeled costs and dates, not forecasts.

## Run locally
```
npm test
python3 -m http.server 8775 --bind 127.0.0.1   # then open http://127.0.0.1:8775/
node tools/browser-check.mjs http://127.0.0.1:8775/   # Node 24+, Google Chrome
```
No dependencies and no build step.
