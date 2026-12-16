# Space Learning Curves Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (the user chose one primary coding agent, working sequentially). Steps use checkbox (`- [ ]`) syntax.

**Goal:** A browser-only fourth app that overlays the Launch, Space PV and Laser learning curves as a normalized cost index, with targets, target years, uncertainty, focus, and an expandable detail view per tech, in both themes.

**Architecture:** The model code is vendored verbatim from the three sibling repos. Thin pure adapters expose one `TechModel` shape. `src/composite/series.js` computes the chart geometry from data. A hand-rolled SVG renderer draws the composite. The vendored standalone chart and card code draws the expanded detail.

**Tech Stack:** vanilla ES modules, no dependencies, no build step, `node --test`, headless Chrome via the vendored `tools/cdp.mjs`, GitHub Pages (legacy build from `main`).

**Spec:** `docs/superpowers/specs/2026-12-16-space-learning-curves-design.md`

## Global Constraints
- **Do not modify** `../launch-learning-curve`, `../space-pv-learning-curve` or `../laser-learning-curve`. No iframes. No shared library.
- **Byte-identical copies:**
  - `styles.css` must match `../launch-learning-curve/styles.css`.
  - `theme-ssl.css` must match `../space-pv-learning-curve/theme-ssl.css`.
  - Every file under `src/vendor/` must match its source.
- **SSL rules for this app** go in `app.css`, scoped to `:root[data-theme='ssl']`. Theme comes from `?theme=ssl`.
- **Colours:** Launch `#2f6fdf`, Space PV `#0f766e`, Laser `#9b2f6b`.
- **Required copy:**
  - Title "Launch, Space PV & Laser: Integrated Cost Learning".
  - Subtitle "Modeled cost trajectories for space launch, photovoltaics and lasers, with targets and uncertainty."
  - Economics text "Coming next: total system cost, delivered electricity cost and modeled cost-advantage timing."
- **Never display:** $/kW delivered, ¢/kWh, LCOE, "Cost Advantage Year", or a combined or system-level probability.
- **Footer** must say "not an official Stanford page". No Stanford logos.
- **Pinned parity values:**
  - Launch: $86.62/kg; target launch 682, late 2032; P = 0.5908.
  - PV: $0.752/W; 84.4 GW, mid 2038; P = 0.676.
  - Laser: $3.22/W; 261 MW, early 2037 (Base), late 2050 (Conservative), mid 2033 (Aggressive); P = 0.7637.
- **Temporary files** go in the session scratchpad. Kill any headless Chrome started, and stop the local server (port 8775) when done.

## Review Focus
1. **Learning rate 0, or a target above the starting cost.** Statuses `unreachable` / `start` must render as "not reached" / "met at start", with no NaN marker and no crash. Test in Task 2 and Task 3.
2. **All three targets in one calendar year** (e.g. Aggressive plus slider tweaks). One group, three markers, one label, and no nudged dates. Test in Task 3.
3. **A target beyond the displayed range.** Its year is still shown with "beyond displayed range", and its marker is not drawn off the plot. Test in Task 3.
4. **A Custom cadence with growth 0.** The calendar mapping stays linear and the x-domain stays finite. Test in Task 2.
5. **Rapid slider drags.** Monte Carlo (3 × 10,000 draws) has to stay responsive. Recompute only the changed tech, and cache the others. Test in Task 4 (a single-tech recompute assertion).

---

