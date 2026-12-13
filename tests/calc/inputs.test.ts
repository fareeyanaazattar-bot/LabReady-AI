import { describe, expect, it } from "../support/harness";
import { baseUnit, coerceFormValues, unitFor } from "../../lib/calc/inputs";
import { getCalculator } from "../../lib/calc/registry";

/**
 * The form-to-SI step.
 *
 * Every assertion here is about the seam the student actually touches: typing
 * "4.7" and choosing "kΩ" must reach the engine as 4700 Ω, and a blank optional
 * field must reach it as `null` rather than as a zero that silently changes the
 * answer.
 */

describe("coerceFormValues — unit conversion", () => {
  it("scales a value by the chosen unit before the engine sees it", () => {
    const spec = getCalculator("ohms-law");
    // 4.7 with "kΩ" selected (index 1 in RESISTANCE_UNITS).
    const result = coerceFormValues(
      spec,
      { voltage: "12", resistance: "4.7" },
      { resistance: 1 },
      "",
    );

    if (!result.ok) throw new Error("expected the form to be accepted");
    expect(result.values.voltage).toBe(12);
    expect(result.values.resistance).toBe(4700);
  });

  it("leaves a base-unit value untouched", () => {
    const spec = getCalculator("rc-timing");
    const result = coerceFormValues(
      spec,
      { resistance: "1000", capacitance: "1" },
      {},
      "",
    );

    if (!result.ok) throw new Error("expected the form to be accepted");
    expect(result.values.resistance).toBe(1000);
    expect(result.values.capacitance).toBe(1);
  });

  it("scales micro and nano units correctly", () => {
    const spec = getCalculator("rc-timing");
    // "µF" is index 2, "nF" is index 3 in CAPACITANCE_UNITS.
    const micro = coerceFormValues(spec, { resistance: "1", capacitance: "2.2" }, { capacitance: 2 }, "");
    const nano = coerceFormValues(spec, { resistance: "1", capacitance: "220" }, { capacitance: 3 }, "");

    if (!micro.ok || !nano.ok) throw new Error("expected both forms to be accepted");
    expect(micro.values.capacitance).toBeCloseTo(2.2e-6, 12);
    expect(nano.values.capacitance).toBeCloseTo(220e-9, 15);
  });

  it("falls back to the first unit for an unknown index", () => {
    const spec = getCalculator("ohms-law");
    expect(unitFor(spec.fields[2], { resistance: 99 }).label).toBe("Ω");
    expect(baseUnit(spec.fields[2])).toBe("Ω");
  });
});

describe("coerceFormValues — blanks and refusals", () => {
  it("passes a blank optional field through as null", () => {
    const spec = getCalculator("ohms-law");
    const result = coerceFormValues(
      spec,
      { voltage: "12", current: "", resistance: "24", power: "  " },
      {},
      "",
    );

    if (!result.ok) throw new Error("expected the form to be accepted");
    expect(result.values.current).toBeNull();
    expect(result.values.power).toBeNull();
  });

  it("names the missing required field instead of guessing a value", () => {
    const spec = getCalculator("rc-timing");
    const result = coerceFormValues(spec, { resistance: "1000" }, {}, "");

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toMatch(/capacitance/i);
  });

  it("refuses text that is not a number", () => {
    const spec = getCalculator("ohms-law");
    const result = coerceFormValues(spec, { voltage: "twelve", resistance: "24" }, {}, "");

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toMatch(/voltage/i);
    expect(result.errors[0]).toContain("twelve");
  });
});

describe("coerceFormValues — options", () => {
  it("routes the connection mode through to the engine", () => {
    const spec = getCalculator("resistor-network");
    const raw = { r1: "100", r2: "100", r3: "", r4: "", r5: "" };

    const series = coerceFormValues(spec, raw, {}, "series");
    const parallel = coerceFormValues(spec, raw, {}, "parallel");
    if (!series.ok || !parallel.ok) throw new Error("expected both forms to be accepted");

    const seriesResult = spec.solve(series.values, series.options);
    const parallelResult = spec.solve(parallel.values, parallel.options);
    if (!seriesResult.ok || !parallelResult.ok) throw new Error("expected both to solve");

    expect(seriesResult.outputs[0].value).toBe(200);
    expect(parallelResult.outputs[0].value).toBe(50);
  });

  it("sends no options to a calculator that declares no select", () => {
    const spec = getCalculator("ohms-law");
    const result = coerceFormValues(spec, { voltage: "12", resistance: "24" }, {}, "");

    if (!result.ok) throw new Error("expected the form to be accepted");
    expect(Object.keys(result.options)).toHaveLength(0);
  });
});

/**
 * Regression — Phase 1.1 defect: R₂ was required, so R₁ + R₃ was refused.
 *
 * The engine always accepted a sparse list; the field declaration blocked the
 * form before it got there. These assertions sit on the seam that changed.
 */

describe("coerceFormValues — a blank middle resistor", () => {
  it("accepts R₁ and R₃ with R₂ left empty", () => {
    const spec = getCalculator("resistor-network");
    const result = coerceFormValues(
      spec,
      { r1: "100", r2: "", r3: "470" },
      {},
      "series",
    );

    if (!result.ok) throw new Error(`expected the form to be accepted: ${result.errors[0]}`);
    expect(result.values.r2).toBeNull();
    expect(result.values.r3).toBe(470);

    const outcome = spec.solve(result.values, result.options);
    if (!outcome.ok) throw new Error("expected the network to solve");
    expect(outcome.outputs[0].value).toBe(570);
  });

  it("still names R₁ when the required resistor is blank", () => {
    const spec = getCalculator("resistor-network");
    const result = coerceFormValues(
      spec,
      { r1: "", r2: "220", r3: "470" },
      {},
      "series",
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toMatch(/resistor 1/i);
    // R₂ must not be listed as missing any more.
    expect(result.errors[0]).not.toMatch(/resistor 2/i);
  });

  it("rejects text in an optional resistor instead of silently ignoring it", () => {
    const spec = getCalculator("resistor-network");
    const result = coerceFormValues(
      spec,
      { r1: "100", r2: "two hundred", r3: "470" },
      {},
      "series",
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toMatch(/resistor 2/i);
    expect(result.errors[0]).toContain("two hundred");
  });

  it("refuses a single resistor at the engine rather than returning a number", () => {
    const spec = getCalculator("resistor-network");
    const result = coerceFormValues(spec, { r1: "100" }, {}, "series");

    if (!result.ok) throw new Error("the form should be accepted; the engine refuses");
    const outcome = spec.solve(result.values, result.options);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.errors[0]).toMatch(/at least two resistors/i);
  });
});
