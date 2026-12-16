// Pure label-placement helpers for the composite chart. No DOM.

// Spreads label positions (sorted ascending) so neighbours are at least minGap apart, staying
// within [lo, hi] when there is room. Returns the new positions in ascending order.
export function stackLabels(ys, minGap, [lo, hi]) {
  const out = [...ys].sort((a, b) => a - b);
  for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i], out[i - 1] + minGap);
  if (out.length && out.at(-1) > hi) {
    out[out.length - 1] = hi;
    for (let i = out.length - 2; i >= 0; i--) out[i] = Math.min(out[i], out[i + 1] - minGap);
  }
  if (out.length && out[0] < lo) {
    out[0] = lo;
    for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i], out[i - 1] + minGap);
  }
  return out;
}

// Target flags hang from their guide line at x. A flag starts at x (anchor 'start') unless that
// would cross the plot's right edge, then it ends at x (anchor 'end'). Flags that would overlap
// horizontally go on the next row. flags: [{ x, width, height }] -> [{ left, anchor, row }].
export function placeFlags(flags, plotLeft, plotRight, pad = 6) {
  const rows = [];
  return flags.map(({ x, width }) => {
    let anchor = 'start';
    let left = x + pad;
    if (left + width > plotRight) { anchor = 'end'; left = x - pad - width; }
    left = Math.max(plotLeft, left);
    const right = left + width;
    let row = rows.findIndex((spans) => spans.every(([a, b]) => right + pad <= a || left >= b + pad));
    if (row === -1) { row = rows.length; rows.push([]); }
    rows[row].push([left, right]);
    return { left, anchor, row };
  });
}

// Calendar years to label: every 1, 2 or 5 years so labels are at least minPx apart, always
// including both endpoints (dropping an interior label that would crowd the last one).
export function yearLabels(y0, y1, pxPerYear, minPx = 36) {
  const step = [1, 2, 5, 10].find((s) => s * pxPerYear >= minPx) ?? 10;
  const years = [];
  for (let y = y0; y <= y1; y += step) years.push(y);
  if (years.at(-1) !== y1) {
    if ((y1 - years.at(-1)) * pxPerYear < minPx) years.pop();
    years.push(y1);
  }
  return years;
}
