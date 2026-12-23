# Space Power Cost Learning

Repository: `space-learning-curves`.

Browser-only dashboard that compares the modeled cost learning of three space-power components on one chart:

- **Launch**: $/kg to orbit ([standalone simulator](https://emhoffert.github.io/launch-learning-curve/))
- **Space PV**: $/W electrical ([standalone simulator](https://emhoffert.github.io/space-pv-learning-curve/))
- **Laser transmitter**: $/W optical ([standalone simulator](https://emhoffert.github.io/laser-learning-curve/))

Each curve is a normalized cost index, 100 × C / C₀, starting at 100 at that technology's own starting cost. The horizontal axis is either the modeled **Year** or **Production doublings** (doublings of each technology's own cumulative production). Each technology shows its cost threshold, modeled milestone year, Monte Carlo uncertainty bands and **How likely** it is to reach the threshold. You can focus one technology, change its learning rate and **production rate** (Low / Medium / High), or expand its full standalone-style analysis.

**Wright's Model.** Cost falls by a fixed fraction, the learning rate, every time cumulative production doubles. It is an empirical relationship between cumulative production and cost, not a physical law (the code and equations are unchanged; only the user-facing name differs from "Wright's law").

**Terminology (v1.1.1).** Low / Medium / High production rates are exactly the existing Conservative / Base / Aggressive scenarios (internal ids unchanged). A *cost threshold* is an illustrative value; a *cost milestone* is the modeled point at which it is reached. Neither is a formal goal or forecast. *How likely* is the modeled probability of reaching the selected cost threshold within the applicable experience range, conditional on the assumed learning-rate uncertainty; it is not confidence in a particular date.

**What the numbers are not.** Modeled marginal costs, not commercial prices. Component cost milestones, not integrated system costs. Conditional model projections, not validated forecasts. Learning-rate assumptions, not demonstrated outcomes. Launch $/kg is to low Earth orbit, not other orbits.

The Stanford Sustainable Solutions Lab theme is at `?theme=ssl`. It is a prototype prepared for the lab and is not an official Stanford page.

## Same model as the standalone simulators
`src/vendor/` holds the model, chart and card code copied unchanged from the three sibling repos (see `src/vendor/PROVENANCE.md`). Thin adapters in `src/adapters/` expose one interface per technology. The tests check that:
- the vendored files are byte-identical to their sources (when the sibling repos are checked out next to this one)
- the adapters reproduce each standalone simulator's pinned default results (at each standalone's own default targets): Launch $86.62/kg with its target at launch 682 in late 2032 and a 59% probability; Space PV $0.752/W, 84.4 GW, mid 2038, 68%; Laser $3.22/W, 261 MW, early 2037, 76%

Assumptions and sources are documented in each standalone simulator's README, with every value labelled as evidence or assumption.

## Modeling notes
- **Curves end at each technology's experience range** and are never flattened or extended past it, and no end-cap marks are drawn. Space PV and Laser use their standalone 10-doubling ranges, extended where needed so every range reaches Jan 1 2041 at the selected production rate (never shortened; the cost curve and milestone dates are unchanged): Medium 211 GW and 1.5 GW optical, High 880 GW and 14 GW optical (a deep extrapolation, about 12 and 14 doublings), Low unchanged (already past 2041). End-of-range costs and How likely values therefore differ from the standalone simulators' defaults (Laser at Medium: $2.85/W optical by 1.5 GW, versus $3.22/W by 1.02 GW); the expanded views say so under "Open full simulator". Launch runs through 2041 (next section). Year ticks mark January 1, so 2041 (2041.0) is the start of 2041.
- **Laser starts in 2028**, the Laser simulator's first year of dedicated transmitter production. Starting it in 2027 would be a model change (every Laser date one year earlier, range ending early 2039), so it is unchanged; the note under the chart says so.
- **Probabilities keep the standalone meaning:** the chance of reaching the cost threshold by the end of the displayed range, conditional on the assumed learning-rate distribution. The three uncertainties are not combined.
- **Cost milestones:** Near-term (default: $100/kg, $3/W, $15/W optical, all crossing in 2030 within about six months at Medium), Stretch ($35/kg, $1.50/W, $7/W optical, the three crossings within about five months at Medium) or Custom (edit any threshold in a technology's expanded controls). One set is shown at a time. They are illustrative component thresholds, not claims of terrestrial cost advantage, and they change only the thresholds.
- **Component milestone:** the latest of the three milestone years for the selected set (mid 2030 Near-term, mid 2035 Stretch at Medium, calculated rather than fixed). It is shown only when every threshold is reached within its modeled range. It is not a system-cost result. Thresholds crossed after the 2041 horizon (for example Laser $7/W optical in late 2046 at Low) are not milestones: they get no marker or band, and the headline says "Not all selected cost milestones are reached by 2041", naming the component and giving its later date only as an extrapolation.
- **Launch Linear chart** (expanded Launch only): Log–log is the default; Linear opens on *Early launches* (1–1,024, the standalone simulator's range) with a *Full range* option. Each band is one learning rate's curve, so the range ends on its own value at launch 1,024; a threshold first reached beyond 1,024 (Stretch $35/kg at launch 13,349) is not drawn and a note says where it is.
- **On phones** the page opens on a results-first overview: a one-line purpose statement, Near-term / Stretch and Settings, the one-line result ("All three milestones by Mid 2030", with the production rate beneath), one row per technology (cost threshold and modeled date), the disclaimer and the Cost trajectories chart. Show, Horizontal axis, Production rate and Custom milestones are in the Settings sheet. Tapping a technology opens its own screen ("‹ All technologies" or the browser's Back returns): its chart first, then How likely and End of range, then learning rate, cost threshold and production rate, with advanced inputs closed. How likely says "by 2041" only where the range ends on January 1, 2041; otherwise it names the end of the production range. The phone Laser chart omits the $/kg axis (desktop keeps it); the phone Launch chart's axes read "Launch cost ($M)" and "$/kg to orbit (100 t payload)".
- **Launch payload:** the adapter takes `payloadTonnes` (default 100 t, the standalone assumption) and derives every $/kg from $/launch. There is no payload control yet. It will arrive with the standalone Launch update.
- **Phase 2:** each adapter's `snapshot(year)` returns the technology-specific values a future system-economics model will need. Integrated system economics (system cost, delivered electricity cost, cost-advantage timing) are not part of this release.

Modeled costs and dates, not forecasts.

## Launch through 2041 (provisional)

The dashboard extends Launch beyond the standalone simulator's 1,024 launches so that all three curves share the 2027–2041 timeline. The learning curve itself is unchanged: $100M ($1,000/kg at 100 t) starting marginal cost, 21.7% learning rate, Wright's Model per launch, and the same Monte Carlo method. Only the launch cadence and the length of the displayed range differ.

**Cadence rule** (`src/adapters/launch-cadence.js`). Each preset is an S-curve in the launch rate, a(t) = P / (1 + c·e^(−kt)), with a closed-form cumulative N(t) and an exact inverse. Three conditions fix it:
- 2027 launches equal the standalone first-year anchor (36 / 56 / 78, SpaceX's stated 2027 targets);
- cumulative launches by Jan 1 2041 equal the provisional totals 25,000 / 50,000 / 100,000;
- the plateau P is twice the average annual rate over 2027–2040 (total ÷ 7), so cadence levels off in the late 2030s instead of compounding to the end.

A constant growth rate (the standalone form) would need 52–61% growth every year to 2041, with over half of all launches in the last two years, and would make Conservative grow faster than the old Aggressive preset, so it was not used for the presets. Custom cadences still use the standalone constant-growth form.

Production rate labels: Low = Conservative, Medium = Base, High = Aggressive.

| Launches per year | 2027 | 2028 | 2029 | 2030 | 2031 | 2032 | 2033 | 2034 | 2035 | 2036 | 2037 | 2038 | 2039 | 2040 | Total by 2041.0 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Conservative | 36 | 72 | 144 | 280 | 525 | 924 | 1,476 | 2,096 | 2,648 | 3,046 | 3,291 | 3,428 | 3,499 | 3,535 | 25,000 |
| Base | 56 | 117 | 243 | 494 | 967 | 1,770 | 2,918 | 4,224 | 5,373 | 6,175 | 6,648 | 6,900 | 7,026 | 7,087 | 50,000 |
| Aggressive | 78 | 173 | 381 | 824 | 1,715 | 3,325 | 5,743 | 8,543 | 10,961 | 12,570 | 13,461 | 13,904 | 14,113 | 14,208 | 100,000 |

The often-quoted ambition of about 10,000 Starship launches a year by 2030 is treated as an ambitious reference, not a Base forecast: Aggressive passes 10,000 a year in 2035. The totals and the plateau rule are provisional modeling assumptions.

**Caveats.** 50,000 launches is about 15.6 doublings from launch 1, far beyond any observed launch-cost history, so late Launch costs (about $22/kg at Base by 2041) are a deep extrapolation. No cost floor is applied; propellant, ground operations and refurbishment would set a real lower bound that the model does not represent. Early growth is steep (about doubling each year from 2028 to 2031) because the 2027 anchors are small relative to the 2041 totals.

## Run locally
```
npm test
python3 -m http.server 8775 --bind 127.0.0.1   # then open http://127.0.0.1:8775/
node tools/browser-check.mjs http://127.0.0.1:8775/   # Node 24+, Google Chrome
```
No dependencies and no build step.
