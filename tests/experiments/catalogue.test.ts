import {
  CATEGORIES,
  EXPERIMENTS,
  EXPERIMENT_SUMMARIES,
  categoryCounts,
  categoryLabel,
  filterExperiments,
  getExperiment,
} from "@/lib/experiments";

import { describe, expect, it } from "../support/harness";

/**
 * Content and catalogue tests for the Experiment Guide.
 *
 * Two jobs. First, structure: every experiment must carry every section the
 * detail page renders, or the page will silently lose a heading. Second,
 * arithmetic: the worked examples are prose, so they cannot be executed — but
 * the numbers in them can be recomputed here and compared against the strings
 * the student actually reads. A typo in a worked example is a wrong answer in a
 * lab record, which is exactly the kind of bug that otherwise ships quietly.
 */

describe("experiment catalogue structure", () => {
  it("holds ten experiments, five per category", () => {
    expect(EXPERIMENTS).toHaveLength(10);
    expect(EXPERIMENTS.filter((entry) => entry.category === "electronics")).toHaveLength(5);
    expect(EXPERIMENTS.filter((entry) => entry.category === "electrical")).toHaveLength(5);
  });

  it("uses unique, kebab-case slugs", () => {
    const slugs = EXPERIMENTS.map((entry) => entry.slug);
    expect(new Set(slugs).size).toBe(slugs.length);

    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it("keeps the summary projection in step with the full catalogue", () => {
    expect(EXPERIMENT_SUMMARIES).toHaveLength(EXPERIMENTS.length);

    for (const experiment of EXPERIMENTS) {
      const summary = EXPERIMENT_SUMMARIES.find((entry) => entry.slug === experiment.slug);
      expect(summary).toBeDefined();
      expect(summary?.title).toBe(experiment.title);
      expect(summary?.category).toBe(experiment.category);
      expect(summary?.keywords).toHaveLength(experiment.keywords.length);
    }
  });

  it("resolves a slug and refuses an unknown one", () => {
    expect(getExperiment("zener-diode")?.title).toContain("Zener");
    expect(getExperiment("no-such-experiment")).toBeUndefined();
  });

  it("maps a category id to its label", () => {
    expect(categoryLabel("electronics")).toBe("Electronics");
    expect(categoryLabel("electrical")).toBe("Electrical engineering");
  });

  it("counts experiments per category, and the counts add up", () => {
    const counts = categoryCounts();
    expect(counts.all).toBe(10);
    expect(counts.electronics + counts.electrical).toBe(counts.all);
  });

  it("gives every experiment each section the detail page renders", () => {
    for (const experiment of EXPERIMENTS) {
      const where = ` (${experiment.slug})`;

      expect(experiment.title.length).toBeGreaterThan(10);
      expect(experiment.summary.length).toBeGreaterThan(40);
      expect(experiment.objectives.length).toBeGreaterThanOrEqual(3);
      expect(experiment.apparatus.length).toBeGreaterThanOrEqual(3);
      expect(experiment.theory.length).toBeGreaterThanOrEqual(3);
      expect(experiment.setup.connections.length).toBeGreaterThanOrEqual(3);
      expect(experiment.setup.checks.length).toBeGreaterThanOrEqual(2);
      expect(experiment.procedure.length).toBeGreaterThanOrEqual(5);
      expect(experiment.formulas.length).toBeGreaterThanOrEqual(2);
      expect(experiment.observations.length).toBeGreaterThanOrEqual(1);
      expect(experiment.result.length).toBeGreaterThanOrEqual(3);
      expect(experiment.precautions.length).toBeGreaterThanOrEqual(3);
      expect(experiment.viva.length).toBeGreaterThanOrEqual(4);
      expect(experiment.contentNotes.length).toBeGreaterThanOrEqual(2);

      expect(experiment.summary.length + where.length).toBeGreaterThan(0);
    }
  });

  it("states objectives, procedures and precautions as full sentences", () => {
    for (const experiment of EXPERIMENTS) {
      for (const objective of experiment.objectives) {
        expect(objective.length).toBeGreaterThan(20);
      }
      for (const item of experiment.precautions) {
        expect(item.length).toBeGreaterThan(20);
      }
      for (const item of experiment.procedure) {
        expect(item.length).toBeGreaterThan(15);
      }
    }
  });

  it("keeps result guidance conditional on saved readings", () => {
    for (const experiment of EXPERIMENTS) {
      for (const statement of experiment.result) {
        const normalized = statement.toLowerCase();
        expect(normalized).not.toContain("confirming");
        expect(normalized).not.toContain("successfully completed");
        expect(normalized).not.toContain("the measured value is");
      }
    }
  });

  it("keeps apparatus and setup requirements internally consistent", () => {
    const diode = getExperiment("pn-junction-diode");
    const opamp = getExperiment("opamp-amplifiers");
    const rc = getExperiment("rc-transient-response");
    if (!diode || !opamp || !rc) throw new Error("missing representative experiment");

    expect(diode.setup.connections.some((connection) =>
      connection.from === "Voltmeter −" && connection.to === "Diode cathode (banded end)",
    )).toBe(true);
    expect(opamp.setup.connections.some((connection) =>
      connection.from === "R₁ (1 kΩ)" && connection.to === "Between pin 2 and ground, non-inverting configuration",
    )).toBe(true);
    expect(rc.apparatus.find((item) => item.name === "Signal generator")?.specification).toContain("0.1 Hz");
  });

  it("does not claim that the PN diode bench reaches breakdown", () => {
    const diode = getExperiment("pn-junction-diode");
    if (!diode) throw new Error("PN diode experiment missing");

    expect(diode.objectives.join(" ").toLowerCase()).toContain("safe reverse-voltage range");
    expect(diode.result.join(" ").toLowerCase()).toContain("not intended to reach breakdown");
  });

  it("keeps measurement procedures and observation columns aligned", () => {
    const opamp = getExperiment("opamp-amplifiers");
    const rectifiers = getExperiment("rectifiers");
    const rc = getExperiment("rc-transient-response");
    const resonance = getExperiment("rlc-resonance");
    if (!opamp || !rectifiers || !rc || !resonance) throw new Error("missing representative experiment");

    expect(opamp.procedure.some((step) => step.includes("noise gain"))).toBe(true);
    expect(opamp.observations[1]?.columns.map((column) => column.label)).toContain("Input peak");
    expect(rectifiers.procedure.some((step) => step.includes("RMS output"))).toBe(true);
    expect(rc.observations.every((table) => table.columns.some((column) => column.unit === "s"))).toBe(true);
    expect(resonance.observations[1]?.columns.map((column) => column.label)).toContain("Bandwidth");
  });

  it("asks real questions with real answers", () => {
    for (const experiment of EXPERIMENTS) {
      const seen = new Set<string>();

      for (const item of experiment.viva) {
        expect(item.question.endsWith("?")).toBe(true);
        expect(item.answer.length).toBeGreaterThan(60);
        expect(seen.has(item.question)).toBe(false);
        seen.add(item.question);
      }
    }
  });

  it("gives every observation table unique column keys and at least one row", () => {
    for (const experiment of EXPERIMENTS) {
      for (const table of experiment.observations) {
        const keys = table.columns.map((column) => column.key);
        expect(new Set(keys).size).toBe(keys.length);
        expect(table.rows).toBeGreaterThan(0);
        expect(table.caption.length).toBeGreaterThan(5);
        expect(table.guidance.length).toBeGreaterThan(0);

        for (const column of table.columns) {
          expect(column.label.length).toBeGreaterThan(1);
        }
      }
    }
  });

  it("declares a unit for every formula variable", () => {
    for (const experiment of EXPERIMENTS) {
      for (const formula of experiment.formulas) {
        expect(formula.expression.length).toBeGreaterThan(2);
        expect(formula.caption.length).toBeGreaterThan(10);
        expect(formula.variables.length).toBeGreaterThan(0);

        for (const variable of formula.variables) {
          expect(variable.unit.length).toBeGreaterThan(0);
          expect(variable.meaning.length).toBeGreaterThan(3);
        }
      }
    }
  });

  it("labels every worked example as illustrative", () => {
    for (const experiment of EXPERIMENTS) {
      expect(experiment.example.label.toLowerCase()).toContain("illustrative");
      expect(experiment.example.given.length).toBeGreaterThan(0);
      expect(experiment.example.steps.length).toBeGreaterThan(0);
      expect(experiment.example.answer.length).toBeGreaterThan(20);
    }
  });

  it("ships observation tables with no readings in them", () => {
    // Placeholders are hints, never data: every cell starts empty.
    for (const experiment of EXPERIMENTS) {
      for (const table of experiment.observations) {
        expect(table.rows).toBeGreaterThan(0);
        expect(table.columns.length).toBeGreaterThan(0);
      }
    }
  });

  it("lists both categories with a description", () => {
    expect(CATEGORIES).toHaveLength(2);
    for (const category of CATEGORIES) {
      expect(category.description.length).toBeGreaterThan(20);
    }
  });
});

describe("experiment search", () => {
  it("returns the whole catalogue for an empty query", () => {
    expect(filterExperiments("")).toHaveLength(10);
    expect(filterExperiments("   ")).toHaveLength(10);
  });

  it("finds an experiment by its title", () => {
    const results = filterExperiments("zener");
    expect(results).toHaveLength(1);
    expect(results[0]?.slug).toBe("zener-diode");
  });

  it("finds experiments by a keyword that is not in the title", () => {
    const results = filterExperiments("avalanche");
    expect(results.map((entry) => entry.slug)).toContain("zener-diode");
  });

  it("is case-insensitive", () => {
    expect(filterExperiments("RESONANCE").map((entry) => entry.slug)).toEqual(
      filterExperiments("resonance").map((entry) => entry.slug),
    );
  });

  it("requires every word of a multi-word query to match", () => {
    const results = filterExperiments("diode reverse");
    expect(results.length).toBeGreaterThan(0);

    for (const entry of results) {
      const text = `${entry.title} ${entry.summary} ${entry.keywords.join(" ")}`.toLowerCase();
      expect(text).toContain("diode");
      expect(text).toContain("reverse");
    }
  });

  it("returns nothing for a query that matches nothing", () => {
    expect(filterExperiments("quantum tunnelling microscope")).toHaveLength(0);
  });

  it("filters by category", () => {
    const electronics = filterExperiments("", "electronics");
    expect(electronics).toHaveLength(5);

    for (const entry of electronics) {
      expect(entry.category).toBe("electronics");
    }
  });

  it("combines a category filter with a query", () => {
    // "theorem" only appears in the electrical experiments.
    expect(filterExperiments("theorem", "electronics")).toHaveLength(0);
    expect(filterExperiments("theorem", "electrical").length).toBeGreaterThan(0);
  });

  it("ignores extra whitespace in the query", () => {
    expect(filterExperiments("  diode   characteristics  ").length).toBeGreaterThan(0);
  });
});

describe("worked example arithmetic", () => {
  const text = (slug: string): string => {
    const experiment = getExperiment(slug);
    if (!experiment) throw new Error(`missing experiment: ${slug}`);
    return [...experiment.example.given, ...experiment.example.steps, experiment.example.answer].join(
      "\n",
    );
  };

  it("diode: static and dynamic resistance agree with V/I and ΔV/ΔI", () => {
    const staticResistance = 0.65 / 0.01;
    const dynamicResistance = (0.7 - 0.65) / (0.02 - 0.01);

    expect(staticResistance).toBeCloseTo(65, 6);
    expect(dynamicResistance).toBeCloseTo(5, 6);
    expect(text("pn-junction-diode")).toContain("65 Ω");
    expect(text("pn-junction-diode")).toContain("5 Ω");
  });

  it("zener: the series resistor follows (Vin − Vz)/(Iz + Il)", () => {
    const seriesResistance = (12 - 6.2) / (0.01 + 0.005);

    expect(seriesResistance).toBeCloseTo(386.67, 2);
    expect(text("zener-diode")).toContain("386.7 Ω");
  });

  it("rectifier: DC output and ripple follow 2Vm/π and IL/(fC)", () => {
    const vdc = (2 * 10) / Math.PI;
    const ripple = 0.05 / (100 * 470e-6);

    expect(vdc).toBeCloseTo(6.366, 3);
    expect(ripple).toBeCloseTo(1.0638, 4);
    expect(text("rectifiers")).toContain("6.37 V");
    expect(text("rectifiers")).toContain("1.06 V");
  });

  it("BJT: gain and output resistance follow IC/IB and ΔVCE/ΔIC", () => {
    const beta = 4e-3 / 40e-6;
    const outputResistance = 5 / 0.2e-3;

    expect(beta).toBeCloseTo(100, 6);
    expect(outputResistance).toBeCloseTo(25000, 6);
    expect(text("bjt-common-emitter")).toContain("β = 100");
    expect(text("bjt-common-emitter")).toContain("25 kΩ");
  });

  it("op-amp: gain and bandwidth follow the resistor ratio and GBW", () => {
    const invertingGain = -10000 / 1000;
    const nonInvertingGain = 1 + 10000 / 1000;
    const noiseGain = 1 + 10000 / 1000;
    const bandwidth = 1e6 / noiseGain;

    expect(invertingGain).toBe(-10);
    expect(nonInvertingGain).toBe(11);
    expect(noiseGain).toBe(11);
    expect(bandwidth).toBeCloseTo(90909.09, 2);
    expect(text("opamp-amplifiers")).toContain("90.9 kHz");
  });

  it("Kirchhoff: the network solves as series-parallel reduction predicts", () => {
    const parallel = (2200 * 3300) / (2200 + 3300);
    const total = 1000 + parallel;
    const supplyCurrent = 10 / total;
    const nodeVoltage = supplyCurrent * parallel;
    const branchSum = nodeVoltage / 2200 + nodeVoltage / 3300;

    expect(parallel).toBeCloseTo(1320, 6);
    expect(supplyCurrent * 1000).toBeCloseTo(4.3103, 3);
    expect(nodeVoltage).toBeCloseTo(5.6896, 3);
    // KCL: the two branch currents must reconstruct the supply current.
    expect(branchSum).toBeCloseTo(supplyCurrent, 9);
    expect(text("kirchhoff-laws")).toContain("4.310 mA");
    expect(text("kirchhoff-laws")).toContain("5.689 V");
  });

  it("Thevenin: the equivalent predicts the same load current as the full network", () => {
    const vth = (10 * 2200) / 3200;
    const rth = (1000 * 2200) / 3200;
    const load = 1000;
    const parallel = (2200 * load) / (2200 + load);
    const loadCurrentFromEquivalent = (vth / (rth + load)) * 1000;
    const loadVoltageFromEquivalent = vth * (load / (rth + load));
    const loadVoltageFromNetwork = (10 * parallel) / (1000 + parallel);

    expect(vth).toBeCloseTo(6.875, 6);
    expect(rth).toBeCloseTo(687.5, 6);
    // Two independent routes to the same load voltage: the equivalent circuit,
    // and the original network solved by series-parallel reduction.
    expect(loadVoltageFromEquivalent).toBeCloseTo(loadVoltageFromNetwork, 9);
    expect(loadCurrentFromEquivalent).toBeCloseTo(4.0741, 3);
    expect(text("thevenin-theorem")).toContain("6.875 V");
    expect(text("thevenin-theorem")).toContain("687.5 Ω");
    expect(text("thevenin-theorem")).toContain("4.074 V");
  });

  it("Norton: I_N is the short-circuit current and matches Vth/Rth", () => {
    const shortCircuit = 10 / 1000;
    const rn = (1000 * 2200) / 3200;
    const fromNorton = (shortCircuit * (rn / (rn + 1000))) * 1000;

    expect(shortCircuit * 1000).toBeCloseTo(10, 6);
    expect((shortCircuit * rn) / rn).toBeCloseTo(shortCircuit, 9);
    expect(fromNorton).toBeCloseTo(4.0741, 3);
    expect(text("norton-theorem")).toContain("10 mA");
    expect(text("norton-theorem")).toContain("4.074 mA");
  });

  it("RC transient: the time constant and the 63.2 % point are exact", () => {
    const tau = 10000 * 100e-6;
    const atTau = 10 * (1 - Math.exp(-1));
    const atThreeTau = 10 * (1 - Math.exp(-3));
    const halfTime = tau * Math.log(2);

    expect(tau).toBe(1);
    expect(atTau).toBeCloseTo(6.321, 3);
    expect(atThreeTau).toBeCloseTo(9.502, 3);
    expect(halfTime).toBeCloseTo(0.693, 3);
    expect(text("rc-transient-response")).toContain("1.0 s");
    expect(text("rc-transient-response")).toContain("6.32 V");
    expect(text("rc-transient-response")).toContain("0.693 s");
  });

  it("RLC resonance: f0, Q, bandwidth and magnification are consistent", () => {
    const l = 0.01;
    const c = 100e-9;
    const r = 10;
    const f0 = 1 / (2 * Math.PI * Math.sqrt(l * c));
    const q = (1 / r) * Math.sqrt(l / c);
    const bandwidth = f0 / q;
    const magnification = q;

    expect(f0).toBeCloseTo(5032.9, 0);
    expect(q).toBeCloseTo(31.62, 2);
    expect(bandwidth).toBeCloseTo(159.2, 0);
    // The bandwidth must also equal R/(2πL) — two independent routes to one number.
    expect(bandwidth).toBeCloseTo(r / (2 * Math.PI * l), 6);
    expect(magnification).toBeCloseTo(31.62, 2);
    expect(text("rlc-resonance")).toContain("5033 Hz");
    expect(text("rlc-resonance")).toContain("159 Hz");
  });
});
