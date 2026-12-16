// Wright's Law learning curve over continuous cumulative production. Pure functions: no DOM and
// no units, so any technology can use it (Space PV: cost in $/W, production in MW).
//
//   b    = log2(1 - LR)
//   C(Q) = C0 * (Q / Q0)^b     for Q >= Q0
//
// Q0 is the cumulative experience the curve starts from, and C0 the cost there.

export function exponent(lr) {
  if (!Number.isFinite(lr) || lr < 0 || lr >= 1) {
    throw new RangeError(`Learning rate must be in [0, 1), got ${lr}`);
  }
  return Math.log2(1 - lr);
}

function checkModel({ c0, q0 }) {
  if (!Number.isFinite(c0) || c0 <= 0) throw new RangeError(`Starting cost must be > 0, got ${c0}`);
  if (!Number.isFinite(q0) || q0 <= 0) throw new RangeError(`Starting production must be > 0, got ${q0}`);
}

export function costAt(q, model) {
  checkModel(model);
  const { c0, q0, lr } = model;
  if (!Number.isFinite(q) || q < q0 * (1 - 1e-12)) {
    throw new RangeError(`Production must be >= the starting production ${q0}, got ${q}`);
  }
  return c0 * (q / q0) ** exponent(lr);
}

// Where the curve first reaches `target`. Returns
//   { status: 'start', q: q0 }          target at or above the starting cost
//   { status: 'reached', q }            crossing found (closed form)
//   { status: 'unreachable', q: null }  learning rate 0 and target below the flat cost
//   { status: 'beyond-limit', q: null } crossing past `limit`
export function solveTarget(model, target, limit = 1e9) {
  checkModel(model);
  if (!Number.isFinite(target) || target <= 0) throw new RangeError(`Target must be > 0, got ${target}`);
  const { c0, q0, lr } = model;
  const b = exponent(lr);
  if (target >= c0) return { status: 'start', q: q0 };
  if (b === 0) return { status: 'unreachable', q: null };
  const q = q0 * (target / c0) ** (1 / b);
  if (!Number.isFinite(q) || q > limit) return { status: 'beyond-limit', q: null };
  return { status: 'reached', q };
}

// Modeled cost above target: the integral of (C(Q) - target) dQ from q0 to qStar. With cost in
// $/W and production in MW the result is in $M. Cost is above target on the whole interval, so
// no max() is needed. Not an estimate of an economically optimal subsidy.
export function costAboveTarget(model, target, qStar) {
  checkModel(model);
  const { c0, q0, lr } = model;
  if (!(qStar > q0)) return 0;
  const b = exponent(lr);
  const area = Math.abs(b + 1) < 1e-12
    ? c0 * q0 * Math.log(qStar / q0)
    : (c0 * q0 / (b + 1)) * ((qStar / q0) ** (b + 1) - 1);
  return area - target * (qStar - q0);
}

// Production points for drawing the curve: log-spaced over [q0, qMax], always including q0,
// qMax and every doubling q0 * 2^k, sorted and without duplicates.
export function sampleQs(q0, qMax, n = 200) {
  if (!(q0 > 0) || !(qMax >= q0)) throw new RangeError(`Need 0 < q0 <= qMax, got ${q0}, ${qMax}`);
  // Exact points first; log-spaced points that land within a hair of one are dropped, so the
  // doubling points keep their exact values.
  const exact = [q0, qMax];
  for (let q = q0 * 2; q < qMax; q *= 2) exact.push(q);
  const close = (a, b) => Math.abs(a - b) <= Math.max(a, b) * 1e-9;
  const span = Math.log(qMax / q0);
  const spaced = [];
  for (let i = 1; i < n; i++) {
    const q = q0 * Math.exp((span * i) / n);
    if (!exact.some((e) => close(e, q))) spaced.push(q);
  }
  return [...new Set([...exact, ...spaced])].sort((a, b) => a - b);
}
