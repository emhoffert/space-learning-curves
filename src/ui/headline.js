// Compact milestone headline for the selected target configuration: the latest of the three
// component target years. A component milestone, not a system-cost result.
import { allTargetsReached } from '../composite/series.js';

const NAMES = { nearterm: 'near-term', stretch: 'stretch', custom: 'custom' };
const EYEBROWS = { nearterm: 'Near-term component milestone', stretch: 'Stretch component milestone', custom: 'Custom component milestone' };
const NOTE = 'Component milestone, not a system-cost result.';

export function headlineText(models, targetSet) {
  const list = Object.values(models);
  const name = NAMES[targetSet] ?? 'custom';
  const eyebrow = EYEBROWS[targetSet] ?? EYEBROWS.custom;
  const dates = (ms) => ms.map((m) => `${m.label} ${m.target.label}`).join(' · ');
  const all = allTargetsReached(list);
  if (all) {
    const lead = targetSet === 'custom'
      ? 'Latest of the three custom target dates'
      : `Latest of the Launch, Space PV and Laser ${name} target dates`;
    return { eyebrow, label: `All ${name} component targets reached`, value: all.label, sub: `${lead} (${dates(list)}). ${NOTE}` };
  }
  const outside = list.filter((m) => m.target.year === null || m.target.beyondRange);
  const inside = list.filter((m) => !outside.includes(m));
  return {
    eyebrow,
    label: 'Not all selected component targets are reached within the modeled range.',
    value: '',
    sub: `Outside the modeled range: ${outside.map((m) => m.label).join(', ')}.${inside.length ? ` ${dates(inside)}.` : ''} ${NOTE}`,
  };
}
