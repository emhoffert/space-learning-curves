# Space Learning Curves (Phase 1): Design

Status: approved 2026-12-16 · 2026-12-16 · Moves to `space-learning-curves/docs/superpowers/specs/` once approved.

## Intent
Fourth member of the learning-simulator family. It answers one question: *how do Launch, Space PV and Laser costs fall over time, when does each reach its target, and how sure are we?* Phase 1 covers integrated learning visualisation only. It is a clean foundation for the Phase 2 system-cost model.

**Non-goals:** system CAPEX, LCOE, ¢/kWh, $/kW delivered, Cost Advantage Year, combined probabilities, a shared library across repos, iframes, and any change to the three existing repos.

**Anti-goals:**
- Numbers that differ from the standalone apps at the same inputs.
- Any implied universal mapping from doublings to calendar year.
- Implied Stanford affiliation.

## Findings that shaped the design
- **Parity test passed** (throwaway prototype). Adapters calling the existing model code reproduce every pinned standalone value:
  - Launch: $86.62/kg, launch 682, late 2032, 0.5908.
  - PV: $0.752/W, 84.4 GW, mid 2038, 0.676.
  - Laser: $3.22/W, 261 MW, early 2037 / late 2050 / mid 2033, 0.7637.
- **Launch is discrete** (n ≥ 1, Q₀ = launch 1), so D = log₂ n is exact. Its cadence `launchTime(n)` equals core `timeAt(n, …, q0 = 1)`, so one calendar formula serves all three.
- **Default spans (Base):**

  | Tech | Starts | Target | End of 10 doublings |
  |---|---|---|---|
  | Launch | 2027 | 2032.9 | 2034.1 |
  | PV | 2027 | 2038.6 | 2040.9 |
  | Laser | 2028 | 2037.3 | 2040.2 |

- **Default target indices:** Launch 10, PV 14.3, Laser 16.7.
- **PV and Laser coincide in Doublings view.** Both default to LR 20%, so their index curves are the same line there. Only the target markers differ.
- **Every standalone's headline cost and probability are measured at the end of its range** (launch 1,024 / 204.8 GW / 1.02 GW), not "today" and not by a calendar year.
- **Shared code:** `styles.css` is byte-identical across the family; `theme-ssl.css` too. Charts are hand-rolled SVG. `tools/cdp.mjs` is a dependency-free headless-Chrome driver.

## Approach
| Option | Trade-off | Verdict |
|---|---|---|
| **A. Vendor the model code verbatim, thin adapters** (chosen) | Parity by construction. A test `cmp`s each vendored file against its sibling repo. Duplicates ~600 lines. | ✔ The family already copies code this way (PV spec rejected a shared package) |
| B. Re-implement the math in one generic module | Cleaner, but creates a fourth copy that can drift. Parity rests only on tests. | ✘ |
| C. Shared npm/git package used by all four | Touches the three existing repos | ✘ Out of scope by directive |

## Architecture
```
space-learning-curves/
  index.html  styles.css (= Launch, byte-identical)  theme-ssl.css (= PV, byte-identical)  app.css (new; composite + SSL tweaks scoped :root[data-theme='ssl'])
  src/vendor/launch/{model,cadence,montecarlo,format,chart,cards}.js   ← Launch v1.6.0 verbatim
  src/vendor/core/{learning,cadence,montecarlo,scale}.js               ← PV v1.0.2 (= Laser) verbatim
  src/vendor/tech/{pv,laser}.js  src/vendor/ui/{chart,cards}.js        ← PV / Laser verbatim
  src/vendor/PROVENANCE.md
  src/adapters/{launch,pv,laser}.js   pure: state → TechModel
  src/composite/series.js             pure: index, calendar & doublings series, x-domain, target groups, focus axis
  src/ui/composite-chart.js           SVG renderer for the composite
  src/ui/panels.js  src/ui/detail.js  compact panels; expanded detail (uses vendored charts/cards)
  src/main.js                         state + wiring only
  tests/  tools/{cdp,browser-check}.mjs  CLAUDE.md  README.md  .nojekyll
```

