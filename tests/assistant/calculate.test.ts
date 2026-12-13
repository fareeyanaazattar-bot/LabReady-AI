import { calculate, choosePrimary } from "@/lib/assistant/calculate";
import { parseQuantities } from "@/lib/assistant/quantities";
import { getCalculator } from "@/lib/calc/registry";

import { describe, expect, it } from "../support/harness";

/**
 * Calculation support, checked against the engine rather than against strings.
 *
 * The point of every assertion here is that the assistant does not own any
 * arithmetic. Two questions with different inputs must produce different
 * answers, and each answer must equal what `CALCULATORS` returns when called
 * directly with the same SI values. A hardcoded example would pass a fixed
 * string check and fail both of these.
 */

function run(question: string) {
  return calculate(question, parseQuantities(question));
}

describe("it calls the real engine", () => {
  it("returns the same value as calling the calculator directly", () => {
    const result = run("Calculate current when voltage is 12 V and resistance is 1 kΩ");
    if (!result.ok) throw new Error(result.message);

    const direct = getCalculator("ohms-law").solve(
      { voltage: 12, resistance: 1000 },
      {},
    );
    if (!direct.ok) throw new Error(direct.errors.join(" "));

    const assistantCurrent = result.outcome.outputs.find(
      (output) => output.symbol === "I",
    );
    const directCurrent = direct.outputs.find((output) => output.symbol === "I");

    expect(assistantCurrent?.value).toBeCloseTo(directCurrent?.value ?? Number.NaN, 12);
    expect(assistantCurrent?.formatted).toBe(directCurrent?.formatted);
    expect(assistantCurrent?.formatted).toBe("12 mA");
  });

  it("changes the answer when the inputs change", () => {
    const first = run("Calculate current when voltage is 12 V and resistance is 1 kΩ");
    const second = run("Calculate current when voltage is 12 V and resistance is 4.7 kΩ");

    if (!first.ok || !second.ok) throw new Error("both should solve");

    const a = first.outcome.outputs.find((output) => output.symbol === "I");
    const b = second.outcome.outputs.find((output) => output.symbol === "I");

    expect(a?.value).not.toBeCloseTo(b?.value ?? Number.NaN, 6);
    expect(b?.formatted).toBe("2.553 mA");
  });

  it("scales a prefixed unit before the engine sees it", () => {
    const result = run("Calculate current when voltage is 12 V and resistance is 1 kΩ");
    if (!result.ok) throw new Error(result.message);

    expect(result.plan.values.resistance).toBe(1000);
    expect(result.plan.values.voltage).toBe(12);
  });
});

describe("choosing the calculator", () => {
  it("uses Ohm's law for a voltage and a resistance", () => {
    const result = run("Calculate current when voltage is 12 V and resistance is 1 kΩ");
    expect(result.ok && result.plan.spec.id).toBe("ohms-law");
  });

  it("uses the resistor network for two resistances in parallel", () => {
    const result = run("Calculate the equivalent resistance of 100 Ω and 220 Ω in parallel");
    if (!result.ok) throw new Error(result.message);

    expect(result.plan.spec.id).toBe("resistor-network");
    expect(result.plan.options.mode).toBe("parallel");
    expect(result.outcome.outputs[0].formatted).toBe("68.75 Ω");
  });

  it("defaults the network to series when no connection is named", () => {
    const result = run("Calculate the equivalent resistance of 100 Ω and 220 Ω");
    expect(result.ok && result.plan.options.mode).toBe("series");
  });

  it("prefers the divider when the supply and two resistors are given", () => {
    const result = run(
      "Calculate the voltage divider output for 9 V with 2.2 kΩ and 3.3 kΩ",
    );
    if (!result.ok) throw new Error(result.message);

    expect(result.plan.spec.id).toBe("voltage-divider");
    expect(result.outcome.outputs[0].formatted).toBe("5.4 V");
  });

  it("uses the RC tool for a resistance and a capacitance", () => {
    const result = run("Calculate the time constant of 10 kΩ and 10 µF");
    if (!result.ok) throw new Error(result.message);

    expect(result.plan.spec.id).toBe("rc-timing");
    expect(result.outcome.outputs[0].formatted).toBe("100 ms");
  });

  it("uses capacitive reactance for a frequency and a capacitance", () => {
    const result = run("Calculate the capacitive reactance at 1 kHz and 100 nF");
    if (!result.ok) throw new Error(result.message);

    expect(result.plan.spec.id).toBe("capacitive-reactance");
    expect(result.outcome.outputs[0].value).toBeCloseTo(1591.549, 2);
  });

  it("uses inductive reactance for a frequency and an inductance", () => {
    const result = run("Calculate the inductive reactance at 50 Hz and 100 mH");
    if (!result.ok) throw new Error(result.message);

    expect(result.plan.spec.id).toBe("inductive-reactance");
    expect(result.outcome.outputs[0].value).toBeCloseTo(31.4159, 3);
  });

  it("reports which quantities it did not use", () => {
    const result = run("Calculate current when voltage is 12 V and resistance is 1 kΩ");
    if (!result.ok) throw new Error(result.message);

    // Ohm's law consumes both, so nothing is left over.
    expect(result.plan.unused).toHaveLength(0);
  });
});

describe("refusals", () => {
  it("refuses to invent a calculator for quantities that fit none", () => {
    const result = run("Calculate with 10 V and 5 V");

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.reason).toBe("no-plan");
  });

  it("passes the engine's own refusal through unchanged", () => {
    const result = run("Calculate the equivalent resistance of 0 Ω and 100 Ω");

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.reason).toBe("engine-refused");
    expect(result.ok === false && result.message).toContain("greater than 0");
  });

  it("does not compute a divider with a zero resistor", () => {
    const result = run("Calculate the voltage divider for 9 V with 0 Ω and 3.3 kΩ");

    expect(result.ok).toBe(false);
  });
});

describe("which value leads the answer", () => {
  it("keeps the engine's primary when no target is named", () => {
    const outcome = getCalculator("ohms-law").solve(
      { voltage: 12, resistance: 1000 },
      {},
    );
    if (!outcome.ok) throw new Error("should solve");

    expect(choosePrimary(outcome)).toBe("I");
  });

  it("honours a named target that the engine produced", () => {
    const outcome = getCalculator("ohms-law").solve(
      { voltage: 12, resistance: 1000 },
      {},
    );
    if (!outcome.ok) throw new Error("should solve");

    expect(choosePrimary(outcome, "power")).toBe("P");
    expect(choosePrimary(outcome, "resistance")).toBe("R");
    expect(choosePrimary(outcome, "voltage")).toBe("V");
  });

  it("falls back to the engine's primary when the target is not an output", () => {
    const outcome = getCalculator("ohms-law").solve(
      { voltage: 12, resistance: 1000 },
      {},
    );
    if (!outcome.ok) throw new Error("should solve");

    expect(choosePrimary(outcome, "capacitance")).toBe("I");
  });
});
