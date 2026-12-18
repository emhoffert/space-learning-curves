// Compact milestone headline for the selected target configuration: the latest of the three
// component target years. A component milestone, not a system-cost result.
import { allTargetsReached, horizonStatus } from '../composite/series.js';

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
  // Not all reached by 2041: name the components. A crossing after 2041 on the technology's own
  // production scenario is shown only here, labelled as an extrapolation past the shared horizon.
  const missing = list.filter((m) => horizonStatus(m) !== 'reached');
  const reached = list.filter((m) => !missing.includes(m));
  const why = (m) => (horizonStatus(m) === 'after-horizon'
    ? `${m.label} (projected ${m.target.label}, after the 2041 horizon; extrapolated)`
    : `${m.label} (not within its modeled range)`);
  return {
    eyebrow,
    label: 'Not all selected component targets are reached by 2041.',
    value: '',
    sub: `Not reached by 2041: ${missing.map(why).join(', ')}.${reached.length ? ` Reached: ${dates(reached)}.` : ''} ${NOTE}`,
  };
}