**TechModel interface** (common shape, units native to each tech, Phase 2-ready):
```js
createXModel(state) → {
  id, label, color, units: { cost, q },          // Launch: '$/kg' (internally $M/launch), 'launches'
  c0, q0, qMax, startYear, scenario, cadence, lr, sd,
  costAtQ(q), indexAtQ(q), doublingsAtQ(q), yearAtQ(q), qAtYear(y),
  samples(): [{ q, year, d, index, cost }],      // the median curve at standalone sample points (Launch: whole n)
  bands(): { p5, p25, p50, p75, p95: [{ q, year, d, index }] },
  target: { value, index, status, q, d, year, label, beyondRange },
  probability: { value, atQ: qMax, atYear },     // standalone semantics: reached by end of range
  endOfRange: { q, year, cost, displayCost },
  snapshot(year) → { year, q, cost, index, scenario, uncertainty: { p5, p50, p95 }, ...tech }
}
```
Tech-specific `snapshot(year)` fields:
- **Launch:** `costPerLaunchM`, `costPerKg`, `payloadKg`, `cumulativeLaunches`.
- **PV:** `costPerW`, `wPerKg`, `cumulativeMW`.
- **Laser:** `costPerWOptical`, `kgPerKwOptical`, `wallPlugEfficiency`, `effectiveCumulativeMWOptical`.

Phase 2 consumes only `snapshot()`. No economics engine is built now.

**State:**
```js
{ techs: { launch, pv, laser },        // each: the tech's own inputs, defaults from its vendored DEFAULTS
  view: 'calendar' | 'doublings',
  scenario: 'conservative' | 'base' | 'aggressive' | 'mixed',
  focus: null | id, expanded: null | id }
```
Theme comes from `?theme=ssl`, exactly as in the siblings.

## Decisions I made (please check)
1. **Calendar range.**
   - Each curve ends where its standalone range ends (10 doublings), with a small end cap. No extrapolation.
   - The x-axis runs from the earliest start year to the latest end year, in whole years (2027–2041 at Base).
   - A target beyond a curve's range keeps the standalone "beyond displayed range" wording.
2. **Scenarios.**
   - One global Conservative | Base | Aggressive control above the chart sets all three.
   - The expanded detail can override one tech, including Custom. The global control then reads "Mixed".
3. **Probability** keeps standalone semantics: "68% by 204.8 GW (≈2041)". There is no "by year Y" probability (it would have no parity) and no combined probability.
4. **The "current modeled cost" field** in each compact panel shows the standalone headline, labelled honestly: "End of range: $86.62/kg (2034)", with "from $1,000/kg" beneath.
5. **Index axis is logarithmic**, with ticks at 100, 50, 20, 10, 5, 2, 1.
   - On a linear axis all three targets would sit in the bottom sixth of the plot.
   - Wright's law plots as straight lines against doublings.
   - No Linear toggle.
6. **Colours** (both themes): Launch `#2f6fdf`, Space PV `#0f766e`, Laser `#9b2f6b`.
   - The Laser burgundy leans plum so it never reads as Stanford Cardinal `#8c1515`, which stays on the frame and selected controls.
   - Target markers take their series colour, with a distinct hollow shape per tech (● ■ ◆), which also helps colour-blind readers.
7. **Bands.**
   - All three visible: p5–p95 at 0.06 opacity, p25–p75 at 0.13, median line 2 px.
   - Focused tech: standalone opacities (0.12 / 0.24) and a 3 px median. The others drop to 35% with no bands.
8. **Overlapping targets.**
   - Targets that fall in the same calendar year, or closer than one label width, share one shaded milestone band and one top-axis label ("2037 ●◆").
   - Each marker stays on its own curve, and dates are never nudged apart.
   - "All component targets reached: mid 2038" is the latest of the three crossing years. It appears only when all three cross. It is a Cardinal-ink guide, labelled on desktop.
