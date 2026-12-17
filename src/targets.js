// Component target configurations. Targets are exploratory cost thresholds, not requirements for
// system cost advantage. Only these thresholds change between configurations: learning rates,
// starting costs, experience and production assumptions are untouched.

export const TARGET_SETS = Object.freeze({
  nearterm: Object.freeze({ launch: 60, pv: 2, laser: 10 }), // $/kg, $/W electrical, $/W optical; ~4 months apart at Base
  stretch: Object.freeze({ launch: 35, pv: 1.5, laser: 7 }), // Option A: all three cross within ~5 months at Base
});

export const TARGET_SET_LABELS = Object.freeze({ nearterm: 'Near-term', stretch: 'Stretch', custom: 'Custom' });

// The state field that holds each technology's target.
export const TARGET_KEY = Object.freeze({ launch: 'targetPerKg', pv: 'target', laser: 'target' });

export const targetsOf = (state) => Object.fromEntries(Object.entries(TARGET_KEY).map(([id, k]) => [id, state.techs[id][k]]));
