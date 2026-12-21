// The note under the composite chart: where each curve starts and ends, and what the year axis
// means. Pure text from the TechModels; the chart itself never extends a curve.
import { modeledDateLabel } from '../vendor/pv/core/cadence.js';
import { TECH_FMT } from './format.js';

export function chartNote(models, view, [x0, x1]) {
  const list = Object.values(models);
  if (view !== 'calendar') {
    const notes = ['Each technology is measured from its own starting cumulative production, so doublings do not map to a shared year.'];
    if (Math.abs(models.pv.lr - models.laser.lr) < 0.0005) notes.push('Space PV and Laser have the same learning rate, so their curves coincide here; only their cost thresholds differ.');
    return notes.join(' ');
  }
  const notes = [`Year ticks mark January 1: the axis runs from the start of ${x0} to the start of ${x1}.`];
  for (const m of list) {
    if (m.startYear > x0) notes.push(`${m.label} starts in ${m.startYear}, its first modeled production year.`);
  }
  // A range ending within about a day of the axis end (Launch's last whole launch before Jan 1) reaches it.
  const ended = list.filter((m) => m.endOfRange.year < x1 - 0.003);
  if (ended.length) {
    const parts = ended.map((m) => `${m.label}'s ${modeledDateLabel(m.endOfRange.year)} (${TECH_FMT[m.id].q(m.qMax)})`);
    const list2 = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
    notes.push(`Modeled ranges end at ${list2}; ${ended.length > 1 ? 'those curves stop' : 'that curve stops'} there rather than being extended.`);
  }
  return notes.join(' ');
}