9. **Doublings view.**
   - Bottom axis 0–10 and no calendar axis.
   - Each curve uses its own Q₀.
   - When PV and Laser learning rates are equal, a one-line note says their curves coincide.
10. **Focus.**
    - Clicking a legend chip or a panel focuses that tech. On desktop that adds a right y-axis in its real units: Launch $/kg, PV $/W, Laser $/W optical.
    - On mobile there is no right axis. Tapping the chart shows the year, each tech's index and actual cost.
11. **Expanded detail** (one at a time). It reuses the vendored standalone chart and card code:
    - the full technology chart
    - When? and How sure?
    - the scenario control: Conservative / Base / Aggressive / Custom
    - starting cost
    - starting experience (PV Q₀; the Laser Narrow/Base/Broad/Custom starting point)
    - engineering assumptions (Launch 100 t payload shown fixed; PV W/kg; Laser kg/kW and wall-plug efficiency)
    - learning-rate SD
    - a short Model details section
    - "Open full simulator ↗"

    The chart range stays fixed at the standalone default of 10 doublings, so the composite axes stay consistent. I'm not porting the range control.
12. **Detail charts.** Launch's detail uses Launch's own `chart.js`; PV and Laser use the shared PV/Laser `chart.js`. Each detail chart gets `id="chart"`, so the existing CSS applies unchanged, which is safe because only one detail is open at a time.
13. **Integrated System Economics** section: the approved one-line text only, with no numbers.
14. **Launch payload (Phase 1 preparation, added 2026-12-16).**
    - The Launch adapter takes an explicit `payloadTonnes`, default 100. The $/launch learning curve is unchanged.
    - Every Launch $/kg value comes from $/launch ÷ (payloadTonnes × 1000 kg): end-of-range and starting $/kg, the target ($/kg → $M via `targetLaunchCost(perKg, payloadKg)`), target launch and year, Monte Carlo probability, the focus right axis, the tooltip, the panel readouts and `snapshot()`.
    - The Launch index curve doesn't depend on payload, but the target index does: target $/launch ÷ C₁.
    - **No payload control in Phase 1.** The vendored Launch `chart.js`, `cards.js` and `milestoneRows` hard-code 100 t (`chart.js:82-90,152`, `cards.js:18,23`, `cadence.js:127`), so a control would make the Launch detail disagree with the composite. It will come when the standalone Launch update is re-vendored.
    - The Launch detail renders only while `payloadTonnes === 100`, an assertion in `detail.js` so a mismatch can't ship silently.
15. **Repo.**
    - Local: `Laser SSP/space-learning-curves`. Local port 8775.
    - GitHub: public `emhoffert/space-learning-curves`, created only at the deployment step, after your acceptance review.
    - Tags `vX.Y.Z`, legacy Pages build from `main`, and the "not an official Stanford page" footer.
    - Deployment will also need the `release` skill's description to cover this repo. I'll ask before touching it.

