// Display text for the headline milestone strip and the "Go deeper" cards. Pure functions: no DOM,
// and every number comes from the core model and the technology formatters.

import { solveTarget } from '../core/learning.js';
import { LIMITS, SCENARIO_LABELS, fmt } from '../tech/laser.js';

const limitText = `within ${fmt.q(LIMITS.targetLimit)}`;

// e.g. "From $100/W at 1 MW · $10/W by 1.28 GW · 93.1% lower by 4.1 GW".
export function milestoneStrip({ model, qMax, finalCost, target }) {
  const t = fmt.cost(target);
  const result = solveTarget(model, target, LIMITS.targetLimit);
  let middle;
  if (result.status === 'reached') middle = `${t} by ${fmt.q(result.q)}`;
  else if (result.status === 'start') middle = `${t} met at the start`;
  else if (result.status === 'unreachable') middle = `${t} never reached at a 0% learning rate`;
  else middle = `${t} not reached ${limitText}`;
  const lower = fmt.percent(1 - finalCost / model.c0);
  return `From ${fmt.cost(model.c0)} at ${fmt.q(model.q0)} · ${middle} · ${lower} lower by ${fmt.q(qMax)}`;
}

// The When result card. `result` is a solveTarget result; `date` is the target row's modeled date.
export function whenCard({ result, target, date }) {
  const label = `When · ${fmt.cost(target)}`;
  if (result.status === 'unreachable') return { label, value: 'Unreachable', sub: 'cost never falls at 0%' };
  if (result.status === 'beyond-limit') return { label, value: 'Not reached', sub: limitText };
  const sub = result.status === 'start' ? `met at start (${fmt.q(result.q)})` : `at ${fmt.q(result.q)}`;
  return { label, value: date, sub };
}

// The How sure result card. The probability needs a target, which comes from When.
export function sureCard({ whenOn, probability, target, c0, qMax }) {
  const label = 'How sure';
  if (!whenOn) return { label, value: 'Bands on chart', sub: 'Add When? for a probability' };
  const value = target >= c0 ? '100%' : fmt.probability(probability);
  return { label, value, sub: `chance by ${fmt.q(qMax)}` };
}

export function cadenceSummary(scenario, startYear) {
  return `${SCENARIO_LABELS[scenario] ?? 'Custom'} production · from ${startYear}`;
}

// Only one editor is open at a time; selecting the open card closes it.
export function toggleOpen(current, card) {
  return current === card ? null : card;
}

export function cardState({ active, error }) {
  if (!active) return 'add';
  return error ? 'error' : 'active';
}