### Task 1: Scaffold the repo and vendor the code
**Files:**
- Create: `package.json` (`"type":"module"`, `"test":"node --test"`), `.nojekyll`, `.gitignore` (`tools/out/`, `.superpowers/`)
- Create: `styles.css`, `theme-ssl.css` (copies)
- Create: `src/vendor/launch/{model,cadence,montecarlo,format,chart,cards}.js`, copied from launch `src/`
- Create: `src/vendor/core/{learning,cadence,montecarlo,scale}.js` and `src/vendor/ui/{chart,cards}.js`, copied from PV `src/core`, `src/ui`
- Create: `src/vendor/tech/{pv,laser}.js`
- Create: `src/vendor/PROVENANCE.md` (source repo, path, tag and commit for each file)
- Create: `tools/cdp.mjs` (copied from PV), `docs/superpowers/{specs,plans}/` (move the approved docs in)
- Create: `CLAUDE.md` (Layout / Rules / Commands / Release, in the siblings' style)
- Test: `tests/vendor.test.js`

- [ ] `git init -b main` in `Laser SSP/space-learning-curves`. Copy the files above with `cp` (no edits). Check that the vendored `ui/chart.js` and `ui/cards.js` import only from `../core/`, and fix the relative paths only by placement, never by editing.
- [ ] Write `tests/vendor.test.js`. For each `[vendorPath, siblingPath]` pair (the vendor files plus the two CSS files), assert `readFileSync(a).equals(readFileSync(b))`. Call `t.skip('sibling repo not present')` when the sibling is missing.
- [ ] Run `npm test`. Expected: all pass.
- [ ] Commit: `chore: scaffold and vendor model code from sibling simulators`.

### Task 2: Tech adapters and the parity tests
**Files:** Create `src/adapters/{launch,pv,laser}.js`, `src/adapters/common.js`. Test `tests/adapters.test.js`, `tests/regression.test.js`.

**Interfaces (Produces):** `createLaunchModel(state)`, `createPvModel(state)`, `createLaserModel(state)` → `TechModel`, exactly as in the spec. Plus `defaultState(id)` → that tech's defaults from the vendored `DEFAULTS`, `PRESETS` and `MC_DEFAULTS`, as follows:
- **Launch:** `{lr:0.217, sd:0.05, c1:100, targetPerKg:100, payloadTonnes:100, startYear:2027, scenario:'base', cadence:{firstYear:56,growth:0.3}, maxLaunches:1024}`. The adapter defines `payloadKg = payloadTonnes * 1000` and passes it explicitly to every `costPerKg(…, payloadKg)` and `targetLaunchCost(…, payloadKg)` call. It never relies on the vendored default.
- **PV:** pv `DEFAULTS` plus `cadence: PRESETS[scenario]`.
- **Laser:** laser `DEFAULTS` plus `startingPoint` and `cadence`.

`state.scenario === 'custom'` uses `state.cadence`.

- [ ] Write `tests/regression.test.js` by promoting the parity tests from the scratchpad prototype:
  - **Launch end-of-range:** `fmt` gives `'$86.62/kg'`; `target.q === 682`; `target.label === 'late 2032'`; `probability.value === 0.5908`.
  - **PV:** `$0.752/W`, 84.4 GW, `'mid 2038'`, `0.676`.
  - **Laser:** `$3.22/W`, 261 MW, `'early 2037'`, plus `'late 2050'` and `'mid 2033'` for the other scenarios, and `0.7637`.
  - **Derived values:**
    - end index 8.662 / 10.737 / 10.737
    - target index 10 / 14.286 / 16.667
    - target D: log2(682) / 8.7204 / 8.0296
    - `endOfRange.year`: 2034.1228 / 2040.9212 / 2040.1909
- [ ] Write `tests/adapters.test.js`:
  - `qAtYear(yearAtQ(q)) ≈ q`.
  - `indexAtQ(q0) === 100`.
  - Bands are ordered at every point, and `bands().p50[0].index === 100`.
  - Launch `samples()` are all whole numbers.
  - `lr: 0` gives `target.status === 'unreachable'` and `target.year === null`.
  - A target ≥ C₀ gives `status 'start'` and `year === startYear`.
  - A Custom cadence with growth 0 gives finite years.
  - `snapshot(2035)` returns the tech-specific fields from the spec, with `cumulativeLaunches === qAtYear(2035)`.
  - **Payload:**
    - `createLaunchModel({})` matches `createLaunchModel({payloadTonnes: 100})` exactly.
    - At `payloadTonnes: 150`:
      - `costAtQ` and `indexAtQ` are unchanged from 100 t.
      - `endOfRange.cost` ($/kg) is 2/3 of the 100 t value.
      - `target.index === 15` ($15M ÷ $100M).
      - `target.q === findTargetLaunch(100, 0.217, 15).launch`, and `target.year` comes from that launch.
      - `probability.value` equals the vendored `simulateUncertainty(...targetCost: 15)`.
      - `snapshot(y).costPerKg === snapshot(y).costPerLaunchM * 1e6 / 150000`, and `payloadKg === 150000`.
      - `focusAxis(model).toActual(100) === 666.67`.
- [ ] Run, watch the tests fail, then implement.
  - Target and probability call the vendored functions exactly as each sibling's `main.js` does: Launch `findTargetLaunch(c1, lr, targetLaunchCost(perKg))`; PV and Laser `solveTarget(model, target, LIMITS.targetLimit)`.
  - Dates use `modeledDateLabel`.
  - `snapshot(year)` clamps year to ≥ startYear and computes uncertainty using the same sorted rates as `costQuantileRate` (p5 / p50 / p95).
  - Laser: `startingPoint` sets c0 and q0 from `STARTING_POINTS`.
- [ ] Run `npm test`. Expected: all pass.
- [ ] Commit: `feat: tech adapters with standalone parity tests`.

### Task 3: Composite series (pure)
**Files:** Create `src/composite/series.js`. Test `tests/series.test.js`.

**Interfaces (Produces):**
- `xDomain(models, view)` → `[x0, x1]`.
  - Calendar: `[min startYear, ceil(max endOfRange.year)]`.
  - Doublings: `[0, max log2(qMax/q0)]`.
- `seriesFor(model, view)` → `{ median: [{x, index}], bands: {p5,p25,p75,p95: [{x, index}]}, end: {x, index} }`.
- `targetPoint(model, view)` → `{ x, index, label, inRange } | null`.
- `groupTargets(points, xToPx, minGapPx)` → `[{ x, members: [id…], label }]`.
- `allTargetsReached(models)` → `{ year, label } | null`.
- `focusAxis(model)` → `{ toActual(index), ticks: [{index, label}] }`, using actual = index/100 · C₀ in display units (Launch $/kg).
- `indexTicks(min)` → the values from `[100, 50, 20, 10, 5, 2, 1, 0.5]` that are ≥ min.

- [ ] Write the tests:
  - At defaults: `xDomain(…,'calendar')` deep-equals `[2027, 2041]`, and `xDomain(…,'doublings')` deep-equals `[0, 10]`.
  - The Launch median's last x ≈ 2034.12.
  - Laser `targetPoint` in Doublings view has x ≈ 8.0296.
  - Groups:
    - Three points at the same year (e.g. 2033.1, 2033.5, 2033.9) form one group with three members, and each member keeps its own x.
    - Points 2032.9 and 2038.6 at 60 px/yr form two groups.
    - Points in different years but < minGapPx apart are grouped.
  - `allTargetsReached` at defaults gives `{label: 'mid 2038'}`, and `null` if any target is `unreachable`.
  - A target beyond range gives `inRange: false` and keeps its label.
  - `focusAxis(launch).toActual(100) === 1000` and `toActual(10) === 100`.
- [ ] Implement, run, pass.
- [ ] Commit: `feat: composite series, target grouping and focus axis`.

### Task 4: Composite chart and page shell
**Files:** Create `index.html`, `app.css`, `src/ui/composite-chart.js`, `src/main.js`, `src/ui/layout.js` (pure label placement). Test `tests/layout.test.js`, `tests/state.test.js`.

**Interfaces:**
- `renderComposite(svg, { models, view, focus, compact })`, where `compact = width < 61rem`.
- `stackLabels(items: [{y, h}], minGap)` → ys, sorted and spaced.
- `createStore(initial)` → `{ get, set(patch), recompute(changedIds) }`, which caches `TechModel`s per id.

- [ ] Write the tests:
  - `stackLabels` keeps a gap of ≥ 14 px and preserves order.
  - `store.set({techs:{pv:{lr:0.25}}})` recomputes only `pv`: the launch and laser model objects are the same references (`===`).
  - Global scenario `'aggressive'` sets all three; overriding one tech makes `scenario === 'mixed'`.
- [ ] Implement the renderer:
  - Log y-axis over `indexTicks`, label "Cost index (100 = starting cost)".
  - Calendar view: a top year axis. Reuse the vendored `ui/chart.js` `thinYearLabels` and `placeYearLabels` if they are exported; otherwise copy them into `layout.js` with a provenance comment. The bottom axis gets tick marks only.
  - Doublings view: a bottom axis with ticks 0–10, no top axis, and the coincidence note when |lr_pv − lr_laser| < 0.0005.
  - Bands and medians per series, with the opacities from the spec.
  - Hollow target markers (circle, square, diamond), milestone bands per group, and the all-targets guide (desktop label only).
  - A right-edge label gutter.
  - Focus: dim the others and draw a right axis from `focusAxis` (desktop only).
  - Measure text with `getComputedTextLength`.
- [ ] Wire `index.html`:
  - header, title and subtitle
  - the `.seg` toggles for the view (Calendar | Experience doublings) and the scenario (Conservative | Base | Aggressive)
  - legend chips that toggle focus
  - an `<svg id="composite">`
  - the SSL frame markup copied from the siblings' `index.html`, plus the theme script
- [ ] `npm test` passes. Then serve (`python3 -m http.server 8775 --bind 127.0.0.1`) and take one desktop smoke screenshot through `cdp.mjs`. Look at it.
- [ ] Commit: `feat: composite chart with calendar/doublings views and focus`.

### Task 5: Compact panels
**Files:** Create `src/ui/panels.js`. Modify `index.html`, `app.css`, `src/main.js`. Test `tests/panels.test.js`.

**Interfaces:** `panelText(model)` → `{ lr, endOfRange, from, target, targetYear, probability }`, as strings formatted with each tech's own `fmt`. Launch uses `format.js`.

- [ ] Test:
  - Launch at defaults: `endOfRange === 'End of range: $86.62/kg (2034)'`, `from === 'from $1,000/kg'`, `target === 'Target $100/kg'`, `targetYear === 'late 2032'`, `probability === '59% by launch 1,024'`.
  - PV `probability === '68% by 204.8 GW'`.
  - Laser `'76% by 1.02 GW'`.
  - `lr: 0` gives `targetYear === 'not reached'`.
- [ ] Implement:
  - Desktop: three `.acard` panels, each with a learning-rate slider (a `.paired` slider and number field, 0–50%), the panel texts, and an "Expand ▾" button with `aria-expanded`.
  - Mobile (< 61rem): single-line rows, plus one slider block for the selected tech.
  - Moving a slider updates only that tech.
- [ ] Tests pass. Commit: `feat: compact technology panels with learning-rate sliders`.

### Task 6: Expanded detail
**Files:** Create `src/ui/detail.js`. Modify `index.html`, `app.css`, `src/main.js`. Test `tests/detail.test.js`.

**Interfaces:**
- `detailConfig(id)` → `{ controls: [...], simulatorUrl }`. The URLs are:
  - `https://emhoffert.github.io/launch-learning-curve/`
  - `https://emhoffert.github.io/space-pv-learning-curve/`
  - `https://emhoffert.github.io/laser-learning-curve/`
  - each with `?theme=ssl` appended when that theme is active.
- `renderDetail(container, model, state, onChange)`.

- [ ] Test:
  - The `simulatorUrl` for each id and theme.
  - Expanding `laser` while `pv` is open leaves `expanded === 'laser'`, so only one is open.
  - `renderDetail` for Launch throws (or shows "detail uses the standalone 100 t payload") when `payloadTonnes !== 100`, because the vendored Launch chart and cards hard-code 100 t.
  - Laser starting point `'narrow'` sets c0 100 and q0 0.01, and editing c0 switches it to `'custom'`.
  - A detail scenario change on PV turns the global scenario into `'mixed'`.
- [ ] Implement:
  - Detail chart: an `<svg id="chart">`, drawn by the vendored `launch/chart.js` (Launch) or `ui/chart.js` (PV, Laser) with the same option objects each sibling's `main.js` builds. Copy the option-building code from the siblings and cite it in a comment.
  - When? and How sure? use the vendored `cards.js`.
  - Controls: scenario (Conservative / Base / Aggressive / Custom, with first-year and growth inputs for Custom), starting cost, starting experience (PV q0; Laser starting point), engineering assumptions, and the SD slider.
  - A short Model details `<details>` block, and "Open full simulator ↗" opening in a new tab with `rel="noopener"`.
  - Scope the detail container `--accent` to the tech colour and `--target` to `var(--text)`.
- [ ] Tests pass. Commit: `feat: expandable technology detail with standalone chart and controls`.

### Task 7: Mobile tooltip, economics placeholder, footer, README
**Files:** Modify `src/ui/composite-chart.js`, `index.html`, `app.css`. Create `README.md`.

- [ ] Add a tap or pointer tooltip to the composite. In Calendar view, the nearest year shows each tech's index plus its actual cost via `focusAxis().toActual`. In Doublings view, it shows D. A test in `tests/layout.test.js` checks `tooltipRows(models, year)`: Launch at its start year gives `'100 · $1,000/kg'`.
- [ ] Add the Integrated System Economics section (exact copy, no numbers), the footer disclaimer, and the README:
  - what the app is
  - parity with the siblings
  - assumptions inherited from each sibling, with links to their READMEs
  - local serve and test commands
- [ ] `npm test` passes. Commit: `feat: mobile tooltip, economics placeholder, README`.

### Task 8: Focused browser checks and local acceptance
**Files:** Create `tools/browser-check.mjs`, adapted from PV.

- [ ] Write the check script:
  - **Passes:** Standalone and SSL × 1728×1000 and 390×844.
  - **States:** default, Doublings view, PV focused, Laser expanded, and the mobile tooltip.
  - **Assertions:**
    - no `Runtime.exceptionThrown` or `console.error`
    - `scrollWidth - innerWidth <= 0`
    - no overlapping text boxes in `#composite` or `#chart`
    - every text box lies inside its SVG box
    - the first and last year labels (2027, 2041) are present in Calendar view
    - the three simulator links have the right hrefs
    - no `NaN`, `Infinity` or `undefined` in the page text
    - none of the forbidden terms (LCOE, ¢/kWh, Cost Advantage) appear
    - the pinned panel texts are present
  - Screenshots go to `tools/out/`, which is gitignored.
  - `finally` kills Chrome.
- [ ] Run `npm test` and `node tools/browser-check.mjs http://127.0.0.1:8775/`. Expected: all pass. Look at the mobile screenshots for label collisions in every changed state. Then stop the server.
- [ ] Commit: `test: focused browser acceptance checks`.
- [ ] **STOP for the user's acceptance review.** Include screenshots and test output. Do not create the GitHub repo yet.

### Task 9 (after acceptance only): Publish
- [ ] Ask before updating the `release` skill's description to include this repo.
- [ ] Create the public GitHub repo `emhoffert/space-learning-curves` and push `main`'s scaffold.
- [ ] Do the work on `feature/v1` → PR → merge.
- [ ] Enable Pages (legacy, `main`, root).
- [ ] Confirm the Pages build SHA matches the merge commit.
- [ ] Verify the live URL in both themes.
- [ ] Annotated tag `v1.0.0` ("Version 1.0.0 - Integrated learning visualization (Phase 1)"), then delete the branch. Check every git and gh exit status before the next step.