## Desktop mockup (1728 px)
```
┌───────────────────────────────────────────────────────────────────────────────────────────────┐
│ Launch, Space PV & Laser: Integrated Cost Learning                [Calendar | Exp. doublings] │
│ Modeled cost trajectories for space launch, photovoltaics and lasers, with targets and        │
│ uncertainty.          Scenario [Conservative|Base|Aggressive]   ● Launch ■ Space PV ◆ Laser   │
├───────────────────────────────────────────────────────────────────────────────────────────────┤
│      2027   2029   2031  2033   2035   2037  2039   2041        ← top x: calendar year        │
│ 100 ●━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━                      │
│  50 ░▒╲╲═══╲════════╲═════════════════════════════════════════                                 │
│  20 ░  ╲    ╲══        ╲═══╲════════◆════════════════                                         │
│  10 ░   ╲━━━●━┤          ╲══════■═══╲══════┤   Laser 16.7 → early 2037                        │
│   5 ░        end           ║Space PV 14.3 → mid 2038 ║                                         │
│     Launch 10 → late 2032  ║  All component targets reached: mid 2038                          │
│     left y: Cost index (100 = starting cost), log                  (no right axis)             │
├───────────────────────────────┬───────────────────────────────┬───────────────────────────────┤
│ ● LAUNCH                      │ ■ SPACE PV                    │ ◆ LASER                       │
│ Learning rate  ──●──── 21.7%  │ Learning rate ──●───── 20.0%  │ Learning rate ──●───── 20.0%  │
│ End of range  $86.62/kg (2034)│ End of range $0.752/W (2041)  │ End of range $3.22/W opt(2040)│
│ Target $100/kg → late 2032    │ Target $1/W → mid 2038        │ Target $5/W opt → early 2037  │
│ 59% by launch 1,024   Expand ▾│ 68% by 204.8 GW      Expand ▾ │ 76% by 1.02 GW       Expand ▾ │
├───────────────────────────────┴───────────────────────────────┴───────────────────────────────┤
│ (expanded: one tech) Space PV detail                                Open full simulator ↗      │
│ [controls: scenario, start cost, Q₀, W/kg, SD] [full PV learning chart] [When? | How sure?]    │
├───────────────────────────────────────────────────────────────────────────────────────────────┤
│ Integrated System Economics: Coming next: total system cost, delivered electricity cost and    │
│ modeled cost-advantage timing.                                                                 │
└───────────────────────────────────────────────────────────────────────────────────────────────┘
Focus (click ■ Space PV): PV bold with bands, others 35%, right y-axis "$/W" (7 … 0.07).
Doublings view: bottom x 0 1 2 … 10, no top axis, no right axis (unless focused).
```

## Mobile mockup (390 px)
```
┌──────────────────────────────────┐
│ Integrated Cost Learning         │  compact title
│ [Calendar | Doublings]           │
│ [Cons | Base | Aggr]             │
│ 2027   2031   2035   2039        │
│100 ●━━╲══╲════════               │
│ 20     ╲   ╲══◆══■═══            │  markers only, no in-chart values
│ 10      ●━┤  ║ ║                 │  coloured pips on the year axis
│ (tap chart → year, 3 indices, $) │
├──────────────────────────────────┤
│ ● Launch  21.7% · late 2032   ▸  │  tap = select (focus)
│ ■ Space PV 20% · mid 2038     ▸  │
│ ◆ Laser    20% · early 2037   ▸  │
├──────────────────────────────────┤
│ Space PV learning rate ──●── 20% │  selected tech's slider
│ $0.752/W end · $1/W mid 2038 68% │
│ [Show detail ▾]                  │  → detail chart, controls, When?/How sure?, Open full ↗
├──────────────────────────────────┤
│ Integrated System Economics …    │
│ Model details ▸                  │
└──────────────────────────────────┘
```

## Testing (summary)
- **Parity:** adapter results equal the pinned standalone values (listed above), including Laser scenario dates and Launch milestones.
- **Vendored files:** `cmp` against the sibling repos. Skipped when the siblings are absent.
- **Composite math:**
  - index = 100·C/C₀, starting at 100
  - year ↔ q round-trip
  - D = log₂(q/q₀); Launch target D = log₂ 682
  - x-domain endpoints 2027 / 2041
  - target grouping, including all three in one year
  - all-targets-reached = latest crossing year
  - bands ordered p5 ≤ p25 ≤ p50 ≤ p75 ≤ p95
  - focus axis maps index 100 to C₀
- **Behaviour:** scenario switching and learning-rate changes move only their own tech.
- **Browser checks** (`tools/browser-check.mjs`, a copy of the siblings' `cdp.mjs`):
  - 1728×1000 and 390×844, Standalone and SSL
  - states: default, Doublings view, PV focused, Laser expanded, mobile tooltip
  - checks: console errors, horizontal overflow, label overlap and clipping inside the SVG, calendar endpoints present, simulator links
