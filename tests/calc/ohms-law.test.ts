import { describe, expect, it } from "../support/harness";
import { solveOhmsLaw, type OhmsLawInput } from "../../lib/calc/ohms-law";
import type { CalcOutcome, CalcValue } from "../../lib/calc/types";

function value(outcome: CalcOutcome, symbol: string): number {
  if (!outcome.ok) {
    throw new Error(`expected a result, got errors: ${outcome.errors.join(" | ")}`);
  }
  const found: CalcValue | undefined = outcome.outputs.find(
    (output) => output.symbol === symbol,
  );
  if (!found) throw new Error(`no output for ${symbol}`);
  return found.value;
}

describe("solveOhmsLaw — deriving from each valid pair", () => {
  it("V + I gives R and P", () => {
    const result = solveOhmsLaw({ voltage: 12, current: 0.5 });
    expect(result.ok).toBe(true);
    expect(value(result, "V")).toBe(12);
    expect(value(result, "I")).toBe(0.5);
    expect(value(result, "R")).toBe(24);
    expect(value(result, "P")).toBe(6);
  });

  it("V + R gives I and P", () => {
    const result = solveOhmsLaw({ voltage: 9, resistance: 1000 });
    expect(value(result, "I")).toBeCloseTo(0.009, 12);
    expect(value(result, "P")).toBeCloseTo(0.081, 12);
  });

  it("I + R gives V and P", () => {
    const result = solveOhmsLaw({ current: 0.25, resistance: 100 });
    expect(value(result, "V")).toBeCloseTo(25, 12);
    expect(value(result, "P")).toBeCloseTo(6.25, 12);
  });

  it("R + P gives V and I", () => {
    const result = solveOhmsLaw({ resistance: 100, power: 4 });
    expect(value(result, "V")).toBeCloseTo(20, 12);
    expect(value(result, "I")).toBeCloseTo(0.2, 12);
  });

  it("V + P gives I and R", () => {
    const result = solveOhmsLaw({ voltage: 10, power: 5 });
    expect(value(result, "I")).toBeCloseTo(0.5, 12);
    expect(value(result, "R")).toBeCloseTo(20, 12);
  });

  it("I + P gives V and R", () => {
    const result = solveOhmsLaw({ current: 2, power: 20 });
    expect(value(result, "V")).toBeCloseTo(10, 12);
    expect(value(result, "R")).toBeCloseTo(5, 12);
  });

  it("accepts the 230 V / 60 W lamp and returns the expected current", () => {
    // A realistic lab example: a 230 V, 60 W lamp draws ~0.261 A.
    const result = solveOhmsLaw({ voltage: 230, power: 60 });
    expect(value(result, "I")).toBeCloseTo(0.26087, 4);
    expect(value(result, "R")).toBeCloseTo(881.67, 1);
  });
});

describe("solveOhmsLaw — shows its working", () => {
  it("returns a formula, substitution and result for each derived quantity", () => {
    const result = solveOhmsLaw({ voltage: 12, current: 0.5 });
    if (!result.ok) throw new Error("expected a result");

    expect(result.steps).toHaveLength(2);
    for (const step of result.steps) {
      expect(step.formula).not.toBe("");
      expect(step.substitution).not.toBe("");
      expect(step.result).not.toBe("");
    }
    expect(result.steps[0].formula).toBe("R = V ÷ I");
    expect(result.steps[0].result).toContain("24 Ω");
    expect(result.steps[1].result).toContain("6 W");
  });

  it("always returns all four quantities so the student can cross-check", () => {
    const result = solveOhmsLaw({ resistance: 470, power: 0.25 });
    if (!result.ok) throw new Error("expected a result");
    expect(result.outputs.map((output) => output.symbol)).toEqual([
      "V",
      "I",
      "R",
      "P",
    ]);
  });
});

