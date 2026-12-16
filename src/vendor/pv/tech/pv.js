// Space-PV configuration: every PV-specific value, unit, label and formatter lives here, so the
// core math (src/core) and the chart and cards (src/ui) stay technology-neutral.
//
// Units: cost in $/W (recurring manufacturing cost, excluding R&D and other sunk development
// costs), cumulative production in MW, derived hardware cost in $/kg via a fixed specific power.
//
// Assumptions (see README for sources):
//   $7/W at 200 MW   editable scenario assumptions, not a verified industry cost or a measured total
//   250 W/kg         module/blanket engineering assumption (not SpaceX's 250 W/m² area density)
//   0.21 MW          Space PV per AI1-equivalent satellite (SpaceX Starmind: 210 kW solar array)

export const DEFAULTS = Object.freeze({
  lr: 0.2,
  sd: 0.05,
  c0: 7,
  q0: 200,
  doublings: 10,
  specificPower: 250,
  target: 1,
  startYear: 2027,
  scenario: 'base',
});

export const LIMITS = Object.freeze({
  lrMaxPercent: 50,
  sdMaxPoints: 20,
  q0Min: 10,
  q0Max: 10_000,
  specificPowerMin: 50,
  specificPowerMax: 1_000,
  doublingsMin: 3,
  doublingsMax: 14,
  startYearMin: 2027,
  startYearMax: 2040,
  firstMin: 1,
  firstMax: 100_000,
  growthMaxPercent: 100,
  targetLimit: 1e9, // MW; a target crossing beyond this reads "not reached"
});

// Production scenarios: first-year production in MW and annual growth (fraction). They move only
// the calendar axis and dates, never the cost curve.
export const PRESETS = Object.freeze({
  conservative: Object.freeze({ first: 210, growth: 0.3 }),
  base: Object.freeze({ first: 525, growth: 0.45 }),
  aggressive: Object.freeze({ first: 1050, growth: 0.55 }),
});

export const SCENARIO_LABELS = Object.freeze({
  conservative: 'Conservative',
  base: 'Base',
  aggressive: 'Aggressive',
  custom: 'Custom',
});

export const MW_PER_SATELLITE = 0.21;

// $/W milestones for the When panel, highest first.
export const LADDER = Object.freeze([5, 3, 2, 1]);

export const qMax = (q0, doublings) => q0 * 2 ** doublings;
export const perKg = (costPerW, wPerKg) => costPerW * wPerKg;
export const satellites = (mw) => Math.round(mw / MW_PER_SATELLITE);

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
  q: (mw) => (mw < 1000 ? `${whole.format(mw)} MW` : `${threeSignificant.format(mw / 1000)} GW`),
  money: (millions) => (Math.abs(millions) >= 1000 ? `$${threeSignificant.format(millions / 1000)}B` : `$${launchRule(millions)}M`),
  count: (n) => whole.format(n),
  percent: formatPercent,
  probability: formatProbability,
});

export const labels = Object.freeze({
  x: 'Cumulative Space-PV production',
  y: 'Recurring cost ($/W)',
  y2: (wpk) => `Cost per kg ($/kg, ${whole.format(wpk)} W/kg)`,
  xCalendar: (scenarioLabel) => `Modeled calendar year (${scenarioLabel})`,
  chartTitle: (wpk) => `· $/W left · $/kg right (${whole.format(wpk)} W/kg)`,
});
