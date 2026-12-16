// Display formatters per technology, built only from each sibling's own vendored formatters so
// numbers read exactly as they do in the standalone apps.
import { formatCostPerKg, formatProbability } from '../vendor/launch/format.js';
import { fmt as pvFmt } from '../vendor/pv/tech/pv.js';
import { fmt as laserFmt } from '../vendor/laser/tech/laser.js';

const count = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export const TECH_FMT = Object.freeze({
  launch: {
    cost: (v) => formatCostPerKg(v),
    axis: (v) => formatCostPerKg(v).replace('/kg', ''),
    axisUnit: '$/kg',
    q: (n) => `launch ${count.format(Math.round(n))}`,
    probability: formatProbability,
  },
  pv: {
    cost: (v) => pvFmt.cost(v),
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
