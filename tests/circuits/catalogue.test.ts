import { describe, expect, it } from "../support/harness";

import {
  CATEGORIES,
  CIRCUITS,
  CIRCUIT_SUMMARIES,
  categoryCounts,
  filterCircuits,
  getCircuit,
} from "../../lib/circuits";
import { SOLVERS } from "../../lib/circuits/solve";

/**
 * Catalogue integrity.
 *
 * These checks are structural rather than editorial: they cannot tell whether
 * the physics prose is right, but they do guarantee that every circuit is
 * complete enough to be usable, that no control points at a solver that does
 * not exist, and that no quiz answer points outside its own options.
 */

describe("catalogue shape", () => {
  it("holds the eighteen circuits the module claims", () => {
    expect(CIRCUITS).toHaveLength(18);
  });

  it("exposes the R–2R DAC topology and waveform template", () => {
    const dac = getCircuit("r2r-ladder-dac");
    expect(dac?.topology?.terminals.map((terminal) => terminal.label)).toContain("D3..D0");
    expect(dac?.visuals.waveform?.kind).toBe("r2r-dac");
    expect(dac?.explore?.solver).toBe("r2r-dac");
  });

  it("splits six basic and twelve electronic circuits", () => {
    expect(CIRCUITS.filter((c) => c.category === "basic")).toHaveLength(6);
    expect(CIRCUITS.filter((c) => c.category === "electronic")).toHaveLength(12);
  });

  it("uses unique slugs", () => {
    const slugs = new Set(CIRCUITS.map((circuit) => circuit.slug));
    expect(slugs.size).toBe(CIRCUITS.length);
  });

  it("exposes every circuit through getCircuit", () => {
    for (const circuit of CIRCUITS) {
      expect(getCircuit(circuit.slug)?.title).toBe(circuit.title);
    }
    expect(getCircuit("no-such-circuit")).toBeUndefined();
  });

  it("projects a summary for each circuit", () => {
    expect(CIRCUIT_SUMMARIES).toHaveLength(CIRCUITS.length);
    for (const summary of CIRCUIT_SUMMARIES) {
      expect(summary.title.length).toBeGreaterThan(0);
      expect(summary.keywords.length).toBeGreaterThan(0);
    }
  });
});

describe("each circuit is complete", () => {
  for (const circuit of CIRCUITS) {
    it(`${circuit.slug} has every required section`, () => {
      expect(circuit.summary.length).toBeGreaterThan(20);
      expect(circuit.application.length).toBeGreaterThan(20);
      expect(circuit.objectives.length).toBeGreaterThanOrEqual(3);
      expect(circuit.components.length).toBeGreaterThanOrEqual(3);
      expect(circuit.working.length).toBeGreaterThanOrEqual(3);
      expect(circuit.formulas.length).toBeGreaterThanOrEqual(3);
      expect(circuit.assumptions.length).toBeGreaterThanOrEqual(2);
      expect(circuit.applications.length).toBeGreaterThanOrEqual(2);
      expect(circuit.mistakes.length).toBeGreaterThanOrEqual(3);
      expect(circuit.quiz).toHaveLength(3);
      expect(circuit.contentNotes.length).toBeGreaterThanOrEqual(1);
      expect(circuit.diagram.caption.length).toBeGreaterThan(10);
    });

    it(`${circuit.slug} has well-formed components`, () => {
      const ids = new Set(circuit.components.map((part) => part.id));
      expect(ids.size).toBe(circuit.components.length);

      for (const part of circuit.components) {
        expect(part.symbol.length).toBeGreaterThan(0);
        expect(part.name.length).toBeGreaterThan(0);
        expect(part.role.length).toBeGreaterThan(10);
        expect(part.characteristic.length).toBeGreaterThan(10);
        expect(part.here.length).toBeGreaterThan(10);
      }
    });

    if (circuit.visuals.inputOutput) {
      it(`${circuit.slug} has valid input and output annotations`, () => {
        const ids = new Set(circuit.components.map((part) => part.id));
        const { inputParts, outputParts, note } = circuit.visuals.inputOutput!;

        expect(inputParts.length).toBeGreaterThan(0);
        expect(outputParts.length).toBeGreaterThan(0);
        expect(note.length).toBeGreaterThan(20);
        for (const id of [...inputParts, ...outputParts]) {
          expect(ids).toContain(id);
        }
      });
    }

    it(`${circuit.slug} has well-formed formulas`, () => {
      for (const formula of circuit.formulas) {
        expect(formula.expression.length).toBeGreaterThan(0);
        expect(formula.caption.length).toBeGreaterThan(10);
        expect(formula.variables.length).toBeGreaterThan(0);
        for (const variable of formula.variables) {
          expect(variable.meaning.length).toBeGreaterThan(0);
          // Every variable states a unit or explicitly "—" for a dimensionless one.
          expect(variable.unit.length).toBeGreaterThan(0);
        }
      }
    });

    it(`${circuit.slug} has a valid knowledge check`, () => {
      for (const question of circuit.quiz) {
        expect(question.options.length).toBeGreaterThanOrEqual(3);
        expect(question.correctIndex).toBeGreaterThanOrEqual(0);
        expect(question.correctIndex).toBeLessThan(question.options.length);
        expect(question.explanation.length).toBeGreaterThan(20);
        // Options must be distinct, or the question has two right answers.
        expect(new Set(question.options).size).toBe(question.options.length);
      }
    });

    const explore = circuit.explore;
    if (explore) {
      it(`${circuit.slug} points its controls at a real solver`, () => {
        expect(Object.keys(SOLVERS)).toContain(explore.solver);

        for (const field of explore.fields) {
          expect(field.min).toBeLessThan(field.max);
          expect(field.step).toBeGreaterThan(0);
          expect(field.defaultValue).toBeGreaterThanOrEqual(field.min);
          expect(field.defaultValue).toBeLessThanOrEqual(field.max);
          expect(field.unit.length).toBeGreaterThan(0);
        }
      });
    }
  }
});

