import { describe, expect, it } from "../support/harness";

import { CIRCUITS, getCircuit } from "../../lib/circuits";
import { validateCircuitTopology } from "../../lib/circuits/topology";
import { EXPERIMENTS } from "../../lib/experiments";
import {
  EXPERIMENT_CIRCUITS,
  circuitsForExperiment,
  experimentsForCircuit,
} from "../../lib/experiments/circuit-links";

/**
 * The bridge between the Experiment Guide and the Circuit Explainer.
 *
 * A link is a claim that the explainer's drawing is the arrangement the
 * experiment asks the student to build, so both ends of every link must exist.
 * Nothing here duplicates an experiment: the mapping is a slug table.
 */

describe("experiment to circuit links", () => {
  it("points only at experiments that exist", () => {
    const slugs = new Set(EXPERIMENTS.map((experiment) => experiment.slug));
    for (const experimentSlug of Object.keys(EXPERIMENT_CIRCUITS)) {
      expect(slugs).toContain(experimentSlug);
    }
  });

  it("points only at circuits that exist", () => {
    const slugs = new Set(CIRCUITS.map((circuit) => circuit.slug));
    for (const circuitSlugs of Object.values(EXPERIMENT_CIRCUITS)) {
      for (const circuitSlug of circuitSlugs) {
        expect(slugs).toContain(circuitSlug);
      }
    }
  });

  it("accounts for every guide experiment with a link or an explicit missing state", () => {
    const intentionallyUnlinked = ["bjt-common-emitter", "rlc-resonance"];
    for (const experiment of EXPERIMENTS) {
      if (experiment.circuitAnalysis) {
        if (
          experiment.slug === "thevenin-theorem" ||
          experiment.slug === "norton-theorem"
        ) {
          expect(circuitsForExperiment(experiment.slug)).toHaveLength(0);
        } else {
          expect(circuitsForExperiment(experiment.slug).length).toBeGreaterThan(0);
        }
        expect(experiment.circuitAnalysis.scenes.length).toBeGreaterThan(0);
      } else if (intentionallyUnlinked.includes(experiment.slug)) {
        expect(circuitsForExperiment(experiment.slug)).toHaveLength(0);
      } else {
        expect(circuitsForExperiment(experiment.slug).length).toBeGreaterThan(0);
      }
    }
  });

  it("leaves experiments unlinked when no exact circuit model exists", () => {
    // The BJT experiment varies both supplies; the linked explainer circuit is a
    // fixed-bias stage. RLC resonance has no matching model at all.
    expect(circuitsForExperiment("bjt-common-emitter")).toHaveLength(0);
    expect(circuitsForExperiment("rlc-resonance")).toHaveLength(0);
  });

  it("uses experiment-specific stages rather than a similar generic circuit for network laws", () => {
    for (const slug of ["kirchhoff-laws", "thevenin-theorem", "norton-theorem"]) {
      const experiment = EXPERIMENTS.find((item) => item.slug === slug);
      expect(experiment?.circuitAnalysis?.scenes.length).toBeGreaterThan(0);
    }
    expect(circuitsForExperiment("thevenin-theorem")).toHaveLength(0);
    expect(circuitsForExperiment("norton-theorem")).toHaveLength(0);
  });

  it("returns nothing for an unknown experiment", () => {
    expect(circuitsForExperiment("no-such-experiment")).toHaveLength(0);
  });

  it("reads the link in both directions", () => {
    for (const [experimentSlug, circuitSlugs] of Object.entries(EXPERIMENT_CIRCUITS)) {
      for (const circuitSlug of circuitSlugs) {
        expect(experimentsForCircuit(circuitSlug)).toContain(experimentSlug);
      }
    }
  });

  it("links a rectifier experiment to both rectifier circuits", () => {
    expect(circuitsForExperiment("rectifiers")).toContain("bridge-rectifier");
    expect(circuitsForExperiment("rectifiers")).toContain("half-wave-rectifier");
  });

  it("resolves every linked circuit through the catalogue", () => {
    for (const circuitSlugs of Object.values(EXPERIMENT_CIRCUITS)) {
      for (const circuitSlug of circuitSlugs) {
        expect(getCircuit(circuitSlug)?.slug).toBe(circuitSlug);
      }
    }
  });

  it("validates graph topology for every linked generic circuit", () => {
    const linkedSlugs = new Set(
      Object.values(EXPERIMENT_CIRCUITS).flatMap((slugs) => slugs),
    );

    for (const slug of linkedSlugs) {
      const circuit = getCircuit(slug);
      expect(circuit?.topology).toBeDefined();
      if (!circuit) throw new Error(`missing linked circuit: ${slug}`);
      expect(validateCircuitTopology(circuit)).toEqual([]);
    }
  });
});
