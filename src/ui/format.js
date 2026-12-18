// Display formatters per technology, built only from each sibling's own vendored formatters so
// numbers read exactly as they do in the standalone apps.
import { formatCostPerKg, formatProbability } from '../vendor/launch/format.js';
import { fmt as pvFmt } from '../vendor/pv/tech/pv.js';
import { fmt as laserFmt } from '../vendor/laser/tech/laser.js';

const count = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
// Launch's formatter drops a trailing zero ($87.5/kg); dashboard labels show cents for fractional
// values from $1 to $100/kg ($87.50/kg) and use Launch's formatter otherwise.
const launchCost = (v) => (v >= 1 && v < 100 && !Number.isInteger(v) ? `$${v.toFixed(2)}/kg` : formatCostPerKg(v));
// Same for Space PV ($1.5/W -> $1.50/W); values below $1/W keep Space PV's own formatter ($0.752/W).
const pvCost = (v) => (v >= 1 && v < 100 && !Number.isInteger(v) ? `$${v.toFixed(2)}/W` : pvFmt.cost(v));

export const TECH_FMT = Object.freeze({
  launch: {
    cost: launchCost,
    axis: (v) => formatCostPerKg(v).replace('/kg', ''),
    axisUnit: '$/kg',
    q: (n) => `launch ${count.format(Math.round(n))}`,
    probability: formatProbability,
  },
  pv: {
    cost: pvCost,
    axis: (v) => pvFmt.cost(v).replace('/W', ''),
    axisUnit: '$/W',
    q: (mw) => pvFmt.q(mw),
    probability: pvFmt.probability,
  },
  laser: {
    cost: (v) => `${laserFmt.cost(v)} optical`,
    axis: (v) => laserFmt.cost(v).replace('/W', ''),
    axisUnit: '$/W optical',
    q: (mw) => laserFmt.q(mw),
    probability: laserFmt.probability,
  },
});

export const SHAPES = Object.freeze({ launch: 'circle', pv: 'square', laser: 'diamond' });