describe("every solver is reachable from the catalogue", () => {
  it("has no solver that no circuit uses", () => {
    const used = new Set<string>();
    for (const circuit of CIRCUITS) {
      if (circuit.explore) used.add(circuit.explore.solver);
    }

    for (const id of Object.keys(SOLVERS)) {
      expect(used).toContain(id);
    }
  });

  it("gives all eighteen circuits an interactive control", () => {
    expect(CIRCUITS.filter((circuit) => circuit.explore)).toHaveLength(18);
  });
});

describe("search and filtering", () => {
  it("returns everything for an empty query", () => {
    expect(filterCircuits("", "all")).toHaveLength(18);
  });

  it("finds the zener regulator by name", () => {
    const results = filterCircuits("zener", "all");
    expect(results.map((r) => r.slug)).toContain("zener-regulator");
  });

  it("requires every word of a multi-word query", () => {
    const results = filterCircuits("zener regulator", "all");
    expect(results).toHaveLength(1);
    expect(results[0].slug).toBe("zener-regulator");
  });

  it("matches keywords as well as titles", () => {
    // "virtual ground" is a keyword of the inverting amplifier, not its title.
    const results = filterCircuits("virtual ground", "all");
    expect(results.map((r) => r.slug)).toContain("inverting-amplifier");
  });

  it("is case insensitive", () => {
    expect(filterCircuits("OP-AMP", "all").length).toBe(
      filterCircuits("op-amp", "all").length,
    );
  });

  it("filters by category", () => {
    expect(filterCircuits("", "basic")).toHaveLength(6);
    expect(filterCircuits("", "electronic")).toHaveLength(12);
    for (const result of filterCircuits("", "electronic")) {
      expect(result.category).toBe("electronic");
    }
  });

  it("returns nothing for a query that matches no circuit", () => {
    expect(filterCircuits("quantum tunnelling", "all")).toHaveLength(0);
  });

  it("counts each category", () => {
    const counts = categoryCounts();
    expect(counts.all).toBe(18);
    expect(counts.basic).toBe(6);
    expect(counts.electronic).toBe(12);
    expect(counts.basic + counts.electronic).toBe(counts.all);
  });

  it("describes both categories", () => {
    expect(CATEGORIES).toHaveLength(2);
    for (const category of CATEGORIES) {
      expect(category.label.length).toBeGreaterThan(0);
      expect(category.description.length).toBeGreaterThan(10);
    }
  });
});