describe("solveOhmsLaw — rejects input it cannot honour", () => {
  it("needs two values", () => {
    const result = solveOhmsLaw({ voltage: 12 });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toMatch(/two of voltage/i);
  });

  it("refuses three or more values rather than silently ignoring one", () => {
    const result = solveOhmsLaw({ voltage: 12, current: 0.5, resistance: 24 });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toMatch(/exactly two/i);
  });

  it("rejects zero current when resistance must be derived", () => {
    const result = solveOhmsLaw({ voltage: 12, current: 0 });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toMatch(/current is 0 A/i);
  });

  it("rejects zero voltage when current must be derived from power", () => {
    const result = solveOhmsLaw({ voltage: 0, power: 5 });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toMatch(/voltage is 0 V/i);
  });

  it("rejects zero power when resistance must be derived", () => {
    const result = solveOhmsLaw({ voltage: 10, power: 0 });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toMatch(/power is 0 W/i);
  });

  it("rejects a zero current paired with zero power as non-physical", () => {
    const result = solveOhmsLaw({ current: 5, power: 0 });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toMatch(/0 Ω/i);
  });

  it("rejects negative resistance", () => {
    const result = solveOhmsLaw({ voltage: 12, resistance: -10 });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toMatch(/greater than 0 Ω/i);
  });

  it("rejects zero resistance instead of dividing by zero", () => {
    const result = solveOhmsLaw({ voltage: 12, resistance: 0 });
    expect(result.ok).toBe(false);
  });

  it("rejects negative power", () => {
    const result = solveOhmsLaw({ voltage: 12, power: -5 });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toMatch(/power cannot be negative/i);
  });

  it("rejects a pair that implies zero resistance", () => {
    // V = 0 with a non-zero current implies R = 0 Ω.
    const result = solveOhmsLaw({ voltage: 0, current: 2 });
    expect(result.ok).toBe(false);
  });
});

/**
 * Audit additions.
 *
 * The tests above pin one hand-worked case per pair. These check the laws
 * themselves — V = I × R and P = V × I must hold for every pair over a grid of
 * magnitudes — and the extreme-value behaviour the interface relies on: a
 * successful outcome never contains a value that renders as "—".
 */

function close(a: number, b: number, tolerance = 1e-9): boolean {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  if (a === b) return true;
  return Math.abs(a - b) <= tolerance * Math.max(Math.abs(a), Math.abs(b));
}

const GRID = [0.001, 0.5, 12, 230, 10_000];

const PAIRS: ReadonlyArray<readonly [string, (a: number, b: number) => OhmsLawInput]> = [
  ["V + I", (v, i) => ({ voltage: v, current: i })],
  ["V + R", (v, r) => ({ voltage: v, resistance: r })],
  ["V + P", (v, p) => ({ voltage: v, power: p })],
  ["I + R", (i, r) => ({ current: i, resistance: r })],
  ["I + P", (i, p) => ({ current: i, power: p })],
  ["R + P", (r, p) => ({ resistance: r, power: p })],
];

describe("solveOhmsLaw — the laws hold over a grid of magnitudes", () => {
  it("keeps V = I × R and P = V × I for all six pairs", () => {
    const failures: string[] = [];

    for (const [name, build] of PAIRS) {
      for (const a of GRID) {
        for (const b of GRID) {
          const input = build(a, b);
          const result = solveOhmsLaw(input);
          if (!result.ok) {
            failures.push(`${name} ${a}/${b} refused: ${result.errors[0]}`);
            continue;
          }

          const V = value(result, "V");
          const I = value(result, "I");
          const R = value(result, "R");
          const P = value(result, "P");

          if (!close(V, I * R)) failures.push(`${name} ${a}/${b}: V=${V} but I×R=${I * R}`);
          if (!close(P, V * I)) failures.push(`${name} ${a}/${b}: P=${P} but V×I=${V * I}`);
          if (P < 0) failures.push(`${name} ${a}/${b}: negative power ${P}`);
          if (R <= 0) failures.push(`${name} ${a}/${b}: non-positive resistance ${R}`);

          // Whatever the student typed must come back untouched.
          const symbols: Record<string, string> = {
            voltage: "V",
            current: "I",
            resistance: "R",
            power: "P",
          };
          for (const [key, supplied] of Object.entries(input)) {
            if (typeof supplied !== "number") continue;
            const returned = value(result, symbols[key]);
            if (!close(returned, supplied)) {
              failures.push(`${name}: ${key} ${supplied} returned as ${returned}`);
            }
          }
        }
      }
    }

    expect(failures).toEqual([]);
  });
});

