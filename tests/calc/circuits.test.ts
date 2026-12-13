import { describe, expect, it } from "../support/harness";
import {
  capacitiveReactance,
  equivalentResistance,
  inductiveReactance,
  rcTiming,
  voltageDivider,
} from "../../lib/calc/circuits";
import type { CalcOutcome } from "../../lib/calc/types";

function value(outcome: CalcOutcome, symbol: string): number {
  if (!outcome.ok) {
    throw new Error(`expected a result, got errors: ${outcome.errors.join(" | ")}`);
  }
  const found = outcome.outputs.find((output) => output.symbol === symbol);
  if (!found) throw new Error(`no output for ${symbol}`);
  return found.value;
}

describe("equivalentResistance — series", () => {
  it("adds resistances", () => {
    const result = equivalentResistance({ resistances: [100, 220, 470], mode: "series" });
    expect(value(result, "R_eq")).toBe(790);
  });

  it("counts the resistors in the chain", () => {
    const result = equivalentResistance({ resistances: [100, 220, 470], mode: "series" });
    expect(value(result, "n")).toBe(3);
  });

  it("matches a two-resistor lab check: 1 kΩ + 2.2 kΩ = 3.2 kΩ", () => {
    const result = equivalentResistance({ resistances: [1000, 2200], mode: "series" });
    expect(value(result, "R_eq")).toBe(3200);
  });
});

describe("equivalentResistance — parallel", () => {
  it("halves two equal resistors", () => {
    const result = equivalentResistance({ resistances: [100, 100], mode: "parallel" });
    expect(value(result, "R_eq")).toBe(50);
  });

  it("gives a third for three equal resistors", () => {
    const result = equivalentResistance({
      resistances: [1000, 1000, 1000],
      mode: "parallel",
    });
    expect(value(result, "R_eq")).toBeCloseTo(333.333, 3);
  });

  it("handles unequal resistors", () => {
    const result = equivalentResistance({ resistances: [100, 200], mode: "parallel" });
    expect(value(result, "R_eq")).toBeCloseTo(66.6667, 4);
  });

  it("is always smaller than the smallest resistor", () => {
    const resistors = [47, 1000, 4700];
    const result = equivalentResistance({ resistances: resistors, mode: "parallel" });
    const equivalent = value(result, "R_eq");
    expect(equivalent).toBeLessThan(Math.min(...resistors));
    expect(equivalent).toBeCloseTo(1 / (1 / 47 + 1 / 1000 + 1 / 4700), 6);
  });
});

