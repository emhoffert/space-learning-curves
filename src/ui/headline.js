// Compact headline: the latest of the three component target years. A component milestone, not a
// system-cost result.
import { allTargetsReached } from '../composite/series.js';

export function headlineText(models) {
  const list = Object.values(models);
  const all = allTargetsReached(list);
  const label = 'All component targets reached';
  if (all) return { label, value: all.label, sub: `Latest of ${list.map((m) => `${m.label} ${m.target.label}`).join(' · ')}` };
  const missing = list.filter((m) => m.target.year === null);
  const reached = list.filter((m) => m.target.year !== null);
  return {
    label,
    value: 'Not reached',
    sub: [...missing.map((m) => `${m.label} target not reached`), ...reached.map((m) => `${m.label} ${m.target.label}`)].join(' · '),
  };
}
