# Space Power Cost Learning (repo: space-learning-curves)

App name: **Space Power Cost Learning** (title, `<title>`, both themes). Avoid "Integrated" in the name: it compares component learning models, not integrated system costs.

Browser-only dashboard that overlays the Launch, Space PV and Laser Wright's-law simulators on one normalized cost index (100 = each technology's own starting cost). Vanilla ES modules, no dependencies, no build step. Fourth member of the family: `../launch-learning-curve`, `../space-pv-learning-curve`, `../laser-learning-curve`. Stanford SSL theme: `?theme=ssl`.

## Layout
- `src/vendor/`: model, chart and card code copied verbatim from the three siblings (see `PROVENANCE.md`). Never edit it here.
- `src/adapters/`: one pure `TechModel` per technology, the only place that calls vendored model code. Phase 2 system economics consumes `snapshot(year)`.
- `src/composite/`: pure series, x-domain, target grouping and focus-axis math.
- `src/ui/`: composite chart, compact panels, expanded detail. `src/main.js`: state and wiring.
- Design and plan: `docs/superpowers/`.

## Rules
- **User-facing terms (v1.1.1)** live in `src/ui/terms.js`: production rate Low/Medium/High (= internal conservative/base/aggressive), Cost milestones / cost threshold (internal `target`), How likely, Year / Production doublings (internal `calendar`/`doublings`), Wright's Model. Rename words only; never ids or numbers. `tools/browser-check.mjs` fails if a replaced term reappears outside Model details.
- **Parity first.** `tests/regression.test.js` pins each technology's standalone default results through the adapters. A mismatch is a bug here, never a reason to change a sibling.
- **Byte-identical copies.** `styles.css` = Launch's, `theme-ssl.css` = Space PV's, and everything in `src/vendor/` = its source. `tests/vendor.test.js` checks them. App styling goes in `app.css`; SSL-only rules there are scoped to `:root[data-theme='ssl']`.
- **Curves end at each technology's experience range**, never flattened or extended past it. Space PV and Laser use their standalone 10-doubling ranges extended to at least Jan 1 2041 at the production rate (`src/adapters/continuous.js`; never shortened; `horizonRange: false` gives the standalone range, which the parity tests pass explicitly). Launch runs through 2041 on provisional S-curve cadences (`src/adapters/launch-cadence.js`: 25,000 / 50,000 / 100,000 launches by 2041.0, documented in the README); its learning curve, starting cost, learning rate and Monte Carlo are the standalone's. Standalone parity tests pass the standalone cadence and 1,024 launches explicitly. The shared calendar ends at 2041 in every scenario; longer Space PV/Laser curves are cut there, and crossings after 2041 are reported only as extrapolations (`horizonStatus` in `src/composite/series.js`).
- **Targets:** Near-term ($100/kg, $3/W, $15/W optical, all in 2030 within ~6 months at Base) is the app default; Stretch is $35/kg, $1.50/W, $7/W optical (Option A, aligned within ~5 months at Base); editing any target switches to Custom (`src/targets.js`, `src/state.js`).
- **Probabilities keep standalone semantics**: reached by the end of the range. No combined or system probability.
- **Phase 1 shows no system economics**: no LCOE, ¢/kWh, $/kW delivered or Cost Advantage Year.
- **Phones (v1.3.0, below 48rem):** results-first overview (`src/ui/mobile.js` text; `#m-result`, rows from the panels' row buttons, Settings `<dialog id=m-sheet>` that borrows `.composite-controls` while open). A row opens the focused detail screen `#m-screen` (one history entry; Back restores scroll and focus), built by `buildDetail(..., { phone: true })`: chart, key results, inputs, closed sections. Narrow tablets (48–61rem) keep the accordion cards; desktop is unchanged. `tools/browser-check.mjs` checks 320/375/390/430, the sheet, the detail screens and axis ratios.
- **Launch payload** is `payloadTonnes` (default 100) in the adapter. There is no UI control until the standalone Launch update is re-vendored, because the vendored Launch chart and cards hard-code 100 t.
- **No Stanford logos.** Keep the "not an official Stanford page" footer.

## Commands
- Tests: `npm test`
- Serve: `python3 -m http.server 8775 --bind 127.0.0.1`
- Browser checks: `node tools/browser-check.mjs http://127.0.0.1:8775/` (Node 24+, Google Chrome). Screenshots go to `tools/out/`.

## Release
Feature branch → PR to `main` → GitHub Pages (legacy build from `main`) → annotated tag `vX.Y.Z` with the message `Version X.Y.Z - <summary>`. No GitHub Releases.