describe("equivalentResistance — guards", () => {
  it("needs at least two resistors", () => {
    const result = equivalentResistance({ resistances: [100], mode: "series" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toMatch(/at least two resistors/i);
  });

  it("rejects an empty network", () => {
    const result = equivalentResistance({ resistances: [], mode: "parallel" });
    expect(result.ok).toBe(false);
  });

  it("rejects a zero or negative resistance instead of returning Infinity", () => {
    expect(equivalentResistance({ resistances: [100, 0], mode: "parallel" }).ok).toBe(false);
    expect(equivalentResistance({ resistances: [100, -5], mode: "series" }).ok).toBe(false);
  });
});

describe("voltageDivider", () => {
  it("splits 12 V evenly across two equal resistors", () => {
    const result = voltageDivider({ supplyVoltage: 12, r1: 10_000, r2: 10_000 });
    expect(value(result, "V_out")).toBeCloseTo(6, 12);
    expect(value(result, "I")).toBeCloseTo(0.0006, 12);
    expect(value(result, "P_total")).toBeCloseTo(0.0072, 12);
  });

  it("follows the resistor ratio", () => {
    const result = voltageDivider({ supplyVoltage: 9, r1: 1000, r2: 2000 });
    expect(value(result, "V_out")).toBeCloseTo(6, 12);
    expect(value(result, "R_total")).toBeCloseTo(3000, 12);
  });

  it("splits power between the two resistors in proportion to their values", () => {
    const result = voltageDivider({ supplyVoltage: 9, r1: 1000, r2: 2000 });
    expect(value(result, "P_R1")).toBeCloseTo(0.009, 12);
    expect(value(result, "P_R2")).toBeCloseTo(0.018, 12);
  });

  it("rejects zero or missing resistors", () => {
    expect(voltageDivider({ supplyVoltage: 12, r1: 0, r2: 1000 }).ok).toBe(false);
    expect(voltageDivider({ supplyVoltage: 12, r1: 1000, r2: 0 }).ok).toBe(false);
    expect(voltageDivider({ supplyVoltage: Number.NaN, r1: 1, r2: 1 }).ok).toBe(false);
  });
});

describe("rcTiming", () => {
  it("computes τ = RC for 1 kΩ and 1 µF", () => {
    const result = rcTiming({ resistance: 1000, capacitance: 1e-6 });
    expect(value(result, "τ")).toBeCloseTo(1e-3, 12);
  });

  it("computes the cutoff frequency", () => {
    const result = rcTiming({ resistance: 1000, capacitance: 1e-6 });
    expect(value(result, "f_c")).toBeCloseTo(159.155, 3);
  });

  it("reports 63.2 % at one τ and ≈99 % at five τ", () => {
    const result = rcTiming({ resistance: 1000, capacitance: 1e-6 });
    expect(value(result, "t₆₃")).toBeCloseTo(1e-3, 12);
    expect(value(result, "t₉₉")).toBeCloseTo(5e-3, 12);
  });

  it("scales with resistance", () => {
    const result = rcTiming({ resistance: 10_000, capacitance: 1e-6 });
    expect(value(result, "τ")).toBeCloseTo(1e-2, 12);
  });

  it("rejects zero resistance or capacitance", () => {
    expect(rcTiming({ resistance: 0, capacitance: 1e-6 }).ok).toBe(false);
    expect(rcTiming({ resistance: 1000, capacitance: 0 }).ok).toBe(false);
  });
});

describe("capacitiveReactance", () => {
  it("computes X_C = 1 / (2πfC) at 1 kHz and 1 µF", () => {
    const result = capacitiveReactance({ frequency: 1000, capacitance: 1e-6 });
    expect(value(result, "X_C")).toBeCloseTo(159.155, 3);
  });

  it("halves when frequency doubles", () => {
    const low = capacitiveReactance({ frequency: 1000, capacitance: 1e-6 });
    const high = capacitiveReactance({ frequency: 2000, capacitance: 1e-6 });
    expect(value(high, "X_C")).toBeCloseTo(value(low, "X_C") / 2, 9);
  });

  it("rejects zero frequency instead of returning Infinity", () => {
    expect(capacitiveReactance({ frequency: 0, capacitance: 1e-6 }).ok).toBe(false);
  });
});

describe("inductiveReactance", () => {
  it("computes X_L = 2πfL at 1 kHz and 10 mH", () => {
    const result = inductiveReactance({ frequency: 1000, inductance: 0.01 });
    expect(value(result, "X_L")).toBeCloseTo(62.8319, 3);
  });

  it("doubles when frequency doubles", () => {
    const low = inductiveReactance({ frequency: 1000, inductance: 0.01 });
    const high = inductiveReactance({ frequency: 2000, inductance: 0.01 });
    expect(value(high, "X_L")).toBeCloseTo(value(low, "X_L") * 2, 9);
  });

  it("rejects zero inductance", () => {
    expect(inductiveReactance({ frequency: 1000, inductance: 0 }).ok).toBe(false);
  });
});

describe("every calculator explains its working", () => {
  const cases: Array<[string, CalcOutcome]> = [
    ["series", equivalentResistance({ resistances: [10, 20], mode: "series" })],
    ["parallel", equivalentResistance({ resistances: [10, 20], mode: "parallel" })],
    ["divider", voltageDivider({ supplyVoltage: 12, r1: 1000, r2: 1000 })],
    ["rc", rcTiming({ resistance: 1000, capacitance: 1e-6 })],
    ["xc", capacitiveReactance({ frequency: 1000, capacitance: 1e-6 })],
    ["xl", inductiveReactance({ frequency: 1000, inductance: 0.01 })],
  ];

  it.each(cases)("%s returns at least one step and one output", (_name, outcome) => {
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.outputs.length).toBeGreaterThan(0);
    expect(outcome.steps.length).toBeGreaterThan(0);
    for (const output of outcome.outputs) {
      expect(Number.isFinite(output.value)).toBe(true);
      expect(output.formatted).not.toBe("—");
    }
  });
});

/**
 * Audit additions.
 *
 * The suites above pin worked examples. These check the laws that must hold
 * for every input — KVL and power conservation in the divider, the reactance
 * product identity, the ordering of series and parallel equivalents — plus the
 * two defects the audit found: a percentage rendered with an SI prefix
 * ("467.8 m%") and extreme inputs that produced Infinity where the interface
 * printed "—" as though it were an answer.
 */

function close(a: number, b: number, tolerance = 1e-9): boolean {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  if (a === b) return true;
  return Math.abs(a - b) <= tolerance * Math.max(Math.abs(a), Math.abs(b));
}

describe("audit — identities hold for every input", () => {
  const dividerCases: ReadonlyArray<readonly [number, number, number]> = [
    [12, 10_000, 10_000],
    [9, 1000, 2000],
    [5, 1, 1],
    [3.3, 330, 680],
    [230, 1e6, 1e6],
    [12, 0.001, 1e6],
    [24, 100, 100],
  ];

  it("divider satisfies KVL and conserves power", () => {
    const failures: string[] = [];

    for (const [vin, r1, r2] of dividerCases) {
      const result = voltageDivider({ supplyVoltage: vin, r1, r2 });
      if (!result.ok) {
        failures.push(`${vin}/${r1}/${r2} refused: ${result.errors[0]}`);
        continue;
      }
      const vOut = value(result, "V_out");
      const current = value(result, "I");
      const total = value(result, "P_total");
      const p1 = value(result, "P_R1");
      const p2 = value(result, "P_R2");

      // KVL: the drop across R₁ plus the output must be the whole supply.
      if (!close(vOut + current * r1, vin)) {
        failures.push(`${vin}/${r1}/${r2}: V_out + V_R1 = ${vOut + current * r1}, not ${vin}`);
      }
      // The two resistors dissipate exactly what the supply delivers.
      if (!close(p1 + p2, total)) {
        failures.push(`${vin}/${r1}/${r2}: P_R1 + P_R2 = ${p1 + p2}, not ${total}`);
      }
      if (!close(value(result, "R_total"), r1 + r2)) {
        failures.push(`${vin}/${r1}/${r2}: R_total wrong`);
      }
    }

    expect(failures).toEqual([]);
  });

  it("X_C × X_L = L / C at the same frequency", () => {
    const failures: string[] = [];
    const capacitance = 1e-6;
    const inductance = 0.01;

    for (const frequency of [1, 50, 60, 1000, 1e4, 1e6]) {
      const xc = value(capacitiveReactance({ frequency, capacitance }), "X_C");
      const xl = value(inductiveReactance({ frequency, inductance }), "X_L");
      if (!close(xc * xl, inductance / capacitance)) {
        failures.push(`${frequency} Hz: X_C×X_L = ${xc * xl}, expected L/C = ${inductance / capacitance}`);
      }
    }

    expect(failures).toEqual([]);
  });

  it("keeps parallel below the smallest resistor and series above the largest", () => {
    const failures: string[] = [];
    const sets: ReadonlyArray<readonly number[]> = [
      [100, 220, 470],
      [47, 1000, 4700],
      [1, 1],
      [0.001, 1e6],
      [100, 100, 100, 100, 100],
    ];

    for (const set of sets) {
      const parallel = value(equivalentResistance({ resistances: set, mode: "parallel" }), "R_eq");
      const series = value(equivalentResistance({ resistances: set, mode: "series" }), "R_eq");
      const expectedParallel = 1 / set.reduce((sum, r) => sum + 1 / r, 0);

      if (!(parallel < Math.min(...set))) failures.push(`parallel ${set} not < min`);
      if (!(series > Math.max(...set))) failures.push(`series ${set} not > max`);
      if (!close(parallel, expectedParallel)) failures.push(`parallel ${set} = ${parallel}`);
      if (!close(series, set.reduce((sum, r) => sum + r, 0))) failures.push(`series ${set} = ${series}`);
    }

    expect(failures).toEqual([]);
  });
});

describe("audit — the divider ratio note", () => {
  it("writes a sub-1 % ratio as a percentage, not as milli-percent", () => {
    // R₂ = 47 Ω against R₁ = 10 kΩ taps off 0.4678 % of the supply. It used to
    // be rendered "467.8 m%", which is not a unit anyone can read.
    const result = voltageDivider({ supplyVoltage: 5, r1: 10_000, r2: 47 });
    if (!result.ok) throw new Error("expected a result");

    expect(result.notes[0]).toContain("0.4678 %");
    expect(result.notes[0]).not.toContain("m%");
    expect(result.notes[0]).not.toContain("µ%");
  });

  it("writes a whole-number ratio without a prefix or trailing noise", () => {
    const result = voltageDivider({ supplyVoltage: 12, r1: 1000, r2: 1000 });
    if (!result.ok) throw new Error("expected a result");
    expect(result.notes[0]).toContain("50 %");
  });
});

describe("audit — extreme values are refused, never printed as an em dash", () => {
  const extremes = [Number.MAX_VALUE, 1e300, 1e200, 1e-300, Number.MIN_VALUE];

  it("never reports success with a value the formatter cannot render", () => {
    const failures: string[] = [];

    for (const value of extremes) {
      const cases: ReadonlyArray<readonly [string, CalcOutcome]> = [
        ["series", equivalentResistance({ resistances: [value, value], mode: "series" })],
        ["parallel", equivalentResistance({ resistances: [value, value], mode: "parallel" })],
        ["divider", voltageDivider({ supplyVoltage: value, r1: value, r2: value })],
        ["rc", rcTiming({ resistance: value, capacitance: value })],
        ["xc", capacitiveReactance({ frequency: value, capacitance: value })],
        ["xl", inductiveReactance({ frequency: value, inductance: value })],
      ];

      for (const [name, outcome] of cases) {
        if (!outcome.ok) continue; // refusing is the correct outcome here

        for (const output of outcome.outputs) {
          if (!Number.isFinite(output.value)) {
            failures.push(`${name} @ ${value}: ${output.symbol} = ${output.value}`);
          }
          if (output.formatted === "—") {
            failures.push(`${name} @ ${value}: ${output.symbol} renders as "—"`);
          }
        }
        for (const step of outcome.steps) {
          if (step.result.includes("—") || step.substitution.includes("—")) {
            failures.push(`${name} @ ${value}: step "${step.label}" shows "—"`);
          }
        }
      }
    }

    expect(failures).toEqual([]);
  });

  it("explains the refusal instead of returning an empty error list", () => {
    const overflow = equivalentResistance({
      resistances: [Number.MAX_VALUE, Number.MAX_VALUE],
      mode: "series",
    });
    expect(overflow.ok).toBe(false);
    if (overflow.ok) return;
    expect(overflow.errors[0]).toMatch(/too large or too small/i);

    // A parallel network whose reciprocals overflow is not a 0 Ω short circuit.
    const underflow = equivalentResistance({
      resistances: [Number.MIN_VALUE, Number.MIN_VALUE],
      mode: "parallel",
    });
    expect(underflow.ok).toBe(false);
    if (underflow.ok) return;
    expect(underflow.errors[0]).toMatch(/too large or too small/i);
  });

  it("still solves large but representable lab values", () => {
    // 1 GΩ with 1 nF is 1 s: unusual, but well inside double precision.
    expect(value(rcTiming({ resistance: 1e9, capacitance: 1e-9 }), "τ")).toBeCloseTo(1, 12);
    expect(
      value(capacitiveReactance({ frequency: 1e6, capacitance: 1e-12 }), "X_C"),
    ).toBeCloseTo(159_154.9, 0);
    expect(
      value(inductiveReactance({ frequency: 1e6, inductance: 1e-3 }), "X_L"),
    ).toBeCloseTo(6283.185, 2);
  });
});

describe("audit — negative and zero inputs", () => {
  it("rejects negative frequency, capacitance and inductance", () => {
    expect(capacitiveReactance({ frequency: -1000, capacitance: 1e-6 }).ok).toBe(false);
    expect(capacitiveReactance({ frequency: 1000, capacitance: -1e-6 }).ok).toBe(false);
    expect(inductiveReactance({ frequency: -1000, inductance: 0.01 }).ok).toBe(false);
    expect(inductiveReactance({ frequency: 1000, inductance: -0.01 }).ok).toBe(false);
  });

  it("rejects negative resistance and capacitance in the RC solver", () => {
    expect(rcTiming({ resistance: -1000, capacitance: 1e-6 }).ok).toBe(false);
    expect(rcTiming({ resistance: 1000, capacitance: -1e-6 }).ok).toBe(false);
  });

  it("rejects a non-finite supply voltage in the divider", () => {
    expect(voltageDivider({ supplyVoltage: Number.POSITIVE_INFINITY, r1: 1, r2: 1 }).ok).toBe(false);
    expect(voltageDivider({ supplyVoltage: Number.NaN, r1: 1, r2: 1 }).ok).toBe(false);
  });
});

/**
 * Regression — Phase 1.1: only Ohm's law names a headline.
 *
 * The other five report one answer first by construction, so they must leave
 * `primary` unset and keep the interface's `outputs[0]` fallback. If one of them
 * started naming a symbol that is not in `outputs`, the results panel would fall
 * back to the first card anyway — this pins the contract at the source.
 */

describe("only Ohm's law chooses a headline", () => {
  it("leaves primary unset on the five single-answer calculators", () => {
    const outcomes: ReadonlyArray<readonly [string, CalcOutcome]> = [
      ["series", equivalentResistance({ resistances: [10, 20], mode: "series" })],
      ["parallel", equivalentResistance({ resistances: [10, 20], mode: "parallel" })],
      ["divider", voltageDivider({ supplyVoltage: 12, r1: 1000, r2: 1000 })],
      ["rc", rcTiming({ resistance: 1000, capacitance: 1e-6 })],
      ["xc", capacitiveReactance({ frequency: 1000, capacitance: 1e-6 })],
      ["xl", inductiveReactance({ frequency: 1000, inductance: 0.01 })],
    ];

    for (const [name, outcome] of outcomes) {
      expect(outcome.ok).toBe(true);
      if (!outcome.ok) continue;
      if (outcome.primary !== undefined) {
        throw new Error(`${name} unexpectedly named ${outcome.primary} as the headline`);
      }
    }
  });
});
