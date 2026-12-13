/**
 * Which circuit explains which experiment.
 *
 * A link is only recorded where the Circuit Explainer's generic drawing and
 * model are the same arrangement the experiment asks the student to build.
 * Experiment-specific theorem/Kirchhoff diagrams live on their canonical
 * experiment records instead of being mapped to a merely similar generic circuit.
 *
 * The mapping lives here rather than on the experiment records so no experiment
 * is duplicated and no experiment content changes when the circuit catalogue
 * grows. `tests/experiments/circuit-links.test.ts` checks that every slug on both
 * sides still exists.
 */

export const EXPERIMENT_CIRCUITS: Readonly<Record<string, readonly string[]>> = {
  "pn-junction-diode": ["pn-junction-diode"],
  "zener-diode": ["zener-regulator"],
  rectifiers: ["bridge-rectifier", "half-wave-rectifier"],
  "opamp-amplifiers": ["inverting-amplifier", "non-inverting-amplifier"],
  "kirchhoff-laws": ["series-parallel-circuit"],
  "rc-transient-response": ["rc-charging"],
};

/** The circuits that explain an experiment, in catalogue order. */
export function circuitsForExperiment(slug: string): readonly string[] {
  return EXPERIMENT_CIRCUITS[slug] ?? [];
}

/** The experiments a circuit explains, in catalogue order. */
export function experimentsForCircuit(circuitSlug: string): readonly string[] {
  return Object.entries(EXPERIMENT_CIRCUITS)
    .filter(([, circuits]) => circuits.includes(circuitSlug))
    .map(([experimentSlug]) => experimentSlug);
}