describe("solveOhmsLaw — extreme values", () => {
  const extremes = [Number.MAX_VALUE, 1e300, 1e-300, Number.MIN_VALUE];

  it("never reports success with a value that would render as an em dash", () => {
    const failures: string[] = [];

    for (const a of extremes) {
      for (const b of extremes) {
        for (const [name, build] of PAIRS) {
          const result = solveOhmsLaw(build(a, b));
          if (!result.ok) continue; // a refusal is a correct outcome here

          for (const output of result.outputs) {
            if (!Number.isFinite(output.value)) {
              failures.push(`${name} ${a}/${b}: ${output.symbol} = ${output.value}`);
            }
            if (output.formatted === "—") {
              failures.push(`${name} ${a}/${b}: ${output.symbol} renders as "—"`);
            }
          }
          for (const step of result.steps) {
            if (step.result.includes("—")) {
              failures.push(`${name} ${a}/${b}: step "${step.label}" shows "—"`);
            }
          }
        }
      }
    }

    expect(failures).toEqual([]);
  });

  it("still solves a large but representable case", () => {
    const result = solveOhmsLaw({ voltage: 1e6, resistance: 1e-3 });
    expect(value(result, "I")).toBeCloseTo(1e9, 3);
    expect(value(result, "P")).toBeCloseTo(1e15, -1);
  });
});

/**
 * Regression — Phase 1.1 defect: the headline result was the wrong number.
 *
 * `outputs` is always ordered V, I, R, P, and the interface used to highlight
 * `outputs[0]`. Entering 12 V and 4.7 kΩ therefore presented the 12 V the
 * student had just typed as the answer, with the computed 2.553 mA demoted to a
 * secondary card. The solver now names the quantity it derived, and these tests
 * pin that for every supported input pair — not just the current, so a fix that
 * hardcoded one symbol would fail here.
 */

const HEADLINE_CASES: ReadonlyArray<readonly [string, OhmsLawInput, string]> = [
  ["V + I", { voltage: 12, current: 0.5 }, "R"],
  ["V + R", { voltage: 12, resistance: 4700 }, "I"],
  ["V + P", { voltage: 10, power: 5 }, "I"],
  ["I + R", { current: 0.25, resistance: 100 }, "V"],
  ["I + P", { current: 2, power: 20 }, "V"],
  ["R + P", { resistance: 100, power: 4 }, "V"],
];

const SYMBOL_OF: Record<string, string> = {
  voltage: "V",
  current: "I",
  resistance: "R",
  power: "P",
};

describe("solveOhmsLaw — the headline result is the derived value", () => {
  it("names the first derived quantity for each of the six input pairs", () => {
    const failures: string[] = [];

    for (const [name, input, expected] of HEADLINE_CASES) {
      const result = solveOhmsLaw(input);
      if (!result.ok) {
        failures.push(`${name} refused: ${result.errors[0]}`);
        continue;
      }
      if (result.primary !== expected) {
        failures.push(`${name}: headline ${String(result.primary)}, expected ${expected}`);
      }
    }

    expect(failures).toEqual([]);
  });

  it("never highlights a value the student supplied", () => {
    const failures: string[] = [];

    for (const [name, input] of HEADLINE_CASES) {
      const result = solveOhmsLaw(input);
      if (!result.ok) continue;

      const supplied = Object.entries(input)
        .filter(([, value]) => typeof value === "number")
        .map(([key]) => SYMBOL_OF[key]);

      if (supplied.includes(result.primary ?? "")) {
        failures.push(`${name}: highlighted ${String(result.primary)}, which was an input`);
      }
      // Whatever is named must exist in the list the interface renders.
      if (!result.outputs.some((output) => output.symbol === result.primary)) {
        failures.push(`${name}: headline ${String(result.primary)} is not in outputs`);
      }
    }

    expect(failures).toEqual([]);
  });

  it("shows the computed current for 12 V across 4.7 kΩ, not the 12 V that was typed", () => {
    const result = solveOhmsLaw({ voltage: 12, resistance: 4700 });
    if (!result.ok) throw new Error("expected a result");

    expect(result.primary).toBe("I");

    const headline = result.outputs.find((output) => output.symbol === result.primary);
    if (!headline) throw new Error("no output for the named headline");
    expect(headline.value).toBeCloseTo(12 / 4700, 15);
    expect(headline.formatted).toBe("2.553 mA");
  });

  it("keeps all four quantities available beside the headline", () => {
    const result = solveOhmsLaw({ voltage: 12, resistance: 4700 });
    if (!result.ok) throw new Error("expected a result");

    expect(result.outputs.map((output) => output.symbol)).toEqual(["V", "I", "R", "P"]);
    for (const output of result.outputs) {
      expect(output.formatted).not.toBe("—");
    }
  });

  it("still reports the working for the highlighted quantity first", () => {
    const result = solveOhmsLaw({ voltage: 12, resistance: 4700 });
    if (!result.ok) throw new Error("expected a result");

    // The headline and the first worked step must be the same quantity.
    expect(result.primary).toBe("I");
    expect(result.steps[0].label).toBe("Current");
    expect(result.steps[0].result).toContain("2.553 mA");
  });
});
