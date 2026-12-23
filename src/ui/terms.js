// User-facing terminology for the dashboard (v1.1.1). Internal identifiers keep their names
// (conservative/base/aggressive, target, calendar); only the words people read live here.

// Production rate labels. Each maps exactly to the existing scenario of the same internal id.
export const RATE_LABELS = Object.freeze({
  conservative: 'Low',
  base: 'Medium',
  aggressive: 'High',
  custom: 'Custom',
  mixed: 'Mixed',
});

export const MILESTONE_SET_LABELS = Object.freeze({ nearterm: 'Near-term', stretch: 'Stretch', custom: 'Custom' });

// Explanations shown behind the ⓘ buttons.
export const INFO = Object.freeze({
  milestones: "Illustrative cost thresholds used to explore when each technology might reach a specified cost under the model's assumptions. Not formal goals or forecasts.",
  rate: 'Production rate determines how quickly cumulative production grows. Higher production generally accelerates modeled cost reductions. It moves only the dates, never the cost curve.',
  axis: 'Year maps each technology\'s cumulative production to a modeled year at its production rate. Production doublings measures each technology from its own starting cumulative production (each doubling is twice the cumulative production) and has no shared calendar meaning.',
  trajectories: "100 represents each technology's starting modeled cost. Costs are on a log scale; bands show the uncertainty in learning rate.",
  likely: 'Modeled probability of reaching the selected cost threshold within the applicable experience range, conditional on the assumed learning-rate uncertainty.',
});
