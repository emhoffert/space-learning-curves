// Laser-transmitter configuration: every laser-specific value, unit, label and formatter lives here,
// so the core math (src/core) and the chart and cards (src/ui) stay technology-neutral.
//
// Modelled component (v1): space-capable continuous-wave laser transmitter hardware, reference
// architecture 1.06–1.07 µm diode-pumped Yb fiber laser (incl. combined arrays): diode pumps, gain
// fiber/amplifier chain, beam combining, laser-internal drivers and power conditioning, and the beam
// director. Excluded: radiator/thermal rejection, power generation, spacecraft bus, propagation, receiver.
//
// Units: cost in $/W optical (manufacturing cost), cumulative production in MW optical,
// derived hardware cost in $/kg via a fixed specific mass (kg/kW optical).
//
// Assumptions (see README for evidence vs assumption labels and sources):
//   $30/W optical at 1 MW   Base starting point: the cost expected after 1 MW of effective transferred
//                           manufacturing experience (Q0), a transfer-of-learning assumption, not measured
//                           production of space power-beaming transmitters
//   10 kg/kW                specific transmitter mass, scenario assumption (NASA 2024 design ≈ 22.5 kg/kW)
//   40%                     wall-plug efficiency (NASA 2024 near-term fiber-laser assumption)

export const DEFAULTS = Object.freeze({
  lr: 0.2,
  sd: 0.05,
  c0: 30,
  q0: 1,
  doublings: 10,
  kgPerKw: 10,
  efficiency: 0.4,
  target: 5,
  startYear: 2028,
  startingPoint: 'base',
  scenario: 'base',
});

export const LIMITS = Object.freeze({
  lrMaxPercent: 50,
  sdMaxPoints: 20,
  q0Min: 0.001,
  q0Max: 1_000,
  kgPerKwMin: 0.5,
  kgPerKwMax: 200,
  efficiencyMinPercent: 5,
  efficiencyMaxPercent: 90,
  doublingsMin: 3,
  doublingsMax: 16,
  startYearMin: 2026,
  startYearMax: 2040,
  firstMin: 0.001,
  firstMax: 100_000,
  growthMaxPercent: 100,
  targetLimit: 1e9, // MW; a target crossing beyond this reads "not reached"
});

// Starting points: C0 is the cost expected after the effective transferred manufacturing
// experience Q0, so the two are set together. All are scenario assumptions; at a 20% learning rate
// they sit close to one curve through $30/W at 1 MW (which gives ≈$130/W at 0.01 MW, ≈$14/W at 10 MW).
export const STARTING_POINTS = Object.freeze({
  narrow: Object.freeze({ c0: 100, q0: 0.01 }), // narrow, space-specific experience
  base: Object.freeze({ c0: 30, q0: 1 }), // base effective transferred experience
  broad: Object.freeze({ c0: 10, q0: 10 }), // broad industrial experience
});

// Sensitivity values shown in Model details (all scenario assumptions).
export const SENSITIVITY = Object.freeze({
  c0: [100, 30, 10],
  q0: [0.01, 1, 10],
  kgPerKw: [25, 10, 3],
  efficiency: [0.35, 0.4, 0.5],
});

// Production scenarios: first-year (2028) dedicated production of space-transmitter optical capacity
// (MW optical) and annual growth (fraction). Illustrative scenarios, not forecasts: there is no
// dedicated space power-beaming transmitter production today. They move only the calendar axis and
// dates, never the cost curve.
//   conservative  demonstration-scale deployment continues; dedicated production grows slowly
//   base          a funded commercial or government space-power program scales dedicated production
//   aggressive    large-scale space-power or constellation demand drives production toward hundreds of MW
export const PRESETS = Object.freeze({
  conservative: Object.freeze({ first: 0.2, growth: 0.3 }),
  base: Object.freeze({ first: 2, growth: 0.6 }),
  aggressive: Object.freeze({ first: 10, growth: 0.7 }),
});

export const SCENARIO_LABELS = Object.freeze({
  conservative: 'Conservative',
  base: 'Base',
  aggressive: 'Aggressive',
  custom: 'Custom',
});

// $/W optical milestones for the When panel, highest first.
export const LADDER = Object.freeze([20, 15, 10, 5]);

export const qMax = (q0, doublings) => q0 * 2 ** doublings;
export const perKg = (costPerW, wPerKg) => costPerW * wPerKg;
// W optical per kg from kg per kW optical.
export const wPerKg = (kgPerKw) => 1000 / kgPerKw;
// The waste-heat bridge to the later integrated model, per kW optical at wall-plug efficiency η.
export const electricalIn = (eta) => 1 / eta;
export const wasteHeat = (eta) => 1 / eta - 1;

const twoDecimals = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const threeSignificant = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 3 });
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const launchRule = (v) => (Math.abs(v) >= 1 ? twoDecimals : threeSignificant).format(v);

// Fraction as a percentage with one decimal (from Launch): adds decimals rather than show 100.0%.
function formatPercent(fraction) {
  const percent = fraction * 100;
  let digits = 1;
  while (percent < 100 && Number(percent.toFixed(digits)) >= 100 && digits < 6) digits++;
  return `${percent.toFixed(digits)}%`;
}

// Probability as a whole percentage (from Launch); the extremes show as "<1%" and ">99%".
function formatProbability(p) {
  if (p < 0.005) return '<1%';
  if (p > 0.995) return '>99%';
  return `${Math.round(p * 100)}%`;
}

export const fmt = Object.freeze({
  cost: (perW) => `$${launchRule(perW)}/W`,
  perKg: (dollars) => `$${Math.abs(dollars) >= 100 ? whole.format(dollars) : launchRule(dollars)}/kg`,
  // Optical capacity: kW below 1 MW, MW below 1 GW, GW above; 3 significant digits.
  q: (mw) => (mw < 1 ? `${threeSignificant.format(mw * 1000)} kW` : mw < 1000 ? `${threeSignificant.format(mw)} MW` : `${threeSignificant.format(mw / 1000)} GW`),
  kw: (kw) => `${twoDecimals.format(kw)} kW`,
  money: (millions) => (Math.abs(millions) >= 1000 ? `$${threeSignificant.format(millions / 1000)}B` : `$${launchRule(millions)}M`),
  count: (n) => whole.format(n),
  percent: formatPercent,
  probability: formatProbability,
});

// Labels take the specific mass in kg/kW optical.
export const labels = Object.freeze({
  x: 'Cumulative manufactured optical capacity',
  y: 'Manufacturing cost ($/W optical)',
  y2: (kgPerKw) => `Cost per kg ($/kg, ${twoDecimals.format(kgPerKw)} kg/kW)`,
  xCalendar: (scenarioLabel) => `Modeled calendar year (${scenarioLabel})`,
  chartTitle: (kgPerKw) => `· $/W optical left · $/kg right (${twoDecimals.format(kgPerKw)} kg/kW optical)`,
});
