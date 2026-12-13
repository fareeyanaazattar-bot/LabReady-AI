import { describe, expect, it } from "../support/harness";
import { equivalentResistance } from "../../lib/calc/circuits";
import {
  CALCULATORS,
  DEFAULT_CALCULATOR_ID,
  getCalculator,
} from "../../lib/calc/registry";
import type { CalcOutcome } from "../../lib/calc/types";

/** Read one output by symbol, so a failure names the quantity that went missing. */
function value(outcome: CalcOutcome, symbol: string): number {
  if (!outcome.ok) {
    throw new Error(`expected a result, got errors: ${outcome.errors.join(" | ")}`);
  }
  const found = outcome.outputs.find((output) => output.symbol === symbol);
  if (!found) throw new Error(`no output for ${symbol}`);
  return found.value;
}

describe("calculator registry", () => {
  it("has unique ids", () => {
    const ids = CALCULATORS.map((calculator) => calculator.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("exposes six working calculators", () => {
    expect(CALCULATORS).toHaveLength(6);
  });

  it("gives every calculator a name, summary and at least one field", () => {
    for (const calculator of CALCULATORS) {
      expect(calculator.name.length).toBeGreaterThan(0);
      expect(calculator.summary.length).toBeGreaterThan(0);
      expect(calculator.fields.length).toBeGreaterThan(0);
    }
  });

  it("offers at least one unit on every field, all with a positive scale", () => {
    for (const calculator of CALCULATORS) {
      for (const field of calculator.fields) {
        expect(field.units.length).toBeGreaterThan(0);
        for (const unit of field.units) {
          expect(unit.scale).toBeGreaterThan(0);
          expect(unit.label.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("defaults to the first calculator for an unknown id", () => {
    expect(getCalculator("does-not-exist").id).toBe(DEFAULT_CALCULATOR_ID);
  });

  it("returns the matching calculator for a known id", () => {
    expect(getCalculator("rc-timing").id).toBe("rc-timing");
  });

  it("fails gracefully instead of throwing when every field is blank", () => {
    for (const calculator of CALCULATORS) {
      const blank = Object.fromEntries(
        calculator.fields.map((field) => [field.key, null]),
      );
      const options = calculator.select
        ? { [calculator.select.key]: calculator.select.defaultValue }
        : {};
      const outcome = calculator.solve(blank, options);

      expect(outcome.ok).toBe(false);
      if (outcome.ok) continue;
      expect(outcome.errors.length).toBeGreaterThan(0);
      expect(outcome.errors[0].length).toBeGreaterThan(0);
    }
  });

  it("solves a realistic case through the generic UI entry point", () => {
    const ohm = getCalculator("ohms-law");
    const outcome = ohm.solve(
      { voltage: 12, current: null, resistance: 24, power: null },
      {},
    );
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.outputs.find((output) => output.symbol === "I")?.value).toBeCloseTo(
      0.5,
      12,
    );
  });

  it("routes the series/parallel toggle through to the engine", () => {
    const network = getCalculator("resistor-network");
    const values = { r1: 100, r2: 100, r3: null, r4: null, r5: null };

    const series = network.solve(values, { mode: "series" });
    const parallel = network.solve(values, { mode: "parallel" });

    if (!series.ok || !parallel.ok) throw new Error("expected both to succeed");
    expect(series.outputs[0].value).toBe(200);
    expect(parallel.outputs[0].value).toBe(50);
  });
});

/**
 * Regression — Phase 1.1 defect: R₂ was required.
 *
 * A network of R₁ and R₃ with R₂ left empty is a perfectly ordinary question,
 * and the engine already handled a sparse list; only the field declaration
 * blocked it. These tests drive the same entry point the interface uses, so a
 * required flag reappearing on R₂ fails here.
 */

const network = () => getCalculator("resistor-network");
function solveNetwork(
  values: Record<string, number | null>,
  mode: "series" | "parallel",
): CalcOutcome {
  return network().solve(values, { mode });
}

describe("resistor network — a blank middle resistor", () => {
  it("declares R₂ optional and keeps R₁ required", () => {
    const fields = network().fields;
    const r1 = fields.find((field) => field.key === "r1");
    const r2 = fields.find((field) => field.key === "r2");
    const r3 = fields.find((field) => field.key === "r3");

    expect(r1?.required).toBe(true);
    expect(r2?.required).toBe(undefined);
    expect(r3?.required).toBe(undefined);
  });

  it("computes R₁ + R₂", () => {
    const series = solveNetwork({ r1: 100, r2: 220, r3: null, r4: null, r5: null }, "series");
    const parallel = solveNetwork({ r1: 100, r2: 220, r3: null, r4: null, r5: null }, "parallel");

    expect(value(series, "R_eq")).toBe(320);
    expect(value(series, "n")).toBe(2);
    expect(value(parallel, "R_eq")).toBeCloseTo(68.75, 9);
  });

  it("computes R₁ + R₃ when R₂ is omitted", () => {
    const series = solveNetwork({ r1: 100, r2: null, r3: 470, r4: null, r5: null }, "series");
    const parallel = solveNetwork({ r1: 100, r2: null, r3: 470, r4: null, r5: null }, "parallel");

    // 100 + 470, not 100 + 0 + 470 with a zero slipped in for the gap.
    expect(value(series, "R_eq")).toBe(570);
    expect(value(series, "n")).toBe(2);
    expect(value(parallel, "R_eq")).toBeCloseTo(82.4561, 3);
  });

  it("computes R₁ + R₂ + R₃", () => {
    const series = solveNetwork({ r1: 100, r2: 220, r3: 470, r4: null, r5: null }, "series");
    const parallel = solveNetwork({ r1: 100, r2: 220, r3: 470, r4: null, r5: null }, "parallel");

    expect(value(series, "R_eq")).toBe(790);
    expect(value(series, "n")).toBe(3);
    expect(value(parallel, "R_eq")).toBeCloseTo(59.98, 2);
  });

  it("keeps an omitted resistor out of the arithmetic rather than reading it as 0 Ω", () => {
    // A zero in a parallel network would short the answer to 0 Ω, so this is
    // the assertion that would catch a blank being coerced to a number.
    const withGap = solveNetwork({ r1: 100, r2: null, r3: 470, r4: null, r5: null }, "parallel");
    expect(value(withGap, "R_eq")).toBeGreaterThan(82);

    const withZero = equivalentResistance({ resistances: [100, 0, 470], mode: "parallel" });
    expect(withZero.ok).toBe(false);
  });

  it("refuses a single resistor with a message that says why", () => {
    const only = solveNetwork({ r1: 100, r2: null, r3: null, r4: null, r5: null }, "series");
    expect(only.ok).toBe(false);
    if (only.ok) return;
    expect(only.errors[0]).toMatch(/at least two resistors/i);
  });

  it("refuses a blank network", () => {
    const empty = solveNetwork({ r1: null, r2: null, r3: null, r4: null, r5: null }, "series");
    expect(empty.ok).toBe(false);
  });
});
